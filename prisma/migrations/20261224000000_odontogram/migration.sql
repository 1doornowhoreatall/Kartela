-- Migration: dentistry odontogram (tooth chart) — master-spec cycle 4:
-- first specialty template. One row per (tenant, patient, tooth) = the CURRENT
-- chart state; the API upserts it (PUT /emr/odontogram/:patientId/:toothNumber).
--
-- DESIGN NOTES:
--   * CURRENT-CHART model: @@unique([tenant_id, patient_id, tooth_number]) keeps
--     exactly one row per tooth, so the chart always reflects the latest known
--     state. No append-only history this cycle (if ever needed, add a separate
--     history table then — do not drop this unique).
--   * Notation: FDI two-digit (Albania uses FDI). Permanent dentition 11-18,
--     21-28, 31-38, 41-48; primary dentition 51-55, 61-65, 71-75, 81-85.
--     Validity is enforced by odontogram_entries_fdi_tooth_number_check and
--     validated in the API layer (400 on an invalid tooth_number). A CHECK
--     constraint is not representable in the Prisma data model, but it does NOT
--     cause migrate-diff drift (introspection ignores constraints it cannot map —
--     the same reason this schema's RLS policies and triggers do not drift).
--   * condition is a String (low-churn status field convention in this schema):
--     HEALTHY / CARIES / FILLED / ROOT_CANAL / CROWN / MISSING / EXTRACTED /
--     IMPLANT. procedure (optional): FILLING / EXTRACTION / ROOT_CANAL / CROWN /
--     IMPLANT.
--   * recorded_by is a nullable FK with ON DELETE SET NULL — deleting a user
--     must NOT erase the chart. tenant + patient CASCADE, matching the
--     medication_administrations convention.
--   * RLS: ENABLE + FORCE + the standard tenant_isolation policy (same shape as
--     every other tenant table, e.g. 20261222000000 "medication_administrations").
--
-- All ids are TEXT. IDEMPOTENT (CREATE TABLE IF NOT EXISTS / pg_constraint-guarded
-- DO blocks / CREATE INDEX IF NOT EXISTS / DROP POLICY IF EXISTS). Safe to re-run.

CREATE TABLE IF NOT EXISTS "odontogram_entries" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "tooth_number" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "procedure" TEXT,
    "notes" TEXT,
    "recorded_by" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "odontogram_entries_pkey" PRIMARY KEY ("id")
);

-- FDI tooth validity: permanent quadrants 1-4 use positions 1-8; primary
-- quadrants 5-8 use positions 1-5. Anything else (e.g. '19', '56', '00') is rejected.
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'odontogram_entries_fdi_tooth_number_check') THEN
  ALTER TABLE "odontogram_entries" ADD CONSTRAINT "odontogram_entries_fdi_tooth_number_check"
  CHECK ("tooth_number" ~ '^[1-4][1-8]$' OR "tooth_number" ~ '^[5-8][1-5]$'); END IF; END $$;

-- Current-chart uniqueness: one row per tenant + patient + tooth.
-- Name matches Prisma's default for @@unique([tenant_id, patient_id, tooth_number]).
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'odontogram_entries_tenant_id_patient_id_tooth_number_key') THEN
  ALTER TABLE "odontogram_entries" ADD CONSTRAINT "odontogram_entries_tenant_id_patient_id_tooth_number_key"
  UNIQUE ("tenant_id", "patient_id", "tooth_number"); END IF; END $$;

-- Foreign keys (pg_constraint-guarded, idempotent) ------------------------------------
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'odontogram_entries_tenant_id_fkey') THEN
  ALTER TABLE "odontogram_entries" ADD CONSTRAINT "odontogram_entries_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'odontogram_entries_patient_id_fkey') THEN
  ALTER TABLE "odontogram_entries" ADD CONSTRAINT "odontogram_entries_patient_id_fkey"
  FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE; END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'odontogram_entries_recorded_by_fkey') THEN
  ALTER TABLE "odontogram_entries" ADD CONSTRAINT "odontogram_entries_recorded_by_fkey"
  FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE; END IF; END $$;

-- Indexes (match the model's @@index([tenant_id]) and @@index([patient_id])) ----------
CREATE INDEX IF NOT EXISTS "odontogram_entries_tenant_id_idx" ON "odontogram_entries"("tenant_id");
CREATE INDEX IF NOT EXISTS "odontogram_entries_patient_id_idx" ON "odontogram_entries"("patient_id");

-- RLS (same shape as every other tenant table) -----------------------------------------
ALTER TABLE "odontogram_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "odontogram_entries" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "odontogram_entries";
CREATE POLICY tenant_isolation ON "odontogram_entries"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );
