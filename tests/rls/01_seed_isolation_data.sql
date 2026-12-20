-- Kartela.al RLS isolation test — seed data (run as superuser/owner role).
-- Deterministic, easily-cleanable ids (TEXT primary keys make this possible).
-- Usage: psql "$SUPERUSER_DATABASE_URL" -f tests/rls/01_seed_isolation_data.sql

BEGIN;

-- Clean any previous run (children first).
DELETE FROM audit_logs WHERE tenant_id IN ('rls-tenant-a', 'rls-tenant-b');
DELETE FROM patients   WHERE tenant_id IN ('rls-tenant-a', 'rls-tenant-b');
DELETE FROM patients   WHERE id = 'rls-ok-patient';
DELETE FROM audit_logs WHERE id IN ('rls-audit-a2');
DELETE FROM tenants    WHERE id IN ('rls-tenant-a', 'rls-tenant-b');

INSERT INTO tenants (id, name, email, is_active, subscription_plan, created_at, updated_at)
VALUES
  ('rls-tenant-a', 'RLS Test Clinic A', 'rls-a@example.test', true, 'PRO', now(), now()),
  ('rls-tenant-b', 'RLS Test Clinic B', 'rls-b@example.test', true, 'PRO', now(), now());

INSERT INTO patients (id, tenant_id, full_name, date_of_birth, gender, created_at, updated_at)
VALUES
  ('rls-patient-a1', 'rls-tenant-a', 'Pacient-A1 Test',  '1980-01-01', 'UNKNOWN', now(), now()),
  ('rls-patient-a2', 'rls-tenant-a', 'Pacient-A2 Test',  '1985-02-02', 'UNKNOWN', now(), now()),
  ('rls-patient-b1', 'rls-tenant-b', 'Pacient-B1 Test',  '1990-03-03', 'UNKNOWN', now(), now()),
  ('rls-patient-b2', 'rls-tenant-b', 'Pacient-B2 Test',  '1995-04-04', 'UNKNOWN', now(), now());

INSERT INTO audit_logs (id, tenant_id, action, target_table, target_id, created_at)
VALUES
  ('rls-audit-a1', 'rls-tenant-a', 'TEST_SEED', 'patients', 'rls-patient-a1', now()),
  ('rls-audit-b1', 'rls-tenant-b', 'TEST_SEED', 'patients', 'rls-patient-b1', now());

COMMIT;
