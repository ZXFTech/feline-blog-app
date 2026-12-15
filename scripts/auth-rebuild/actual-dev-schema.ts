import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "dotenv";
import { Client, escapeIdentifier, escapeLiteral } from "pg";
import { tables } from "./contracts";
import { insideState, privateConfigFile, regularFile, repositoryRoot } from "./files";
import { sourceRoleSql, sourceWritesSql } from "./source-access";

const developmentDatabase = "feline_blog_dev";
const rehearsalDatabasePattern = /^feline_blog_dev_verify_[a-f0-9]{8}$/;
const schema = "feline_sdk_dev";
const admin = "local_admin";
const migrator = "blog_sdk_dev_migrator";
const runtime = "blog_sdk_dev_runtime";
const reader = "blog_sdk_dev_reader";
const evidenceRef = "local-actual-initialization/v1";
const sourceFiles = {
  "20261105213000_sdk_production_namespace":
    "3d74dd968cac88b3e6590ea0bbf9f5ca229babbe5f80a623d5166aa12ea0c137",
  "20261124090000_blog_editor_drafts":
    "87143157228e24ec79c95a66a5fb16c85d954a78952280cee8c9762713af4b07",
} as const;

type Action = "apply" | "rehearse";

function reject(code: string): never {
  throw new Error(`ACTUAL_DEV_${code}`);
}

function replaceRequired(sql: string, from: string, to: string) {
  if (!sql.includes(from)) reject("MIGRATION_TRANSFORM_REJECTED");
  return sql.replace(from, () => to);
}

export async function actualDevStatements(database: string) {
  if (database !== developmentDatabase && !rehearsalDatabasePattern.test(database))
    reject("TARGET_REJECTED");
  const result: string[] = [];
  for (const [name, digest] of Object.entries(sourceFiles)) {
    const file = path.join(
      repositoryRoot,
      "prisma/postgres/sdk-production/migrations",
      name,
      "migration.sql"
    );
    const sql = (await regularFile(file)).toString("utf8").replaceAll("\r\n", "\n");
    if (createHash("sha256").update(sql).digest("hex") !== digest)
      reject("MIGRATION_SOURCE_CHANGED");
    // These substitutions apply only to the reviewed, pinned statements above.
    // One outer transaction owns both migrations, role grants and pre-commit checks.
    let baseline = replaceRequired(sql.trimEnd(), "BEGIN;\n", "");
    baseline = replaceRequired(baseline, "\nCOMMIT;", "\n");
    baseline = baseline
      .replaceAll("feline_sdk_prod", schema)
      .replaceAll("blog_sdk_prod_runtime", runtime);
    if (name === "20261105213000_sdk_production_namespace") {
      baseline = replaceRequired(
        baseline,
        "current_database()<>'postgres' OR current_user<>'blog_sdk_prod_migrator'",
        `current_database()<>'${database}' OR current_user<>'${migrator}'`
      );
      baseline = baseline.replaceAll(
        `FROM anon,authenticated,service_role,${runtime}`,
        `FROM ${runtime}`
      );
      baseline = replaceRequired(
        baseline,
        "phase IN ('awaiting_root','awaiting_restore','ready')",
        "phase IN ('awaiting_root','awaiting_restore','ready','ready_local')"
      );
      baseline = replaceRequired(
        baseline,
        `"activationEvidenceSha256" ~ '^[a-f0-9]{64}$')));`,
        `"activationEvidenceSha256" ~ '^[a-f0-9]{64}$')) AND
  (phase<>'ready_local' OR ("restoreRunId" IS NULL AND "activationPlanDigest" IS NULL
    AND "activatedAt" IS NOT NULL AND "activationEvidenceRef" IS NOT NULL
    AND "activationEvidenceRef"='${evidenceRef}' AND "activationEvidenceSha256" IS NOT NULL
    AND "activationEvidenceSha256"="bootstrapPlanDigest")));`
      );
    } else {
      baseline = replaceRequired(
        baseline,
        `FROM PUBLIC, anon, authenticated, service_role, ${runtime};`,
        `FROM PUBLIC, ${runtime};`
      );
    }
    result.push(baseline);
  }
  return result;
}

