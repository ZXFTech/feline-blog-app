import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import dotenv from "dotenv";
import { describeRegistration } from "@user-center/next-better-auth/config";
import {
  onlineTarget as target,
  onlineDirectory,
  onlineServerConfiguration,
  legacyOnlineBindings,
  resolveProfilesPath,
} from "./online-target";
import { privateDirectory, privateConfigFile } from "./files";

export const registrationForOnline = () =>
  describeRegistration({
    issuer: target.issuer,
    platformOrigin: target.origin,
    authBasePath: "/api/auth",
  });
export async function readOnlineInputs() {
  const directory = onlineDirectory();
  const envFile = path.join(directory, ".env.blog.local");
  const values = dotenv.parse(await privateConfigFile(envFile));
  const profileFile = resolveProfilesPath(envFile, values.USER_CENTER_CONFIG_FILE ?? "");
  const bindings = [target, legacyOnlineBindings].find(
    ({ configFile }) => profileFile === path.join(directory, configFile)
  );
  if (!bindings) throw Error("ONLINE_CONFIG_PATH_REJECTED");
  const profiles = JSON.parse((await privateConfigFile(profileFile)).toString("utf8"));
  return { values, profiles, bindings };
}
export async function prepareOnlineConfiguration() {
  const directory = onlineDirectory();
  const [profiles, envTemplate] = await Promise.all([
    fs.readFile("config/user-center.online.profiles.example.json"),
    fs.readFile("config/user-center.online.env.example", "utf8"),
  ]);
  const registration = registrationForOnline();
  await privateDirectory(directory);
  async function writeMissing(name: string, content: string | Buffer) {
    const file = path.join(directory, name);
    try {
      await fs.writeFile(file, content, { flag: "wx", mode: 0o600 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      await privateConfigFile(file);
    }
  }
  const envFile = path.join(directory, ".env.blog.local");
  const configured = await privateConfigFile(envFile).catch((error) => {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return null;
  });
  const legacyFile = path.join(directory, legacyOnlineBindings.configFile);
  const hasLegacyProfile = await fs.lstat(legacyFile).then(
    () => true,
    (error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
      return false;
    }
  );
  if (hasLegacyProfile) throw Error("ONLINE_CONFIGURATION_ALREADY_EXISTS");
  await writeMissing(target.configFile, profiles);
  await writeMissing(
    ".env.blog.local",
    envTemplate.replace(
      new RegExp("^" + target.sessionSecretEnv + "=$", "m"),
      () => target.sessionSecretEnv + "=" + randomBytes(48).toString("base64url")
    )
  );
  await writeMissing("registration.json", JSON.stringify(registration, null, 2) + "\n");
  await privateConfigFile(path.join(directory, ".env.blog.local"));
  return {
    directory,
    runtime: "development",
    target: "production",
    registration,
    initializedNewConfiguration: configured === null,
    clientCredentialsCopied: false,
    databaseCreated: false,
  };
}
export async function checkOnlineConfiguration() {
  const { values, profiles, bindings } = await readOnlineInputs();
  const missing: string[] = [];
  const profile = profiles.runtimes?.development;
  if (!profile?.clients?.production?.clientId?.trim())
    missing.push("线上中心的本地开发专用 Client ID");
  if (!values[target.clientSecretEnv]?.trim()) missing.push(target.clientSecretEnv);
  if (!values[bindings.databaseUrlEnv]?.trim()) missing.push(bindings.databaseUrlEnv);
  if ((values[bindings.sessionSecretEnv]?.length ?? 0) < 32)
    missing.push(bindings.sessionSecretEnv);
  const caEnv = "PLATFORM_DEVELOPMENT_POSTGRES_SSL_CA";
  if (!values[caEnv]?.trim()) missing.push(caEnv);
  let valid = false;
  try {
    const configuration = onlineServerConfiguration(profiles, values);
    valid = configuration.manifest.sessionSecretEnv === bindings.sessionSecretEnv;
  } catch {
    /* Fail closed, including a missing Client. */
  }
  const tls = path.resolve(".feline-blog/auth-rebuild/local/tls");
  for (const file of ["blog.pem", "blog-key.pem", "rootCA.pem"])
    try {
      if (!(await fs.stat(path.join(tls, file))).isFile()) throw Error();
    } catch {
      missing.push(file);
    }
  let sessionSecretIndependent: boolean | null = null;
  const oldEnv = path.resolve(".feline-blog/auth-rebuild/local-0.1.6/.env.blog.local");
  const oldConfig = path.resolve(".feline-blog/auth-rebuild/local-0.1.6/integration.profiles.json");
  if ((await fs.stat(oldEnv).catch(() => null)) && (await fs.stat(oldConfig).catch(() => null))) {
    const oldValues = dotenv.parse(await privateConfigFile(oldEnv));
    const oldProfiles = JSON.parse((await privateConfigFile(oldConfig)).toString("utf8"));
    sessionSecretIndependent =
      values[bindings.sessionSecretEnv] !==
      oldValues[oldProfiles.runtimes.development.sessionSecretEnv];
  }
  if (sessionSecretIndependent === false) missing.push("独立于旧本地模式的 session secret");
  const result = {
    checkedAt: new Date().toISOString(),
    scope: "offline files only",
    runtime: "development",
    target: "production",
    configuration: valid && !missing.length ? "PASS" : "BLOCKED",
    missing,
    registration: registrationForOnline(),
    sessionSecretIndependent,
    databasePort: target.databasePort,
    database: target.database,
    networkRequested: false,
    databaseConnected: false,
    secretValuesPrinted: false,
  };
  await fs.writeFile(
    path.join(onlineDirectory(), "offline-check.json"),
    JSON.stringify(result, null, 2) + "\n"
  );
  return result;
}
