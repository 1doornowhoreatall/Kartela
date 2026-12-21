-- Migration: SOAP note <-> clinical template linkage (cycle 16)
--
-- Adds three nullable columns to soap_notes so an encounter can record which
-- versioned ClinicalTemplate it was created/edited from and the clinician's
-- filled-in answers (template engine shipped in cycle 15):
--   * template_id      TEXT    -- id of the clinical_templates row (tenant-scoped)
--   * template_version INTEGER -- ClinicalTemplate.version at create/edit time, so
--                                historical notes stay resolvable after the template
--                                is version-bumped or soft-deactivated
--   * template_data    JSONB   -- { [sectionKey]: string | number | boolean }
--
-- DESIGN NOTES:
--   * PLAIN nullable columns, deliberately NO foreign key to clinical_templates:
--     templates are only ever SOFT-deactivated (is_active = false), never
--     hard-deleted, and the API validates that template_id exists in the tenant on
--     every write (404 otherwise). A plain column also guarantees a future hard
--     delete of a template row can never erase or break the historical pointer on
--     a clinical note (the snapshot survives for audit/forensics).
--   * No RLS changes: soap_notes already has ENABLE + FORCE + the tenant_isolation
--     policy from migration 20261221200000_enforce_rls_tenant_isolation; new
--     columns inherit the table's existing policies automatically.
--   * The prevent_signed_soap_note_modification trigger (20261221300000) blocks
--     UPDATE/DELETE on SIGNED rows regardless of column, so the template fields
--     are immutable after sign-off with no trigger changes needed.
--   * All ids are TEXT, matching the whole schema.
--
-- IDEMPOTENT (ADD COLUMN IF NOT EXISTS). Safe to re-run.

ALTER TABLE "soap_notes" ADD COLUMN IF NOT EXISTS "template_id" TEXT;
ALTER TABLE "soap_notes" ADD COLUMN IF NOT EXISTS "template_version" INTEGER;
ALTER TABLE "soap_notes" ADD COLUMN IF NOT EXISTS "template_data" JSONB;
