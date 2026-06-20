-- ==========================================
-- KARTELA.AL - DATABASE SEED DATA (ALBANIAN CLINIC DEMO)
-- ==========================================

-- 0. Insert Plans
INSERT INTO plans (id, name, display_name_sq, display_name_en, price_monthly, price_yearly, max_users, max_patients, max_storage_mb, features, sort_order)
VALUES
  (
    'a0000000-0000-0000-0000-000000000001',
    'FREE',
    'Falas',
    'Free',
    0, 0,
    2, 50, 500,
    '{"emr": true, "appointments": true, "billing": false, "prescriptions": true, "lab": false, "imaging": false, "telemedicine": false, "reports": false, "ai_assist": false, "api_access": false}',
    1
  ),
  (
    'a0000000-0000-0000-0000-000000000002',
    'BASIC',
    'Bazik',
    'Basic',
    4990, 49900,
    5, 500, 5000,
    '{"emr": true, "appointments": true, "billing": true, "prescriptions": true, "lab": true, "imaging": false, "telemedicine": false, "reports": true, "ai_assist": false, "api_access": false}',
    2
  ),
  (
    'a0000000-0000-0000-0000-000000000003',
    'PREMIUM',
    'Premium',
    'Premium',
    12990, 129900,
    15, 5000, 50000,
    '{"emr": true, "appointments": true, "billing": true, "prescriptions": true, "lab": true, "imaging": true, "telemedicine": true, "reports": true, "ai_assist": true, "api_access": true}',
    3
  ),
  (
    'a0000000-0000-0000-0000-000000000004',
    'ENTERPRISE',
    'Enterprise',
    'Enterprise',
    29990, 299900,
    50, 20000, 200000,
    '{"emr": true, "appointments": true, "billing": true, "prescriptions": true, "lab": true, "imaging": true, "telemedicine": true, "reports": true, "ai_assist": true, "api_access": true, "dedicated_support": true, "sla": true}',
    4
  )
ON CONFLICT (name) DO UPDATE SET
  display_name_sq = EXCLUDED.display_name_sq,
  display_name_en = EXCLUDED.display_name_en,
  price_monthly = EXCLUDED.price_monthly,
  price_yearly = EXCLUDED.price_yearly,
  max_users = EXCLUDED.max_users,
  max_patients = EXCLUDED.max_patients,
  max_storage_mb = EXCLUDED.max_storage_mb,
  features = EXCLUDED.features,
  sort_order = EXCLUDED.sort_order;

-- 1. Insert Tenant (Klinika Kristal)
INSERT INTO tenants (id, name, fiscal_code, email, phone, address, is_active, subscription_plan, email_verified, terms_accepted)
VALUES (
  'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123',
  'Klinika Kristal',
  'L12345678X',
  'info@kristal.al',
  '+355691234567',
  'Rruga e Durresit, Tirana, Albania',
  true,
  'PREMIUM',
  true,
  true
) ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name;

-- Create subscription for demo tenant
INSERT INTO subscriptions (id, tenant_id, plan_id, status, amount, currency, interval, current_period_start, current_period_end)
VALUES (
  'b0000000-0000-0000-0000-000000000001',
  'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123',
  'a0000000-0000-0000-0000-000000000003',
  'ACTIVE',
  129900,
  'ALL',
  'yearly',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP + INTERVAL '1 year'
)
ON CONFLICT (id) DO NOTHING;

-- 2. Insert Users (Password is 'Password123!')
-- Hash: $2b$10$0aYp5HuTQGC62M2mYUVaQOzsthIev9PPreGXtFCGMsMnaU8bp6v1q
INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, is_active, mfa_enabled)
VALUES (
  'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', 
  'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 
  'doctor@kartela.al', 
  '$2b$10$0aYp5HuTQGC62M2mYUVaQOzsthIev9PPreGXtFCGMsMnaU8bp6v1q', 
  'Dr. Ilir', 
  'Krasniqi', 
  'DOCTOR', 
  true,
  false
) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash;

INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, is_active, mfa_enabled)
VALUES (
  'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a002', 
  'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 
  'receptionist@kartela.al', 
  '$2b$10$0aYp5HuTQGC62M2mYUVaQOzsthIev9PPreGXtFCGMsMnaU8bp6v1q', 
  'Valbona', 
  'Hoxha', 
  'RECEPTIONIST', 
  true,
  false
) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash;

INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, is_active, mfa_enabled)
VALUES (
  'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a003', 
  'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 
  'nurse@kartela.al', 
  '$2b$10$0aYp5HuTQGC62M2mYUVaQOzsthIev9PPreGXtFCGMsMnaU8bp6v1q', 
  'Anila', 
  'Shehu', 
  'NURSE', 
  true,
  false
) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash;

INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, is_active, mfa_enabled)
VALUES (
  'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a004', 
  'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 
  'accountant@kartela.al', 
  '$2b$10$0aYp5HuTQGC62M2mYUVaQOzsthIev9PPreGXtFCGMsMnaU8bp6v1q', 
  'Besnik', 
  'Duka', 
  'ACCOUNTANT', 
  true,
  false
) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash;

INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, is_active, mfa_enabled)
VALUES (
  'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a005', 
  'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 
  'clinic_owner@kartela.al', 
  '$2b$10$0aYp5HuTQGC62M2mYUVaQOzsthIev9PPreGXtFCGMsMnaU8bp6v1q', 
  'Adriatik', 
  'Hoxha', 
  'CLINIC_OWNER', 
  true,
  false
) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role;

INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, is_active, mfa_enabled)
VALUES (
  'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a000', 
  'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 
  'superadmin@kartela.al', 
  '$2b$10$0aYp5HuTQGC62M2mYUVaQOzsthIev9PPreGXtFCGMsMnaU8bp6v1q', 
  'System', 
  'Admin', 
  'SUPER_ADMIN', 
  true,
  false
) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role;

INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, is_active, mfa_enabled)
VALUES (
  'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a006', 
  'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 
  'lab@kartela.al', 
  '$2b$10$0aYp5HuTQGC62M2mYUVaQOzsthIev9PPreGXtFCGMsMnaU8bp6v1q', 
  'Erjon', 
  'Berisha', 
  'LABORATORY_STAFF', 
  true,
  false
) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role;

INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, is_active, mfa_enabled)
VALUES (
  'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a007', 
  'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 
  'patient@kartela.al', 
  '$2b$10$0aYp5HuTQGC62M2mYUVaQOzsthIev9PPreGXtFCGMsMnaU8bp6v1q', 
  'Agim', 
  'Gashi', 
  'PATIENT', 
  true,
  false
) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role;

-- 3. Insert Patients
INSERT INTO patients (id, tenant_id, full_name, date_of_birth, gender, national_id, phone, email, address)
VALUES
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b001', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'Agim Gashi', '1980-05-15', 'MALE', 'J0150580A', '+355682223344', 'agim.gashi@example.com', 'Rruga Kavajes, Tirana'),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b002', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'Mira Hoxha', '1992-03-22', 'FEMALE', 'I2230392B', '+355683334455', 'mira.hoxha@example.com', 'Rruga e Durresit, Tirana'),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b003', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'Besnik Dervishi', '1975-11-08', 'MALE', 'J0811575C', '+355684445566', 'besnik.dervishi@example.com', 'Bulevardi Zogu i Pare, Tirana'),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b004', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'Elena Prifti', '1988-07-14', 'FEMALE', 'I1407888D', '+355685556677', 'elena.prifti@example.com', 'Rruga e Elbasanit, Tirana'),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b005', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'Kledi Meta', '1995-01-30', 'MALE', 'J3001955E', '+355686667788', 'kledi.meta@example.com', 'Rruga Dibrës, Tirana'),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b006', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'Shpresa Leka', '1982-09-12', 'FEMALE', 'I1209822F', '+355687778899', 'shpresa.leka@example.com', 'Rruga Myslym Shyri, Tirana'),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b007', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'Ardian Kola', '1970-04-05', 'MALE', 'J0504700G', '+355688889900', 'ardian.kola@example.com', 'Rruga e Kavajes, Tirana'),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b008', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'Blerina Shehu', '1990-12-18', 'FEMALE', 'I1812900H', '+355689990011', 'blerina.shehu@example.com', 'Rruga e Barrikadave, Tirana'),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b009', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'Genti Basha', '1985-06-25', 'MALE', 'J2506855I', '+355690001122', 'genti.basha@example.com', 'Rruga e Elbasanit, Tirana'),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b010', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'Drita Gjoni', '1978-02-10', 'FEMALE', 'I1002788J', '+355691112233', 'drita.gjoni@example.com', 'Rruga e Dibrës, Tirana')
ON CONFLICT (tenant_id, national_id) DO UPDATE SET full_name = EXCLUDED.full_name;

