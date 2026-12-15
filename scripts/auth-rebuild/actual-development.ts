import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";
import { selectConfiguration, type EnvironmentValues } from "../../src/lib/auth/sdk/configuration";
import { actualDevelopmentBinding as target } from "../../src/lib/auth/sdk/online-local";
import { privateConfigFile } from "./files";
import { readOnlineInputs } from "./online-configuration";
import { selectOnlineConfiguration } from "./online-target";

const directory = fileURLToPath(
  new URL("../../.feline-blog/auth-rebuild/actual-development/", import.meta.url)
);
const profileName = "integration.environments.json";

export function actualDevelopmentEnvFile() {
  return path.join(directory, ".env.blog.local");
}

export async function readActualDevelopmentInputs() {
  const fileValues = dotenv.parse(await privateConfigFile(actualDevelopmentEnvFile()));
  if (
    fileValues.USER_CENTER_CONFIG_FILE !== profileName ||
    Object.hasOwn(fileValues, target.clientSecretEnv)
  )
    throw Error("ACTUAL_DEVELOPMENT_CONFIGURATION_REJECTED");
  const profilesFile = path.join(directory, profileName);
  const profiles: unknown = JSON.parse((await privateConfigFile(profilesFile)).toString("utf8"));
  const online = await readOnlineInputs();
  const registered = selectOnlineConfiguration(online.profiles, online.values);
  const clientSecret = online.values[registered.manifest.clientSecretEnv];
  const values: EnvironmentValues = {
    ...fileValues,
    FELINE_SDK_DEV_TARGET: "actual",
    [target.clientSecretEnv]: clientSecret,
  };
  const selected = selectConfiguration(profiles, values);
  if (
    selected.manifest.clientId !== registered.manifest.clientId ||
    !clientSecret?.trim() ||
    values[target.sessionSecretEnv] === online.values[registered.manifest.sessionSecretEnv]
  )
    throw Error("ACTUAL_DEVELOPMENT_CONFIGURATION_REJECTED");
  return { profiles, profilesFile, values };
}

export async function assertActualDevelopmentStorageReady(poolConfig: pg.PoolConfig) {
  const client = new pg.Client({
    ...poolConfig,
    connectionTimeoutMillis: 5000,
    query_timeout: 5000,
  });
  try {
    await client.connect();
    await client.query("BEGIN READ ONLY");
    const {
      rows: [row],
    } = await client.query<{
      database: string;
      role: string;
      tls: boolean;
      installation_rows: number;
      restricted_role: boolean;
      legacy_access: boolean;
    }>(`
      SELECT current_database() AS database, current_user AS role,
        (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) AS tls,
        (SELECT count(*)::int FROM "${target.schema}"."AuthInstallState" WHERE id='primary') AS installation_rows,
        (SELECT NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolinherit OR rolreplication OR rolbypassrls)
          AND NOT EXISTS (SELECT 1 FROM pg_auth_members WHERE member=pg_roles.oid)
          FROM pg_roles WHERE rolname=current_user)
          AND NOT has_database_privilege(current_database(), 'CREATE')
          AND NOT has_schema_privilege('${target.schema}', 'CREATE')
          AND NOT has_table_privilege('"${target.schema}"."AuthInstallState"', 'INSERT,UPDATE,DELETE,TRUNCATE')
          AND NOT has_any_column_privilege('"${target.schema}"."AuthInstallState"', 'INSERT,UPDATE')
          AND NOT has_column_privilege('"${target.schema}".users', 'role', 'UPDATE')
          AS restricted_role,
        EXISTS (SELECT 1 FROM pg_class c WHERE c.relnamespace='public'::regnamespace
          AND CASE WHEN c.relkind='S' THEN has_sequence_privilege(c.oid, 'USAGE,SELECT,UPDATE')
            WHEN c.relkind IN ('r','p','v','m','f')
              THEN has_table_privilege(c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
              OR has_any_column_privilege(c.oid, 'SELECT,INSERT,UPDATE,REFERENCES')
            ELSE false END) AS legacy_access
    `);
    if (
      row?.database !== target.database ||
      row.role !== target.runtimeRole ||
      !row.tls ||
      row.installation_rows !== 1 ||
      !row.restricted_role ||
      row.legacy_access
    )
      throw Error("ACTUAL_DEVELOPMENT_STORAGE_NOT_READY");
  } catch {
    throw Error("ACTUAL_DEVELOPMENT_STORAGE_NOT_READY");
  } finally {
    await client.query("ROLLBACK").catch(() => {});
    await client.end().catch(() => {});
  }
}
