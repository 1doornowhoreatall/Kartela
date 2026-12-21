-- Migration: align the public plan catalogue with the product/UI
-- Date: 2026-12-29
--
-- The landing page advertised Free / Basic / Premium while the database only
-- contained FREE and PRO. This migration:
--   * aligns FREE limits with the published free plan (2 users, 50 patients, 500 MB)
--   * adds BASIC (4,990 ALL/month, 5 users, 500 patients, 5 GB; billing + lab)
--   * adds PREMIUM (12,990 ALL/month, 15 users, 5,000 patients, 50 GB; + imaging)
--   * retires the legacy PRO plan (inactive, hidden) and moves any existing PRO
--     tenants/subscriptions onto the equivalent PREMIUM plan
--   * deliberately leaves telemedicine and AI disabled in every plan: those
--     surfaces are not launch-safe and are not advertised as included.
--
-- Idempotent: INSERT ... ON CONFLICT (name) DO NOTHING; UPDATEs are repeatable.

-- Fixed UUIDs: FREE/PRO already exist from migration 20261228000000.
-- FREE = 00000000-0000-4000-8000-000000000001
-- PRO  = 00000000-0000-4000-8000-000000000002
-- BASIC and PREMIUM use new ids.

UPDATE "plans"
SET "max_users" = 2,
    "max_patients" = 50,
    "max_storage_mb" = 500,
    "features" = '{"emr":true,"appointments":true,"prescriptions":true}'::jsonb,
    "is_active" = true,
    "sort_order" = 0,
    "updated_at" = CURRENT_TIMESTAMP
WHERE "name" = 'FREE';

INSERT INTO "plans" (
    "id", "name", "display_name_sq", "display_name_en",
    "price_monthly", "price_yearly", "max_users", "max_patients", "max_storage_mb",
    "features", "is_active", "sort_order", "created_at", "updated_at"
)
VALUES
    (
        '00000000-0000-4000-8000-000000000003', 'BASIC', 'Bazik', 'Basic',
        4990, 49900, 5, 500, 5120,
        '{"emr":true,"appointments":true,"prescriptions":true,"billing":true,"lab":true}'::jsonb, true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        '00000000-0000-4000-8000-000000000004', 'PREMIUM', 'Premium', 'Premium',
        12990, 129900, 15, 5000, 51200,
        '{"emr":true,"appointments":true,"prescriptions":true,"billing":true,"lab":true,"imaging":true}'::jsonb, true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
ON CONFLICT ("name") DO NOTHING;

-- Move any legacy PRO subscribers to PREMIUM, then retire PRO.
UPDATE "subscriptions"
SET "plan_id" = '00000000-0000-4000-8000-000000000004'
WHERE "plan_id" = '00000000-0000-4000-8000-000000000002';

UPDATE "tenants"
SET "subscription_plan" = 'PREMIUM'
WHERE "subscription_plan" = 'PRO';

UPDATE "plans"
SET "is_active" = false,
    "sort_order" = 99,
    "updated_at" = CURRENT_TIMESTAMP
WHERE "name" = 'PRO';
