import type { SelectedConfiguration } from "@/lib/auth/sdk/configuration";

export const onlineLocalBinding = {
  issuer: "https://auth.zhaosie.com/api/auth",
  origin: "https://blog.user-center.test:3445",
  databaseHost: "127.0.0.1",
  databasePort: 54332,
  database: "feline_blog_sdk_online_dev",
  runtimeRole: "blog_sdk_online_runtime",
} as const;

export const actualDevelopmentBinding = {
  issuer: onlineLocalBinding.issuer,
  origin: onlineLocalBinding.origin,
  databaseHost: onlineLocalBinding.databaseHost,
  databasePort: 45429,
  database: "feline_blog_dev",
  schema: "feline_sdk_dev",
  runtimeRole: "blog_sdk_dev_runtime",
  maintenanceRole: "blog_sdk_dev_migrator",
  databaseUrlEnv: "ACTUAL_DEV_DATABASE_URL",
  sessionSecretEnv: "ACTUAL_DEV_SESSION_SECRET",
  clientSecretEnv: "LOCAL_TO_PRODUCTION_CLIENT_SECRET",
} as const;

export const localActivationEvidence = "local-online-initialization/v1";
export const actualDevelopmentActivationEvidence = "local-actual-initialization/v1";

function matchesLocalBinding(
  config: SelectedConfiguration,
  binding: typeof onlineLocalBinding | typeof actualDevelopmentBinding
) {
  const { environment, manifest, database } = config;
  return (
    environment.runtimeEnvironment === "development" &&
    environment.targetEnvironment === "production" &&
    manifest.issuer === binding.issuer &&
    manifest.platformOrigin === binding.origin &&
    database?.hostname === binding.databaseHost &&
    database.port === binding.databasePort &&
    database.database === binding.database &&
    database.username === binding.runtimeRole
  );
}

export function isOnlineLocalConfiguration(config: SelectedConfiguration) {
  return matchesLocalBinding(config, onlineLocalBinding);
}

export function isActualDevelopmentConfiguration(config: SelectedConfiguration) {
  const binding = actualDevelopmentBinding;
  return (
    matchesLocalBinding(config, binding) &&
    config.database?.urlEnv === binding.databaseUrlEnv &&
    config.manifest.sessionSecretEnv === binding.sessionSecretEnv &&
    config.manifest.clientSecretEnv === binding.clientSecretEnv
  );
}
