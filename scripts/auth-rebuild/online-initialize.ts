import { readFile } from "node:fs/promises";
import { isBootstrapUser } from "../../src/lib/auth/sdk/bootstrap-policy";
import { localActivationEvidence } from "../../src/lib/auth/sdk/online-local";
import { canonicalJson, sha256 } from "./contracts";
import { readOnlineInputs } from "./online-configuration";
import { openOnlineMaintenanceConnection } from "./online-postgres";
import { selectOnlineConfiguration } from "./online-target";

export async function initializeOnlineBusiness(userId: string) {
  if (!userId || userId.length > 191 || userId.trim() !== userId)
    throw Error("ONLINE_LOCAL_USER_ID_REQUIRED");
  const { profiles, values } = await readOnlineInputs();
  const config = selectOnlineConfiguration(profiles, values);
  const { issuer, platformOrigin } = config.manifest;
  const { providerId } = config.publicConfig;
  const installationSql = await readFile(
    new URL("../../prisma/postgres/local/online-initialization.sql", import.meta.url),
    "utf8"
  );
  const client = await openOnlineMaintenanceConnection();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='8s'");
    // Lock before reading the installation row. The first run also changes its phase constraint.
    await client.query('LOCK TABLE public."AuthInstallState" IN ACCESS EXCLUSIVE MODE');
    const {
      rows: [state],
    } = await client.query(`
      SELECT phase,revision,"targetGeneration","rootUserId","rootIssuer","restoreRunId",
        "bootstrapPlanDigest","activationPlanDigest","activationEvidenceRef","activationEvidenceSha256",
        "activatedAt"
      FROM public."AuthInstallState" WHERE id='primary'
    `);
    if (
      !state ||
      typeof state.targetGeneration !== "string" ||
      state.restoreRunId !== null ||
      state.activationPlanDigest !== null
    )
      throw Error("ONLINE_LOCAL_INSTALLATION_REJECTED");

    const {
      rows: [user],
    } = await client.query(
      `
      SELECT role::text,"authMode",password IS NULL AS no_password,email::text,"emailVerified",
        "profileEmailSnapshot"::text,"profileCompletedAt","profileEmailConfirmedAt",
        "businessCreatedAt","businessUpdatedAt"
      FROM public.users WHERE id=$1 FOR UPDATE
    `,
      [userId]
    );
    if (
      state.phase === "ready_local" &&
      state.rootUserId === userId &&
      state.rootIssuer === issuer &&
      state.activatedAt &&
      state.activationEvidenceRef === localActivationEvidence &&
      state.activationEvidenceSha256 === state.bootstrapPlanDigest &&
      user?.role === "ROOT"
    ) {
      await client.query("COMMIT");
      return { code: "ALREADY_READY", phase: "ready_local", revision: state.revision };
    }
    if (
      state.phase !== "awaiting_root" ||
      state.revision !== 0 ||
      state.rootUserId !== null ||
      state.bootstrapPlanDigest !== null ||
      state.activationEvidenceRef !== null ||
      state.activationEvidenceSha256 !== null ||
      state.activatedAt !== null
    )
      throw Error("ONLINE_LOCAL_INSTALLATION_REJECTED");
    if (!user || !isBootstrapUser(user, "USER"))
      throw Error("ONLINE_LOCAL_BOOTSTRAP_USER_NOT_ELIGIBLE");

    const { rowCount: existingRoots } = await client.query(
      "SELECT 1 FROM public.users WHERE role='ROOT' LIMIT 1"
    );
    if (existingRoots) throw Error("ONLINE_LOCAL_ROOT_ALREADY_EXISTS");
    const { rows: accounts } = await client.query<{ accountId: string }>(
      'SELECT "accountId" FROM public.auth_accounts WHERE "userId"=$1 AND "providerId"=$2 FOR SHARE',
      [userId, providerId]
    );
    const { rowCount: liveSession } = await client.query(
      'SELECT 1 FROM public.sessions WHERE "userId"=$1 AND "expiresAt">clock_timestamp() LIMIT 1 FOR SHARE',
      [userId]
    );
    if (accounts.length !== 1 || !accounts[0].accountId.trim() || !liveSession)
      throw Error("ONLINE_LOCAL_ACTIVE_IDENTITY_REQUIRED");

    const subjectDigest = sha256(accounts[0].accountId);
    const digest = sha256(
      canonicalJson({
        kind: localActivationEvidence,
        targetGeneration: state.targetGeneration,
        issuer,
        platformOrigin,
        providerId,
        userId,
        subjectDigest,
      })
    );
    await client.query(installationSql);
    const promotion = await client.query(
      "UPDATE public.users SET role='ROOT' WHERE id=$1 AND role='USER'",
      [userId]
    );
    if (promotion.rowCount !== 1) throw Error("ONLINE_LOCAL_ROOT_UPDATE_FAILED");
    const activation = await client.query<{ revision: number }>(
      `
      UPDATE public."AuthInstallState"
      SET phase='ready_local', revision=revision+1, "rootUserId"=$1, "rootIssuer"=$2,
          "rootSubjectDigest"=$3, "rootInitializedAt"=statement_timestamp(),
          "operatorLabel"='local-online-initialize', "bootstrapPlanDigest"=$4,
          "activationEvidenceRef"=$5, "activationEvidenceSha256"=$4,
          "activatedAt"=statement_timestamp()
      WHERE id='primary' AND phase='awaiting_root' AND revision=0
      RETURNING revision
    `,
      [userId, issuer, subjectDigest, digest, localActivationEvidence]
    );
    if (activation.rowCount !== 1) throw Error("ONLINE_LOCAL_INSTALLATION_CHANGED");
    await client.query("COMMIT");
    return { code: "INITIALIZED", phase: "ready_local", revision: activation.rows[0].revision };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}
