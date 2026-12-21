-- Migration: make platform-admin actions auditable
--
-- AdminService.writeAuditLog passed the platform admin's id into audit_logs.user_id,
-- which references users(id). Platform admins live in platform_admins, so every
-- admin insert failed the FK and was swallowed by the catch block. Plan writes also
-- passed tenant_id = '' (NOT NULL FK), so they could never be logged.
-- Result: zero ADMIN_* rows in audit_logs.
--
-- Fix: allow audit_logs.tenant_id NULL for global actions, add platform_admin_id
-- with its own FK, and keep tenant-scoped admin actions tied to the target clinic.

ALTER TABLE "audit_logs" ALTER COLUMN "tenant_id" DROP NOT NULL;
ALTER TABLE "audit_logs" ADD COLUMN "platform_admin_id" TEXT;

ALTER TABLE "audit_logs"
  ADD CONSTRAINT "audit_logs_platform_admin_id_fkey"
  FOREIGN KEY ("platform_admin_id") REFERENCES "platform_admins"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "audit_logs_platform_admin_id_idx" ON "audit_logs"("platform_admin_id");
