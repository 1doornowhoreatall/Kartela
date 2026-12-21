# Kartela.al — Credential Rotation & Secrets Hygiene

**Scope:** production credential rotation checklist for the Kartela.al EMR (Docker Compose + Caddy VPS; PostgreSQL 16 + Redis 7). Driven by Phase 0 audit findings **SEC-04** (seeded demo accounts), **SEC-05 / OPS-C1** (Redis password leaked in git history), **OPS-M8** (secrets handling), and `audit-reports/phase0-2026-12/03-security.md` §5 gate 1: *"Rotate first" — this checklist must complete before the RLS rollout (`docs/RLS_ROLLOUT.md`).*

**Ground rules (apply to every section):**

1. **`.env` is never committed.** It lives only at `/opt/kartela/.env` on the VPS with `chmod 600`. Verify at any time:

   ```bash
   git ls-files | grep -E '(^|/)\.env' && echo LEAK || echo CLEAN     # must print CLEAN
   git check-ignore -v .env                                            # must show a .gitignore rule
   ```

2. **Never echo secret values.** Generate with `openssl`, write straight into `.env` (editor) or the password manager. Checks below use `grep -c` / `grep -q` so they print counts/exit codes, never values. Avoid `docker compose config` (it prints resolved secrets) — use `docker compose config --quiet` for validation only. Remember `docker inspect` and the Redis healthcheck command line expose env values to anyone with docker-group access (documented residual risk, OPS-M8).
3. **Every new secret goes into the team password manager** at the moment it is created. Old values are deleted from the password manager only after the new one is verified working.
4. **Rotate in the order below.** Redis first (it is the actively leaked one); the rest in a planned window.

---

## 1. Redis password — SEC-05 / OPS-C1 (URGENT: leaked in git history)

**Finding:** `git show ac105c8:docker/redis.conf` contains a hardcoded `requirepass` value. The working tree is clean (password is injected via compose `--requirepass ${REDIS_PASSWORD}`), but the repo history is/was public, so **treat the old value as compromised**. Anyone with repo read access could have authenticated to production Redis: cache poisoning, rate-limit-counter tampering, webhook-idempotency bypass.

**Do NOT reprint the old value anywhere.** Reference the commit only.

### Procedure (VPS, maintenance window ~1 min)

```bash
cd /opt/kartela
# 1. Generate the new password (capture once, store in password manager):
NEW_REDIS_PASS=$(openssl rand -hex 24)
#    -> save to password manager as 'redis/prod', then edit /opt/kartela/.env:
#       REDIS_PASSWORD=<new value>
#       REDIS_URL=redis://:<new value>@redis:6379     (both lines carry it)
chmod 600 .env
# 2. Recreate redis, then backend (backend holds REDIS_PASSWORD/REDIS_URL in its env):
docker compose -f docker-compose.prod.yml up -d redis
docker compose -f docker-compose.prod.yml up -d backend
```

### Verification

```bash
# Load the new password into a shell variable WITHOUT printing it
# (note: the redis container does NOT carry REDIS_PASSWORD as an env var —
# compose interpolates it only into the command line, same exposure as the
# healthcheck, documented residual risk OPS-M8):
REDIS_NEW="$(grep '^REDIS_PASSWORD=' /opt/kartela/.env | tail -1 | cut -d= -f2-)"

# 1. new password works:
docker compose -f docker-compose.prod.yml exec -T redis \
  sh -c 'redis-cli --no-auth-warning -a "$1" ping' _ "$REDIS_NEW"    # -> PONG

# 2. old password is REJECTED (export the OLD value locally first; it must NOT appear in shell history — read it from your password manager):
#    OLD_REDIS_PASS=<old value>  (set in the current shell only)
docker compose -f docker-compose.prod.yml exec -T redis \
  sh -c 'redis-cli --no-auth-warning -a "$1" ping' _ "$OLD_REDIS_PASS"  # -> WRONGPASS/NOAUTH error, no PONG
unset REDIS_NEW OLD_REDIS_PASS

# 3. app is healthy with the new password:
curl -s -o /dev/null -w '%{http_code}\n' http://localhost/api/v1/health/ready    # 200
docker compose -f docker-compose.prod.yml logs --since 5m redis backend | grep -iE 'NOAUTH|WRONGPASS|error' || echo REDIS_CLEAN
```

