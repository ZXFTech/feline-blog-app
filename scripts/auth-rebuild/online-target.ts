import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  selectConfiguration,
  serverConfiguration,
  type EnvironmentValues,
} from "../../src/lib/auth/sdk/configuration";
import {
  isOnlineLocalConfiguration,
  onlineLocalBinding,
} from "../../src/lib/auth/sdk/online-local";

// These are host development resources. The production target selects only the center.
export const onlineTarget = Object.freeze({
  ...onlineLocalBinding,
  directory: ".feline-blog/auth-rebuild/local-to-production-0.1.6",
  configFile: "integration.environments.json",
  port: 3445,
  distDir: ".next-online-center",
  maintenanceRole: "blog_sdk_online_migrator",
  adminRole: "blog_sdk_online_admin",
  project: "feline-blog-sdk-online-local",
  container: "feline-blog-sdk-online-postgres",
  volume: "feline_blog_sdk_online_postgres_data",
  databaseUrlEnv: "PLATFORM_DEVELOPMENT_DATABASE_URL",
  sessionSecretEnv: "PLATFORM_DEVELOPMENT_SESSION_SECRET",
  clientSecretEnv: "LOCAL_TO_PRODUCTION_CLIENT_SECRET",
  image:
    "postgres:17-bookworm@sha256:639ab7ceb90e13123085b741fb31ef493fba25463002f6da665352e7b534b652",
});
export const legacyOnlineBindings = {
  configFile: "integration.profiles.json",
  databaseUrlEnv: "LOCAL_ONLINE_DATABASE_URL",
  sessionSecretEnv: "LOCAL_ONLINE_SESSION_SECRET",
} as const;

export function resolveProfilesPath(envFile: string, configFile: string) {
  if (configFile === onlineTarget.configFile)
    return path.resolve(path.dirname(envFile), configFile);
  return path.resolve(configFile);
}

const projectRoot = path.resolve(fileURLToPath(new URL("../../", import.meta.url)));
export const onlineDirectory = () => {
  if (path.resolve(process.cwd()).toLowerCase() !== projectRoot.toLowerCase())
    throw Error("ONLINE_LOCAL_WORKDIR_REJECTED");
  return path.join(projectRoot, onlineTarget.directory);
};

export function selectOnlineConfiguration(profiles: unknown, values: EnvironmentValues) {
  const selected = selectConfiguration(profiles, values);
  const matchesBinding = [onlineTarget, legacyOnlineBindings].some(
    (binding) =>
      selected.manifest.sessionSecretEnv === binding.sessionSecretEnv &&
      selected.database?.urlEnv === binding.databaseUrlEnv
  );
  if (
    !isOnlineLocalConfiguration(selected) ||
    !matchesBinding ||
    selected.manifest.clientSecretEnv !== onlineTarget.clientSecretEnv
  )
    throw Error("ONLINE_LOCAL_BINDING_REJECTED");
  return selected;
}
export function onlineServerConfiguration(profiles: unknown, values: EnvironmentValues) {
  return serverConfiguration(selectOnlineConfiguration(profiles, values), values);
}
