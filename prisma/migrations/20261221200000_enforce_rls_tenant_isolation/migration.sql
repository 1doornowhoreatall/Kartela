-- Migration: enforce PostgreSQL Row-Level Security for tenant isolation
-- Generated 2026-12-21 as part of Phase 0 remediation.
--
-- CONTEXT: Tenant isolation currently rests 100% on application-level tenant_id
-- filtering. The RLS SQL that existed in database/schema.sql + database/migrations/
-- was never executed by the deploy pipeline (deploy.sh runs only `prisma migrate
-- deploy`), and the app historically connected as a superuser (which bypasses RLS).
--
-- THIS MIGRATION: enables + FORCEs RLS and installs a tenant_isolation policy on
-- every tenant-scoped table. Policies honour two transaction-local settings that
-- the app already sets:
--   * app.current_tenant_id  -> set by PrismaService.runWithTenant() / TenantInterceptor
--   * app.bypass_rls = 'true' -> set by PrismaService.runWithoutRls() for legitimate
--     cross-tenant operations (login/registration/password-reset, platform-admin,
--     background maintenance).
-- Fail-closed: if neither setting is present, tenant_id = '' matches nothing.
--
-- ROLLOUT REQUIREMENTS (see audit-reports/phase0-2026-12/ and DEPLOYMENT notes):
--   1. The application must connect with a NON-SUPERUSER role (e.g. kartela_app).
--      Superusers and roles with BYPASSRLS ignore RLS even with FORCE. Run
--      database/migrations/rls_app_role.sql to create/grant that role.
--   2. Cross-tenant background jobs that use raw $queryRaw WITHOUT runWithoutRls
--      (billing.processOfflineInvoices, recall sweep, monitoring) must be wrapped
--      in runWithoutRls or they will see zero rows once RLS is active.
--   3. audit_logs is append-only: SELECT + INSERT allowed, UPDATE denied, DELETE
--      only via bypass (retention purge).
--
-- This migration is IDEMPOTENT (IF EXISTS / DROP POLICY IF EXISTS) and safe to re-run.

