-- Notification preferences per user
ALTER TABLE "users" ADD COLUMN "email_notifications"    BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "users" ADD COLUMN "push_notifications"     BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "users" ADD COLUMN "sms_notifications"      BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "notify_appointments"     BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "users" ADD COLUMN "notify_prescriptions"    BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "users" ADD COLUMN "notify_lab_results"      BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "users" ADD COLUMN "notify_imaging"          BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "users" ADD COLUMN "notify_billing"          BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "notify_inventory"        BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "notify_messages"         BOOLEAN NOT NULL DEFAULT true;