-- 4. Insert Appointments
INSERT INTO appointments (id, tenant_id, patient_id, doctor_id, scheduled_at, duration_minutes, status, reason)
VALUES
  ('a11eb4cd-9f76-4d2a-8d1c-dfdf42b0c001', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b001', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', CURRENT_TIMESTAMP, 30, 'CHECKED_IN', 'Kontroll rutine kardiologjie'),
  ('a11eb4cd-9f76-4d2a-8d1c-dfdf42b0c002', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b002', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', CURRENT_TIMESTAMP + INTERVAL '1 hour', 30, 'BOOKED', 'Kontroll neurologjik'),
  ('a11eb4cd-9f76-4d2a-8d1c-dfdf42b0c003', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b003', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', CURRENT_TIMESTAMP + INTERVAL '2 hours', 45, 'BOOKED', 'Dhimbje koke kronike'),
  ('a11eb4cd-9f76-4d2a-8d1c-dfdf42b0c004', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b004', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', CURRENT_TIMESTAMP + INTERVAL '3 hours', 30, 'BOOKED', 'Kontroll gjinekologjik'),
  ('a11eb4cd-9f76-4d2a-8d1c-dfdf42b0c005', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b005', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', CURRENT_TIMESTAMP + INTERVAL '1 day', 30, 'BOOKED', 'Kontroll pediatrik'),
  ('a11eb4cd-9f76-4d2a-8d1c-dfdf42b0c006', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b006', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', CURRENT_TIMESTAMP + INTERVAL '1 day 1 hour', 30, 'BOOKED', 'Kontroll endokrinologjie'),
  ('a11eb4cd-9f76-4d2a-8d1c-dfdf42b0c007', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b007', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', CURRENT_TIMESTAMP + INTERVAL '1 day 2 hours', 45, 'BOOKED', 'Kontroll pulmologjie'),
  ('a11eb4cd-9f76-4d2a-8d1c-dfdf42b0c008', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b008', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', CURRENT_TIMESTAMP + INTERVAL '2 days', 30, 'BOOKED', 'Kontroll dermatologjik'),
  ('a11eb4cd-9f76-4d2a-8d1c-dfdf42b0c009', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b009', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', CURRENT_TIMESTAMP + INTERVAL '2 days 1 hour', 30, 'COMPLETED', 'Kontroll ortopedik'),
  ('a11eb4cd-9f76-4d2a-8d1c-dfdf42b0c010', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b010', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', CURRENT_TIMESTAMP + INTERVAL '2 days 2 hours', 30, 'BOOKED', 'Kontroll oftalmologjik')
ON CONFLICT (id) DO NOTHING;

-- 5. Insert Invoices (DRAFT status)
INSERT INTO invoices (id, tenant_id, patient_id, appointment_id, status, total_amount, vat_amount, grand_total, payment_due_date)
VALUES (
  'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0d001', 
  'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 
  'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b001', 
  'a11eb4cd-9f76-4d2a-8d1c-dfdf42b0c001', 
  'DRAFT', 
  5000.00, 
  1000.00, 
  6000.00, 
  CURRENT_TIMESTAMP + INTERVAL '7 days'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO invoice_items (id, invoice_id, service_name, quantity, unit_price, vat_rate, total)
VALUES (
  'e11eb4cd-9f76-4d2a-8d1c-dfdf42b0e001', 
  'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0d001', 
  'Konsulte kardiologu', 
  1, 
  5000.00, 
  0.20, 
  6000.00
) ON CONFLICT (id) DO NOTHING;

-- 6. Medical info for seeded patients
INSERT INTO medical_infos (id, tenant_id, patient_id, allergies, chronic_diseases)
VALUES
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0f001', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b001', ARRAY['Penicilinë'], ARRAY['Hipertension arterial']),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0f002', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b002', ARRAY['Sulfamide'], ARRAY['Migrene']),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0f003', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b003', ARRAY['Asprin'], ARRAY['Diabet tip 2', 'Hipertension']),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0f004', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b004', ARRAY[], ARRAY['Anemi']),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0f005', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b005', ARRAY['Laktuzë'], ARRAY['Astmë']),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0f006', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b006', ARRAY[], ARRAY['Tiroiditë']),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0f007', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b007', ARRAY['Kontrast'], ARRAY['BPH']),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0f008', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b008', ARRAY['Paracetamol'], ARRAY['Dermatitë atopik']),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0f009', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b009', ARRAY[], ARRAY['Kolesterol i lartë']),
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0f010', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b010', ARRAY['Iodine'], ARRAY['Osteoporozë'])
ON CONFLICT (patient_id) DO UPDATE SET
  allergies = EXCLUDED.allergies,
  chronic_diseases = EXCLUDED.chronic_diseases;

