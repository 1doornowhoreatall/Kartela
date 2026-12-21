-- Migration: freeze FINALIZED prescriptions (Phase 0 audit finding SEC-07)
-- Generated 2026-12-21.
--
-- CONTEXT: FINALIZED prescriptions are signed medical records (HMAC signature in
-- digital_signature + signed_at). They were previously mutable: the service happily
-- edited items and re-signed them (audit action EDITED_AFTER_FINAL). Signed medical
-- records must be immutable; corrections must create a NEW prescription version.
--
-- THIS MIGRATION: installs a BEFORE UPDATE OR DELETE row trigger on "prescriptions"
-- that RAISEs an exception whenever a row whose prescription_status = 'FINALIZED'
-- (OLD row, i.e. already-signed) is updated or deleted. This covers every mutation
-- path: item edits, signature re-signing, status reversions, is_cancelled flips and
-- hard deletes. DRAFT -> FINALIZED transitions still work because the OLD row of a
-- finalization UPDATE has prescription_status = 'DRAFT'.
--
-- BYPASS: maintenance/retention operations may set the transaction-local setting
--   SELECT set_config('app.bypass_rls', 'true', true);
-- (the same flag PrismaService.runWithoutRls() sets for RLS) to bypass the freeze.
--
-- This migration is IDEMPOTENT (DROP TRIGGER/FUNCTION IF EXISTS before create).
-- Pure SQL on existing columns; prisma/schema.prisma is intentionally untouched.

-- Idempotent teardown of any previous version of this guard
DROP TRIGGER IF EXISTS freeze_finalized_prescriptions ON "prescriptions";
DROP FUNCTION IF EXISTS prevent_finalized_prescription_modification();

CREATE FUNCTION prevent_finalized_prescription_modification()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    -- Maintenance/retention escape hatch, mirroring the tenant_isolation RLS policies.
    IF current_setting('app.bypass_rls', true) = 'true' THEN
        RETURN OLD;
    END IF;

    -- Any UPDATE or DELETE of an already-FINALIZED (signed) row is rejected.
    IF OLD.prescription_status = 'FINALIZED' THEN
        RAISE EXCEPTION
            'Prescription % is FINALIZED: signed medical records are immutable and cannot be modified or deleted. Create a new prescription version to correct it.',
            OLD.id
            USING
                ERRCODE = 'P0001',
                HINT = 'Set app.bypass_rls = ''true'' (transaction-local) for maintenance/retention operations.';
    END IF;

    RETURN OLD;
END;
$function$;

CREATE TRIGGER freeze_finalized_prescriptions
    BEFORE UPDATE OR DELETE ON "prescriptions"
    FOR EACH ROW
    EXECUTE FUNCTION prevent_finalized_prescription_modification();
