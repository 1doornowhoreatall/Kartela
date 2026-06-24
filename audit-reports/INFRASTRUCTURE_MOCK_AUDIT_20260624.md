# 🔴 Kartela.al EMR — Infrastructure & Mock Detection Audit
**Date:** 2026-06-24  
**VPS:** root@167.104.219.243 | **Path:** /opt/kartela  
**Auditor:** Automated Infrastructure Audit

---

## ⚠️ EXECUTIVE SUMMARY

**6 CRITICAL | 10 HIGH | 6 MEDIUM | 4 LOW**

This is a healthcare EMR system deployed with **all external integrations running in stub/mock mode** in production. Fiscalization (Albanian tax authority), SMS delivery, digital signatures, PACS imaging, and payment processing are all either stubbed, using local fallbacks, or configured with placeholder credentials. This has potential **legal and patient-safety consequences**.

Additionally, insecure defaults (PostgreSQL superuser app role, Redis password in plaintext, missing DMARC enforcement) weaken the security posture.

---

## 🔴 CRITICAL FINDINGS

### C-1: FISCALIZATION RUNNING IN STUB MODE (PRODUCTION)
- **Path:** `/opt/kartela/.env` → `FISCALIZATION_PROVIDER=stub`
- **Code:** `backend/src/modules/billing/providers/fiscalization.provider.ts` (lines 36-56)
- **Impact:** ALL invoices issued on Kartela.al are NOT being submitted to the Albanian Tax Authority (DPT). This is a legal violation — Albanian law requires real-time fiscalization of all medical service invoices.
- **Evidence:** The `StubFiscalizationProvider` generates fake `nslf`/`nivf` codes with prefix `STUB-`. Invoice mode is `'stub'` in the result.
- **Fix:** 
  1. Obtain AKSHI qualified electronic certificate (`.p12`)
  2. Extract PEM files: `openssl pkcs12 -in cert.p12 -out cert.pem -clcerts -nokeys`
  3. Set `FISCALIZATION_PROVIDER=production` + `DPT_ENDPOINT`, `DPT_CERT_PATH`, `DPT_KEY_PATH`, `DPT_NIPT`

### C-2: SMS PROVIDER IN STUB MODE — PATIENTS NOT RECEIVING SMS
- **Path:** `/opt/kartela/.env` → `SMS_PROVIDER=stub`
- **Code:** `backend/src/modules/sms/providers/stub.provider.ts`
- **Impact:** Appointment reminders, lab result notifications, and prescription notifications are NOT being delivered to patients. The stub always returns `success: false` — SMS logs in the database show `FAILED` status.
- **Fix:** Set up Twilio account, configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`

### C-3: PRESCRIPTION SIGNATURES ARE NOT LEGALLY BINDING
- **Path:** `/opt/kartela/.env` → `SIGNATURE_PROVIDER=local`
- **Code:** `backend/src/modules/prescription/providers/signature.provider.ts` (lines 34-56)
- **Impact:** Prescriptions are signed with HMAC-SHA256 using a local key — NOT a legally valid digital signature. The result includes `warning: 'This prescription is signed with a local development key and is NOT legally binding.'`. 
- **Note:** The `AkshiPkiSignatureProvider` exists but **throws an error** because integration is not implemented (line 88-97: `TODO: Implement actual Akshi PKI integration`)
- **Fix:** Complete Akshi PKI integration or configure a recognized digital signature provider.

### C-4: PAYMENT PROCESSING WITH PLACEHOLDER CREDENTIALS
- **Path:** `/opt/kartela/.env` → 
  - `POKPAY_ENV=staging`
  - `POKPAY_KEY_ID=your-pokpay-key-id`
  - `POKPAY_KEY_SECRET=your-p...cret`
  - `POKPAY_MERCHANT_ID=your-pokpay-merchant-id`
- **Code:** `backend/src/modules/pokpay/pokpay.service.ts` — defaults to staging API
- **Impact:** Any subscription payments will fail or hit staging environment. Real money cannot be collected.
- **Fix:** Obtain production PokPay credentials and set `POKPAY_ENV=production`, real key values.

### C-5: POSTGRESQL APPLICATION SUPERUSER ROLE
- **Path:** VPS PostgreSQL → `kartela` role has `rolsuper=t, rolcreatedb=t`
- **Impact:** The `kartela` role (used as `POSTGRES_USER`) is a full superuser. If compromised via SQL injection or config leak, attacker gets full database control including filesystem access (`pg_read_server_files`, etc.).
- **Evidence:** `docker exec kartela-postgres-1 psql -c "SELECT rolname, rolsuper FROM pg_roles"` shows `kartela | t`.
- **Fix:** Revoke superuser from `kartela`:
  ```sql
  ALTER ROLE kartela WITH NOSUPERUSER NOCREATEDB;
  ```
  The app already uses `kartela_app` for runtime connections (good).

### C-6: REDIS PASSWORD EXPOSED IN PLAINTEXT CONFIG
- **Path:** `/root/Kartela/docker/redis.conf` (line 3)
- **Content:** `requirepass GCwM/Cap3NrTyXSCTDZCp8LocIAGQIJN8yO1odJWxis=`
- **Impact:** The Redis password is hardcoded in a file tracked in git. Anyone with repo access can read it.
- **Fix:** Remove `requirepass` from redis.conf. The password is already passed via `--requirepass` from docker-compose through the `REDIS_PASSWORD` env var.

---

## 🟠 HIGH FINDINGS

### H-1: CADDY — MISSING HSTS, CSP, HTTPS
- **Path:** `/root/Kartela/docker/Caddyfile`
- **Details:**
  - `auto_https off` — HTTPS is terminated at Cloudflare, but no internal HTTPS means traffic between Cloudflare and VPS is HTTP
  - No `Strict-Transport-Security` header in Caddyfile
  - CSP is handled by helmet in NestJS backend but not by Caddy for frontend static assets
  - Caddy only listens on `:80` — no `:443` block
- **Fix:** Add port 443 listener with self-signed cert for Cloudflare origin, add HSTS header, add CSP to Caddyfile.

### H-2: NO DKIM RECORD FOR KARTELA.AL
- **DNS check:** `dig _domainkey.kartela.al TXT` → no records
- **Impact:** Emails sent from `@kartela.al` (via Brevo SMTP) may be flagged as spam or fail DMARC alignment.
- **Fix:** Configure DKIM in Brevo dashboard, add the DKIM TXT record to DNS.

### H-3: DMARC POLICY IS p=none (MONITORING ONLY)
- **DNS:** `_dmarc.kartela.al` → `v=DMARC1; p=none; rua=mailto:dmarc@kartela.al`
- **Impact:** Spoofed emails from `@kartela.al` are NOT rejected. Phishing attacks can impersonate the platform.
- **Fix:** Progress to `p=quarantine` then `p=reject` after monitoring confirms legitimate email flow.

### H-4: NO MX RECORDS — CANNOT RECEIVE EMAIL
- **DNS:** `dig kartela.al MX` → no records
- **Impact:** Bounce messages, DMARC reports to `dmarc@kartela.al`, and support emails may not be received.
- **Fix:** Add MX records pointing to your email provider (Brevo doesn't provide inbound — consider Google Workspace or similar).

### H-5: POSTGRES/REDIS/CADDY RUNNING AS ROOT INSIDE CONTAINERS
- **Evidence:** `docker inspect` shows postgres, redis, caddy have no `User` set (run as root)
- **Impact:** Container breakout would give root on host. Defense-in-depth violation.
- **Fix:** Add `user: "1000:1000"` or equivalent to docker-compose for these services. Postgres official image supports `user: postgres`.

### H-6: NO OFFSITE BACKUP DESTINATION
- **Path:** `/opt/kartela/.env` — no `AWS_S3_BUCKET`, `RCLONE_REMOTE`, or `BACKUP_UPLOAD_COMMAND`
- **Impact:** Daily backups exist locally on `/opt/kartela/backups/` but if the VPS fails, ALL patient data is lost.
- **Fix:** Configure S3 bucket or rclone remote. The backup script already supports it.

### H-7: POSTGRESQL LISTENS ON ALL INTERFACES
- **Path:** `/root/Kartela/docker/postgres-tuning.conf` → `listen_addresses = '*'`
- **Impact:** Unnecessary exposure. Docker networking already routes internal traffic.
- **Fix:** Change to `listen_addresses = 'localhost'` or rely on Docker network isolation.

### H-8: DOCKER BUILD CACHE WASTING 17.74GB
- **Evidence:** `docker system df` → Build Cache: 31.32GB total, 17.74GB reclaimable
- **Impact:** Disk space waste (44% disk used on 98GB VPS).
- **Fix:** Run `docker builder prune -af` (careful: clears all build cache).

### H-9: INVENTORY TABLES LACK ROW-LEVEL SECURITY
- **DB:** `inventory_categories`, `inventory_items`, `inventory_movements` have `rowsecurity = f`
- **Impact:** These multi-tenant tables have no RLS policies. Any tenant could potentially access another tenant's inventory data if a query bug allows it.
- **Fix:** Enable RLS and add tenant-scoping policies for these tables.

### H-10: FRONTEND DOCKERFILE — INEFFICIENT BUILD CONTEXT
- **Path:** `/root/Kartela/docker/Dockerfile.frontend` (line 13: `COPY . .`)
- **Impact:** Copies entire repo (node_modules, .git, test artifacts) into build context. Slower builds, larger images.
- **Fix:** Use `.dockerignore` more aggressively or copy specific directories only.

---

## 🟡 MEDIUM FINDINGS

### M-1: AI/GEMINI API KEY NOT CONFIGURED
- **Path:** `/opt/kartela/.env` — no `GEMINI_API_KEY` found
- **Code:** `backend/src/modules/ai/ai.service.ts` — falls back to local rule-based engine
- **Impact:** AI-powered SOAP note generation and translation falls back to basic keyword replacement — significantly less useful.
- **Fix:** Set `GEMINI_API_KEY` for full AI functionality.

### M-2: CONSOLE.ERROR IN PRODUCTION AUDIT SERVICE
- **Path:** `backend/src/modules/audit/audit.service.ts` (line 51): `console.error('Failed to write audit log:', err)`
- **Impact:** Structured logging should be used instead of console.error for production audit failures.
- **Fix:** Replace with NestJS Logger.

### M-3: REDIS MAXMEMORY ONLY 128MB
- **Path:** `/root/Kartela/docker/redis.conf` → `maxmemory 128mb`
- **Impact:** May be insufficient for caching sessions, rate limit counters, and job queues under load.
- **Fix:** Monitor Redis memory usage, consider 256MB minimum.

### M-4: NO DOCKER RESOURCE LIMITS ON CADDY
- **Path:** `/root/Kartela/docker-compose.prod.yml` — caddy has no `deploy.resources`
- **Impact:** Caddy could exhaust host resources under DDoS.
- **Fix:** Add memory/cpu limits for caddy service.

### M-5: HEALTHCHECK SCRIPT NO CRON
- **Evidence:** VPS crontab has only backup cron. No healthcheck cron.
- **Impact:** If services go down outside working hours, no alerting.
- **Fix:** Add `*/5 * * * * /opt/kartela/scripts/healthcheck.sh` with alerting (email/Slack).

### M-6: CSP `styleSrc` INCLUDES `'unsafe-inline'`
- **Path:** `backend/src/main.ts` (line 50)
- **Impact:** Reduces CSP effectiveness. Inline styles allowed.
- **Fix:** Use nonces or hashes for inline styles, remove `'unsafe-inline'`.

---

## 🟢 LOW FINDINGS

### L-1: SWAGGER DOCS ENABLED IN DEV ONLY (CORRECT, BUT VERIFY)
- **Path:** `backend/src/main.ts` (lines 285-295)
- **Finding:** Swagger disabled in production — good. But verify `NODE_ENV=production`.

### L-2: FRONTEND HEALTHCHECK ENDPOINT NOT SPECIFIC
- **Path:** `docker-compose.prod.yml` — `wget -qO- http://localhost:3000`
- **Impact:** 200 OK from Next.js doesn't mean the app is actually working.
- **Fix:** Add a dedicated `/api/health` endpoint that checks DB/Redis connectivity.

### L-3: NO DOCKER COMPOSE `version` KEY
- **Path:** `/root/Kartela/docker-compose.prod.yml`
- **Impact:** Modern Docker Compose doesn't require it, but some tooling expects it.

### L-4: `.dockerignore` MINIMAL
- **Path:** `/root/Kartela/.dockerignore`
- **Impact:** Build context may include unnecessary files.
- **Fix:** Add `node_modules`, `.git`, `tests`, `*.md`, `audit-reports`.

---

## 📊 MOCK/STUB DETECTION SUMMARY

| Provider | Status | Mode | Production Impact |
|---|---|---|---|
| **Fiscalization (DPT)** | 🔴 STUB | `stub` | Tax invoices NOT submitted to Albanian tax authority |
| **SMS** | 🔴 STUB | `stub` | Patient SMS notifications NOT delivered |
| **Prescription Signatures** | 🔴 LOCAL | `local` | HMAC signatures — NOT legally binding |
| **PACS/DICOM** | 🔴 PLANNED | `planned` | Imaging integration not implemented |
| **PokPay (Payments)** | 🔴 STAGING | `staging` | Payment credentials are placeholders |
| **Storage** | 🟡 LOCAL | `local` | Local filesystem — no S3/CDN |
| **AI (Gemini)** | 🟡 FALLBACK | Rule-based | No Gemini API key → basic keyword engine |
| **Email (SMTP)** | 🟢 LIVE | `production` | Brevo SMTP configured with real credentials ✅ |

### Unused/Stubbed Environment Variables:
- `DPT_ENDPOINT` — empty
- `DPT_CERT_PATH` — empty
- `DPT_KEY_PATH` — empty
- `DPT_NIPT` — empty
- `AKSHI_ENDPOINT` — not set
- `AKSHI_CERT_PATH` — not set
- `AKSHI_KEY_PATH` — not set
- `TWILIO_ACCOUNT_SID` — not set
- `TWILIO_AUTH_TOKEN` — not set
- `GEMINI_API_KEY` — not set
- `AWS_S3_BUCKET` — not set (backup offsite)
- `PACS_VIEWER_URL` — not set

---

## 📈 RATE LIMITS AUDIT

| Endpoint | Window | Max Requests | Status |
|---|---|---|---|
| General API | 15 min | 200 | ✅ Adequate |
| Auth (login, MFA, refresh) | 15 min | 15 | ✅ Good |
| Registration | 1 hour | 5 | ✅ Good |
| Forgot Password | 1 hour | 3 | ✅ Good |
| Contact Form | 1 hour | 5 | ✅ Good |
| Resend Verification | 1 hour | 5 | ✅ Good |
| Admin Login | 15 min | 15 | ✅ Good |
| Admin CRUD | 15 min | 50 | ✅ Good |
| SMS endpoints | ❌ NONE | — | ⚠️ No rate limit |
| Invitation endpoints | ❌ NONE | — | ⚠️ No rate limit |

**Missing rate limits:** SMS send, bulk SMS, and user invitation endpoints have no rate limiting. These could be abused for spam/phishing.

---

## 📁 FILE PERMISSIONS

| File | Perms | Status |
|---|---|---|
| `/opt/kartela/.env` | 600 (`-rw-------`) | ✅ Correct |
| `/opt/kartela/docker/redis.conf` | World-readable in repo | 🔴 PASSWORD LEAK |
| `/opt/kartela/backups/` | 700 (`drwx------`) | ✅ Correct |
| Backup files | 644 | 🟡 Could be 600 (contain patient data) |

---

## 💾 DISK & RESOURCES

- **VPS:** 98GB disk, 44% used (41GB), 7.6GB RAM, 4 CPUs
- **Docker images:** 33.35GB total, 3.54GB reclaimable
- **Build cache:** 31.32GB total, **17.74GB reclaimable** 
- **Backups:** ~300KB per DB backup × many copies = minimal

---

## ✅ THINGS DONE RIGHT

1. ✅ `.env` has correct 600 permissions on VPS
2. ✅ Backend and frontend images run as non-root (`nestjs`, `nextjs`)
3. ✅ Daily automated backups at 2AM UTC with 14-day retention
4. ✅ Comprehensive rate limiting on auth endpoints
5. ✅ Helmet with strong CSP in production (NestJS)
6. ✅ RLS enabled on 28 of 32 tables (patients, prescriptions, users, etc.)
7. ✅ Swagger docs disabled in production
8. ✅ X-Frame-Options DENY, X-Content-Type-Options nosniff in Caddyfile
9. ✅ Scanner blocking in Caddyfile (`.env`, `.git`, `wp-*` paths)
10. ✅ SPF record configured (`include:spf.brevo.com`)
11. ✅ Healthcheck script working (all services healthy)
12. ✅ `kartela_app` role used for app (not superuser)
13. ✅ ValidationPipe with `whitelist` and `forbidNonWhitelisted`
14. ✅ JSON body parser limit raised to 5MB (prevents 413 on logo uploads)
15. ✅ PostgreSQL tuning config optimized for 512MB container

---

## 🚨 URGENT ACTION ITEMS (PRIORITY ORDER)

1. **Configure DPT fiscalization** (legal requirement — fines possible)
2. **Configure SMS provider** (patient safety — appointment reminders)
3. **Implement proper digital signatures** (legal requirement for prescriptions)
4. **Obtain production PokPay credentials** (revenue collection)
5. **Set up offsite backups** (data loss risk)
6. **Demote PostgreSQL `kartela` from superuser** (security)
7. **Remove Redis password from `redis.conf`** (security)
8. **Add DKIM + strengthen DMARC to p=reject** (email security)
9. **Add rate limits to SMS/invitation endpoints** (abuse prevention)
10. **Enable RLS on inventory tables** (multi-tenant data isolation)
