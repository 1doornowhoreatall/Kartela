-- Migration: medication dispensing / pharmacy workflow (cycle 9)
-- Completes the medication module: catalog (20261221700000) -> history (cycle 8, read-only)
-- -> dispensing (this migration). One row of "medication_administrations" = one dispensing
-- event: which patient received which drug, optionally tied to the prescription it fulfills
-- (and the specific prescription item), who dispensed it, when, and how much.
--
-- DESIGN NOTES:
--   * medication_name is DENORMALIZED on purpose — the dispensed drug is recorded as
--     dispensed, independent of later catalog edits (same convention as
--     prescription_items.medication_name, which stays authoritative even when a
--     catalog medication_id is linked).
--   * status is a String (low-churn status field convention in this schema):
--     DISPENSED / PARTIALLY_DISPENSED / COMPLETED, default DISPENSED.
--   * Nullable FKs with ON DELETE SET NULL: a dispensing need not reference a
--     prescription, and deleting a prescription / prescription item / dispenser user
--     must NOT erase the dispensing history. Tenant + patient CASCADE with the
--     standard <table>_tenant_id_fkey / <table>_patient_id_fkey naming convention.
--   * RLS: ENABLE + FORCE + the standard tenant_isolation policy (same shape as
--     every other tenant table, e.g. 20261221700000 "medications").
--
-- All ids are TEXT. IDEMPOTENT (CREATE TABLE IF NOT EXISTS / pg_constraint-guarded DO
-- blocks / CREATE INDEX IF NOT EXISTS / DROP POLICY IF EXISTS). Safe to re-run.

CREATE TABLE IF NOT EXISTS "medication_administrations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "prescription_id" TEXT,
    "prescription_item_id" TEXT,
    "medication_name" TEXT NOT NULL,
    "quantity_dispensed" INTEGER,
    "dosage_form" TEXT,
    "dispensed_by" TEXT,
    "dispensed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'DISPENSED',
    "notes" TEXT,

    CONSTRAINT "medication_administrations_pkey" PRIMARY KEY ("id")
);

-- Foreign keys (pg_constraint-guarded, idempotent) ------------------------------------
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medication_administrations_tenant_id_fkey') THEN
  ALTER TABLE "medication_administrations" ADD CONSTRAINT "medication_administrations_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medication_administrations_patient_id_fkey') THEN
  ALTER TABLE "medication_administrations" ADD CONSTRAINT "medication_administrations_patient_id_fkey"
  FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE; END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medication_administrations_prescription_id_fkey') THEN
  ALTER TABLE "medication_administrations" ADD CONSTRAINT "medication_administrations_prescription_id_fkey"
  FOREIGN KEY ("prescription_id") REFERENCES "prescriptions"("id") ON DELETE SET NULL ON UPDATE CASCADE; END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medication_administrations_prescription_item_id_fkey') THEN
  ALTER TABLE "medication_administrations" ADD CONSTRAINT "medication_administrations_prescription_item_id_fkey"
  FOREIGN KEY ("prescription_item_id") REFERENCES "prescription_items"("id") ON DELETE SET NULL ON UPDATE CASCADE; END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medication_administrations_dispensed_by_fkey') THEN
  ALTER TABLE "medication_administrations" ADD CONSTRAINT "medication_administrations_dispensed_by_fkey"
  FOREIGN KEY ("dispensed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE; END IF; END $$;

-- Indexes (match the model's @@index([tenant_id]) and @@index([patient_id])) ----------
CREATE INDEX IF NOT EXISTS "medication_administrations_tenant_id_idx" ON "medication_administrations"("tenant_id");
CREATE INDEX IF NOT EXISTS "medication_administrations_patient_id_idx" ON "medication_administrations"("patient_id");

-- RLS (same shape as every other tenant table) -----------------------------------------
ALTER TABLE "medication_administrations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "medication_administrations" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "medication_administrations";
CREATE POLICY tenant_isolation ON "medication_administrations"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );
