-- Migration: patient merge support (cycle 10, completes cycle-8 duplicate detection)
--
-- Adds patients.merged_into_patient_id: a SELF-referencing FK on the patients table.
-- When a duplicate (source) record is merged into the correct record (target), the
-- source is NOT deleted (history/audit preservation). Instead every child row is
-- re-pointed from source -> target by the merge service, and the source row is marked
-- retired via merged_into_patient_id -> target.id. Read paths (duplicate detection)
-- exclude merged sources so they are never suggested again.
--
-- DESIGN NOTES:
--   * Nullable self-FK, ON DELETE SET NULL: if the survivor (target) is ever deleted,
--     the pointer is cleared and the source becomes an ordinary record again instead
--     of being cascade-deleted (the source still holds its own history rows).
--   * No RLS changes here: the patients table already has ENABLE + FORCE + the
--     standard tenant_isolation policy from migration 20261221200000_enforce_rls_tenant_isolation.
--   * Ids are TEXT, matching the whole schema.
--
-- IDEMPOTENT (ADD COLUMN IF NOT EXISTS / pg_constraint-guarded DO block). Safe to re-run.

ALTER TABLE "patients" ADD COLUMN IF NOT EXISTS "merged_into_patient_id" TEXT;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'patients_merged_into_patient_id_fkey') THEN
  ALTER TABLE "patients" ADD CONSTRAINT "patients_merged_into_patient_id_fkey"
  FOREIGN KEY ("merged_into_patient_id") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE; END IF; END $$;