-- 7. Vital Signs for patients
INSERT INTO vital_signs (id, tenant_id, patient_id, systolic_bp, diastolic_bp, heart_rate, body_temp_c, oxygen_saturation, weight_kg, height_cm, created_by)
VALUES
  ('g11eb4cd-9f76-4d2a-8d1c-dfdf42b0g001', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b001', 145, 92, 78, 36.6, 98, 82, 175, 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001'),
  ('g11eb4cd-9f76-4d2a-8d1c-dfdf42b0g002', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b001', 142, 88, 76, 36.4, 97, 81, 175, 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001'),
  ('g11eb4cd-9f76-4d2a-8d1c-dfdf42b0g003', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b002', 118, 76, 72, 36.7, 99, 65, 168, 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001'),
  ('g11eb4cd-9f76-4d2a-8d1c-dfdf42b0g004', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b003', 138, 85, 82, 37.1, 96, 90, 180, 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001'),
  ('g11eb4cd-9f76-4d2a-8d1c-dfdf42b0g005', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b004', 110, 70, 68, 36.5, 99, 58, 162, 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001'),
  ('g11eb4cd-9f76-4d2a-8d1c-dfdf42b0g006', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b005', 105, 68, 88, 37.2, 98, 22, 110, 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001'),
  ('g11eb4cd-9f76-4d2a-8d1c-dfdf42b0g007', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b006', 125, 80, 74, 36.3, 98, 70, 165, 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001'),
  ('g11eb4cd-9f76-4d2a-8d1c-dfdf42b0g008', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b007', 150, 95, 80, 36.8, 95, 88, 178, 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001'),
  ('g11eb4cd-9f76-4d2a-8d1c-dfdf42b0g009', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b008', 115, 72, 70, 36.6, 99, 55, 160, 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001'),
  ('g11eb4cd-9f76-4d2a-8d1c-dfdf42b0g010', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b009', 132, 82, 76, 36.5, 97, 85, 182, 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001')
ON CONFLICT (id) DO NOTHING;

-- 8. Lab orders
INSERT INTO lab_orders (id, tenant_id, patient_id, ordered_by_id, status, notes)
VALUES
  ('e11eb4cd-9f76-4d2a-8d1c-dfdf42b0e001', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b001', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', 'PROCESSING', 'Panel biokimik rutin'),
  ('e11eb4cd-9f76-4d2a-8d1c-dfdf42b0e002', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b003', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', 'COMPLETED', 'HBA1C, Lipidogram'),
  ('e11eb4cd-9f76-4d2a-8d1c-dfdf42b0e003', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b004', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', 'ORDERED', 'Hemogramë komplete'),
  ('e11eb4cd-9f76-4d2a-8d1c-dfdf42b0e004', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b006', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', 'SAMPLE_COLLECTED', 'TSH, T3, T4'),
  ('e11eb4cd-9f76-4d2a-8d1c-dfdf42b0e005', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b007', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', 'COMPLETED', 'PSA, Kreatinina')
ON CONFLICT (id) DO NOTHING;