function exactLocalUrl(value: string | undefined, role: string) {
  let url: URL;
  try {
    url = new URL(value ?? "");
  } catch {
    reject("TARGET_REJECTED");
  }
  if (
    url.protocol !== "postgresql:" ||
    url.hostname !== "127.0.0.1" ||
    url.port !== "45429" ||
    url.username !== role ||
    url.pathname !== `/${developmentDatabase}` ||
    !url.password ||
    url.search ||
    url.hash
  )
    reject("TARGET_REJECTED");
  return url;
}

// Send a verifier to CREATE ROLE so the login password never appears in a SQL statement.
function passwordVerifier(password: string) {
  const salt = randomBytes(16);
  const iterations = 4096;
  const salted = pbkdf2Sync(password, salt, iterations, 32, "sha256");
  const key = (label: string) => createHmac("sha256", salted).update(label).digest();
  const stored = createHash("sha256").update(key("Client Key")).digest("base64");
  const server = key("Server Key").toString("base64");
  return `SCRAM-SHA-256$${iterations}:${salt.toString("base64")}$${stored}:${server}`;
}

async function readInputs(action: Action) {
  const read = async (file: string) =>
    parse(await privateConfigFile(insideState("auth-rebuild", "actual-development", file)));
  const provisioning = await read(".env.schema.local");
  const database =
    action === "apply" ? developmentDatabase : provisioning.ACTUAL_DEV_REHEARSAL_DATABASE;
  if (!database || (action === "rehearse" && !rehearsalDatabasePattern.test(database)))
    reject("REHEARSAL_DATABASE_REJECTED");
  const maintenance = await read(".env.maintenance.local");
  const application = await read(".env.blog.local");
  // Use the current Compose credential in place, without copying it to the new scope.
  const compose = parse(await regularFile(insideState("local-postgres.env")));
  if (compose.POSTGRES_LOCAL_PORT !== "45429" || !compose.POSTGRES_ADMIN_PASSWORD)
    reject("TARGET_REJECTED");
  const adminUrl = new URL(`postgresql://${admin}@127.0.0.1:45429`);
  adminUrl.password = compose.POSTGRES_ADMIN_PASSWORD;
  adminUrl.pathname = `/${database}`;
  const roles = {
    [runtime]: exactLocalUrl(application.ACTUAL_DEV_DATABASE_URL, runtime),
    [migrator]: exactLocalUrl(maintenance.POSTGRES_MIGRATION_URL, migrator),
    [reader]: exactLocalUrl(maintenance.ACTUAL_DEV_SOURCE_URL, reader),
  };
  const passwords = Object.values(roles).map((url) => url.password);
  if (
    passwords.some(
      (password) => !/^[A-Za-z0-9_-]{32,128}$/.test(password) || password === adminUrl.password
    ) ||
    new Set(passwords).size !== passwords.length
  )
    reject("ROLE_CREDENTIALS_REJECTED");
  const clusterId = provisioning.ACTUAL_DEV_CLUSTER_ID;
  const ca = maintenance.POSTGRES_SSL_CA?.replaceAll("\\n", "\n");
  if (!/^\d{16,20}$/.test(clusterId ?? "") || !ca?.includes("-----BEGIN CERTIFICATE-----"))
    reject("CLUSTER_OR_TLS_REJECTED");
  return { adminUrl, ca, clusterId, database, roles };
}

async function assertFreshTarget(client: Client, database: string, clusterId: string) {
  const { rows } = await client.query<{ eligible: boolean }>(
    `SELECT
    current_database()=$1 AND current_user='local_admin' AND session_user='local_admin'
    AND (SELECT pg_get_userbyid(datdba)='local_admin' FROM pg_database WHERE datname=$1)
    AND (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid())
    AND (SELECT system_identifier::text=$2 FROM pg_control_system())
    AND NOT EXISTS (SELECT FROM pg_namespace WHERE nspname='feline_sdk_dev')
    AND NOT EXISTS (SELECT FROM pg_roles WHERE rolname=ANY($3::text[]))
    AND to_regclass('public."Blog"') IS NOT NULL AND to_regclass('public."Todo"') IS NOT NULL
    AND to_regclass('public.users') IS NOT NULL AND to_regclass('public._prisma_migrations') IS NOT NULL
    AND (SELECT count(*)=2 FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace
      WHERE e.extname IN ('citext','pg_trgm') AND n.nspname='public') AS eligible`,
    [database, clusterId, [runtime, migrator, reader]]
  );
  if (rows[0]?.eligible !== true) reject("TARGET_NOT_FRESH_OR_BOUND");
}

async function grantSourceProjection(client: Client) {
  await client.query(`GRANT USAGE ON SCHEMA public TO ${reader}`);
  for (const [table, columns] of Object.entries(tables)) {
    // The original ROOT is verified separately during restore. Its role is not exported.
    const projection = table === "users" ? [...columns, "role"] : columns;
    await client.query(`GRANT SELECT (${projection.map(escapeIdentifier).join(", ")})
      ON public.${escapeIdentifier(table)} TO ${reader}`);
  }
  await client.query(`SET LOCAL ROLE ${reader}`);
  const role = (await client.query(sourceRoleSql)).rows[0];
  if (
    !role ||
    Object.values(role).some((value) => value !== false) ||
    (await client.query(sourceWritesSql)).rows.length !== 0
  )
    reject("SOURCE_ROLE_NOT_READ_ONLY");
  await client.query("RESET ROLE");
}

async function verifyAuthority(client: Client) {
  const { rows } = await client.query<Record<string, boolean>>(
    `SELECT
    NOT EXISTS (
      SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      CROSS JOIN unnest($1::text[]) AS actor(role)
      WHERE n.nspname='public' AND CASE
        WHEN c.relkind='S' THEN has_sequence_privilege(actor.role::name,c.oid,'USAGE,SELECT,UPDATE')
        WHEN c.relkind IN ('r','p','v','f','m') THEN
          has_table_privilege(actor.role::name,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
          OR has_any_column_privilege(actor.role::name,c.oid,'SELECT,INSERT,UPDATE,REFERENCES')
        ELSE false END
    ) AS legacy_relations_closed,
    NOT EXISTS (
      SELECT FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      CROSS JOIN unnest($1::text[]) AS actor(role)
      WHERE n.nspname='public' AND has_function_privilege(actor.role::name,p.oid,'EXECUTE')
      AND NOT EXISTS (SELECT FROM pg_depend d WHERE d.classid='pg_proc'::regclass AND d.objid=p.oid
        AND d.refclassid='pg_extension'::regclass AND d.deptype='e')
    ) AS legacy_routines_closed,
    NOT has_schema_privilege($2::name,'public','CREATE')
      AND NOT has_schema_privilege($3::name,'public','CREATE')
      AND NOT has_schema_privilege($4::name,'feline_sdk_dev','USAGE,CREATE') AS namespaces_closed,
    NOT has_schema_privilege($2,'feline_sdk_dev','CREATE')
      AND NOT has_any_column_privilege($2,'feline_sdk_dev."AuthInstallState"','INSERT,UPDATE')
      AND NOT has_table_privilege($2,'feline_sdk_dev."AuthInstallState"','DELETE,TRUNCATE')
      AND NOT has_column_privilege($2,'feline_sdk_dev.users','role','UPDATE')
      AND NOT has_column_privilege($2,'feline_sdk_dev.users','password','UPDATE') AS authority_writes_denied,
    has_table_privilege($2,'feline_sdk_dev."BlogDraft"','SELECT')
      AND has_table_privilege($2,'feline_sdk_dev."BlogDraft"','INSERT')
      AND has_table_privilege($2,'feline_sdk_dev."BlogDraft"','UPDATE')
      AND NOT has_table_privilege($2,'feline_sdk_dev."BlogDraft"','DELETE,TRUNCATE')
      AND has_table_privilege($2,'feline_sdk_dev."BlogPublishReceipt"','SELECT')
      AND has_table_privilege($2,'feline_sdk_dev."BlogPublishReceipt"','INSERT')
      AND NOT has_table_privilege($2,'feline_sdk_dev."BlogPublishReceipt"','UPDATE,DELETE,TRUNCATE') AS draft_authority_valid,
    NOT EXISTS (SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='feline_sdk_dev' AND c.relkind IN ('r','p') AND NOT c.relrowsecurity)
      AND EXISTS (SELECT FROM feline_sdk_dev."AuthInstallState" WHERE id='primary'
        AND phase='awaiting_root' AND revision=0 AND "rootUserId" IS NULL) AS ready_for_initialization`,
    [[runtime, migrator], runtime, migrator, reader]
  );
  const failed = Object.entries(rows[0] ?? {}).filter(([, value]) => value !== true);
  if (failed.length || !rows.length)
    throw Object.assign(new Error("ACTUAL_DEV_EFFECTIVE_AUTHORITY_REJECTED"), {
      failed: failed.map(([name]) => name),
    });
}

export async function provisionActualDevSchema(action: Action) {
  if (action !== "apply" && action !== "rehearse") reject("USAGE");
  const inputs = await readInputs(action);
  const { database } = inputs;
  const statements = await actualDevStatements(database);
  const client = new Client({
    connectionString: inputs.adminUrl.toString(),
    ssl: { ca: inputs.ca, rejectUnauthorized: true },
    options: "-c search_path=pg_catalog",
    connectionTimeoutMillis: 5000,
    query_timeout: 130_000,
  });
  let phase = "connect";
  try {
    await client.connect();
    phase = "preflight";
    await client.query("BEGIN; SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='120s'");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('feline-sdk-dev-schema/v1', 0))"
    );
    await assertFreshTarget(client, database, inputs.clusterId);
    phase = "roles";
    for (const [role, url] of Object.entries(inputs.roles)) {
      await client.query(`CREATE ROLE ${escapeIdentifier(role)} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
        NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD ${escapeLiteral(passwordVerifier(url.password))}`);
      await client.query(
        `GRANT CONNECT ON DATABASE ${escapeIdentifier(database)} TO ${escapeIdentifier(role)}`
      );
    }
    await client.query(
      `CREATE SCHEMA ${schema} AUTHORIZATION ${migrator}; SET LOCAL ROLE ${migrator}`
    );
    phase = "schema";
    for (const sql of statements) await client.query(sql);
    await client.query("RESET ROLE; SET LOCAL search_path=pg_catalog");
    phase = "source-grants";
    await grantSourceProjection(client);
    phase = "authority";
    await verifyAuthority(client);
    phase = "finish";
    await client.query(action === "apply" ? "COMMIT" : "ROLLBACK");
    return {
      database,
      schema,
      reviewedMigrations: statements.length,
      wroteSchema: action === "apply",
    };
  } catch (error) {
    if (error instanceof Error && /^ACTUAL_DEV_[A-Z_]+$/.test(error.message)) throw error;
    const sqlstate =
      error &&
      typeof error === "object" &&
      "code" in error &&
      typeof error.code === "string" &&
      /^[A-Z0-9]{5}$/.test(error.code)
        ? error.code
        : undefined;
    throw Object.assign(new Error("ACTUAL_DEV_SCHEMA_FAILED"), { phase, sqlstate });
  } finally {
    await client.end().catch(() => {});
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try {
    const action = process.argv[2];
    if ((action !== "apply" && action !== "rehearse") || process.argv.length !== 3) reject("USAGE");
    console.log(JSON.stringify(await provisionActualDevSchema(action)));
  } catch (error) {
    const code =
      error instanceof Error && /^ACTUAL_DEV_[A-Z_]+$/.test(error.message)
        ? error.message
        : "ACTUAL_DEV_SCHEMA_FAILED";
    console.error(
      JSON.stringify({
        code,
        ...(error instanceof Error && "phase" in error && { phase: error.phase }),
        ...(error instanceof Error && "sqlstate" in error && { sqlstate: error.sqlstate }),
        ...(error instanceof Error && "failed" in error && { failed: error.failed }),
      })
    );
    process.exitCode = 1;
  }
}