### History scrubbing (optional, decide deliberately)

- **Making the repo private (§6) is the recommended primary control.** Rotation already neutralizes the leak.
- `git filter-repo` to remove `ac105c8`'s secret: **only** if the repo stays public; it rewrites all history, breaks every existing clone, requires force-push, and every contributor/CI must re-clone. Coordinate first; it is optional once the password is rotated.
- Check whether the old value was ever reused elsewhere: search password manager + any config management for it; it must not appear in any other system.

---

## 2. Seeded demo accounts — SEC-04 (known password `Password123!`)

**Finding (historical):** `database/seed.sql` + `backend/scripts/seed-demo-accounts.ts` create 8 accounts, all with password `Password123!` (bcrypt hash `$2b$10$0aYp5HuTQGC62M2mYUVaQOzsthIev9PPreGXtFCGMsMnaU8bp6v1q` is committed in `seed.sql:90`). *Update (cycle 5): `database/seed.sql` was deleted together with the legacy SQL tree; the surviving seeder is `backend/scripts/seed-demo-accounts.ts`, run via root `npm run seed` / `npm run db:seed`.*

`superadmin@kartela.al` (platform/super-admin), `clinic_owner@kartela.al`, `doctor@kartela.al`, `nurse@kartela.al`, `receptionist@kartela.al`, `lab@kartela.al`, `accountant@kartela.al`, `patient@kartela.al`.

### 2.1 Determine whether any of them exist in production

```bash
cd /opt/kartela
PSQL() { docker compose -f docker-compose.prod.yml exec -T postgres psql -U kartela -d kartela_emr "$@"; }
PSQL -c "SELECT id, email, role, is_active, mfa_enabled, created_at
        FROM users
        WHERE email IN ('superadmin@kartela.al','clinic_owner@kartela.al','doctor@kartela.al',
                        'nurse@kartela.al','receptionist@kartela.al','lab@kartela.al',
                        'accountant@kartela.al','patient@kartela.al')
           OR password_hash = '\$2b\$10\$0aYp5HuTQGC62M2mYUVaQOzsthIev9PPreGXtFCGMsMnaU8bp6v1q';"
# also check the platform-admin table if it exists in this deployment:
PSQL -Atc "SELECT to_regclass('public.platform_admins');"   # NULL => table absent (known DB-102 gap); else query it too
```

**If zero rows:** production was never seeded — good. Still complete §2.3 (preventive) and move on.
**If rows exist:** every one of those accounts is known-compromised. Treat as an active incident: review access/audit logs for them first (`SELECT * FROM audit_logs WHERE ...` on their user ids), then remediate below.

### 2.2 Remediate (choose per account)

**Preferred — disable + revoke sessions, then delete or rotate via the app:**

```bash
# As owner role (kartela). Disabling is instant and reversible; session revocation
# kills refresh tokens. One transaction via heredoc (quoted 'SQL' => no shell expansion).
docker compose -f docker-compose.prod.yml exec -T postgres \
  psql -U kartela -d kartela_emr -v ON_ERROR_STOP=1 <<'SQL'
CREATE TEMP TABLE demo_ids AS
SELECT id FROM users
WHERE email IN ('superadmin@kartela.al','clinic_owner@kartela.al','doctor@kartela.al',
                'nurse@kartela.al','receptionist@kartela.al','lab@kartela.al',
                'accountant@kartela.al','patient@kartela.al')
   OR password_hash = '$2b$10$0aYp5HuTQGC62M2mYUVaQOzsthIev9PPreGXtFCGMsMnaU8bp6v1q';
UPDATE users SET is_active = false, updated_at = now()
WHERE id IN (SELECT id FROM demo_ids);
DELETE FROM user_sessions WHERE user_id IN (SELECT id FROM demo_ids);
SELECT count(*) AS disabled_rows FROM demo_ids;
SQL
# NOTE: each psql statement above runs in its own implicit transaction unless you
# wrap the heredoc in BEGIN/COMMIT; for an incident response, disabling + session
# revocation are both individually safe to re-run.
```

Then, per account:
- **Pure demo rows** (no real appointments/prescriptions/invoices referencing them): delete only after checking FK dependents — e.g. for `doctor@kartela.al`:
  `PSQL -c "SELECT count(*) FROM appointments WHERE doctor_id = (SELECT id FROM users WHERE email='doctor@kartela.al');"`
  (and similarly prescriptions, invoices, audit trails for each address). Only delete when dependent-row counts are understood; otherwise keep the row disabled.
- **Accounts that must survive** (e.g. a real clinic owner created from the template): force a password reset through the **application** (forgot-password flow or admin reset) with a unique strong password, then require MFA re-enrollment. Do **not** hand-write bcrypt hashes into SQL.
- **`superadmin@kartela.al` / any SUPER_ADMIN:** verify who actually needs platform admin. Legitimate platform admins should be provisioned via `backend/scripts/create-platform-admin.ts` with individual credentials and MFA — never the seeded row.

### 2.3 Preventive: demo seeding must be impossible in production

| Control | State / action |
|---------|----------------|
| `deploy.sh` seeding gate | Only seeds when `SEED_DEMO_ACCOUNTS=true` (default false). **Confirm** `SEED_DEMO_ACCOUNTS` is unset/false in the VPS environment and in CI secrets. |
| `deploy.sh` credential echo | Fixed in Phase 0: credentials are never echoed; it prints a loud warning if seeding ever ran. Verify `/opt/kartela/deploy.sh` contains the `SECURITY (Phase 0)` warning block. |
| Frontend demo exposure | `NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS=false` in production `.env` (deploy.sh writes this; confirm). |
| `backend/scripts/seed-demo-accounts.ts` | Dev-only. Never run it against production (it upserts `ON CONFLICT (email) DO UPDATE password_hash` — running it would **re-impose** `Password123!`). If it was ever run in prod, §2.2 applies to all 8 accounts. |
| `database/seed.sql` | Removed in cycle 5 (deleted with the legacy SQL tree). The hazard no longer exists in the repo; if a database was ever seeded from it, §2.2 still applies to those rows. |
| Future demo tenants | Generate random passwords (`openssl rand -base64 12`), deliver once via a secure channel, never a fixed password. |

### 2.4 Verification

```bash
# 1. Login with Password123! must FAIL for every seeded address (use the app login page / API).
# 2. DB check — no active account may carry the known hash:
PSQL -Atc "SELECT count(*) FROM users WHERE is_active
          AND password_hash = '\$2b\$10\$0aYp5HuTQGC62M2mYUVaQOzsthIev9PPreGXtFCGMsMnaU8bp6v1q';"   # expect 0
# 3. No live sessions for demo accounts:
PSQL -Atc "SELECT count(*) FROM user_sessions s JOIN users u ON u.id=s.user_id
          WHERE u.email LIKE '%@kartela.al' AND u.email IN ('superadmin@kartela.al','clinic_owner@kartela.al','doctor@kartela.al','nurse@kartela.al','receptionist@kartela.al','lab@kartela.al','accountant@kartela.al','patient@kartela.al');"   # expect 0
# 4. Review audit/access logs for the demo accounts over the exposure window (who logged in, from where).
```

---

## 3. JWT / refresh / admin secrets

**Why:** any secret that existed in a template, was echoed in logs, or predates the Phase 0 `deploy.sh` fixes should be rotated. All three are `:?`-required by compose, so the app fails fast if they vanish — rotate carefully, one window.

| Variable | Effect of rotation |
|----------|--------------------|
| `JWT_SECRET` | All access tokens become unverifiable → every user must log in again (short TTL already limits exposure; §3 of the security audit). Stateless tokens signed with the old key are rejected because verification uses the new key. |
| `REFRESH_JWT_SECRET` | All refresh tokens invalidated → no silent re-login; users fully re-authenticate. |
| `ADMIN_JWT_SECRET` | Platform-admin sessions end; admins log in again via the admin cookie flow. |

### Procedure

```bash
cd /opt/kartela
# Generate three DISTINCT secrets (never reuse):
openssl rand -base64 32   # -> JWT_SECRET            (store in password manager)
openssl rand -base64 32   # -> REFRESH_JWT_SECRET
openssl rand -base64 32   # -> ADMIN_JWT_SECRET
# Edit /opt/kartela/.env (all three keys), then:
chmod 600 .env
docker compose -f docker-compose.prod.yml config --quiet   # validate, prints nothing sensitive
docker compose -f docker-compose.prod.yml up -d backend
```

### Verification

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://localhost/api/v1/health/ready   # 200
# Fresh login works; an OLD access token now returns 401 (test with a pre-rotation token).
# Admin login (platform admin cookie flow) works; pre-rotation admin token rejected.
docker compose -f docker-compose.prod.yml logs --since 5m backend | grep -iE 'jwt|token|error' || echo JWT_CLEAN
```

---

## 4. Prescription signing key — `PRESCRIPTION_SIGNING_KEY`

**Caution — this one has data consequences.** `LocalSignatureProvider` (SIGNATURE_PROVIDER=local) produces HMAC-SHA256 signatures over `tenantId:doctorId:patientId:payload:signedAt`. The repo has **no verification endpoint** — signatures are write-only today — so rotating the key does not break any running feature. However, **existing finalized prescriptions were signed with the old key** and cannot be reproduced or independently verified after rotation.

### Procedure

1. Decide with clinical/compliance owner whether historical signature verifiability matters. If yes: **escrow the old key** in the password manager (label: `prescription-signing-key-pre-<date>`, do not delete) before rotating.
2. `openssl rand -base64 32` → new value into `.env` → `docker compose -f docker-compose.prod.yml up -d backend`.
3. **Verify:** finalize a test prescription → it signs without error; backend logs clean. Record the rotation date in the ops log so future signature audits know which key range applies to which records.
4. Longer term (out of scope here): move to a real PKI provider (Akshi) for production — the local HMAC provider is explicitly development-grade (`signature.provider.ts` warnings).

---

## 5. MFA encryption key — `MFA_ENCRYPTION_KEY` (LOCKOUT RISK)

**Caution:** TOTP secrets are stored encrypted with this key. Rotating it **without re-encrypting existing stored secrets makes every enrolled user's MFA undecryptable** — they cannot pass the second factor until MFA is reset. There is no re-encryption tool in the repo.

### Procedure (only in a maintenance window, with user notice)

1. Generate: `openssl rand -base64 32` → `.env` (`MFA_ENCRYPTION_KEY`).
2. `docker compose -f docker-compose.prod.yml up -d backend`.
3. **Immediately after:** force MFA re-enrollment for all affected users. Options, in order of preference:
   - Announce a re-enrollment campaign: users whose TOTP fails are walked through re-enrollment (the app's MFA setup flow); support-reset those locked out.
   - Or proactively clear MFA state for all users via the app/admin tooling so everyone re-enrolls deliberately:
     `PSQL -c "UPDATE users SET mfa_enabled = false;"` — **only** after confirming how the app treats stored secrets for `mfa_enabled=false` users, and only with clinical sign-off. Prefer the announced campaign.
4. **Verify:** a test user re-enrolls TOTP → logs in with a fresh code → success; a user who has not re-enrolled is either blocked or cleanly prompted (decide and document which).

If lockout risk is unacceptable right now: defer this rotation to the same window as a planned MFA reset campaign; do not rotate it silently.

---

## 6. Remaining secrets & the repo-visibility decision

### 6.1 Checklist for the rest

| Secret | Action | Verification |
|--------|--------|--------------|
| `CRON_SECRET` | Rotate (`openssl rand -hex 24`) → `.env` → `up -d backend`; cron scripts pick it up from env. Old default `internal-cron-secret` must never appear (code now fails closed on it — SEC-06). | Internal cron endpoint returns 200 with the new secret and 401 with the old one (test via the reachable cron path). |
| `POSTGRES_PASSWORD` / DB | Rotate via `ALTER USER kartela WITH PASSWORD '<new>';` run **inside** the postgres container (changing compose env alone does nothing after initdb), then update `POSTGRES_PASSWORD` **and** `DATABASE_URL` in `.env`, then `up -d backend`. Do this in the same window as the RLS cutover if possible (see RLS_ROLLOUT.md §10.1 — owner URL is used for migrations). | `pg_isready` + one owner-role query + backend `/health/ready` 200. |
| `POKPAY_WEBHOOK_SECRET` + PokPay keys | Rotate in the PokPay merchant portal, update `.env`, `up -d backend`. Verify a test webhook signature validates. | Webhook test event processed; old-secret-signed event rejected. |
| SMTP credentials (`SMTP_USER`/`SMTP_PASS`) | Rotate at the mail provider; update `.env`. | Send a test password-reset email end-to-end. |
| Google OAuth client | Client IDs are public by design (June audit SEC-007: no action). If a client *secret* exists anywhere, rotate it in Google Cloud Console. | — |
| SSH / VPS host creds | Out of scope for this doc, but flagged by ops (DEV-H1): CI uses SSH password + root. Move to keys, disable password auth — separate hardening task. | — |

### 6.2 Repo visibility: make it PRIVATE

**Decision required now.** The history contains at least the Redis password (SEC-05) and demo credential material. Rotation neutralizes the Redis leak, but:

1. GitHub → repo **Settings → General → Danger Zone → Change visibility → Make private**.
2. Consequences to communicate: GitHub Pages/Actions minutes for private repos, contributor access must be granted, forks of the public repo retain their own history (check for forks: repo page → Insights or contact GitHub Support to detach).
3. After going private, re-audit history for any other secret with:
   `git log --all --oneline -S 'requirepass'` and `git log --all --oneline -S 'Password123!'` (prints commits, not values).
4. `git filter-repo` scrubbing remains optional (see §1) — with the repo private and the password rotated, the marginal benefit is low and the clone-breaking cost is high.

---

## 7. Sign-off sheet

| # | Item | Owner | Date | Verified (Y/N) |
|---|------|-------|------|----------------|
| 1 | Redis password rotated; old value rejected; history decision made | | | |
| 2 | Demo accounts: production checked; seeded rows disabled/deleted/rotated; sessions revoked; seeding gated off | | | |
| 3 | JWT_SECRET / REFRESH_JWT_SECRET / ADMIN_JWT_SECRET rotated; login + admin login verified | | | |
| 4 | PRESCRIPTION_SIGNING_KEY rotated (old key escrowed if required) | | | |
| 5 | MFA_ENCRYPTION_KEY rotated **with** re-enrollment plan (or formally deferred) | | | |
| 6 | CRON_SECRET, DB password, PokPay, SMTP rotated | | | |
| 7 | Repo made private; history re-audited | | | |
| 8 | `.env` confirmed untracked (`git ls-files` CLEAN) and `chmod 600` | | | |

**Gate:** RLS production rollout (`docs/RLS_ROLLOUT.md`) must not start until items 1–3 and 8 are signed.

*Authored 2026-12-21 from repo state at branch `phase0-audit-2026-12`. No production systems were accessed; no secret values are reproduced in this document.*
