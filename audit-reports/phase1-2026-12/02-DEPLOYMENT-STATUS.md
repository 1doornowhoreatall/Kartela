# Kartela.al — VPS deployment status (2026-12-21, evening CET)

**Deployed from:** local `deploy/phase1` (pushed to `1doornowhoreatall/Kartela` as `deploy/phase1`; HEAD `1a4ae95` + Caddy Flexible-compat commit) — merges of `fix/ops-phase1`, `fix/canonical-domain`, `fix/deps-prod-audit` plus the application remediation commits `8e3bbba` / `9185b32`. `origin/main` and open PRs #38–#40 do **not** yet contain all of these fixes.

**Host:** `167.104.219.243` (`kartela-al`, Ubuntu 24.04.4, 4 vCPU / 8 GB / 100 GB, Europe/Tirane).  
**Origin stack:** Docker Compose project `kartela` in `/opt/kartela`: `postgres:16-alpine` (UID 70), `redis:7-alpine`, `kartela-backend:latest` (Node 22.24, Nest), `kartela-frontend:latest` (Node 22.24, Next 16.5.3), `caddy:2-alpine`. All five containers healthy at last check.  
**Database:** 26 migrations applied; `kartela_app` (NOSUPERUSER/NOBYPASSRLS) is the application role; `_prisma_migrations` revoked from it; verified fail-closed (`patients` with no tenant context = 0) and verified owner-scoped reads work.

---

## 1. Public reachability — live, with a Flexible-mode compatibility warning

| Check | Result |
|---|---|
| Origin HTTPS (forced to 127.0.0.1): `https://api.kartela.al/api/v1/health/ready` | **200**, `{database:"ok",redis:"ok"}` |
| Origin HTTPS frontend: `https://kartela.al/` | **200** (86 KB) |
| Origin admin UI: `https://kartela.al/admin/login` | **200** |
| `https://app.kartela.al/` at origin | **301 → https://kartela.al/** |
| Public `https://kartela.al/`, `/login`, `/admin/login` | **200** (verified 19:51 CET) |
| Public `https://api.kartela.al/api/v1/health/ready` | **200** (`database:"ok",redis:"ok"`) |
| Public `https://app.kartela.al/` | **301 → https://kartela.al/** |
| Public owner login → `/auth/me` → `/dashboard` | **200** (cookie + session accepted over Cloudflare) |
| Public admin login → `/admin/auth/me` → CSRF token → `/admin/tenants` | **200** / 64-hex token / **200**, 1 tenant |
| Browser: anonymous `GET /` | stays on `/`; `/auth/me` 401 + `/auth/refresh` 401; hero visible; **no redirect** |
| Browser: anonymous `GET /dashboard` | **307 → `/login?returnTo=%2Fdashboard`** (protected routes still guarded) |
| Browser: owner login → `/dashboard` → back to `/` | `/dashboard` OK; `/` stays `/` and shows Dashboard links |
| Browser: admin login → `/admin` | `/admin` renders platform overview |
| `npx playwright test tests/e2e/smoke.spec.ts` (desktop + mobile) against production | **8/8 passed** |
| Direct public `167.104.219.243:80/443` | blocked by UFW (only Cloudflare ranges allowed) |

**What happened:** the origin originally used Caddy's internal CA and `526` appeared. Caddy was switched to automatic HTTPS; Let's Encrypt **HTTP-01 succeeded through Cloudflare** for all three hostnames (Cloudflare passes `/.well-known/acme-challenge/*` to origin port 80). The zone was then found to be in **Flexible** mode: Cloudflare connected to origin port 80, Caddy answered with a 308 redirect to HTTPS, and the browser looped (`ERR_TOO_MANY_REDIRECTS`).

**Resolution:** the Caddyfile now has an explicit compatibility handler. Requests on origin port 80 carrying `X-Forwarded-Proto: https` (Cloudflare's Flexible marker) are served by the app; all other HTTP requests still redirect to HTTPS. Public traffic is therefore **200** while the zone remains Flexible. Caddy's Let's Encrypt certs remain active on 443 and renew correctly (forced a live renewal on 2026-12-21: `authorization finalized`, `certificate obtained successfully`, valid until 2027-03-21).

**Security warning — switch the zone to Full (strict) when possible.** In Flexible mode the browser↔Cloudflare leg is HTTPS, but the Cloudflare↔VPS leg is plaintext. That is acceptable only because the site currently contains one test/ops tenant and no real PHI. Cloudflare Dashboard → zone `kartela.al` → **SSL/TLS → Overview → Encryption mode → Full (strict)**. No server change is needed: the origin already presents valid Let's Encrypt certs for `kartela.al`, `api.kartela.al` and `app.kartela.al`, and the HTTPS vhosts (200) take over automatically; the HTTP fallback simply stops being used. Do not use `Flexible`/`Off` once real clinical data is entered.

Verify from anywhere:
```bash
curl -fsS https://kartela.al/ -o /dev/null
curl -fsS https://api.kartela.al/api/v1/health/ready
```

---

## 2. VPS hardening applied

- **SSH:** root login disabled; password authentication disabled; only `kartela` (UID 1000, sudo, docker group, NOPASSWD sudo) with an ed25519 key; `AllowUsers kartela`, `MaxAuthTries 3`, X11/TCP forwarding off. Key: `C:\Users\fshah\.ssh\kartela_vps_ed25519` (public has no passphrase). Root console password rotated and stored at `C:\Users\fshah\.ssh\kartela_vps_root_password.txt` (600/ACL-restricted). The old root password is no longer valid.
- **Firewall:** UFW default deny; SSH 22 allowed; HTTP/HTTPS only from current Cloudflare IPv4/IPv6 ranges (51 rules). Direct 80/443 from the internet is blocked; verified.
- **fail2ban:** sshd jail active, 5 tries/10 min, 1 h ban; brute-force IPs are being banned (2 banned at first check, more since).
- **Updates:** unattended-upgrades enabled; package lists refreshed; Node 22 LTS base images (Node 20 is EOL as of 2026-04-30).
- **Other:** timezone Europe/Tirane, NTP active; hostname `kartela-al`; Docker 29.1.3 / Compose 2.40.3; no root password auth; `/opt/kartela/.env` mode 600; backups dir mode 700; backups mode 600 (including uploads tar).
- **Not configured (needs external credentials/target):** SMTP (no mailbox/API key), PokPay credentials, Google OAuth client, offsite backup target (`AWS_S3_BUCKET`/`RCLONE_REMOTE`/`BACKUP_UPLOAD_COMMAND`), alert webhook (`ALERT_WEBHOOK`), Cloudflare API token.

---

## 3. Application changes deployed (not in `main`/PRs #38–#40)

- **Prescription lifecycle:** replaced the `RETURN OLD` trigger with proper UPDATE→NEW / DELETE→OLD semantics; added migration `20261228000000_fix_prescription_trigger_and_seed_plans`. Verified end-to-end: `POST /prescriptions/:id/finalize` now returns **FINALIZED** with signature and timestamp and persists in PostgreSQL. Drafts remain editable; FINALIZED rows still reject mutation.
- **PATIENT authorization:** fails closed in `JwtStrategy`, login, MFA-verify, Google auth, invoice PDF, telemedicine messages, consent, appointment history and document fetch; `patient_id` is now included in login/verifyMFA/Google responses and the frontend session store. Verified:
  - an unlinked PATIENT account (patient_id null) is rejected at login with 401;
  - a linked PATIENT sees **only** its own `GET /patients` (1 row), own patient = 200, other patient = **404**, appointments/invoices/documents = 200;
  - owner sees all tenant patients.
- **Refunds:** `Number(p.amount) < 0` so prior partial refunds (Prisma Decimal) are counted; repeated over-refund is capped (real-DB test still recommended).
- **Admin/CSRF:** removed the class-level `PlatformAdminGuard` (login no longer needs an existing token); fixed the CSRF metadata key to `IS_PUBLIC_KEY`; configurable admin cookie domain (`ADMIN_JWT_COOKIE_DOMAIN`); frontend fetches `/admin/csrf-token` and sends `X-CSRF-TOKEN`; removed the dead `adminSession` middleware gate; rewrote `create-platform-admin.ts` for Prisma 7 + required env credentials. Verified live: login 200, `/admin/auth/me` 200, create plan with CSRF 201, delete 200, missing CSRF 401.
- **Filters:** replaced whole-object `@Query() PaginationDto` on appointment, billing, imaging, inventory, lab, notification, prescription and telemedicine message endpoints with explicit bindings + a shared bounded parser. Verified 200 for the previously failing 400 URLs on a plan with the feature enabled.
- **Plans/paywall:** migration seeds **FREE** (0 ALL, max 1 user/50 patients/200 MB) and **PRO** (4,990 ALL/mo, max 10/5000/10 GB, features billing+lab+imaging; AI/telemedicine off). Registration now defaults tenants to FREE and the UI only offers free plans; paid checkout remains a separate flow. `owner@kartela.al` ("Kartela.al Operations") is an internal **comp PRO** tenant for verification; self-registrations get FREE.
- **Other:** monitoring endpoint no longer public; SOAP `diagnoses` PATCH fixed (transactional update + relation create); patient PATCH has a real DTO; notification create uses its own transaction and mark-as-read is user-scoped; patient portal link fixed; Caddyfile vhosts (`kartela.al`, `api.kartela.al`, `app` redirect) with security headers; Node 22 images; LF-safe shell scripts; cron/health scripts talk to the local HTTPS origin (`--resolve 127.0.0.1`, `-k`) so they work while the public edge is down; backup uploads tar is chmod 600; RLS test runner/password quoting fixed in the branch.
- **Landing page redirect bug (fixed after first public launch):** the landing page calls `hydrate()` → `GET /auth/me`; anonymous visitors get 401, and the global API client interceptor then tried `/auth/refresh`, got 401, and did `window.location.href = '/login'`. Every anonymous visitor was bounced from `/` to `/login`. The redirect in `api-client.ts` is now limited to protected `/dashboard*` paths, so `/auth/me` 401 on public pages just leaves the visitor on the page; public pages that receive a 401 no longer navigate. A URL assertion was added to `tests/e2e/smoke.spec.ts` to prevent regression.

**Deliberately disabled for this deployment:** AI (`ai_assist`) and telemedicine (`telemedicine`) are false in the PRO plan, so the Gemini/Jitsi surfaces return 403. `FISCALIZATION_PROVIDER=stub`, `SIGNATURE_PROVIDER=local`, `SMS_PROVIDER=stub` (no DPT/PokPay/Twilio credentials exist yet). Do not treat invoices or prescriptions as legally valid until DPT/AKSHI are configured.

---

## 4. Verification performed on the live stack

| Check | Result |
|---|---|
| Compose services | backend/frontend/postgres/redis healthy, caddy up |
| API readiness | 200, database ok, redis ok |
| Origin frontend / login / admin login | 200 / 200 / 200 |
| Admin login → CSRF token → create plan → delete | 200 → 64-hex token → 201 → 200; without CSRF 401 |
| Registration (FREE) | 201; tenant `FREE`, subscription ACTIVE amount 0; email delivery failed (SMTP not configured) |
| Owner account | verified by SQL (`email_verified=true`), login 200; upgraded to comp PRO |
| SOAP create → prescription create → finalize → read | DRAFT → DRAFT+sig → **FINALIZED+signed_at+sig** in API and DB |
| Filter endpoints | `/appointments?from=…`, `?startDate&endDate`, `/billing/invoices?status=`, `/inventory/items?search=`, `/imaging?modality&status=`, `/labs/orders?patientId=`, `/notifications?unread=`, `/prescriptions?patient_id=`, `/patients?search=` → 200 (PRO) |
| RLS app role without context | `patients` = 0; `tenants` = 1 (no RLS on global table — known gap) |
| Unlinked patient | login 401 “not linked” |
| Linked patient | own list 1 row, other patient 404, portal APIs 200 |
| Backup | DB 23 KB, uploads 88 bytes (empty volume), both **0600**; gzip valid, 54 tables |
| Restore drill | **PASSED** against throwaway DB (restored 26 migrations, patients/appointments/audit counts, dropped cleanly) |
| Cron scripts | healthcheck OK 200/200, monitor OK, reminders 200, audit purge 200 |
| Cron installed (kartela) | backup 02:00, verify 02:30, healthcheck */5, monitor */1, reminders */30, retention 03:00 |
| Backup offsite | **not configured** — script warns and exits 0 (local only) |
| Alerting | **not configured** — logs only until `ALERT_WEBHOOK` is set |

---

## 5. Access & credentials (do not commit)

Stored outside the repo, ACL-restricted to the local Windows user:
- `C:\Users\fshah\.ssh\kartela_prod_credentials.txt` — admin login, initial clinic-owner login, DB owner/app/Redis passwords, SSH key path.
- `C:\Users\fshah\.ssh\kartela_vps_ed25519` (private key) / `.pub`.
- `C:\Users\fshah\.ssh\kartela_vps_root_password.txt` — root password for the provider console only (root SSH is disabled).
- `C:\Users\fshah\.ssh\kartela_prod.env.bak` — encrypted-at-rest? **No**; it is a plaintext copy of the server `.env` for disaster recovery, ACL-restricted, never commit it.
- Server: `/opt/kartela/.env` (mode 600), `/opt/kartela/backups/`.

SSH:
```powershell
ssh -i $env:USERPROFILE\.ssh\kartela_vps_ed25519 kartela@167.104.219.243
```
Login (once Cloudflare TLS is fixed): `https://kartela.al` — clinic owner `owner@kartela.al`; platform admin `https://kartela.al/admin/login` — `admin@kartela.al` (passwords in the local credentials file above). **Change both after first login.**

---

## 6. Operations

```bash
cd /opt/kartela
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f backend
docker compose -f docker-compose.prod.yml up -d --build       # rebuild/rollout (or use deploy.sh after reviewing it)
bash scripts/healthcheck.sh                                     # local-origin watchdog, 200/200
bash scripts/monitor.sh
bash scripts/backup.sh && bash scripts/verify-backup.sh
# real restore drill (containerised; uses existing /opt/kartela/backups):
docker run --rm --network kartela_data_net -v /opt/kartela/backups:/backups:ro -v /opt/kartela/scripts:/scripts:ro \
  -e SUPERUSER_URL="postgresql://kartela:$(grep '^POSTGRES_PASSWORD=' .env | cut -d= -f2-)@postgres:5432/postgres" \
  -e BACKUP_DIR=/backups postgres:16-alpine sh -c 'apk add --no-cache bash python3 >/dev/null 2>&1 && bash /scripts/restore-drill.sh'
```
To enable SMTP later: edit `/opt/kartela/.env` (`SMTP_HOST/PORT/USER/PASS/FROM`), `docker compose up -d --force-recreate backend`. The app will then send verification/reset mail. Until then, new registrations create unverified tenants and cannot log in; verify via SQL only for owner-approved accounts.
To enable alerting: set `ALERT_WEBHOOK` in `.env`; monitor.sh reads it on each run. To enable offsite backups: set `RCLONE_REMOTE` or `AWS_S3_BUCKET` (and install/configure rclone/aws), then run `scripts/backup.sh`; verify the upload manually.

---

## 7. Remaining blockers before public/clinic launch

1. **Cloudflare TLS (above)** — currently public 526.
2. **SMTP** — no outbound mail; registration verification and password resets do not reach users.
3. **Payment/legal integrations** — no PokPay, DPT fiscalization, AKSHI signature, Twilio; invoices/prescriptions are not legally valid yet. AI/telemedicine are off in the plan.
4. **Offsite encrypted backups + alerting** — local backups and restore drill pass; offsite target and paging channel still absent.
5. **Outstanding code items from the audit that are not in this deployment:** booking/availability correctness and public-booking patient-matching, appointment PATCH state machine/delete cascade, lab race/reopen response, payment-plan reachability/ledger, reports BI placeholders, telemedicine Jitsi rework (currently disabled by feature flag), AI/Gemini data-flow (disabled by feature flag), cross-tenant FK coverage (57/61), history-table immutability, global-table RLS/grants beyond `_prisma_migrations`, and the leaked Redis credential still in the current tree of the public repo (the deployed Redis has a new password; the old one must be rotated/scrubbed).
6. **GitHub billing lock** — CI still cannot run; all changes above were verified locally and live, not by GitHub Actions.
7. **PR integration** — `main` and PRs #38–#40 do not contain the application fixes from `8e3bbba`/`9185b32`; the deployed branch `deploy/phase1` is the source of truth for this VPS.

*This status was produced after deploying; no credentials are included in this file.*
