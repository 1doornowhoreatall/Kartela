-- Kartela.al — clinical record immutability trigger tests.
-- Usage: psql "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/rls/03_immutability_triggers.sql
-- Prerequisites: migrations applied (20261221300000_soap_note_lifecycle,
-- 20261221400000_freeze_finalized_prescriptions) and tests/rls/01_seed_isolation_data.sql.
-- Run as the database owner/superuser role: the triggers must apply to ALL roles.
--
-- Verifies:
--   T1 UPDATE on a SIGNED soap note is blocked.
--   T2 DELETE on a SIGNED soap note is blocked.
--   T3 maintenance UPDATE on a SIGNED soap note succeeds with app.bypass_rls.
--   T4 UPDATE on a FINALIZED prescription is blocked.
--   T5 DELETE on a FINALIZED prescription is blocked.
--   T6 maintenance UPDATE succeeds with app.bypass_rls.
--   T7 DRAFT soap notes remain editable (no over-blocking).

BEGIN;

SET app.bypass_rls TO '';
SET app.current_tenant_id TO 'rls-tenant-a';

-- Fixture chain: doctor user -> appointment -> SIGNED soap note + FINALIZED prescription.
INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, created_at, updated_at)
VALUES ('doc-trigger-test', 'rls-tenant-a', 'doc-trigger@test.local', 'x', 'Doc', 'Trigger', now(), now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO appointments (id, tenant_id, patient_id, doctor_id, scheduled_at, created_at, updated_at)
VALUES ('appt-trigger-test', 'rls-tenant-a', 'rls-patient-a1', 'doc-trigger-test', now(), now(), now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO soap_notes (id, tenant_id, patient_id, appointment_id, doctor_id, subjective, objective, assessment, plan, status, created_at, updated_at)
VALUES ('soap-trigger-test', 'rls-tenant-a', 'rls-patient-a1', 'appt-trigger-test', 'doc-trigger-test', 's', 'o', 'a', 'p', 'SIGNED', now(), now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO soap_notes (id, tenant_id, patient_id, appointment_id, doctor_id, subjective, objective, assessment, plan, status, created_at, updated_at)
VALUES ('soap-draft-test', 'rls-tenant-a', 'rls-patient-a1', 'appt-trigger-test', 'doc-trigger-test', 's', 'o', 'a', 'p', 'DRAFT', now(), now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO prescriptions (id, tenant_id, patient_id, doctor_id, is_cancelled, prescription_status, created_at, updated_at)
VALUES ('rx-trigger-test', 'rls-tenant-a', 'rls-patient-a1', 'doc-trigger-test', false, 'FINALIZED', now(), now())
ON CONFLICT (id) DO NOTHING;

-- T1: UPDATE on SIGNED soap note must be blocked.
DO $$
DECLARE mutated boolean := false;
BEGIN
  BEGIN
    UPDATE soap_notes SET subjective = 'HACKED' WHERE id = 'soap-trigger-test';
    mutated := true;
  EXCEPTION WHEN OTHERS THEN
    mutated := false;
  END;
  IF mutated THEN RAISE EXCEPTION 'T1 FAIL: UPDATE on SIGNED soap note was allowed'; END IF;
  RAISE NOTICE 'T1 PASS: UPDATE on SIGNED soap note blocked';
END
$$;

-- T2: DELETE on SIGNED soap note must be blocked.
DO $$
DECLARE mutated boolean := false;
BEGIN
  BEGIN
    DELETE FROM soap_notes WHERE id = 'soap-trigger-test';
    mutated := true;
  EXCEPTION WHEN OTHERS THEN
    mutated := false;
  END;
  IF mutated THEN RAISE EXCEPTION 'T2 FAIL: DELETE on SIGNED soap note was allowed'; END IF;
  RAISE NOTICE 'T2 PASS: DELETE on SIGNED soap note blocked';
END
$$;

-- T3: maintenance UPDATE with bypass succeeds.
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'true', false);
  UPDATE soap_notes SET subjective = subjective WHERE id = 'soap-trigger-test';
  PERFORM set_config('app.bypass_rls', '', false);
  RAISE NOTICE 'T3 PASS: maintenance UPDATE allowed with bypass';
END
$$;

-- T4: UPDATE on FINALIZED prescription must be blocked.
DO $$
DECLARE mutated boolean := false;
BEGIN
  BEGIN
    UPDATE prescriptions SET is_cancelled = true WHERE id = 'rx-trigger-test';
    mutated := true;
  EXCEPTION WHEN OTHERS THEN
    mutated := false;
  END;
  IF mutated THEN RAISE EXCEPTION 'T4 FAIL: UPDATE on FINALIZED prescription was allowed'; END IF;
  RAISE NOTICE 'T4 PASS: UPDATE on FINALIZED prescription blocked';
END
$$;

-- T5: DELETE on FINALIZED prescription must be blocked.
DO $$
DECLARE mutated boolean := false;
BEGIN
  BEGIN
    DELETE FROM prescriptions WHERE id = 'rx-trigger-test';
    mutated := true;
  EXCEPTION WHEN OTHERS THEN
    mutated := false;
  END;
  IF mutated THEN RAISE EXCEPTION 'T5 FAIL: DELETE on FINALIZED prescription was allowed'; END IF;
  RAISE NOTICE 'T5 PASS: DELETE on FINALIZED prescription blocked';
END
$$;

-- T6: maintenance UPDATE with bypass succeeds.
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'true', false);
  UPDATE prescriptions SET is_cancelled = is_cancelled WHERE id = 'rx-trigger-test';
  PERFORM set_config('app.bypass_rls', '', false);
  RAISE NOTICE 'T6 PASS: maintenance UPDATE allowed with bypass';
END
$$;

-- T7: DRAFT soap notes remain editable (triggers must not over-block).
DO $$
DECLARE mutated boolean := false;
BEGIN
  UPDATE soap_notes SET subjective = 'updated draft' WHERE id = 'soap-draft-test';
  IF NOT FOUND THEN RAISE EXCEPTION 'T7 FAIL: DRAFT soap note update matched no row'; END IF;
  RAISE NOTICE 'T7 PASS: DRAFT soap note remains editable';
END
$$;

-- Cleanup (bypass required for the signed/finalized rows).
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'true', false);
  DELETE FROM soap_notes WHERE id IN ('soap-trigger-test', 'soap-draft-test');
  DELETE FROM prescriptions WHERE id = 'rx-trigger-test';
  DELETE FROM appointments WHERE id = 'appt-trigger-test';
  DELETE FROM users WHERE id = 'doc-trigger-test';
  PERFORM set_config('app.bypass_rls', '', false);
END
$$;

COMMIT;

\echo 'ALL IMMUTABILITY TRIGGER TESTS PASSED'
