# Kartela.al — Production RLS Activation Runbook

**Scope:** Staged, copy-pasteable procedure to activate PostgreSQL Row-Level Security (RLS) tenant isolation in production (Docker Compose + Caddy on a VPS, PostgreSQL 16, Prisma 7).
**Authoritative artifacts:**
- Migration: `prisma/migrations/20261221200000_enforce_rls_tenant_isolation/migration.sql` (idempotent; ENABLE + FORCE + `tenant_isolation` policy on all 37 tenant tables; `audit_logs` append-only via SELECT/INSERT/bypass-only-DELETE policies, no UPDATE policy).
- App role: `prisma/rls_app_role.sql` (creates non-superuser `kartela_app`, DML-only grants).
- Test suite: `tests/rls/01_seed_isolation_data.sql`, `tests/rls/02_isolation_assertions.sql`, `tests/rls/03_immutability_triggers.sql`, runner `scripts/test-rls.sh`.
- Automation helper: `scripts/rls-rollout.sh` (guarded happy path; this runbook is the source of truth).
- Policy source: `audit-reports/phase0-2026-12/03-security.md` §5 (rollout gates, SEC-01), `02-database.md` §4, `00-CONSOLIDATED-PLAN.md` (cycle-2 background-job wrap).

**Golden rule:** this is a *gated* rollout. Do not skip the staging pass, do not switch the backend role before the migration is applied and the test suite is green, and keep the rollback procedure (§9) open in a second terminal window.

---

## 0. How RLS works in this codebase (read before touching anything)

- Every tenant-table policy is:

  ```sql
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  ```

- **Fail-closed:** if neither GUC is set, the comparison degenerates to `tenant_id = ''`, which matches nothing. A connection without tenant context sees **zero rows** and its writes are rejected (`SQLSTATE 42501`). This is intentional — `PrismaService.client` mirrors it in the app layer (throws in production when tenant context is missing).
- **`app.current_tenant_id`** is set per-request by `TenantInterceptor` → `PrismaService.runWithTenant()` (`set_config(..., true)`, transaction-local).
- **`app.bypass_rls = 'true'`** is the maintenance/cross-tenant hatch, set only by `PrismaService.runWithoutRls()` (login/registration, platform-admin ops, audit writes, retention purge, wrapped background jobs). It is an *accepted, monitored* risk while SEC-08 (narrowing the hatch) is open: ~92 call sites. **Never set `app.bypass_rls` manually outside a deliberate, logged maintenance action.** If you must (e.g. emergency data repair), do it inside a single transaction and let it expire with the transaction:

  ```sql
  BEGIN;
  SET LOCAL app.bypass_rls = 'true';   -- transaction-local; gone at COMMIT/ROLLBACK
  -- ... your single repair statement ...
  COMMIT;                               -- or ROLLBACK;
  ```

- **Superusers bypass RLS unconditionally** (even with FORCE). The compose stack creates the DB as `POSTGRES_USER=kartela`, which the `postgres:16-alpine` image provisions as a **superuser**. RLS therefore has **zero effect until the backend connects as `kartela_app`** (NOSUPERUSER, NOBYPASSRLS, DML-only). That role switch (§6) is the moment isolation actually turns on.
- **`audit_logs` is append-only** after this migration: no UPDATE policy exists, DELETE only via bypass (retention purge). Treat any audit_logs UPDATE/DELETE failure as expected behavior, not a bug.
- **Migrations must keep running as the owner role** (`kartela`). `kartela_app` has DML-only grants; DDL needs ownership. See §10 for the deploy-pipeline implication.

---

## 1. Hard prerequisites (gates from 03-security.md §5 — all must be true before Phase 0)

| # | Gate | How to confirm |
|---|------|----------------|
| 1 | **Credentials rotated first** — Redis password (SEC-05, git-history leak), seeded demo accounts (SEC-04), and any secret ever committed. | `docs/CREDENTIAL_ROTATION.md` checklist completed and signed off. |
| 2 | **Background jobs wrapped** — raw `$queryRaw` paths that run without tenant context must use `runWithoutRls` (or tenant-scoped rewrites), otherwise they silently see zero rows once RLS is active for their role. | **Done in cycle 2** (`00-CONSOLIDATED-PLAN.md`: "Background-job RLS wrapping (billing offline invoices) … Done"). Verify in code: `grep -n "runWithoutRls" backend/src/modules/billing/billing.service.ts` — `processOfflineInvoices()` scans cross-tenant under `runWithoutRls` and processes each invoice under `runWithTenant`. Recall sweep and monitoring raw SQL were verified already safe; admin lockout-counter also wrapped. |
| 3 | **A recent, restorable backup exists** (§3.1) and a restore drill has been run at least once (`scripts/restore-drill.sh`). | Backup file non-empty; drill PASS. |
| 4 | **Staging path exists** (a second environment or a throwaway PostgreSQL 16 container) where §5 can be rehearsed. | See §5.1. |
| 5 | **Change window + on-call**: one engineer driving, one watching backend logs during the switch. | Scheduled. |

---

## 2. Conventions used below

- All commands assume the repo checkout on the VPS at `/opt/kartela` and the compose project `docker-compose.prod.yml`. Adjust paths if different.
- `PSQL` below is an alias for the superuser connection. On the VPS the postgres port is **not published**, so use the container exec form:

  ```bash
  cd /opt/kartela
  alias PSQL='docker compose -f docker-compose.prod.yml exec -T postgres psql -U kartela -d kartela_emr'
  ```

  (If you run from a workstation with a reachable PostgreSQL, e.g. a staging box or a throwaway container with a published port, `PSQL` can equally be `psql 'postgresql://kartela:<pass>@HOST:5432/kartela_emr'`.)
- **Never paste secret values into shared channels.** Generate with `openssl rand -hex 24`, store in the password manager, and use the variable form shown so the value never lands in shell history or terminal scrollback beyond the generation step.
- The scripts in this repo never echo secret values; keep it that way (`set -x` is forbidden around any command that carries a password).

---

## 3. Phase 0 — Pre-flight (read-only + backup)

### 3.1 Take a fresh backup (mandatory)

```bash
cd /opt/kartela
./scripts/backup.sh            # honours PROJECT_DIR/.env; writes backups/kartela_db_<ts>.sql.gz
ls -lh backups/ | tail -3      # confirm a non-empty fresh dump
gunzip -t backups/kartela_db_<ts>.sql.gz && echo GZIP_OK
```

**Verify:** the file is newer than 1 hour ago and `gunzip -t` passes. Optionally prove it restores with `scripts/restore-drill.sh` (throwaway DB; never touches production data).

### 3.2 Migration status — record the current state

```bash
docker compose -f docker-compose.prod.yml exec -T backend \
  npx prisma migrate status --schema=./prisma/schema.prisma
$PSQL -c "SELECT migration_name, finished_at IS NOT NULL AS applied
         FROM _prisma_migrations ORDER BY started_at;"
```

**Expected:** all 10 pre-existing migrations applied; `20261221200000_enforce_rls_tenant_isolation` **not yet listed** (that is what Phase 2 applies). Screenshot/save the output — it is your rollback reference point.

### 3.3 Current role check — confirm you are who you think you are

```bash
$PSQL -c "SELECT current_user, usesuper FROM pg_user WHERE usename = current_user;"
$PSQL -c "SELECT rolname, rolsuper, rolbypassrls, rolcanlogin FROM pg_roles WHERE rolname IN ('kartela','kartela_app');"
$PSQL -Atc "SHOW is_superuser;"   # sanity: 'on' for the exec user above
```

**Expected:** `current_user = kartela`, `usesuper = t`; `kartela_app` either absent (pre-rollout) or `rolsuper = f, rolbypassrls = f`.

### 3.4 Confirm RLS is still off (pre-state)

```bash
$PSQL -Atc "SELECT count(*) FROM pg_tables WHERE schemaname='public' AND rowsecurity;"
```

**Expected:** `2` (only `allergies` + `notification_preferences` from the old `20260627` migration). After Phase 2 this must be ≥ 38.

### 3.5 Confirm the app is still on the superuser URL

```bash
grep -c '^DATABASE_URL=postgresql://kartela:' /opt/kartela/.env   # prints 1 — never prints the value
```

---

## 4. Phase 1 — Create the `kartela_app` role (superuser, idempotent)

`prisma/rls_app_role.sql` is idempotent (`CREATE ROLE` guarded, `ALTER ROLE` always safe). The file expects the password as a psql variable, quoted so PostgreSQL treats it as a string literal:

```bash
cd /opt/kartela
# Generate + capture WITHOUT echoing to history beyond this one step:
APP_DB_PASSWORD=$(openssl rand -hex 24)
# Save it to the password manager NOW, then:
docker compose -f docker-compose.prod.yml exec -T postgres \
  psql -U kartela -d kartela_emr -v ON_ERROR_STOP=1 \
  -v app_db_password="'$APP_DB_PASSWORD'" \
  < prisma/rls_app_role.sql
unset APP_DB_PASSWORD
```

**Verify the role:**

```bash
$PSQL -c "SELECT rolname, rolsuper, rolbypassrls, rolcanlogin, rolcreatedb, rolcreaterole
         FROM pg_roles WHERE rolname='kartela_app';"
```

**Expected:** `kartela_app | f | f | t | f | f`. Any `t` in rolsuper/rolbypassrls is a STOP — fix before continuing (RLS would not apply).

**Verify DML grants** (as owner):

```bash
$PSQL -Atc "SELECT has_table_privilege('kartela_app','patients','SELECT')
          || has_table_privilege('kartela_app','patients','INSERT')
          || has_table_privilege('kartela_app','patients','UPDATE')
          || has_table_privilege('kartela_app','patients','DELETE');"
```

**Expected:** `tttt`. Also confirm it has **no** DDL ability it should not have:

```bash
$PSQL -Atc "SELECT has_schema_privilege('kartela_app','public','CREATE');"   # must be f
```

> Note: the password is passed via `psql -v` on the command line, so it is briefly visible in the VPS process list (`ps`). On a single-admin VPS this is an accepted, documented trade-off of the shipped `rls_app_role.sql` interface; run it inside your change window, not from a shared terminal.

**At this point nothing has changed for the running app** — it still connects as `kartela`. RLS policies do not exist yet.

---

## 5. Phase 2 — Apply the RLS migration (owner role)

### 5.1 Rehearse on staging / throwaway DB first (gate — do not skip)

The canonical rehearsal is `scripts/test-rls.sh`: it creates a throwaway database on the target server, applies all migrations as owner, creates `kartela_app`, seeds two tenants, and asserts isolation/fail-closed/append-only behavior (12 assertions + immutability-trigger tests). It needs `psql`, `npx` (Prisma) and `python3` **where it runs**, and a reachable `SUPERUSER_URL`.

Options, in preference order:

1. **Staging PostgreSQL** (if it exists): `SUPERUSER_URL='postgresql://postgres:<pass>@STAGING_HOST:5432/postgres' ./scripts/test-rls.sh`
2. **Throwaway container on the VPS** (postgres port is not published, so forward a loopback port):

   ```bash
   DRILL_PASS=$(openssl rand -hex 16)
   docker run -d --name kartela-rls-drill -e POSTGRES_PASSWORD="$DRILL_PASS" \
     -p 127.0.0.1:55432:5432 postgres:16-alpine
   sleep 10
   # from any host that has psql + node + python3 and can reach the port:
   SUPERUSER_URL='postgresql://postgres:<the-DRILL_PASS>@<host>:55432/postgres' ./scripts/test-rls.sh
   docker rm -f kartela-rls-drill
   ```

3. **Fully manual VPS equivalent** if no node/psql on any reachable host — follow §5.2 against the production DB directly *only after* gate 1–4 are signed off and you accept applying policies while the app is still on the superuser connection (safe: superusers bypass RLS, so applying the migration changes nothing for the running app until §6).

**Expected suite output:** `==> RLS + immutability test suite PASSED` (exit 0). The suite drops its own test DB on exit.

### 5.2 Apply to the target database (owner role)

```bash
cd /opt/kartela
docker compose -f docker-compose.prod.yml exec -T backend \
  npx prisma migrate deploy --schema=./prisma/schema.prisma
```

This applies `20261221200000_enforce_rls_tenant_isolation` (and anything pending). The migration is idempotent (`IF EXISTS` / `DROP POLICY IF EXISTS`), so a re-run is harmless. Prisma masks the password in connection errors; do not run this under `set -x`.

**Verify (per-step):**

```bash
# migration recorded
$PSQL -Atc "SELECT count(*) FROM _prisma_migrations
           WHERE migration_name='20261221200000_enforce_rls_tenant_isolation' AND finished_at IS NOT NULL;"   # 1
# RLS enabled + forced on 38 tables (pg_class carries both flags)
$PSQL -Atc "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
           WHERE n.nspname='public' AND c.relkind='r' AND c.relrowsecurity AND c.relforcerowsecurity;"   # 38
# one tenant_isolation policy per tenant table
$PSQL -Atc "SELECT count(*) FROM pg_policies WHERE schemaname='public' AND policyname='tenant_isolation';"   # 37
# audit_logs append-only policy set
$PSQL -c "SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='audit_logs' ORDER BY policyname;"
#   -> audit_logs_delete_bypass | audit_logs_insert | audit_logs_select  (no UPDATE policy)
# FORCE flag actually set
$PSQL -Atc "SELECT relname FROM pg_class WHERE relnamespace='public'::regnamespace
           AND relkind='r' AND relrowsecurity AND NOT relforcerowsecurity;"   # empty
```

**App behavior right now: unchanged.** The running backend is still `kartela` (superuser) and bypasses everything. This is the safest possible moment to have applied the migration.

---

## 6. Phase 3 — Switch the backend to `kartela_app` (THE cutover — human step)

This is the only step that changes live behavior. It requires editing `/opt/kartela/.env` **on the VPS** (human access; the repo never contains `.env`).

1. Open a maintenance window. Announce expected brief backend downtime (one container recreate).
2. Edit `/opt/kartela/.env` (`chmod 600` the file; never commit it):

   ```
   # OLD (superuser — do NOT keep this as the app connection):
   # DATABASE_URL=postgresql://kartela:<POSTGRES_PASSWORD>@postgres:5432/kartela_emr?schema=public
   # NEW:
   DATABASE_URL=postgresql://kartela_app:<APP_DB_PASSWORD>@postgres:5432/kartela_emr?schema=public
   ```

   Keep `POSTGRES_PASSWORD`/`POSTGRES_USER` in `.env` unchanged — they remain the **owner/maintenance** credentials used for migrations, backups and emergencies.
3. Recreate the backend so the new URL is picked up:

   ```bash
   cd /opt/kartela
   docker compose -f docker-compose.prod.yml up -d backend
   ```

4. **Verify immediately:**

   ```bash
   # container healthy + connected as the new role
   docker compose -f docker-compose.prod.yml ps backend
   docker compose -f docker-compose.prod.yml logs --since 2m backend | grep -iE 'error|fail' || echo NO_ERRORS
   $PSQL -c "SELECT usename FROM pg_stat_activity WHERE datname='kartela_emr' AND usename='kartela_app';"  # >= 1 row
   # app-level health
   curl -s -o /dev/null -w '%{http_code}\n' http://localhost/api/v1/health/ready   # 200
   ```

5. **Functional smoke tests (in order):**
   - Log in as a real clinic user → dashboard loads (patient list non-empty for that tenant).
   - Create/read an appointment, open a patient file (exercises `prisma.client` tenant tx).
   - Platform-admin login (`/admin/*`) still works (runs under `runWithoutRls` — bypass path).
   - Trigger a login on a *second* tenant and confirm tenant A's data is not visible (the app-layer proof; the DB-layer proof is the RLS suite).
   - Watch backend logs for `prisma.client` fail-closed throws (§8) during the first hour.

**If anything here fails: roll back per §9 Option A (fastest) before debugging further.**

---

## 7. Phase 4 — Post-cutover DB verification (read-only probes)

Run these as `kartela_app` to prove enforcement is live **on the production database**. Replace `<TENANT_A_ID>` / `<TENANT_B_ID>` with two real tenant ids (query `SELECT id, name FROM tenants LIMIT 5;` as owner — ids are not secrets). The probes run inside the compose data network via `docker compose exec`; the password is read into a variable with hidden input so it never appears in argv or shell history:

```bash
read -rs APP_DB_PASSWORD   # paste the kartela_app password; input hidden, not echoed
PROBE() { docker compose -f docker-compose.prod.yml exec -T \
  -e PGPASSWORD="$APP_DB_PASSWORD" \
  postgres psql -h postgres -U kartela_app -d kartela_emr -Atc "$1"; }

# 1. Fail-closed: no tenant context => zero rows
PROBE 'SELECT count(*) FROM patients;'                       # expect 0
# 2. Tenant A sees only tenant A
PROBE "SET app.current_tenant_id='<TENANT_A_ID>'; SELECT count(*) FROM patients;"   # > 0 (if tenant has patients)
# 3. Tenant B sees zero of tenant A's patients
PROBE "SET app.current_tenant_id='<TENANT_B_ID>'; SELECT count(*) FROM patients p
      WHERE p.tenant_id='<TENANT_A_ID>';"                    # expect 0
# 4. Cross-tenant write is rejected
PROBE "SET app.current_tenant_id='<TENANT_B_ID>';
      INSERT INTO patients (id, tenant_id, first_name, last_name) VALUES ('rls-probe-1','<TENANT_A_ID>','RLS','PROBE');"
      # expect: ERROR 42501 row-level security — ANY rejection is a PASS;
      #         a SUCCESSFUL insert means RLS is not enforcing -> roll back (§9)
# 5. Audit logs are append-only for the app role
PROBE "SET app.current_tenant_id='<TENANT_A_ID>'; UPDATE audit_logs SET action='x' WHERE id IS NOT NULL;"
      # expect: ERROR 42501 (no UPDATE policy)
unset APP_DB_PASSWORD
```

**Probe 4 inserts a row only if RLS is somehow broken** — that is the point: a successful INSERT means isolation is OFF and you must roll back (§9). On failure nothing is written. Delete `rls-probe-1` only via the owner role if RLS were broken (it will not exist otherwise).

---

## 8. Phase 5 — Monitoring window (first 48 hours, per 03-security.md §5.5)

- `docker compose logs -f backend | grep -iE 'tenant|RLS|row-level|42501'` — fail-closed throws from `prisma.client` mean a code path lost tenant context; treat each occurrence as a bug to fix, not to bypass.
- Zero-row anomalies: dashboard lists that suddenly render empty; recall sweep / offline-invoice job processing 0 records (watch `billing` logs); monitoring queries returning nothing.
- `SELECT count(*) FROM pg_stat_activity WHERE usename='kartela_app';` — expected pool size.
- Keep the §7 probes ready as a 5-minute re-check.
- Do **not** "fix" failures by re-pointing the app at the superuser URL except via the formal rollback (§9).

---

## 9. ROLLBACK procedure

### Trigger conditions (any one)
- Backend 5xx storm or login/dashboard failure after the §6 switch.
- Legitimate cross-tenant-allowed operations failing (e.g. platform-admin pages) because a bypass path is broken.
- Background jobs silently processing zero rows.
- Any suspicion that RLS is partially enforcing in an untested way.

### Option A — Revert the role (fastest; ~1 minute; keeps policies in place)

Superusers bypass RLS, so pointing the backend back at the owner URL deactivates enforcement instantly without touching schema:

1. Edit `/opt/kartela/.env`: set `DATABASE_URL=postgresql://kartela:<POSTGRES_PASSWORD>@postgres:5432/kartela_emr?schema=public` (the pre-rollout value recorded in §3.2/§3.5).
2. `docker compose -f docker-compose.prod.yml up -d backend`
3. Verify health + one tenant login. Done — the system is back to pre-rollout behavior (app-level isolation only).
4. `kartela_app` and the policies can stay; they are inert for the superuser connection. Investigate, fix, and re-attempt §6 when ready.

### Option B — Disable RLS entirely (owner role; use if policies themselves are suspect)

```bash
# As owner (kartela) via $PSQL:
$PSQL -v ON_ERROR_STOP=1 -c "
DO \$\$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
    EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t.tablename);
    EXECUTE format('ALTER TABLE %I DISABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END \$\$;"
```

That deactivates every policy without dropping them (fast, fully reversible). If you also need the policies gone (e.g. before a schema change):

```bash
$PSQL -v ON_ERROR_STOP=1 -c "
DO \$\$
DECLARE p record;
BEGIN
  FOR p IN SELECT schemaname, tablename, policyname FROM pg_policies WHERE schemaname='public' LOOP
    EXECUTE format('DROP POLICY %I ON %I', p.policyname, p.tablename);
  END LOOP;
END \$\$;"
```

**Notes on rollback correctness:**
- The migration stays recorded in `_prisma_migrations`; `prisma migrate deploy` will NOT re-apply it. To re-enable later, re-run the migration SQL manually as owner (it is idempotent):
  `docker compose -f docker-compose.prod.yml exec -T postgres psql -U kartela -d kartela_emr < prisma/migrations/20261221200000_enforce_rls_tenant_isolation/migration.sql`
  (or `prisma migrate resolve --applied` bookkeeping is not needed if you re-run the SQL directly).
- Disabling RLS also removes the `audit_logs` append-only protection. Acceptable only for the duration of an incident; re-enable promptly and note the window in the incident log.
- Dropping the role (last resort): `DROP ROLE kartela_app;` after reverting `DATABASE_URL` (Option A first — dropping a role with active connections fails).

### What rollback does NOT do
- It never restores data (nothing in this rollout deletes or mutates user data — the migration is policy-only). If you suspect data damage, that is a separate incident: restore from backup via `scripts/restore-drill.sh`-verified dumps.

---

## 10. Known caveats & follow-ups (do not forget)

1. **Deploy pipeline must run migrations as owner.** `deploy.sh` step 8 runs `prisma migrate deploy` inside the backend container using the container's `DATABASE_URL` — after §6 that is `kartela_app`, which cannot do DDL. Until the pipeline is changed (out of scope for this runbook), run migrations explicitly as owner before/after each deploy:
   `docker compose -f docker-compose.prod.yml exec -T backend -e DATABASE_URL='postgresql://kartela:<POSTGRES_PASSWORD>@postgres:5432/kartela_emr?schema=public' npx prisma migrate deploy --schema=./prisma/schema.prisma`
   (pass the URL via `-e` inside the container command; avoid pasting it into shared terminals). Track as a P1 ops item to fix `deploy.sh`/CI properly (OPS-C3).
2. **SEC-08 open:** the `bypass_rls` hatch is still global (~92 `runWithoutRls` call sites). The rollout does not narrow it; the hardening backlog does.
3. **12-model DDL gap (DB-102):** if production was ever bootstrapped only via `prisma migrate deploy`, some tables (`platform_admins`, `sms_logs`, `notifications`, …) may be missing. §5.2's verification counts assume a converged schema; if `migrate deploy` errors on missing relations, resolve DB-102 first.
4. **Backups/restore:** keep `scripts/backup.sh` running unchanged — it dumps as the owner role and is unaffected by the app-role switch.
5. **Record the rollout** (date, operator, migration output, probe results) in the ops log; attach the §7 probe outputs as evidence.

---

## 11. Steps that genuinely require human / production access

| Step | Why it cannot be automated from the repo |
|------|------------------------------------------|
| §1 gate 1 — credential rotation sign-off | Requires VPS `.env` access + password manager + stakeholder approval (see `docs/CREDENTIAL_ROTATION.md`). |
| §3.1 — production backup | Requires VPS docker access. |
| §6 — editing `/opt/kartela/.env` and recreating the backend | `.env` is never in the repo; only a human on the VPS can change it. This is the deliberate human gate. |
| §7 — real tenant ids + smoke tests with real users | Requires knowledge of live tenants and user coordination. |
| Any rollback execution | Same VPS access; deliberately manual. |

*Runbook authored 2026-12-21 from repo state at branch `phase0-audit-2026-12`. No production system was accessed in its preparation.*
