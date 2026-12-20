-- Kartela.al RLS isolation tests — assertions (run as the NON-SUPERUSER app role).
-- Usage: psql "$APP_DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/rls/02_isolation_assertions.sql
-- Prerequisite: tests/rls/01_seed_isolation_data.sql applied as owner; RLS migration applied.
--
-- Every test RAISEs EXCEPTION on failure (script aborts under ON_ERROR_STOP=1).
-- Success is signalled with NOTICE lines (TESTn PASS).

-- ============ TEST 1: tenant A context sees only tenant A patients ============
SET app.bypass_rls TO '';
SET app.current_tenant_id TO 'rls-tenant-a';
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM patients;
  IF n <> 2 THEN
    RAISE EXCEPTION 'TEST1 FAIL: expected 2 patients under tenant A context, got %', n;
  END IF;
  IF EXISTS (SELECT 1 FROM patients WHERE tenant_id = 'rls-tenant-b') THEN
    RAISE EXCEPTION 'TEST1 FAIL: tenant B patient visible under tenant A context';
  END IF;
  RAISE NOTICE 'TEST1 PASS: tenant A sees only its own % patients', n;
END
$$;

-- ============ TEST 2: tenant B context sees only tenant B patients ============
SET app.current_tenant_id TO 'rls-tenant-b';
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM patients;
  IF n <> 2 THEN
    RAISE EXCEPTION 'TEST2 FAIL: expected 2 patients under tenant B context, got %', n;
  END IF;
  IF EXISTS (SELECT 1 FROM patients WHERE tenant_id = 'rls-tenant-a') THEN
    RAISE EXCEPTION 'TEST2 FAIL: tenant A patient visible under tenant B context';
  END IF;
  RAISE NOTICE 'TEST2 PASS: tenant B sees only its own % patients', n;
END
$$;

-- ============ TEST 3: fail-closed — no tenant context, no bypass ==============
SET app.current_tenant_id TO '';
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM patients;
  IF n <> 0 THEN
    RAISE EXCEPTION 'TEST3 FAIL: fail-closed violation — % rows visible without tenant context', n;
  END IF;
  RAISE NOTICE 'TEST3 PASS: no rows visible without tenant context (fail closed)';
END
$$;

-- ============ TEST 4: cross-tenant READ of specific row returns nothing =======
SET app.current_tenant_id TO 'rls-tenant-a';
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM patients WHERE id = 'rls-patient-b1';
  IF n <> 0 THEN
    RAISE EXCEPTION 'TEST4 FAIL: tenant B row readable under tenant A context';
  END IF;
  RAISE NOTICE 'TEST4 PASS: cross-tenant row not readable';
END
$$;

-- ====== TEST 5: cross-tenant INSERT blocked by WITH CHECK (SQLSTATE 42501) ====
DO $$
BEGIN
  BEGIN
    INSERT INTO patients (id, tenant_id, full_name, date_of_birth, gender, created_at, updated_at)
    VALUES ('rls-evil-patient', 'rls-tenant-b', 'Evil Cross-Tenant', '1990-01-01', 'UNKNOWN', now(), now());
    RAISE EXCEPTION 'TEST5 FAIL: cross-tenant INSERT was allowed';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    RAISE NOTICE 'TEST5 PASS: cross-tenant INSERT blocked by RLS';
  END;
END
$$;

-- ====== TEST 5b: own-tenant INSERT allowed ====================================
DO $$
BEGIN
  INSERT INTO patients (id, tenant_id, full_name, date_of_birth, gender, created_at, updated_at)
  VALUES ('rls-ok-patient', 'rls-tenant-a', 'Own Tenant OK', '1991-01-01', 'UNKNOWN', now(), now());
  RAISE NOTICE 'TEST5b PASS: own-tenant INSERT allowed';
END
$$;

-- ====== TEST 6: audit_logs append-only (no UPDATE policy => UPDATE denied) =====
-- RLS filters UPDATE-eligible rows; with no UPDATE policy the UPDATE affects 0
-- rows and the stored value must remain unchanged.
DO $$
DECLARE v text;
BEGIN
  UPDATE audit_logs SET action = 'HACKED' WHERE id = 'rls-audit-a1';
  SELECT action INTO v FROM audit_logs WHERE id = 'rls-audit-a1';
  IF v IS DISTINCT FROM 'TEST_SEED' THEN
    RAISE EXCEPTION 'TEST6a FAIL: audit UPDATE was allowed (action now %)', v;
  END IF;
  RAISE NOTICE 'TEST6a PASS: audit UPDATE denied (append-only, value unchanged)';
END
$$;

-- ====== TEST 6b: audit DELETE denied without bypass ===========================
-- With bypass off, the DELETE policy's USING is false => 0 rows deleted; the row
-- must still exist afterwards.
DO $$
DECLARE n int;
BEGIN
  DELETE FROM audit_logs WHERE id = 'rls-audit-a1';
  SELECT count(*) INTO n FROM audit_logs WHERE id = 'rls-audit-a1';
  IF n <> 1 THEN
    RAISE EXCEPTION 'TEST6b FAIL: audit DELETE was allowed without bypass (row count now %)', n;
  END IF;
  RAISE NOTICE 'TEST6b PASS: audit DELETE denied without bypass (row intact)';
END
$$;

-- ====== TEST 6c: audit INSERT allowed for own tenant ==========================
DO $$
BEGIN
  INSERT INTO audit_logs (id, tenant_id, action, target_table, created_at)
  VALUES ('rls-audit-a2', 'rls-tenant-a', 'TEST_INSERT', 'patients', now());
  RAISE NOTICE 'TEST6c PASS: audit INSERT allowed for own tenant';
END
$$;

-- ====== TEST 7: bypass_rls sees across tenants (legit maintenance path) ======
SET app.bypass_rls TO 'true';
DO $$
DECLARE n int; a boolean; b boolean;
BEGIN
  SELECT count(*) INTO n FROM patients;
  IF n < 4 THEN
    RAISE EXCEPTION 'TEST7 FAIL: bypass should see at least 4 seeded patients, got %', n;
  END IF;
  SELECT EXISTS (SELECT 1 FROM patients WHERE tenant_id = 'rls-tenant-a') INTO a;
  SELECT EXISTS (SELECT 1 FROM patients WHERE tenant_id = 'rls-tenant-b') INTO b;
  IF NOT (a AND b) THEN
    RAISE EXCEPTION 'TEST7 FAIL: bypass should see all tenants (count=%, a=%, b=%)', n, a, b;
  END IF;
  RAISE NOTICE 'TEST7 PASS: bypass_rls sees all tenants';
END
$$;

-- ====== TEST 7b: audit DELETE allowed with bypass (retention purge path) =====
DO $$
BEGIN
  DELETE FROM audit_logs WHERE id = 'rls-audit-a1';
  RAISE NOTICE 'TEST7b PASS: audit DELETE allowed with bypass (retention path)';
END
$$;

-- ====== TEST 8: audit SELECT respects tenant scope under bypass=false =========
SET app.bypass_rls TO '';
SET app.current_tenant_id TO 'rls-tenant-a';
DO $$
DECLARE n int;
BEGIN
  -- rls-audit-a1 was deleted via the bypass retention path in TEST7b;
  -- only rls-audit-a2 (inserted in TEST6c) remains for tenant A.
  SELECT count(*) INTO n FROM audit_logs;
  IF n <> 1 THEN
    RAISE EXCEPTION 'TEST8 FAIL: expected 1 audit row under tenant A (a2), got %', n;
  END IF;
  RAISE NOTICE 'TEST8 PASS: audit SELECT tenant-scoped (%)', n;
END
$$;

\echo 'ALL RLS ISOLATION TESTS PASSED'
