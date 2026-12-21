-- Migration: fix the prescription immutability trigger + seed the production plan catalog
-- Date: 2026-12-21 (Phase 1 entry remediation)
--
-- 1) The 20261221400000 BEFORE UPDATE OR DELETE trigger returned OLD on every code
--    path. PostgreSQL treats RETURN OLD from a BEFORE UPDATE trigger as "skip the
--    update": finalize, cancel and edit were silent no-ops (POST /finalize returned
--    200 with prescription_status still DRAFT). This replaces the function:
--      * UPDATE: return NEW (allow DRAFT -> FINALIZED and DRAFT edits; block when
--        the OLD row is already FINALIZED).
--      * DELETE: return OLD (allow DRAFT deletes; block when OLD is FINALIZED).
--      * app.bypass_rls = 'true' remains the maintenance escape hatch.
--    The trigger itself is already installed; CREATE OR REPLACE keeps it.
--
-- 2) No migration ever inserted Plan rows. A fresh production database has an
--    empty plans table, so SubscriptionGuard returns 403 for every feature route
--    and the registration UI has nothing to select. Seed a FREE plan (default for
--    self-registration) and a PRO plan (paid; activated only after payment).
--    AI and telemedicine are deliberately disabled in the initial catalog because
--    those surfaces are not launch-safe yet. Idempotent via ON CONFLICT (name).

CREATE OR REPLACE FUNCTION prevent_finalized_prescription_modification()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    -- Maintenance/retention escape hatch: allow the write to proceed.
    IF current_setting('app.bypass_rls', true) = 'true' THEN
        RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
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

    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$function$;

INSERT INTO "plans" (
    "id", "name", "display_name_sq", "display_name_en",
    "price_monthly", "price_yearly", "max_users", "max_patients", "max_storage_mb",
    "features", "is_active", "sort_order", "created_at", "updated_at"
)
VALUES
    (
        '00000000-0000-4000-8000-000000000001', 'FREE', 'Falas', 'Free',
        0, 0, 1, 50, 200,
        '{}'::jsonb, true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        '00000000-0000-4000-8000-000000000002', 'PRO', 'Profesionale', 'Pro',
        4990, 49900, 10, 5000, 10000,
        '{"billing":true,"lab":true,"imaging":true,"ai_assist":false,"telemedicine":false}'::jsonb,
        true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
ON CONFLICT ("name") DO NOTHING;