INSERT INTO lab_results (id, tenant_id, lab_order_id, test_name, value, unit, reference_range, is_abnormal)
VALUES
  ('f11eb4cd-9f76-4d2a-8d1c-dfdf42b0f001', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'e11eb4cd-9f76-4d2a-8d1c-dfdf42b0e001', 'Glukoza', '95', 'mg/dL', '70-100', false),
  ('f21eb4cd-9f76-4d2a-8d1c-dfdf42b0f001', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'e11eb4cd-9f76-4d2a-8d1c-dfdf42b0e001', 'Kolesterol total', '210', 'mg/dL', '<200', true),
  ('f31eb4cd-9f76-4d2a-8d1c-dfdf42b0f002', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'e11eb4cd-9f76-4d2a-8d1c-dfdf42b0e002', 'HBA1C', '7.2', '%', '<6.5', true),
  ('f41eb4cd-9f76-4d2a-8d1c-dfdf42b0f002', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'e11eb4cd-9f76-4d2a-8d1c-dfdf42b0e002', 'Trigliceride', '180', 'mg/dL', '<150', true),
  ('f51eb4cd-9f76-4d2a-8d1c-dfdf42b0f003', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'e11eb4cd-9f76-4d2a-8d1c-dfdf42b0e003', 'Hemoglobin', '11.5', 'g/dL', '12-16', true),
  ('f61eb4cd-9f76-4d2a-8d1c-dfdf42b0f004', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'e11eb4cd-9f76-4d2a-8d1c-dfdf42b0e004', 'TSH', '3.5', 'mIU/L', '0.4-4.0', false),
  ('f71eb4cd-9f76-4d2a-8d1c-dfdf42b0f005', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'e11eb4cd-9f76-4d2a-8d1c-dfdf42b0e005', 'PSA', '2.1', 'ng/mL', '<4.0', false)
ON CONFLICT (id) DO NOTHING;

-- 9. Prescriptions
INSERT INTO prescriptions (id, tenant_id, patient_id, doctor_id, digital_signature, signed_at, is_cancelled)
VALUES
  ('h11eb4cd-9f76-4d2a-8d1c-dfdf42b0h001', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b001', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', encode(sha256('prescription1'::bytea), 'hex'), CURRENT_TIMESTAMP, false),
  ('h21eb4cd-9f76-4d2a-8d1c-dfdf42b0h002', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b003', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', encode(sha256('prescription2'::bytea), 'hex'), CURRENT_TIMESTAMP - INTERVAL '1 day', false),
  ('h31eb4cd-9f76-4d2a-8d1c-dfdf42b0h003', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b002', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', encode(sha256('prescription3'::bytea), 'hex'), CURRENT_TIMESTAMP - INTERVAL '2 days', false),
  ('h41eb4cd-9f76-4d2a-8d1c-dfdf42b0h004', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b005', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', encode(sha256('prescription4'::bytea), 'hex'), CURRENT_TIMESTAMP - INTERVAL '3 days', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO prescription_items (id, prescription_id, medication_name, dosage, frequency, duration_days, instructions)
VALUES
  ('i11eb4cd-9f76-4d2a-8d1c-dfdf42b0i001', 'h11eb4cd-9f76-4d2a-8d1c-dfdf42b0h001', 'Amlodipine', '5mg', '1x per day', 30, 'Merr në mëngjes'),
  ('i21eb4cd-9f76-4d2a-8d1c-dfdf42b0i001', 'h11eb4cd-9f76-4d2a-8d1c-dfdf42b0h001', 'Lisinopril', '10mg', '1x per day', 30, 'Merr në darkë'),
  ('i31eb4cd-9f76-4d2a-8d1c-dfdf42b0i002', 'h21eb4cd-9f76-4d2a-8d1c-dfdf42b0h002', 'Metformin', '500mg', '2x per day', 60, 'Merr pas vaktit'),
  ('i41eb4cd-9f76-4d2a-8d1c-dfdf42b0i002', 'h21eb4cd-9f76-4d2a-8d1c-dfdf42b0h002', 'Glipizide', '5mg', '1x per day', 30, 'Merr në mëngjes'),
  ('i51eb4cd-9f76-4d2a-8d1c-dfdf42b0i003', 'h31eb4cd-9f76-4d2a-8d1c-dfdf42b0h003', 'Sumatriptan', '50mg', 'As needed', 10, 'Merr në rast dhimbje koke'),
  ('i61eb4cd-9f76-4d2a-8d1c-dfdf42b0i004', 'h41eb4cd-9f76-4d2a-8d1c-dfdf42b0h004', 'Salbutamol', '100mcg', 'As needed', 1, 'Për përdorim inhalues')
ON CONFLICT (id) DO NOTHING;

-- 10. SOAP Notes
INSERT INTO soap_notes (id, tenant_id, patient_id, doctor_id, subjective, objective, assessment, plan, created_at)
VALUES
  ('j11eb4cd-9f76-4d2a-8d1c-dfdf42b0j001', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b001', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', 'Pacienti raporton dhimbje gjoksi dhe marramendje.', 'Presioni i gjakut: 145/92. Pulsi: 78. Auskultim normal.', 'Hipertension arterial i pakontrolluar.', 'Rrit dozën e Amlodipine. Kontroll pas 2 javësh.', CURRENT_TIMESTAMP - INTERVAL '1 day'),
  ('j21eb4cd-9f76-4d2a-8d1c-dfdf42b0j002', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b003', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', 'Pacienti raporton etje të shpeshtë dhe dobësi.', 'Glicemia: 180. HBA1C: 7.2%. Peshë: 90kg.', 'Diabet tip 2 me kontroll të dobët.', 'Rrit dozën e Metformin. Dietë dhe ushtrime. Kontroll pas 1 muaji.', CURRENT_TIMESTAMP - INTERVAL '2 days'),
  ('j31eb4cd-9f76-4d2a-8d1c-dfdf42b0j003', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b002', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', 'Dhimbje koke e fortë në anën e djathtë, fotofobi.', 'Neurologjik: Normal. Tension: 118/76.', 'Migrene akute.', 'Sumatriptan. Pushim në dhomë të errët. Kontroll nëse përsëritet.', CURRENT_TIMESTAMP - INTERVAL '3 days')
ON CONFLICT (id) DO NOTHING;

-- 11. Diagnoses
INSERT INTO diagnoses (id, tenant_id, soap_note_id, icd10_code, description, severity, status)
VALUES
  ('k11eb4cd-9f76-4d2a-8d1c-dfdf42b0k001', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'j11eb4cd-9f76-4d2a-8d1c-dfdf42b0j001', 'I10', 'Hipertensioni primar - Presioni i gjakut i lartë pa shkak të dytë', 'MODERATE', 'ACTIVE'),
  ('k21eb4cd-9f76-4d2a-8d1c-dfdf42b0k002', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'j21eb4cd-9f76-4d2a-8d1c-dfdf42b0j002', 'E11', 'Diabeti mellitus tip 2 - Diabet me kontroll të dobët metabolik', 'MODERATE', 'ACTIVE'),
  ('k31eb4cd-9f76-4d2a-8d1c-dfdf42b0k003', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'j31eb4cd-9f76-4d2a-8d1c-dfdf42b0j003', 'G43', 'Migrena - Dhimbje koke primare me karakteristika migrene', 'MODERATE', 'ACTIVE')
ON CONFLICT (id) DO NOTHING;

-- 12. Payments
INSERT INTO payments (id, tenant_id, invoice_id, amount, payment_method, transaction_ref, paid_at)
VALUES
  ('p11eb4cd-9f76-4d2a-8d1c-dfdf42b0l001', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0d001', 6000.00, 'CASH', 'CASH-001', CURRENT_TIMESTAMP)
ON CONFLICT (id) DO NOTHING;

-- 13. Audit logs
INSERT INTO audit_logs (id, tenant_id, user_id, action, target_table, target_id, ip_address, user_agent, created_at)
VALUES
  ('m11eb4cd-9f76-4d2a-8d1c-dfdf42b0m001', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a005', 'LOGIN', 'users', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a005', '127.0.0.1', 'Mozilla/5.0', CURRENT_TIMESTAMP),
  ('m21eb4cd-9f76-4d2a-8d1c-dfdf42b0m002', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', 'VIEW', 'patients', 'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0b001', '127.0.0.1', 'Mozilla/5.0', CURRENT_TIMESTAMP - INTERVAL '1 hour'),
  ('m31eb4cd-9f76-4d2a-8d1c-dfdf42b0m003', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001', 'CREATE', 'prescriptions', 'h11eb4cd-9f76-4d2a-8d1c-dfdf42b0h001', '127.0.0.1', 'Mozilla/5.0', CURRENT_TIMESTAMP - INTERVAL '2 hours'),
  ('m41eb4cd-9f76-4d2a-8d1c-dfdf42b0m004', 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123', 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a002', 'UPDATE', 'appointments', 'a11eb4cd-9f76-4d2a-8d1c-dfdf42b0c001', '127.0.0.1', 'Mozilla/5.0', CURRENT_TIMESTAMP - INTERVAL '30 minutes')
ON CONFLICT (id) DO NOTHING;
