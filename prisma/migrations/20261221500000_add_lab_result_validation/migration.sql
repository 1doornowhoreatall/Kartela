-- Add authoritative validation/sign-off columns to lab_results (Phase 0 cycle 3).
-- A validated lab result is locked against edits until reopened; storing the lock in
-- dedicated columns (rather than deriving it from audit_log) means the lock cannot be
-- lost if an audit write fails. Idempotent.

ALTER TABLE "lab_results" ADD COLUMN IF NOT EXISTS "validated_at" TIMESTAMP(3);
ALTER TABLE "lab_results" ADD COLUMN IF NOT EXISTS "validated_by" TEXT;

CREATE INDEX IF NOT EXISTS "lab_results_validated_at_idx" ON "lab_results"("validated_at");
