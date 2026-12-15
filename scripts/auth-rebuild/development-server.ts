import path from "node:path";
import { stat } from "node:fs/promises";
import { lookup } from "node:dns/promises";
import { spawn } from "node:child_process";
import dotenv from "dotenv";
import { privateConfigFile } from "./files";
import { selectConfiguration, serverConfiguration } from "../../src/lib/auth/sdk/configuration";
import { onlineServerConfiguration, resolveProfilesPath } from "./online-target";
import {
  actualDevelopmentEnvFile,
  assertActualDevelopmentStorageReady,
  readActualDevelopmentInputs,
} from "./actual-development";

export async function startDevelopment(envFile: string, mode: "local" | "online" | "actual") {
  if (mode === "actual" && path.resolve(envFile) !== actualDevelopmentEnvFile())
    throw Error("ACTUAL_DEVELOPMENT_CONFIGURATION_REJECTED");
  const actual = mode === "actual" ? await readActualDevelopmentInputs() : null;
  const fileValues = actual?.values ?? dotenv.parse(await privateConfigFile(path.resolve(envFile)));
  const values: NodeJS.ProcessEnv = {
    ...process.env,
    ...fileValues,
    NODE_ENV: "development",
    FELINE_SDK_DEV_TARGET:
      mode === "online" ? "production" : mode === "actual" ? "actual" : "development",
  };
  if (!fileValues.USER_CENTER_CONFIG_FILE || values.NODE_TLS_REJECT_UNAUTHORIZED === "0")
    throw Error("LOCAL_DEVELOPMENT_CONFIGURATION_REJECTED");
  const profilesFile =
    actual?.profilesFile ?? resolveProfilesPath(envFile, fileValues.USER_CENTER_CONFIG_FILE);
  const profiles: unknown = actual
    ? actual.profiles
    : JSON.parse((await privateConfigFile(profilesFile)).toString("utf8"));
  let configuration;
  if (actual) {
    configuration = serverConfiguration(
      selectConfiguration(profiles, actual.values),
      actual.values
    );
  } else if (mode === "online") {
    configuration = onlineServerConfiguration(profiles, values);
  } else {
    const selected = selectConfiguration(profiles, values);
    if (
      selected.environment.runtimeEnvironment !== "development" ||
      selected.environment.targetEnvironment !== "development" ||
      selected.manifest.platformOrigin !== "https://blog.user-center.test:3443"
    )
      throw Error("LOCAL_DEVELOPMENT_CONFIGURATION_REJECTED");
    configuration = serverConfiguration(selected, values);
  }
  const { hostname, port } = new URL(configuration.manifest.platformOrigin);
  const addresses = await lookup(hostname, { all: true });
  if (!addresses.length || addresses.some(({ address }) => address !== "127.0.0.1"))
    throw Error("LOCAL_DNS_BINDING_REJECTED");
  const tls = path.resolve(".feline-blog/auth-rebuild/local/tls");
  const cert = path.join(tls, "blog.pem"),
    key = path.join(tls, "blog-key.pem"),
    ca = path.join(tls, "rootCA.pem");
  for (const file of [cert, key, ca])
    if (!(await stat(file)).isFile()) throw Error("LOCAL_TLS_FILE_MISSING");
  if (mode !== "local") {
    if (mode === "actual") await assertActualDevelopmentStorageReady(configuration.poolConfig);
    else
      await (await import("./online-postgres")).assertOnlineStorageReady(configuration.poolConfig);
    const metadata = await (
      await import("./online-metadata")
    ).checkOnlineMetadata({
      writeReport: mode === "online",
    });
    if (metadata.status !== "PASS")
      throw Error(typeof metadata.code === "string" ? metadata.code : "CENTER_UNAVAILABLE");
  }
  // Center target never selects a production platform DB, origin or session secret.
  const env: NodeJS.ProcessEnv = {
    ...values,
    USER_CENTER_CONFIG_FILE: profilesFile,
    NODE_EXTRA_CA_CERTS: ca,
  };
  for (const name of [
    "DATABASE_URL",
    "DIRECT_URL",
    "POSTGRES_MIGRATION_URL",
    "POSTGRES_SHADOW_DATABASE_URL",
    "POSTGRES_BACKUP_URL",
  ])
    env[name] = "";
  if (actual) {
    // Next also loads the root .env files. Blank the old database URLs before that happens.
    for (const name of [
      "POSTGRES_DATABASE_URL",
      "POSTGRES_ADMIN_URL",
      "POSTGRES_VERIFY_DATABASE_URL",
      "POSTGRES_EXPORTER_URL",
    ])
      env[name] = "";
    for (const name of Object.keys(env)) if (/^PG/.test(name)) delete env[name];
  }
  const child = spawn(
    process.execPath,
    [
      path.resolve("node_modules/next/dist/bin/next"),
      "dev",
      "--hostname",
      hostname,
      "--port",
      port,
      "--experimental-https",
      "--experimental-https-key",
      key,
      "--experimental-https-cert",
      cert,
      "--experimental-https-ca",
      ca,
    ],
    { stdio: "inherit", windowsHide: true, env }
  );
  child.on("error", () => {
    console.error("LOCAL_SDK_START_FAILED");
    process.exitCode = 1;
  });
  child.on("exit", (code) => {
    process.exitCode = code ?? 1;
  });
}
