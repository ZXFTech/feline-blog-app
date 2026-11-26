-- Applied by auth:sdk:online:initialize in the same transaction as the local ROOT promotion.
DO $guard$
BEGIN
  IF current_database() <> 'feline_blog_sdk_online_dev'
    OR session_user <> 'blog_sdk_online_migrator' OR current_user <> session_user THEN
    RAISE EXCEPTION 'ONLINE_LOCAL_SCHEMA_TARGET_REJECTED';
  END IF;
END;
$guard$;

ALTER TABLE public."AuthInstallState"
  DROP CONSTRAINT "AuthInstallState_phase_check",
  ADD CONSTRAINT "AuthInstallState_phase_check"
    CHECK (phase IN ('awaiting_root','awaiting_restore','ready','ready_local')),
  ADD CONSTRAINT "AuthInstallState_local_activation_check" CHECK (
    phase <> 'ready_local' OR (
      "restoreRunId" IS NULL AND "activationPlanDigest" IS NULL AND
      "activatedAt" IS NOT NULL AND "activationEvidenceRef" IS NOT NULL AND
      "activationEvidenceRef" = 'local-online-initialization/v1' AND
      "activationEvidenceSha256" IS NOT NULL AND
      "activationEvidenceSha256" = "bootstrapPlanDigest"
    )
  );
