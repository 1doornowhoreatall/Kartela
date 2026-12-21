-- Migration: append-only odontogram history (Phase 0 cycle 14).
--
-- OdontogramHistory is the audit trail of the current-chart odontogram: every
-- upsert of an OdontogramEntry (PUT /emr/odontogram/:patientId/:toothNumber)
-- ALSO appends one row here capturing the new state of that tooth. NO unique
-- constraint — it is a log, so many rows per (tenant, patient, tooth) are
-- expected and correct. Deletion semantics mirror odontogram_entries: tenant +
-- patient CASCADE; changer (users) SET NULL (deleting a user must NOT erase the
-- change history).
--
-- All ids are TEXT. IDEMPOTENT (CREATE TABLE IF NOT EXISTS / pg_constraint-guarded
-- DO blocks / CREATE INDEX IF NOT EXISTS / DROP POLICY IF EXISTS). Safe to re-run.

CREATE TABLE IF NOT EXISTS "odontogram_history" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "tooth_number" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "procedure" TEXT,
    "notes" TEXT,
    "changed_by" TEXT,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "odontogram_history_pkey" PRIMARY KEY ("id")
);

-- Foreign keys (pg_constraint-guarded, idempotent) ------------------------------------
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'odontogram_history_tenant_id_fkey') THEN
  ALTER TABLE "odontogram_history" ADD CONSTRAINT "odontogram_history_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'odontogram_history_patient_id_fkey') THEN
  ALTER TABLE "odontogram_history" ADD CONSTRAINT "odontogram_history_patient_id_fkey"
  FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE; END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'odontogram_history_changed_by_fkey') THEN
  ALTER TABLE "odontogram_history" ADD CONSTRAINT "odontogram_history_changed_by_fkey"
  FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE; END IF; END $$;

-- Indexes ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS "odontogram_history_tenant_id_idx" ON "odontogram_history"("tenant_id");
CREATE INDEX IF NOT EXISTS "odontogram_history_patient_id_idx" ON "odontogram_history"("patient_id");
CREATE INDEX IF NOT EXISTS "odontogram_history_patient_id_tooth_number_idx" ON "odontogram_history"("patient_id", "tooth_number");

-- RLS (same shape as every other tenant table) -----------------------------------------
ALTER TABLE "odontogram_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "odontogram_history" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "odontogram_history";
CREATE POLICY tenant_isolation ON "odontogram_history"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );
