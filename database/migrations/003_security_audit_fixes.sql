-- =============================================================================
-- MIGRATION: 003_security_audit_fixes
-- Date: 2026-06-17
-- Description: Fixes from comprehensive security audit
-- =============================================================================

-- 1. Add verification_token_expires to tenants table
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS verification_token_expires TIMESTAMP WITH TIME ZONE;

-- 2. Fix monetary types from DOUBLE PRECISION to NUMERIC(12,2)
ALTER TABLE invoices ALTER COLUMN total_amount TYPE NUMERIC(12,2);
ALTER TABLE invoices ALTER COLUMN vat_amount TYPE NUMERIC(12,2);
ALTER TABLE invoices ALTER COLUMN grand_total TYPE NUMERIC(12,2);
ALTER TABLE invoice_items ALTER COLUMN unit_price TYPE NUMERIC(12,2);
ALTER TABLE invoice_items ALTER COLUMN vat_rate TYPE NUMERIC(5,4);
ALTER TABLE invoice_items ALTER COLUMN total TYPE NUMERIC(12,2);
ALTER TABLE payments ALTER COLUMN amount TYPE NUMERIC(12,2);

-- 3. Enable RLS on tenants table
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;

-- Force RLS on all existing tenant-scoped tables
ALTER TABLE users FORCE ROW LEVEL SECURITY;
ALTER TABLE patients FORCE ROW LEVEL SECURITY;
ALTER TABLE medical_infos FORCE ROW LEVEL SECURITY;
ALTER TABLE appointments FORCE ROW LEVEL SECURITY;
ALTER TABLE vital_signs FORCE ROW LEVEL SECURITY;
ALTER TABLE soap_notes FORCE ROW LEVEL SECURITY;
ALTER TABLE diagnoses FORCE ROW LEVEL SECURITY;
ALTER TABLE prescriptions FORCE ROW LEVEL SECURITY;
ALTER TABLE lab_orders FORCE ROW LEVEL SECURITY;
ALTER TABLE lab_results FORCE ROW LEVEL SECURITY;
ALTER TABLE imaging_orders FORCE ROW LEVEL SECURITY;
ALTER TABLE invoices FORCE ROW LEVEL SECURITY;
ALTER TABLE payments FORCE ROW LEVEL SECURITY;
ALTER TABLE documents FORCE ROW LEVEL SECURITY;
ALTER TABLE telemedicine_sessions FORCE ROW LEVEL SECURITY;
ALTER TABLE telemedicine_messages FORCE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE subscriptions FORCE ROW LEVEL SECURITY;
ALTER TABLE subscription_payments FORCE ROW LEVEL SECURITY;

-- 4. Add tenants RLS policy
CREATE POLICY tenant_isolation_policy ON tenants FOR ALL
  USING (
    id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
    OR NULLIF(current_setting('app.bypass_rls', true), '') = 'true'
  )
  WITH CHECK (
    id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
    OR NULLIF(current_setting('app.bypass_rls', true), '') = 'true'
  );

-- 5. Add WITH CHECK clauses to existing policies that only had USING
-- Drop and recreate to add WITH CHECK
DROP POLICY IF EXISTS tenant_isolation_policy ON patients;
DROP POLICY IF EXISTS tenant_isolation_policy ON medical_infos;
DROP POLICY IF EXISTS tenant_isolation_policy ON appointments;
DROP POLICY IF EXISTS tenant_isolation_policy ON vital_signs;
DROP POLICY IF EXISTS tenant_isolation_policy ON soap_notes;
DROP POLICY IF EXISTS tenant_isolation_policy ON diagnoses;
DROP POLICY IF EXISTS tenant_isolation_policy ON prescriptions;
DROP POLICY IF EXISTS tenant_isolation_policy ON lab_orders;
DROP POLICY IF EXISTS tenant_isolation_policy ON lab_results;
DROP POLICY IF EXISTS tenant_isolation_policy ON imaging_orders;
DROP POLICY IF EXISTS tenant_isolation_policy ON invoices;
DROP POLICY IF EXISTS tenant_isolation_policy ON payments;
DROP POLICY IF EXISTS tenant_isolation_policy ON documents;
DROP POLICY IF EXISTS tenant_isolation_policy ON telemedicine_sessions;
DROP POLICY IF EXISTS tenant_isolation_policy ON telemedicine_messages;
DROP POLICY IF EXISTS tenant_isolation_policy ON audit_logs;
DROP POLICY IF EXISTS tenant_isolation_policy ON subscriptions;
DROP POLICY IF EXISTS tenant_isolation_policy ON subscription_payments;

CREATE POLICY tenant_isolation_policy ON patients FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON medical_infos FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON appointments FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON vital_signs FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON soap_notes FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON diagnoses FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON prescriptions FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON lab_orders FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON lab_results FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON imaging_orders FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON invoices FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON payments FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON documents FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON telemedicine_sessions FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON telemedicine_messages FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON audit_logs FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON subscriptions FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

CREATE POLICY tenant_isolation_policy ON subscription_payments FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);

-- 6. Add missing indexes
CREATE INDEX IF NOT EXISTS idx_appointments_scheduled_at ON appointments(tenant_id, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_patients_email ON patients(tenant_id, email);
CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients(tenant_id, phone);
CREATE INDEX IF NOT EXISTS idx_users_tenant_role ON users(tenant_id, role);
CREATE INDEX IF NOT EXISTS idx_documents_category ON documents(tenant_id, category);
CREATE INDEX IF NOT EXISTS idx_lab_orders_status ON lab_orders(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_imaging_orders_status ON imaging_orders(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_date ON audit_logs(tenant_id, action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_vital_signs_patient_recorded ON vital_signs(tenant_id, patient_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires ON user_sessions(expires_at);

-- 7. Add CHECK constraints
ALTER TABLE invoices DROP CONSTRAINT IF EXISTS chk_invoices_total_positive;
ALTER TABLE invoices ADD CONSTRAINT chk_invoices_total_positive CHECK (total_amount >= 0);

ALTER TABLE invoices DROP CONSTRAINT IF EXISTS chk_invoices_vat_positive;
ALTER TABLE invoices ADD CONSTRAINT chk_invoices_vat_positive CHECK (vat_amount >= 0);

ALTER TABLE invoices DROP CONSTRAINT IF EXISTS chk_invoices_grand_positive;
ALTER TABLE invoices ADD CONSTRAINT chk_invoices_grand_positive CHECK (grand_total >= 0);

ALTER TABLE invoice_items DROP CONSTRAINT IF EXISTS chk_invoice_items_quantity_positive;
ALTER TABLE invoice_items ADD CONSTRAINT chk_invoice_items_quantity_positive CHECK (quantity > 0);

ALTER TABLE invoice_items DROP CONSTRAINT IF EXISTS chk_invoice_items_unit_price_positive;
ALTER TABLE invoice_items ADD CONSTRAINT chk_invoice_items_unit_price_positive CHECK (unit_price >= 0);

ALTER TABLE payments DROP CONSTRAINT IF EXISTS chk_payments_amount_positive;
ALTER TABLE payments ADD CONSTRAINT chk_payments_amount_positive CHECK (amount > 0);

ALTER TABLE documents DROP CONSTRAINT IF EXISTS chk_documents_size_positive;
ALTER TABLE documents ADD CONSTRAINT chk_documents_size_positive CHECK (size_bytes >= 0);

ALTER TABLE prescription_items DROP CONSTRAINT IF EXISTS chk_prescription_items_duration_positive;
ALTER TABLE prescription_items ADD CONSTRAINT chk_prescription_items_duration_positive CHECK (duration_days > 0);

ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_failed_attempts_positive;
ALTER TABLE users ADD CONSTRAINT chk_users_failed_attempts_positive CHECK (failed_login_attempts >= 0);

ALTER TABLE plans DROP CONSTRAINT IF EXISTS chk_plans_price_monthly_positive;
ALTER TABLE plans ADD CONSTRAINT chk_plans_price_monthly_positive CHECK (price_monthly >= 0);

ALTER TABLE plans DROP CONSTRAINT IF EXISTS chk_plans_price_yearly_positive;
ALTER TABLE plans ADD CONSTRAINT chk_plans_price_yearly_positive CHECK (price_yearly >= 0);

ALTER TABLE plans DROP CONSTRAINT IF EXISTS chk_plans_max_users_positive;
ALTER TABLE plans ADD CONSTRAINT chk_plans_max_users_positive CHECK (max_users > 0);

ALTER TABLE plans DROP CONSTRAINT IF EXISTS chk_plans_max_patients_positive;
ALTER TABLE plans ADD CONSTRAINT chk_plans_max_patients_positive CHECK (max_patients > 0);

ALTER TABLE subscriptions DROP CONSTRAINT IF EXISTS chk_subscriptions_period_valid;
ALTER TABLE subscriptions ADD CONSTRAINT chk_subscriptions_period_valid CHECK (current_period_end > current_period_start);

-- 8. Add missing foreign keys
ALTER TABLE telemedicine_messages DROP CONSTRAINT IF EXISTS fk_telemedicine_messages_sender;
ALTER TABLE telemedicine_messages ADD CONSTRAINT fk_telemedicine_messages_sender
  FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE subscription_payments DROP CONSTRAINT IF EXISTS fk_subscription_payments_plan;
ALTER TABLE subscription_payments ADD CONSTRAINT fk_subscription_payments_plan
  FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE RESTRICT;

-- 9. Add audit log partitions for missing quarters
CREATE TABLE IF NOT EXISTS audit_logs_y2026q1 PARTITION OF audit_logs
    FOR VALUES FROM ('2026-01-01 00:00:00+00') TO ('2026-04-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS audit_logs_y2027q1 PARTITION OF audit_logs
    FOR VALUES FROM ('2027-01-01 00:00:00+00') TO ('2027-04-01 00:00:00+00');

-- 10. Add patient_id to users table for patient role IDOR fix
ALTER TABLE users ADD COLUMN IF NOT EXISTS patient_id UUID REFERENCES patients(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_users_patient ON users(patient_id);

-- =============================================================================
-- END OF MIGRATION
-- =============================================================================
