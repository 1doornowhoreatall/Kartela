-- Migration: Single Plan PRO at 4990 LEK/month with all features

-- Add PRO value to SubscriptionPlan enum
ALTER TYPE "SubscriptionPlan" ADD VALUE 'PRO';

-- Update plan-free-001 to become the all-in-one PRO plan
UPDATE plans SET
  name = 'PRO',
  display_name_sq = 'PRO',
  display_name_en = 'PRO',
  price_monthly = 4990,
  price_yearly = 49900,
  max_users = 999,
  max_patients = 99999,
  max_storage_mb = 99999,
  features = '{"emr":true,"appointments":true,"prescriptions":true,"lab":true,"sms":true,"billing":true,"imaging":true,"reports":true,"ai_assist":true,"api_access":true,"multi_clinic":true,"telemedicine":true,"fiscalization":true,"priority_support":true,"inventory":true}'::jsonb
WHERE id = 'plan-free-001';

-- Deactivate other plans (BASIC, PREMIUM, ENTERPRISE)
UPDATE plans SET is_active = false WHERE id IN ('plan-basic-001', 'plan-premium-001', 'plan-enterprise-001');

-- Migrate all existing tenants to PRO
UPDATE tenants SET subscription_plan = 'PRO';
