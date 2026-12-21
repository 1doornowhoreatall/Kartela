-- Migration: SOAP amendment metadata made real (without weakening signed-record protection)
-- Phase 0 follow-up (audit-reports/phase0-2026-12/):
--   * soap_notes.amendment_reason and soap_notes.superseded_by were schema-reserved
--     but never written: the amendment flow (POST /emr/soap/:id/amendments) recorded
--     the SOAPNoteAmendment row but left the note itself un-stamped.
--   * The cycle-2 trigger prevent_signed_soap_note_modification blocked ALL UPDATEs
--     on SIGNED rows, so the metadata stamping could never happen within a tenant
--     transaction (no app.bypass_rls needed).
--
-- This migration REPLACES the trigger function so that, for a SIGNED note, an UPDATE
-- is allowed ONLY when it changes metadata columns (amendment_reason, superseded_by,
-- updated_at) and leaves every clinical column (subjective, objective, assessment,
-- plan), follow_up_date, the signature columns (signed_by, signed_at) and the status
-- untouched. Any clinical change or status change still RAISEs the original
-- exception; DELETE on SIGNED rows is still always refused; DRAFT notes remain
-- fully editable; the app.bypass_rls = 'true' maintenance escape hatch is unchanged.
--
-- Idempotent (DROP TRIGGER/FUNCTION IF EXISTS + CREATE OR REPLACE + guarded CREATE
-- TRIGGER), safe to re-run. Additive only: no schema changes, no data changes.

-- Drop the old trigger first so the function can be replaced safely.
DROP TRIGGER IF EXISTS "prevent_signed_soap_note_modification" ON "soap_notes";
DROP FUNCTION IF EXISTS "prevent_signed_soap_note_modification"();

CREATE OR REPLACE FUNCTION "prevent_signed_soap_note_modification"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Maintenance escape hatch (set transaction-locally by PrismaService.runWithoutRls()).
    IF current_setting('app.bypass_rls', true) = 'true' THEN
        RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
    END IF;

    IF OLD.status = 'SIGNED' THEN
        -- DELETE on a signed note is always refused.
        IF TG_OP = 'DELETE' THEN
            RAISE EXCEPTION 'SOAP note % is SIGNED and cannot be modified or deleted. File an amendment (POST /emr/soap/%/amendments) instead.', OLD.id, OLD.id;
        END IF;

        -- UPDATE on a signed note: permitted ONLY as a metadata-only stamp
        -- (amendment_reason / superseded_by / updated_at). Compare OLD vs NEW for
        -- every clinical column and the lifecycle columns; if ANY of them changed,
        -- the update is rejected with the original immutability exception.
        IF NEW.subjective IS DISTINCT FROM OLD.subjective
            OR NEW.objective IS DISTINCT FROM OLD.objective
            OR NEW.assessment IS DISTINCT FROM OLD.assessment
            OR NEW.plan IS DISTINCT FROM OLD.plan
            OR NEW.follow_up_date IS DISTINCT FROM OLD.follow_up_date
            OR NEW.status IS DISTINCT FROM OLD.status
            OR NEW.signed_by IS DISTINCT FROM OLD.signed_by
            OR NEW.signed_at IS DISTINCT FROM OLD.signed_at
            OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
            OR NEW.id IS DISTINCT FROM OLD.id
            OR NEW.patient_id IS DISTINCT FROM OLD.patient_id
            OR NEW.appointment_id IS DISTINCT FROM OLD.appointment_id
            OR NEW.doctor_id IS DISTINCT FROM OLD.doctor_id
            OR NEW.created_at IS DISTINCT FROM OLD.created_at
            OR NEW.created_by IS DISTINCT FROM OLD.created_by
            OR NEW.updated_by IS DISTINCT FROM OLD.updated_by
        THEN
            RAISE EXCEPTION 'SOAP note % is SIGNED and cannot be modified or deleted. File an amendment (POST /emr/soap/%/amendments) instead.', OLD.id, OLD.id;
        END IF;
    END IF;

    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

DROP TRIGGER IF EXISTS "prevent_signed_soap_note_modification" ON "soap_notes";
CREATE TRIGGER "prevent_signed_soap_note_modification"
    BEFORE UPDATE OR DELETE ON "soap_notes"
    FOR EACH ROW
    EXECUTE FUNCTION "prevent_signed_soap_note_modification"();