-- allergies
ALTER TABLE "allergies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "allergies" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "allergies";
CREATE POLICY tenant_isolation ON "allergies"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- appointment_status_history
ALTER TABLE "appointment_status_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "appointment_status_history" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "appointment_status_history";
CREATE POLICY tenant_isolation ON "appointment_status_history"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- appointments
ALTER TABLE "appointments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "appointments" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "appointments";
CREATE POLICY tenant_isolation ON "appointments"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- billing_items
ALTER TABLE "billing_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "billing_items" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "billing_items";
CREATE POLICY tenant_isolation ON "billing_items"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- consent_signatures
ALTER TABLE "consent_signatures" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "consent_signatures" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "consent_signatures";
CREATE POLICY tenant_isolation ON "consent_signatures"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- diagnoses
ALTER TABLE "diagnoses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "diagnoses" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "diagnoses";
CREATE POLICY tenant_isolation ON "diagnoses"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- doctor_availabilities
ALTER TABLE "doctor_availabilities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "doctor_availabilities" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "doctor_availabilities";
CREATE POLICY tenant_isolation ON "doctor_availabilities"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- doctor_breaks
ALTER TABLE "doctor_breaks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "doctor_breaks" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "doctor_breaks";
CREATE POLICY tenant_isolation ON "doctor_breaks"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- doctor_time_off
ALTER TABLE "doctor_time_off" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "doctor_time_off" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "doctor_time_off";
CREATE POLICY tenant_isolation ON "doctor_time_off"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- documents
ALTER TABLE "documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "documents" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "documents";
CREATE POLICY tenant_isolation ON "documents"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- imaging_orders
ALTER TABLE "imaging_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "imaging_orders" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "imaging_orders";
CREATE POLICY tenant_isolation ON "imaging_orders"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- inventory_categories
ALTER TABLE "inventory_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_categories" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "inventory_categories";
CREATE POLICY tenant_isolation ON "inventory_categories"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- inventory_items
ALTER TABLE "inventory_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_items" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "inventory_items";
CREATE POLICY tenant_isolation ON "inventory_items"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- inventory_movements
ALTER TABLE "inventory_movements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_movements" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "inventory_movements";
CREATE POLICY tenant_isolation ON "inventory_movements"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- invoice_payment_plans
ALTER TABLE "invoice_payment_plans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invoice_payment_plans" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "invoice_payment_plans";
CREATE POLICY tenant_isolation ON "invoice_payment_plans"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- invoice_share_logs
ALTER TABLE "invoice_share_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invoice_share_logs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "invoice_share_logs";
CREATE POLICY tenant_isolation ON "invoice_share_logs"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- invoices
ALTER TABLE "invoices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invoices" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "invoices";
CREATE POLICY tenant_isolation ON "invoices"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- lab_orders
ALTER TABLE "lab_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_orders" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "lab_orders";
CREATE POLICY tenant_isolation ON "lab_orders"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- lab_results
ALTER TABLE "lab_results" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_results" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "lab_results";
CREATE POLICY tenant_isolation ON "lab_results"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- medical_infos
ALTER TABLE "medical_infos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "medical_infos" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "medical_infos";
CREATE POLICY tenant_isolation ON "medical_infos"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- notification_preferences
ALTER TABLE "notification_preferences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notification_preferences" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "notification_preferences";
CREATE POLICY tenant_isolation ON "notification_preferences"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- notifications
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notifications" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "notifications";
CREATE POLICY tenant_isolation ON "notifications"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- patient_intake_forms
ALTER TABLE "patient_intake_forms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "patient_intake_forms" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "patient_intake_forms";
CREATE POLICY tenant_isolation ON "patient_intake_forms"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- patients
ALTER TABLE "patients" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "patients" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "patients";
CREATE POLICY tenant_isolation ON "patients"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- payments
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payments" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "payments";
CREATE POLICY tenant_isolation ON "payments"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- prescription_audits
ALTER TABLE "prescription_audits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prescription_audits" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "prescription_audits";
CREATE POLICY tenant_isolation ON "prescription_audits"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- prescriptions
ALTER TABLE "prescriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prescriptions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "prescriptions";
CREATE POLICY tenant_isolation ON "prescriptions"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- recall_logs
ALTER TABLE "recall_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "recall_logs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "recall_logs";
CREATE POLICY tenant_isolation ON "recall_logs"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- recurring_appointments
ALTER TABLE "recurring_appointments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "recurring_appointments" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "recurring_appointments";
CREATE POLICY tenant_isolation ON "recurring_appointments"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- sms_logs
ALTER TABLE "sms_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sms_logs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "sms_logs";
CREATE POLICY tenant_isolation ON "sms_logs"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- soap_notes
ALTER TABLE "soap_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "soap_notes" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "soap_notes";
CREATE POLICY tenant_isolation ON "soap_notes"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- subscription_payments
ALTER TABLE "subscription_payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subscription_payments" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "subscription_payments";
CREATE POLICY tenant_isolation ON "subscription_payments"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- subscriptions
ALTER TABLE "subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subscriptions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "subscriptions";
CREATE POLICY tenant_isolation ON "subscriptions"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- telemedicine_messages
ALTER TABLE "telemedicine_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "telemedicine_messages" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "telemedicine_messages";
CREATE POLICY tenant_isolation ON "telemedicine_messages"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- telemedicine_sessions
ALTER TABLE "telemedicine_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "telemedicine_sessions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "telemedicine_sessions";
CREATE POLICY tenant_isolation ON "telemedicine_sessions"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- users
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "users";
CREATE POLICY tenant_isolation ON "users"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- vital_signs
ALTER TABLE "vital_signs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "vital_signs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "vital_signs";
CREATE POLICY tenant_isolation ON "vital_signs"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );

-- audit_logs (append-only: no tenant UPDATE, bypass-only DELETE for retention)
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_logs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "audit_logs";
DROP POLICY IF EXISTS audit_logs_select ON "audit_logs";
DROP POLICY IF EXISTS audit_logs_insert ON "audit_logs";
DROP POLICY IF EXISTS audit_logs_delete_bypass ON "audit_logs";
CREATE POLICY audit_logs_select ON "audit_logs"
  FOR SELECT
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );
CREATE POLICY audit_logs_insert ON "audit_logs"
  FOR INSERT
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );
CREATE POLICY audit_logs_delete_bypass ON "audit_logs"
  FOR DELETE
  USING ( current_setting('app.bypass_rls', true) = 'true' );
-- No UPDATE policy => UPDATE is denied for everyone (append-only audit trail).
