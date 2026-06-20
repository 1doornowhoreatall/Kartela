-- =============================================
-- MIGRATION 004: Schema alignment & production hardening
-- Resolves: sms_logs/notifications drift, missing CHECK
-- constraints, missing indexes, missing FKs
-- =============================================

BEGIN;

-- 1. CREATE MISSING SMSSTATUS ENUM
DO 154598 BEGIN
  CREATE TYPE SmsStatus AS ENUM ('PENDING', 'SENT', 'DELIVERED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL;
END 154598;

-- 2. ALIGN sms_logs COLUMNS WITH PRISMA SCHEMA
ALTER TABLE sms_logs RENAME COLUMN recipient_phone TO phone;
ALTER TABLE sms_logs RENAME COLUMN provider_message_id TO external_id;
ALTER TABLE sms_logs RENAME COLUMN error_message TO error;
ALTER TABLE sms_logs DROP COLUMN IF EXISTS sent_at;
ALTER TABLE sms_logs DROP COLUMN IF EXISTS updated_at;
ALTER TABLE sms_logs ALTER COLUMN status TYPE SmsStatus USING status::SmsStatus;

-- 3. ALIGN notifications WITH PRISMA SCHEMA
ALTER TABLE notifications DROP COLUMN IF EXISTS link;
ALTER TABLE notifications DROP COLUMN IF EXISTS updated_at;
ALTER TABLE notifications ALTER COLUMN type DROP DEFAULT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS metadata jsonb;

-- 4. ADD MISSING CHECK CONSTRAINTS
ALTER TABLE invoices ADD CONSTRAINT chk_invoices_total_positive CHECK (total_amount >= 0);
ALTER TABLE invoices ADD CONSTRAINT chk_invoices_vat_positive CHECK (vat_amount >= 0);
ALTER TABLE invoices ADD CONSTRAINT chk_invoices_grand_positive CHECK (grand_total >= 0);
ALTER TABLE invoice_items ADD CONSTRAINT chk_invoice_items_quantity_positive CHECK (quantity > 0);
ALTER TABLE invoice_items ADD CONSTRAINT chk_invoice_items_unit_price_positive CHECK (unit_price >= 0);
ALTER TABLE payments ADD CONSTRAINT chk_payments_amount_positive CHECK (amount > 0);
ALTER TABLE documents ADD CONSTRAINT chk_documents_size_positive CHECK (size_bytes >= 0);
ALTER TABLE prescription_items ADD CONSTRAINT chk_prescription_items_duration_positive CHECK (duration_days > 0);
ALTER TABLE users ADD CONSTRAINT chk_users_failed_attempts_positive CHECK (failed_login_attempts >= 0);
ALTER TABLE plans ADD CONSTRAINT chk_plans_price_monthly_positive CHECK (price_monthly >= 0);
ALTER TABLE plans ADD CONSTRAINT chk_plans_price_yearly_positive CHECK (price_yearly >= 0);
ALTER TABLE plans ADD CONSTRAINT chk_plans_max_users_positive CHECK (max_users > 0);
ALTER TABLE plans ADD CONSTRAINT chk_plans_max_patients_positive CHECK (max_patients > 0);
ALTER TABLE subscriptions ADD CONSTRAINT chk_subscriptions_period_valid CHECK (current_period_end > current_period_start);

-- 5. ADD MISSING INDEXES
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
CREATE INDEX IF NOT EXISTS idx_subscriptions_plan_id ON subscriptions(plan_id);
CREATE INDEX IF NOT EXISTS idx_invoices_tenant_status ON invoices(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_tenant_status ON subscriptions(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_soap_notes_appointment_id ON soap_notes(appointment_id);
CREATE INDEX IF NOT EXISTS idx_soap_notes_doctor_id ON soap_notes(doctor_id);

-- 6. ADD MISSING FOREIGN KEYS
DO 154598
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_telemedicine_messages_sender') THEN
    ALTER TABLE telemedicine_messages ADD CONSTRAINT fk_telemedicine_messages_sender
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_subscription_payments_plan') THEN
    ALTER TABLE subscription_payments ADD CONSTRAINT fk_subscription_payments_plan
      FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE RESTRICT;
  END IF;
END
154598;

-- 7. FIX NOTIFICATIONS FK UPDATE RULES
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_tenant_id_fkey,
  ADD CONSTRAINT notifications_tenant_id_fkey
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_user_id_fkey,
  ADD CONSTRAINT notifications_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE sms_logs DROP CONSTRAINT IF EXISTS sms_logs_tenant_id_fkey,
  ADD CONSTRAINT sms_logs_tenant_id_fkey
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
