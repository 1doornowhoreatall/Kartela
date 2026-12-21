-- Migration: SOAP note sign/finalize lifecycle + amendments
-- Phase 0 P0 remediation (audit-reports/phase0-2026-12/):
--   * SOAP notes were silently editable forever; diagnoses were destroyed by
--     delete-and-recreate on every edit, and no amendment mechanism existed.
--   * Mirrors the Prescription DRAFT -> FINALIZED + signature + audit pattern.
--
-- ADDITIVE ONLY and idempotent (IF NOT EXISTS / guarded DO blocks), safe to re-run:
--   1. soap_notes lifecycle columns (status/signed_by/signed_at/amendment_reason/superseded_by)
--   2. soap_note_amendments table (TEXT ids per schema conventions, tenant FK, indexes)
--   3. RLS tenant_isolation policy on soap_note_amendments (matches 20261221200000)
--   4. Trigger blocking UPDATE/DELETE on soap_notes rows WHERE status = 'SIGNED'
--      (maintenance escape hatch: current_setting('app.bypass_rls', true) = 'true',
--      set transaction-locally by PrismaService.runWithoutRls()).

-- 1) soap_notes lifecycle columns
ALTER TABLE "soap_notes" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "soap_notes" ADD COLUMN IF NOT EXISTS "signed_by" TEXT;
ALTER TABLE "soap_notes" ADD COLUMN IF NOT EXISTS "signed_at" TIMESTAMP(3);
ALTER TABLE "soap_notes" ADD COLUMN IF NOT EXISTS "amendment_reason" TEXT;
ALTER TABLE "soap_notes" ADD COLUMN IF NOT EXISTS "superseded_by" TEXT;

-- 2) soap_note_amendments (append-only amendment records)
CREATE TABLE IF NOT EXISTS "soap_note_amendments" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "soap_note_id" TEXT NOT NULL,
    "amended_by" TEXT NOT NULL,
    "amendment_reason" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "soap_note_amendments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "soap_note_amendments_tenant_id_idx" ON "soap_note_amendments"("tenant_id");
CREATE INDEX IF NOT EXISTS "soap_note_amendments_soap_note_id_idx" ON "soap_note_amendments"("soap_note_id");

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'soap_note_amendments_tenant_id_fkey') THEN
        ALTER TABLE "soap_note_amendments" ADD CONSTRAINT "soap_note_amendments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'soap_note_amendments_soap_note_id_fkey') THEN
        ALTER TABLE "soap_note_amendments" ADD CONSTRAINT "soap_note_amendments_soap_note_id_fkey" FOREIGN KEY ("soap_note_id") REFERENCES "soap_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END
$$;

-- 3) RLS on the new table (same policy shape as 20261221200000_enforce_rls_tenant_isolation)
ALTER TABLE "soap_note_amendments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "soap_note_amendments" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "soap_note_amendments";
CREATE POLICY tenant_isolation ON "soap_note_amendments"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- 4) Immutability trigger: signed SOAP notes can never be UPDATEd or DELETEd.
--    Sign-off itself (DRAFT -> SIGNED) passes because OLD.status is still 'DRAFT'.
--    Maintenance escape hatch mirrors the RLS policies: app.bypass_rls = 'true'.
CREATE OR REPLACE FUNCTION "prevent_signed_soap_note_modification"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF current_setting('app.bypass_rls', true) = 'true' THEN
        RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
    END IF;

    IF OLD.status = 'SIGNED' THEN
        RAISE EXCEPTION 'SOAP note % is SIGNED and cannot be modified or deleted. File an amendment (POST /emr/soap/%/amendments) instead.', OLD.id, OLD.id;
    END IF;

    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

DROP TRIGGER IF EXISTS "prevent_signed_soap_note_modification" ON "soap_notes";
CREATE TRIGGER "prevent_signed_soap_note_modification"
    BEFORE UPDATE OR DELETE ON "soap_notes"
    FOR EACH ROW
    EXECUTE FUNCTION "prevent_signed_soap_note_modification"();
