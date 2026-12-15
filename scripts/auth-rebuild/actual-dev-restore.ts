import { X509Certificate } from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";
import dotenv from "dotenv";
import { Client } from "pg";
import { isBootstrapUser } from "../../src/lib/auth/sdk/bootstrap-policy";
import { selectConfiguration, serverConfiguration } from "../../src/lib/auth/sdk/configuration";
import {
  actualDevelopmentActivationEvidence,
  actualDevelopmentBinding as binding,
  isActualDevelopmentConfiguration,
} from "../../src/lib/auth/sdk/online-local";
import { readActualDevelopmentInputs } from "./actual-development";
import { readSnapshot } from "./backup";
import {
  assertClosure,
  canonicalJson,
  emptyDataset,
  RebuildError,
  sha256,
  sourceEmail,
  tables,
  type DataRow,
  type Dataset,
} from "./contracts";
import { insideState, privateConfigFile } from "./files";
import { assertCombinations, dataSummary, insertOrder, transformRestore } from "./maintenance-data";
import { digestSchema, serialTables, userColumns, uuidSchema } from "./maintenance-plan";
import { sourceWritesSql } from "./source-access";

const sourceRole = "blog_sdk_dev_reader";
const maintenanceFields = [
  "ACTUAL_DEV_SOURCE_URL",
  "POSTGRES_MIGRATION_URL",
  "POSTGRES_SSL_CA",
  "ACTUAL_DEV_EXPECTED_SUBJECT_SHA256",
];
const emptyTables = [...insertOrder, "BusinessRestoreRun", "BlogDraft", "BlogPublishReceipt"];

function identifier(name: string) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name))
    throw new RebuildError("ACTUAL_DEV_IDENTIFIER_REJECTED");
  return `"${name}"`;
}

const target = (name: string) => `${identifier(binding.schema)}.${identifier(name)}`;

export function actualDevConnectionUrl(value: string | undefined, role: string) {
  let url: URL;
  try {
    if (!value) throw new Error();
    url = new URL(value);
  } catch {
    throw new RebuildError("ACTUAL_DEV_DATABASE_URL_REJECTED");
  }
  if (
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    url.hostname !== binding.databaseHost ||
    url.port !== String(binding.databasePort) ||
    url.pathname !== `/${binding.database}` ||
    ![sourceRole, binding.maintenanceRole].includes(role) ||
    url.username !== role ||
    !url.password ||
    url.search ||
    url.hash
  )
    throw new RebuildError("ACTUAL_DEV_DATABASE_URL_REJECTED");
  return url.toString();
}

async function configuration() {
  const { profiles, values } = await readActualDevelopmentInputs();
  const selected = selectConfiguration(profiles, values);
  if (!isActualDevelopmentConfiguration(selected))
    throw new RebuildError("ACTUAL_DEV_RUNTIME_BINDING_REJECTED");
  const runtime = serverConfiguration(selected, values);
  const file = insideState("auth-rebuild", "actual-development", ".env.maintenance.local");
  const maintenance = dotenv.parse(await privateConfigFile(file));
  if (Object.keys(maintenance).some((key) => !maintenanceFields.includes(key)))
    throw new RebuildError("ACTUAL_DEV_MAINTENANCE_CONFIG_REJECTED");
  const expectedSubjectDigest = maintenance.ACTUAL_DEV_EXPECTED_SUBJECT_SHA256;
  const ca = maintenance.POSTGRES_SSL_CA?.replace(/\\n/g, "\n");
  if (
    !ca ||
    ca.trim() !== runtime.databaseCa.trim() ||
    !digestSchema.safeParse(expectedSubjectDigest).success
  )
    throw new RebuildError("ACTUAL_DEV_MAINTENANCE_CONFIG_REJECTED");
  try {
    if (!new X509Certificate(ca).ca) throw new Error();
  } catch {
    throw new RebuildError("ACTUAL_DEV_MAINTENANCE_CA_REJECTED");
  }
  return {
    ca,
    expectedSubjectDigest,
    providerId: selected.publicConfig.providerId,
    sourceUrl: actualDevConnectionUrl(maintenance.ACTUAL_DEV_SOURCE_URL, sourceRole),
    maintenanceUrl: actualDevConnectionUrl(
      maintenance.POSTGRES_MIGRATION_URL,
      binding.maintenanceRole
    ),
  };
}

async function connect(connectionString: string, ca: string, role: string) {
  const client = new Client({
    connectionString,
    ssl: { ca, rejectUnauthorized: true },
    connectionTimeoutMillis: 8_000,
    query_timeout: 15_000,
    application_name: "feline_sdk_actual_dev_restore",
  });
  client.on("error", () => {});
  try {
    await client.connect();
    const {
      rows: [facts],
    } = await client.query(
      `
      SELECT current_database() AS database, session_user AS login, current_user AS role,
        (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) AS tls,
        (SELECT pg_get_userbyid(nspowner) FROM pg_namespace WHERE nspname=$1) AS schema_owner,
        r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls AS elevated,
        EXISTS(SELECT 1 FROM pg_auth_members WHERE member=r.oid) AS has_membership
      FROM pg_roles r WHERE rolname=current_user
    `,
      [binding.schema]
    );
    if (
      facts?.database !== binding.database ||
      facts.role !== role ||
      facts.login !== role ||
      facts.tls !== true ||
      facts.elevated !== false ||
      facts.has_membership !== false ||
      facts.schema_owner !== binding.maintenanceRole
    )
      throw new RebuildError("ACTUAL_DEV_DATABASE_IDENTITY_REJECTED");
    return client;
  } catch (error) {
    await client.end().catch(() => {});
    throw error;
  }
}

async function transaction<T>(client: Client, readOnly: boolean, run: () => Promise<T>) {
  await client.query(readOnly ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY" : "BEGIN");
  try {
    await client.query(`SET LOCAL search_path=pg_catalog; SET LOCAL lock_timeout='5s';
      SET LOCAL statement_timeout='10s'; SET LOCAL transaction_timeout='45s';
      SET LOCAL idle_in_transaction_session_timeout='15s'`);
    const result = await run();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  }
}

async function readSource(connectionString: string, ca: string) {
  const source = await connect(connectionString, ca, sourceRole);
  try {
    return await transaction(source, true, async () => {
      const data = await readSnapshot((sql, values) => source.query(sql, values));
      const {
        rows: [proof],
      } = await source.query(
        `
        SELECT EXISTS(SELECT 1 FROM public.users WHERE id=$1 AND role::text='ROOT') AS is_root
      `,
        [data.users[0].id]
      );
      if (proof?.is_root !== true) throw new RebuildError("ACTUAL_DEV_SOURCE_ROOT_REJECTED");
      return JSON.parse(canonicalJson(data)) as Dataset;
    });
  } finally {
    await source.end();
  }
}

async function assertPublicIsolation(client: Client) {
  const { rows } = await client.query(sourceWritesSql);
  const {
    rows: [schema],
  } = await client.query(`
    SELECT has_schema_privilege(current_user,'public','CREATE') AS can_create,
      EXISTS(SELECT 1 FROM pg_class s JOIN pg_namespace n ON n.oid=s.relnamespace
      WHERE n.nspname='public' AND s.relkind='S' AND
        has_sequence_privilege(current_user,s.oid,'USAGE,UPDATE')) AS can_advance_sequence
  `);
  if (
    rows.some((row) => row.schema_name === "public") ||
    schema?.can_create !== false ||
    schema.can_advance_sequence !== false
  )
    throw new RebuildError("ACTUAL_DEV_SOURCE_ISOLATION_REJECTED");
}

async function readCandidate(client: Client, providerId: string, expectedSubjectDigest: string) {
  const { rows: users } = await client.query(
    `
    SELECT id,role::text,"authMode",password IS NULL AS no_password,email::text,"emailVerified",
      "profileEmailSnapshot"::text,"profileCompletedAt","profileEmailConfirmedAt",
      "businessCreatedAt","businessUpdatedAt"
    FROM ${target("users")} WHERE lower(btrim(email::text))=$1 FOR UPDATE
  `,
    [sourceEmail]
  );
  const user = users[0];
  if (users.length !== 1 || typeof user.id !== "string" || !isBootstrapUser(user, "USER"))
    throw new RebuildError("ACTUAL_DEV_BOOTSTRAP_USER_NOT_ELIGIBLE");
  const { rows: accounts } = await client.query(
    `
    SELECT encode(sha256(convert_to("accountId",'UTF8')),'hex') AS subject_digest
    FROM ${target("auth_accounts")}
    WHERE "userId"=$1 AND "providerId"=$2 AND btrim("accountId")<>'' FOR SHARE
  `,
    [user.id, providerId]
  );
  if (accounts.length !== 1 || accounts[0].subject_digest !== expectedSubjectDigest)
    throw new RebuildError("ACTUAL_DEV_CENTER_IDENTITY_MISMATCH");
  const { rowCount } = await client.query(
    `
    SELECT 1 FROM ${target("sessions")} WHERE "userId"=$1 AND "expiresAt">clock_timestamp()
    ORDER BY "expiresAt" DESC LIMIT 1 FOR SHARE
  `,
    [user.id]
  );
  if (rowCount !== 1) throw new RebuildError("ACTUAL_DEV_ACTIVE_SESSION_REQUIRED");
  return user.id;
}

async function copyBusinessRows(client: Client, data: Dataset) {
  for (const table of insertOrder) {
    if (!data[table].length) continue;
    const relation = target(table);
    const columns = tables[table].map(identifier).join(",");
    const inserted = await client.query(
      `
      INSERT INTO ${relation} (${columns})
      SELECT ${columns} FROM jsonb_populate_recordset(NULL::${relation},$1::jsonb)
    `,
      [canonicalJson(data[table])]
    );
    if (inserted.rowCount !== data[table].length)
      throw new RebuildError("ACTUAL_DEV_COPY_COUNT_MISMATCH");
  }
}

async function readCopiedRows(client: Client, userId: string): Promise<Dataset> {
  const data = emptyDataset();
  data.users = (
    await client.query(
      `
    SELECT id,lower(btrim(email::text)) AS email,username,avatar,phone::text,work,
      "businessCreatedAt" AS "createdAt","businessUpdatedAt" AS "updateAt"
    FROM ${target("users")} WHERE id=$1
  `,
      [userId]
    )
  ).rows;
  for (const table of insertOrder) {
    const columns = tables[table].map(identifier).join(",");
    data[table] = (await client.query(`SELECT ${columns} FROM ${target(table)}`)).rows;
  }
  assertClosure(data, userId);
  assertCombinations(data);
  return data;
}

export function actualDevSequenceRestart(
  last: number,
  called: boolean,
  maximum: number,
  limit: number
) {
  const next = Math.max(last + Number(called), maximum + 1);
  if (
    ![last, maximum, limit, next].every(Number.isSafeInteger) ||
    last < 1 ||
    maximum < 0 ||
    next > limit
  )
    throw new RebuildError("ACTUAL_DEV_SEQUENCE_VALUE_REJECTED");
  return next;
}

async function advanceSequences(
  client: Client,
  minima: Record<(typeof serialTables)[number], number>
) {
  for (const table of serialTables) {
    const {
      rows: [sequence],
    } = await client.query(
      `
      SELECT c.relname,n.nspname,s.seqincrement::text,s.seqmax::text,s.seqcycle
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_sequence s ON s.seqrelid=c.oid
      WHERE c.oid=pg_get_serial_sequence($1,'id')::regclass
    `,
      [target(table)]
    );
    if (
      sequence?.nspname !== binding.schema ||
      sequence.seqincrement !== "1" ||
      sequence.seqcycle !== false
    )
      throw new RebuildError("ACTUAL_DEV_SEQUENCE_BINDING_REJECTED");
    const relation = target(sequence.relname);
    const {
      rows: [current],
    } = await client.query(`SELECT last_value::text,is_called FROM ${relation}`);
    if (typeof current?.is_called !== "boolean")
      throw new RebuildError("ACTUAL_DEV_SEQUENCE_VALUE_REJECTED");
    const next = actualDevSequenceRestart(
      Number(current.last_value),
      current.is_called,
      minima[table],
      Number(sequence.seqmax)
    );
    // RESTART is transactional. A failed activation rolls back both rows and the sequence change.
    await client.query(`ALTER SEQUENCE ${relation} RESTART WITH ${next}`);
    const {
      rows: [verified],
    } = await client.query(`SELECT last_value::text,is_called FROM ${relation}`);
    if (Number(verified?.last_value) !== next || verified.is_called !== false)
      throw new RebuildError("ACTUAL_DEV_SEQUENCE_VERIFICATION_FAILED");
  }
}

function isEvidenceBound(state: DataRow, expectedSubjectDigest: string) {
  return (
    state.phase === "ready_local" &&
    state.rootIssuer === binding.issuer &&
    state.rootSubjectDigest === expectedSubjectDigest &&
    typeof state.rootUserId === "string" &&
    state.activatedAt instanceof Date &&
    state.activationEvidenceRef === actualDevelopmentActivationEvidence &&
    digestSchema.safeParse(state.bootstrapPlanDigest).success &&
    state.activationEvidenceSha256 === state.bootstrapPlanDigest
  );
}

export async function restoreActualDevelopmentBusiness() {
  const config = await configuration();
  const source = await readSource(config.sourceUrl, config.ca);
  const client = await connect(config.maintenanceUrl, config.ca, binding.maintenanceRole);
  try {
    return await transaction(client, false, async () => {
      await assertPublicIsolation(client);
      const {
        rows: [state],
      } = await client.query(`
        SELECT phase,revision,"targetGeneration","rootUserId","rootIssuer","rootSubjectDigest",
          "bootstrapPlanDigest","restoreRunId","activationPlanDigest","activationEvidenceRef",
          "activationEvidenceSha256","rootInitializedAt","activatedAt"
        FROM ${target("AuthInstallState")} WHERE id='primary' FOR UPDATE
      `);
      if (
        !state ||
        !uuidSchema.safeParse(state.targetGeneration).success ||
        state.restoreRunId !== null ||
        state.activationPlanDigest !== null
      )
        throw new RebuildError("ACTUAL_DEV_INSTALLATION_REJECTED");
      if (isEvidenceBound(state, config.expectedSubjectDigest)) {
        const { rowCount } = await client.query(
          `SELECT 1 FROM ${target("users")} WHERE id=$1 AND role='ROOT'`,
          [state.rootUserId]
        );
        if (rowCount !== 1) throw new RebuildError("ACTUAL_DEV_INSTALLATION_REJECTED");
        return { code: "ALREADY_READY", phase: state.phase, revision: state.revision };
      }
      if (
        state.phase !== "awaiting_root" ||
        state.revision !== 0 ||
        [
          "rootUserId",
          "rootIssuer",
          "rootSubjectDigest",
          "bootstrapPlanDigest",
          "rootInitializedAt",
          "activatedAt",
          "activationEvidenceRef",
          "activationEvidenceSha256",
        ].some((key) => state[key] !== null)
      )
        throw new RebuildError("ACTUAL_DEV_INSTALLATION_REJECTED");

      // The app locks the installation before onboarding. Holding it here excludes concurrent
      // profile changes. The target table locks protect the verified empty business set.
      await client.query(
        `LOCK TABLE ${[...emptyTables].sort().map(target).join(",")} IN SHARE ROW EXCLUSIVE MODE`
      );
      const { rowCount: otherRoot } = await client.query(
        `SELECT 1 FROM ${target("users")} WHERE role='ROOT' LIMIT 1`
      );
      if (otherRoot) throw new RebuildError("ACTUAL_DEV_ROOT_ALREADY_EXISTS");
      for (const table of emptyTables) {
        const { rowCount } = await client.query(`SELECT 1 FROM ${target(table)} LIMIT 1`);
        if (rowCount) throw new RebuildError("ACTUAL_DEV_TARGET_NOT_EMPTY");
      }
      const userId = await readCandidate(client, config.providerId, config.expectedSubjectDigest);
      const restored = transformRestore(source, userId);
      await copyBusinessRows(client, restored.data);
      const profile = restored.data.users[0];
      const profileValues = [
        profile.username,
        profile.avatar,
        profile.phone,
        profile.work,
        profile.createdAt,
        profile.updateAt,
      ];
      const updated = await client.query(
        `
        UPDATE ${target("users")} SET ${userColumns.map((column, i) => `${identifier(column)}=$${i + 2}`).join(",")}
        WHERE id=$1 AND role='USER'
      `,
        [userId, ...profileValues]
      );
      if (updated.rowCount !== 1) throw new RebuildError("ACTUAL_DEV_PROFILE_UPDATE_FAILED");
      const checked = dataSummary(await readCopiedRows(client, userId));
      if (
        canonicalJson(checked.rowCounts) !== canonicalJson(restored.rowCounts) ||
        checked.contentDigest !== restored.contentDigest
      )
        throw new RebuildError("ACTUAL_DEV_CONTENT_MISMATCH");
      await advanceSequences(client, restored.sequenceMinimums);

      const promoted = await client.query(
        `UPDATE ${target("users")} SET role='ROOT' WHERE id=$1 AND role='USER'`,
        [userId]
      );
      if (promoted.rowCount !== 1) throw new RebuildError("ACTUAL_DEV_ROOT_UPDATE_FAILED");
      const digest = sha256(
        canonicalJson({
          kind: actualDevelopmentActivationEvidence,
          targetGeneration: state.targetGeneration,
          issuer: binding.issuer,
          platformOrigin: binding.origin,
          providerId: config.providerId,
          subjectDigest: config.expectedSubjectDigest,
          sourceContentDigest: dataSummary(source).contentDigest,
          restoredContentDigest: checked.contentDigest,
          targetUserId: userId,
        })
      );
      const activation = await client.query<{ revision: number }>(
        `
        UPDATE ${target("AuthInstallState")}
        SET phase='ready_local',revision=revision+1,"rootUserId"=$1,"rootIssuer"=$2,
          "rootSubjectDigest"=$3,"rootInitializedAt"=statement_timestamp(),
          "operatorLabel"='actual-dev-restore',"bootstrapPlanDigest"=$4,
          "activationEvidenceRef"=$5,"activationEvidenceSha256"=$4,"activatedAt"=statement_timestamp()
        WHERE id='primary' AND phase='awaiting_root' AND revision=0 RETURNING revision
      `,
        [
          userId,
          binding.issuer,
          config.expectedSubjectDigest,
          digest,
          actualDevelopmentActivationEvidence,
        ]
      );
      if (activation.rowCount !== 1) throw new RebuildError("ACTUAL_DEV_INSTALLATION_CHANGED");
      return {
        code: "RESTORED",
        phase: "ready_local",
        revision: activation.rows[0].revision,
        rowCounts: checked.rowCounts,
        adjustedBlogCounters: restored.counterChanges.length,
        contentDigest: checked.contentDigest,
      };
    });
  } finally {
    await client.end();
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  Promise.resolve()
    .then(() => {
      if (process.argv.length !== 2)
        throw new RebuildError("ACTUAL_DEV_RESTORE_ARGUMENTS_REJECTED");
      return restoreActualDevelopmentBusiness();
    })
    .then((result) => console.log(JSON.stringify(result)))
    .catch((error: unknown) => {
      const sqlState =
        error &&
        typeof error === "object" &&
        "code" in error &&
        typeof error.code === "string" &&
        /^[0-9A-Z]{5}$/.test(error.code)
          ? error.code
          : undefined;
      console.error(
        JSON.stringify({
          code: error instanceof RebuildError ? error.code : "ACTUAL_DEV_RESTORE_FAILED",
          sqlState,
        })
      );
      process.exitCode = 1;
    });
}
