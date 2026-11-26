import type { SelectedConfiguration } from "@/lib/auth/sdk/configuration";

export const onlineLocalBinding = {
  issuer: "https://auth.zhaosie.com/api/auth",
  origin: "https://blog.user-center.test:3445",
  databaseHost: "127.0.0.1",
  databasePort: 54332,
  database: "feline_blog_sdk_online_dev",
  runtimeRole: "blog_sdk_online_runtime",
} as const;

export const localActivationEvidence = "local-online-initialization/v1";

export function isOnlineLocalConfiguration(config: SelectedConfiguration) {
  const { environment, manifest, database } = config;
  return (
    environment.runtimeEnvironment === "development" &&
    environment.targetEnvironment === "production" &&
    manifest.issuer === onlineLocalBinding.issuer &&
    manifest.platformOrigin === onlineLocalBinding.origin &&
    database?.hostname === onlineLocalBinding.databaseHost &&
    database.port === onlineLocalBinding.databasePort &&
    database.database === onlineLocalBinding.database &&
    database.username === onlineLocalBinding.runtimeRole
  );
}
