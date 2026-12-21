-- Migration: tenant-scoped medication catalog + prescription item link + prescription_audits tenant FK
-- Phase 0 audit gap: there was NO medication catalog and no structured medication workflow;
-- prescriptions carried free-text medication names only.
--
-- DESIGN DECISION (documented, per lead): the catalog is TENANT-SCOPED — each organization
-- maintains its own formulary. NO national drug database is fabricated or seeded; the catalog
-- starts empty and clinics add their own entries.
--
-- Contents:
--   1. new table "medications" (tenant-scoped catalog, TEXT ids, unique name per tenant);
--   2. "prescription_items"."medication_id" — optional FK -> "medications"("id")
--      ON DELETE SET NULL: a prescription line may reference a catalog entry while the
--      free-text fields stay authoritative for non-catalog items;
--   3. "prescription_audits"."tenant_id" -> "tenants"("id") FK — the table carried
--      tenant_id but no tenant FK (convention: <table>_tenant_id_fkey, CASCADE/CASCADE);
--   4. ENABLE + FORCE RLS and the standard tenant_isolation policy on "medications".
--
-- All ids are TEXT. IDEMPOTENT (CREATE TABLE IF NOT EXISTS / ADD COLUMN IF NOT EXISTS /
-- CREATE INDEX IF NOT EXISTS / pg_constraint-guarded DO blocks / DROP POLICY IF EXISTS).
-- Safe to re-run.

-- 1. Medication catalog table ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS "medications" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "generic_name" TEXT,
    "brand_name" TEXT,
    "form" TEXT,
    "strength" TEXT,
    "unit" TEXT,
    "default_dosage" TEXT,
    "default_frequency" TEXT,
    "default_duration_days" INTEGER,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,

    CONSTRAINT "medications_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medications_tenant_id_fkey') THEN
  ALTER TABLE "medications" ADD CONSTRAINT "medications_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; END IF; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "medications_tenant_id_name_key" ON "medications"("tenant_id", "name");
CREATE INDEX IF NOT EXISTS "medications_tenant_id_idx" ON "medications"("tenant_id");

-- 2. prescription_items.medication_id -> medications -----------------------------------
ALTER TABLE "prescription_items" ADD COLUMN IF NOT EXISTS "medication_id" TEXT;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'prescription_items_medication_id_fkey') THEN
  ALTER TABLE "prescription_items" ADD CONSTRAINT "prescription_items_medication_id_fkey"
  FOREIGN KEY ("medication_id") REFERENCES "medications"("id") ON DELETE SET NULL ON UPDATE CASCADE; END IF; END $$;

-- 3. prescription_audits tenant FK (column already exists since 20261221000000; ADD COLUMN
-- IF NOT EXISTS kept only for idempotent re-run safety) ---------------------------------
ALTER TABLE "prescription_audits" ADD COLUMN IF NOT EXISTS "tenant_id" TEXT;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'prescription_audits_tenant_id_fkey') THEN
  ALTER TABLE "prescription_audits" ADD CONSTRAINT "prescription_audits_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; END IF; END $$;

-- 4. RLS on medications (same shape as every other tenant table) ------------------------
ALTER TABLE "medications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "medications" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "medications";
CREATE POLICY tenant_isolation ON "medications"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );
