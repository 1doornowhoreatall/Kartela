# Phase 0 — Backend Architecture Audit (Current State)

**Repo:** Kartela.al (`C:\Users\fshah\OneDrive\Desktop\kartela`, branch `main`)
**Audit date:** 2026-12-21
**Scope:** `backend/src`, `backend/package.json`, `backend/test`, `backend/scripts` (read-only static analysis)
**Method:** file reads, glob, grep only — no builds, installs, or service starts

---

## 1. Executive Summary

The backend is a substantially complete NestJS 11 / Prisma 7 monolith with 37 feature modules, ~285 TypeScript files, 61 class-validator DTO files, 44 unit spec files, and one e2e harness. Core clinical domains (auth, patients, EMR, prescriptions, appointments, billing, lab, queue, recall, consent, intake, payment plans, subscriptions with a real PokPay integration) are implemented end-to-end with strong cross-cutting security: global JWT/RBAC/tenant/subscription guards, per-request tenant context via AsyncLocalStorage, audit interception with PHI redaction, layered rate limiting, and provider abstraction for fiscalization/SMS/signature.

However, the audit found one **critical** architectural gap and several high-severity issues:

1. **Row-Level Security is effectively NOT active in production.** The migration history that `prisma migrate deploy` actually applies (used by `deploy.sh` and the k8s migration CronJob) enables RLS on only 2 of ~47 tables (`allergies`, `notification_preferences`). A complete RLS implementation exists in a *parallel*, unapplied SQL tree (`database/schema.sql`, `database/migrations/00x_*.sql`). Tenant isolation today rests entirely on application-level `tenant_id` filters.
2. **Two competing schema sources of truth** (root `prisma/` vs root `database/`) with drift.
3. **A committed `reset-passwords.js` script that resets every user's and platform admin's password to `Password123!`.**
4. The public booking portal accepts an unvalidated `tenant_id` query parameter, allows unauthenticated cancellation by ID, and hardcodes a patient birth date.
5. **No queue infrastructure**: background work runs via in-process `setInterval` (billing offline invoices) and externally-scheduled HTTP cron endpoints guarded by a shared secret whose fallback default is hardcoded in the repo.
6. File storage is local-disk only; the tenant 'pre-signed URL' endpoint returns a fabricated URL with no storage backend; the Twilio SMS provider is dead code because `twilio` is not a dependency.

The codebase is in good shape for a v1 SaaS *if* the data-isolation story is fixed first. Sections below detail module inventory, architecture quality, a severity-ranked debt register, previous-audit follow-up, and what must be preserved.

---

## 2. Module Inventory

37 modules under `backend/src/modules` plus infrastructure (`src/prisma`, `src/redis`, `src/config`, `src/common`, `src/types`). 'Endpoints' counts HTTP decorators on controllers; 'Specs' counts `*.spec.ts` files.

| Module | Purpose (key files) | Endpoints | Specs | Lines | Maturity |
|---|---|---|---|---|---|
| auth | JWT access+refresh, TOTP MFA, lockout, Google OAuth, password reset (`auth.service.ts` 640, `google-auth.service.ts`, `jwt.strategy.ts`) | 15 (9 public) | 2 | 1592 | Complete |
| patient | Patient CRUD, vitals, medical info, medical-summary PDF (`patient-pdf.service.ts` 456) | 11 | 2 | 1777 | Complete |
| emr | SOAP notes, diagnoses, vitals, EMR PDF | 8 | 2 | 871 | Complete |
| appointment | Scheduling, status workflow, reminders service | 9 | 1 | 1042 | Complete |
| billing | Invoices, payments, DPT fiscalization, thermal receipt, offline-invoice interval job (`billing.service.ts` 799) | 15 | 1 | 2735 | Complete (largest module) |
| prescription | Prescriptions, drug-safety checks, local/Akshi PKI signature providers, PDF | 10 | 2 | 1652 | Complete (signature provider is local-HMAC by default; Akshi provider present but unconfigured) |
| lab | Lab orders/results, lab PDF | 8 | 1 | 1065 | Complete |
| admin | Platform admin portal: tenants, users, plans, subscriptions, CSRF endpoint | 18 | 1 | 1349 | Complete |
| reports | Clinic analytics, exports (`reports.service.ts` 952 — biggest file) | 7 | 0 | 1375 | Complete, untested |
| subscription | Plans, feature gating, PokPay checkout, webhook handling | 8 | 1 | 769 | Complete |
| pokpay | Real PokPay API client (fetch-based: login, sdk-orders, confirm) | 0 (service only) | 0 | 189 | Complete integration |
| queue | Waiting-room queue, check-in, stats | 8 | 1 | 832 | Complete |
| booking | **Public** patient self-booking portal | 4 (all public) | 1 | 807 | Working but security gaps (see H-2) |
| recall | Patient recall campaigns/sweep | 2 | 2 | 729 | Complete |
| recurring | Recurring appointments/billing | 5 | 1 | 617 | Complete |
| intake | Patient intake forms | 6 | 1 | 434 | Complete |
| payment-plan | Payment plans | 6 | 1 | 595 | Complete |
| consent | Patient consent management | 2 | 1 | 453 | Complete |
| telemedicine | Session + message records, room token generation | 8 | 0 | 520 | **Partial** — no real video/media provider wired (room name + random token only) |
| imaging | Imaging orders with PACS UID/URL metadata | 7 | 0 | 329 | **Partial** — metadata only; no DICOM storage/viewer (integrations status marks PACS 'planned') |
| document | Document upload/download on local disk, MIME+size validation, path-traversal guard | 5 | 1 | 528 | Complete for local-disk mode |
| availability | Doctor weekly availability, breaks, time-off | 8 | 0 | 544 | Complete, untested |
| inventory | Clinic inventory items/stock | 13 | 0 | 512 | Complete, untested |
| user | Staff user management | 5 | 1 | 572 | Complete |
| tenant | Clinic profile/config, branding, upload-url endpoint | 3 | 0 | 192 | Mostly complete; `upload-url` is a stub (see H-6) |
| notification | In-app notifications + preferences | 6 | 0 | 327 | Complete, untested |
| email | Nodemailer transport, contact form | 1 (public) | 0 | 233 | Complete, untested |
| sms | SMS sending via provider abstraction | 4 | 0 | 330 | **Effectively stub** — Twilio provider dead (H-5) |
| ai | Gemini 2.5-flash clinical AI with PHI de-identification + keyword fallback | 3 | 1 | 413 | Complete |
| health | liveness/readiness, detailed health, metrics | 4 (2 public) | 0 | 191 | Complete |
| help | Help-center article CMS (public + admin) | 7 (2 public) | 0 | 231 | Complete, untested |
| blog | Blog CMS (public + admin) | 7 (2 public) | 0 | 240 | Complete, untested |
| integrations | Static 'what's configured' status report | 1 | 0 | 56 | **Stub by design** |
| cron | HTTP endpoints triggered by external cron scripts (reminders, audit purge, recall sweep) | 3 (all public+secret) | 0 | 70 | **Thin by design**; secret handling weak (see H-4) |
| webhook | PokPay payment webhook (HMAC + Redis idempotency) | 1 (public) | 0 | 100 | Complete for one provider |
| audit | Audit logging with sensitive-field redaction, retention purge | 3 | 1 | 604 | Complete |
| pdf-branding | Shared tenant-branding + PDF formatting helpers | 0 | 0 | 293 | Utility module (good) |

Infrastructure: `src/prisma` (PrismaService wrapper), `src/redis` (ioredis wrapper), `src/config` (configuration factory + startup env validation), `src/common` (8 guards, 6 decorators, 5 interceptors, 3 middleware, 2 filters, 2 utils), `src/types`.

---

## 3. Architecture Assessment

### 3.1 Layering & dependency direction — GOOD
- Clean controller → service → PrismaService layering; no circular module imports found in `app.module.ts` wiring; cross-module needs are handled by importing feature modules (e.g. `CronModule` imports `AppointmentModule`, `AuditModule`, `RecallModule`; `SubscriptionModule` imports `PokpayModule`; several modules import `PdfBrandingModule`).
- `app.module.ts` registers all 35 modules and 4 global guards + 1 filter + 2 interceptors; middleware (request-id, request-logger, XSS sanitize) applied to `*`.
- Provider abstraction (DI tokens `FISCALIZATION_PROVIDER`, `SIGNATURE_PROVIDER`, SMS providers) keeps external dependencies behind interfaces with stub/sandbox/production modes — a genuinely good pattern, and fiscalization correctly refuses stub fallback in production (`fiscalization.provider.ts:287-310`).

### 3.2 Multi-tenancy design — GOOD DESIGN, BROKEN ENFORCEMENT
- `TenantInterceptor` + `PrismaService.runWithTenant()` (`prisma.service.ts:52`) opens an interactive transaction per request and executes `SELECT set_config('app.current_tenant_id', …, true)`; `TenantContext` (AsyncLocalStorage) exposes the tx via a `prisma.client` getter that **throws in production** if tenant context is missing — an excellent fail-closed design.
- **But**: the RLS policies this design depends on are not present in the applied migration history (see C-1). Also, three inconsistent data-access styles coexist: `this.prisma.client.*` (385 uses, context-guarded), `runWithoutRls` (92 uses), and direct model access like `this.prisma.appointment.*` (booking, queue services) which bypasses the tenant-context guard entirely. If RLS were ever enabled, the direct-access paths would silently return zero rows or fail, and the `.client` getter would throw for any route missing the interceptor — a fragile transition.
- Every request (including GETs) is wrapped in a DB transaction by `TenantInterceptor`; nested `runWithoutRls` calls inside a request open a second transaction on a different pooled connection. Functional but heavy; a per-request connection-holding pattern at scale.

### 3.3 Validation & DTOs — GOOD
- Global `ValidationPipe({ whitelist, forbidNonWhitelisted, transform })` (`main.ts:243-249`); 61 DTO files using class-validator; body limits raised to 5 MB explicitly.
- Gaps: webhook controller takes `@Body() payload: any`; booking controller reads `tenant_id` from `@Query` with no DTO/validation; some services take `tenantId` as a bare string parameter (defense relies on caller discipline).

### 3.4 Error handling — GOOD
- Two global filters: `HttpExceptionFilter` (structured payload, requestId, stack only for 5xx) and `PrismaExceptionFilter` (maps P2002/P2025/P2003/P2014/P2016/P2024). No empty catch blocks found in `backend/src` (grep verified). Only 3 `console.*` usages left (audit, fiscalization, signature providers).

### 3.5 Config management — GOOD with gaps
- `configuration.ts` factory + `EnvValidationService` startup checks for DATABASE_URL, JWT secrets, prescription signing key, MFA key.
- Gap: `validateProduction()` only *warns* about missing production-critical vars (SMTP, PokPay) instead of failing fast — a production instance can boot with no email capability.
- `prisma.config.ts` (root) hardcodes a fallback connection string with credentials `postgres:localhost_password`.

### 3.6 Background jobs / queues — WEAK
- No queue system (no BullMQ; `ioredis` is present but used only for cache/rate-limit/webhook-idempotency).
- `BillingService.onModuleInit` runs `setInterval(processOfflineInvoices, 300000)` in-process (`billing.service.ts:52`) — with k8s HPA multi-replica this processes invoices N times concurrently (races/duplicate side effects).
- CronModule exposes `@Public()` HTTP endpoints guarded only by `X-Cron-Secret`, whose fallback default is the literal `'internal-cron-secret'` (`cron.controller.ts:25`), repeated in `scripts/appointment-reminders.sh` and `scripts/audit-retention.sh`. External crontab/k8s CronJob drives them; no in-process scheduler (`@nestjs/schedule` not used).

### 3.7 File storage — LOCAL ONLY
- `DocumentService` writes to `LOCAL_UPLOAD_DIR` (default `/app/uploads`) with MIME whitelist, 10 MB cap, UUID names, tenant-scoped paths, and a path-traversal guard (`document.service.ts:29-35`) — solid for what it is.
- But: `tenant.controller.ts:45` (`POST /tenant/upload-url`) returns a fabricated `https://storage.kartela.al/<key>` 'pre-signed' URL with no signing, no bucket, no backend; `STORAGE_PROVIDER` config exists but no S3 implementation. Local disk is not shared across replicas and is lost on container rebuild unless a volume is mounted.

### 3.8 Security posture (backend)
- Strong: bcrypt cost 12, MFA TOTP + bcrypt-hashed recovery codes, account lockout, refresh-token rotation with HttpOnly cookies, layered express-rate-limit + Redis-backed guards, Helmet with CSP (production), CORS allow-list, XSS sanitization middleware, request IDs, audit redaction of sensitive fields, Swagger disabled in production.
- Weak: cron secret default (H-4), public booking portal gaps (H-2), `reset-passwords.js` (C-3), CSP `styleSrc 'unsafe-inline'` (M-9).

---

## 4. Technical Debt Register

Severity: **C**ritical / **H**igh / **M**edium / **L**ow.

### C-1. RLS not enforced in the applied migration history (CRITICAL)
- **Evidence:** `prisma/migrations/20240616000000_init/migration.sql` (24 CREATE TABLEs) contains zero `ENABLE ROW LEVEL SECURITY`/`CREATE POLICY`; the only RLS in `prisma/migrations` is `20260627200000_add_allergy_and_notification_preference` (2 tables). Production deploys run `prisma migrate deploy` (`deploy.sh:155,158`; `k8s/migration-cronjob.yaml:30`). Meanwhile `database/schema.sql:512-543` and `database/migrations/002/003` contain a full RLS scheme with `app.bypass_rls` escape clauses that `PrismaService.runWithoutRls` (`prisma.service.ts:71`) expects — but that tree is never applied.
- **Impact:** tenant isolation is application-level only; one missing `tenant_id` filter = cross-tenant PHI exposure. The architecture doc and June audit both assume DB-level isolation that does not exist.
- **Recommendation:** port the RLS policies from `database/` into a new Prisma migration (all tables, `FORCE ROW LEVEL SECURITY`, `bypass_rls` clause), backfill verification, then enable the fail-closed `prisma.client` guard for all routes. Do this before any new feature work.

### C-2. Dual schema sources of truth (CRITICAL)
- **Evidence:** root `prisma/schema.prisma` (47 models) + `prisma/migrations` vs root `database/schema.sql` (32 tables) + `database/migrations/001-004_*.sql`; root `package.json` `db:seed` pipes `database/seed.sql` through psql while `backend` seeds via `scripts/seed-demo-accounts.ts`. The two schemas have already drifted (RLS presence, table counts).
- **Impact:** unpredictable production state depending on which tooling ran; migrations may diverge silently.
- **Recommendation:** declare Prisma the single source of truth; fold needed DDL (RLS, indexes) into Prisma migrations; delete or clearly archive `database/`.

### C-3. `reset-passwords.js` resets ALL passwords to a known value (CRITICAL)
- **Evidence:** root `reset-passwords.js` runs `UPDATE users SET password_hash = <hash of 'Password123!'>` and the same for `platform_admins`, unconditionally, for every row.
- **Impact:** if ever executed against prod (or if credentials leak and someone 'resets' via this script), every account — including platform admins — has a publicly known password.
- **Recommendation:** delete the file; replace with a scoped, audited admin tool (per-user, logged, behind admin auth).

### H-1. In-process `setInterval` background jobs break under multi-replica (HIGH)
- **Evidence:** `billing.service.ts:49-56` (`setInterval` offline-invoice processing every 5 min, started per pod). k8s HPA exists (`k8s/hpa.yaml`).
- **Recommendation:** introduce BullMQ (Redis already present) or move offline-invoice processing to the existing cron-endpoint pattern with a distributed lock; single-flight execution.

### H-2. Public booking portal: unvalidated tenant, unauthenticated cancel, hardcoded DOB (HIGH)
- **Evidence:** `booking.controller.ts` — all routes `@Public()`, `tenant_id` from `@Query` never checked for existence/active status; `booking.service.ts:219` hardcodes `date_of_birth: new Date('1990-01-01')` for new patients; `booking.service.ts:235` sets `created_by: patient.id`; `cancelBooking` requires no ownership proof — any caller knowing an appointment UUID can cancel it.
- **Impact:** spam/PHI injection into arbitrary tenants via valid UUIDs; corrupted patient data; appointment griefing.
- **Recommendation:** validate tenant (exists, subscription active); require a confirmation token (sent via email/SMS) to cancel; require real DOB or make it nullable; set `created_by` to a system identifier.

### H-3. Twilio SMS provider is dead code (HIGH)
- **Evidence:** `twilio.provider.ts:17` does `require('twilio')` inside try/catch with 'not installed' fallback; `twilio` is absent from `backend/package.json`. SMS therefore always runs in stub mode (stub returns `success:false`). Reminder cron scripts note 'SMS gracefully falls back to stub'.
- **Recommendation:** either add the dependency and wire config properly, or delete the provider and document that SMS is not live.

### H-4. Cron endpoint shared-secret default is hardcoded (HIGH)
- **Evidence:** `cron.controller.ts:25` — `configService.get('CRON_SECRET', 'internal-cron-secret')`; same default in `scripts/appointment-reminders.sh` and `scripts/audit-retention.sh`. The secret comparison is not constant-time.
- **Recommendation:** fail startup if `CRON_SECRET` is unset in production; remove the fallback from scripts; use `timingSafeEqual`.

### H-5. Tenant upload-url endpoint is fake; no object storage (HIGH)
- **Evidence:** `tenant.controller.ts:35-47` returns `https://storage.kartela.al/<key>` with no presigning, no bucket config, no upload confirmation; `integrations` status lists storage provider 'local'/'planned'. Documents module writes to local disk only.
- **Impact:** clinic logos/stamps uploads are broken or silently fake in any deployment without a matching storage backend; local disk not replica-shared or persistent.
- **Recommendation:** implement S3-compatible presigned PUT (minio/S3) or keep base64-body mode explicitly; document persistence volume requirements.

### H-6. Inconsistent data-access patterns undermine the tenant-context guard (HIGH)
- **Evidence:** 385 `this.prisma.client.*` calls vs ~30 direct `this.prisma.<model>.*` calls (e.g. `booking.service.ts`, `queue.service.ts:47+`) vs 92 `runWithoutRls`. Direct calls bypass the production fail-closed guard in `prisma.service.ts:15-24`.
- **Recommendation:** standardize on `prisma.client` within tenant-scoped services; ban direct model access via lint rule; convert booking/queue to `.client` (they currently rely on RLS being off!).

### M-1. Redis caching layer is dead code (MEDIUM)
- **Evidence:** `CacheInterceptor` is never applied to any controller (grep: only self-references); `@CacheTtl`/`@CacheInvalidate` decorators have 0 usages; `CacheInvalidateInterceptor` is globally registered but always no-ops. Redis is actually used only for rate-limit guards, webhook idempotency, health.
- **Recommendation:** either apply the cache layer where it pays (reports, availability slots) or delete it — half-wired infrastructure misleads.

### M-2. Oversized files (MEDIUM)
- `reports.service.ts` 952, `billing.service.ts` 799, `auth.service.ts` 640, `admin.service.ts` 463, `patient-pdf.service.ts` 456, `appointment.service.ts` 447, `patient.service.ts` 403 lines. Reports/billing/auth are the natural split points (analytics vs export; invoice lifecycle vs fiscalization; login vs MFA vs password flows).

### M-3. 15 of 37 modules have zero unit tests (MEDIUM)
- Untested: reports, sms, availability, inventory, notification, imaging, pokpay, email, health, blog, help, integrations, cron, pdf-branding, webhook. Notably reports (1375 lines) and the webhook/payment path.
- Also: `rbac-security.spec.ts` is largely tautological — it compares hardcoded expected-role lists against themselves rather than reading `@Roles()` metadata (the metadata-reading helpers exist but most assertions never call them).

### M-4. Documentation drift (MEDIUM)
- `docs/folder_structure.md`: shows `backend/prisma/` (schema actually lives at repo root `prisma/`); lists `mfa.guard.ts` and `rate-limit.middleware.ts` which don't exist (reality: `login-rate-limit.guard.ts`, `generic-rate-limit.guard.ts`, `booking-rate-limit.guard.ts`, middleware = request-id/logger/xss). Omits 20+ modules that now exist.
- `docs/architecture.md`: claims S3 object storage, OpenAI/Claude, Redis session cache; reality is local-disk storage, Google Gemini 2.5-flash, Redis used for rate-limit/idempotency only. Mermaid RLS sequence diagram describes isolation that isn't applied (C-1).

### M-5. Root-level oddities (MEDIUM)
- Empty file named `cd` (0 bytes) at repo root.
- `backend/package.json:46` — self-dependency `"kartela.al": "file:.."` (the root package, whose `main: index.js` doesn't exist). Circular install artifact; remove.
- `main.ts:1,5` — duplicate `import 'reflect-metadata'`; lines 7-15 mix `require()` (compression, cookie-parser, helmet, express, rate-limit) with ESM-style `.js` imports — works under commonjs but inconsistent and defeats tree-shaking/typing.
- `backend/tsconfig.json` includes `"types": ["jest", "node"]` in the production config (jest types leak into builds).
- Root `package.json` devDeps pin `typescript ^6.0.3` while backend uses `^5.5.0` — version skew between workspaces.

### M-6. Duplicated logic (MEDIUM)
- Identical slug generators in `help.service.ts:12` (`generateSlug`) and `blog.service.ts:12` (`slugify`).
- Six PDF services (emr/lab/patient/prescription/invoice/thermal-receipt) each instantiate `PDFDocument` with their own layout boilerplate; `pdf-branding` helpers mitigate but per-service duplication remains (e.g. two `new PDFDocument` in `patient-pdf.service.ts`).
- Rate limiting exists both as global express middleware (`main.ts:112-240`) and as Redis guards (`login-rate-limit.guard.ts` used on top of the same auth routes) — double-limiting the same endpoints with different semantics.

### M-7. Telemedicine & imaging are metadata-only (MEDIUM)
- Telemedicine creates room names + random tokens but no media server integration; imaging stores PACS UID/URL only. Both are labeled complete by surface area but have no live backend. Document as planned features to avoid misleading operators.

### M-8. Webhook payload untyped (MEDIUM)
- `webhook.controller.ts` — `@Body() payload: any` passed to `subscriptionService.handleWebhook`. HMAC verification and Redis idempotency are good, but validation of the payment payload is missing (class-validator not applied).

### L-1. CSP `styleSrc 'unsafe-inline'` (LOW)
- `main.ts:50` — carries over from June audit CQ-004; script-src is locked down, so risk is limited, but nonce/hash-based styles would close it.

### L-2. `validateProduction()` warns instead of failing (LOW)
- `env-validation.service.ts:33-56` — missing SMTP/PokPay vars only log warnings in production.

### L-3. Booking slot logic duplicates availability logic (LOW)
- `booking.service.ts` re-implements slot generation/break/time-off checks that also exist in `availability.service.ts` — divergence risk for the same business rules.

---

## 5. Previous Findings Status (June 2026 audits)

Verified against current code:

| ID (source) | Finding | Status now |
|---|---|---|
| SD-001 (TECHNICAL_DEBT) | RLS disabled on all tables — CRITICAL | **STILL OPEN (worse framing):** app-level isolation improved (TenantInterceptor, fail-closed `prisma.client`), but applied migrations still enable RLS on only 2 tables; full RLS exists only in unapplied `database/` SQL (C-1) |
| SD-002 | Secrets in .env files | **MOSTLY FIXED:** `.env*` gitignored; `.env.example` placeholders only. Residue: hardcoded fallback creds in `prisma.config.ts`, `reset-passwords.js` known password (C-3) |
| SD-003 | No automated backups | **ADDRESSED (scripts):** `scripts/backup.sh` + `verify-backup.sh` exist; off-site scheduling not verifiable statically |
| SD-004 | Redis password hardcoded | **FIXED:** `docker/redis.conf` explicitly avoids `requirepass`; password injected via docker-compose |
| BE-001 | Swagger exposed in dev | Unchanged by design; still disabled in production (`main.ts:285`) |
| BE-002 | No request size limits | **FIXED:** 5 MB JSON/urlencoded limits (`main.ts:94-97`) |
| BE-003 | Health endpoints public | Unchanged (acceptable) |
| P2 recs | Request ID tracking / API versioning / pagination defaults | **FIXED:** RequestIdMiddleware, URI versioning (`api/v1`), `common/dto/pagination.dto.ts` |
| P3 rec | Response caching headers | **NOT DONE** — cache layer dead code (M-1) |
| DD-001 | No API documentation | **FIXED:** Swagger in non-prod with tags/bearer auth |
| DD-002/003 | Deployment docs / architecture diagram | **PARTIALLY FIXED:** docs exist (`vps_deployment.md`, `deployment_and_scaling.md`, `OPERATIONS.md`, mermaid diagrams) but architecture.md/folder_structure.md have drifted from reality (M-4) |
| TD-001 | No E2E tests | **PARTIALLY FIXED:** `backend/test/app.e2e-spec.ts` (supertest, real AppModule) + root Playwright suite (`test:e2e` scripts) |
| TD-002 | Limited unit tests | **IMPROVED, STILL OPEN:** 44 spec files across core modules, but 15 modules untested (M-3) |
| CQ-004 | CSP allows unsafe-inline | **STILL OPEN** (style-src only) (L-1) |

New items the June audits missed (now flagged here): C-2 dual schema trees, C-3 reset script, H-1..H-6, M-2..M-8.

---

## 6. Work to Preserve

These are genuine strengths — do not regress them during remediation:

1. **Tenant-aware Prisma design** (`prisma.service.ts`): `runWithTenant` with `set_config(..., true)`, `runWithoutRls` with documented allow-list of use cases, and a `client` getter that fails closed in production when tenant context is missing. The design is right; it only needs the DB policies to match (C-1).
2. **Global guard chain**: JwtAuthGuard → RolesGuard → TenantHeaderGuard (with header/JWT mismatch rejection and UUID validation) → SubscriptionGuard (feature gating via plan features).
3. **Validation discipline**: global strict ValidationPipe + 61 class-validator DTO files.
4. **Audit trail**: AuditInterceptor on 25+ controllers with sensitive-field redaction set; audit retention purge endpoint; requestId propagation through logs and error payloads.
5. **Layered rate limiting**: global + per-route express limiters (auth 15/15min, register 5/h, forgot-password 3/h, admin CRUD 50) plus Redis-backed login/generic guards; env-configurable.
6. **Provider abstraction with production-safe fallbacks**: fiscalization refuses stub in production; signature provider warns that local HMAC is not legally binding; SMS stub returns `success:false` instead of faking SENT.
7. **Document upload security**: MIME whitelist, 10 MB cap, path-traversal resolution guard, tenant-scoped UUID paths, patient self-upload restriction.
8. **PokPay webhook hardening**: HMAC-SHA256 + `timingSafeEqual`, Redis idempotency with 24 h TTL, refuses to process when Redis is unavailable.
9. **Auth hygiene**: bcrypt cost 12, TOTP MFA with bcrypt-hashed recovery codes, lockout counters, rotating refresh tokens in HttpOnly cookies, Google OAuth service.
10. **Shared pdf-branding module** (watermark, page numbers, metadata, clinic branding) — the right way to consolidate the six PDF services.
11. **Operational basics**: graceful shutdown hooks, trust-proxy, Helmet+CSP, CORS allow-list, XSS sanitization middleware, compression, Swagger off in production, startup env validation.
12. **AI PHI de-identification** in the ai module (anonymize → Gemini → re-identify) with keyword-mapping fallback — matches the privacy posture in architecture.md.

---

## 7. Top 5 to Fix First

1. **C-1/C-2 — Make RLS real and unify the schema source of truth** (port `database/` RLS policies into a Prisma migration; delete/archive the parallel SQL tree). Everything else about tenant isolation depends on this.
2. **C-3 — Delete `reset-passwords.js`** and replace with a scoped, audited reset path.
3. **H-2 — Harden the public booking portal** (tenant validation, cancel authorization, no hardcoded DOB).
4. **H-1 + H-4 — Replace in-process intervals with a queue/cron pattern with a distributed lock, and remove the hardcoded cron-secret default** (fail startup in prod if unset).
5. **H-6 — Standardize data access on the fail-closed `prisma.client`** and add a lint rule banning direct `this.prisma.<model>` access outside auth/admin/cross-tenant code.

*Report generated by Phase 0 backend architecture audit (static analysis only; no code was modified except this report).*