# Kartela.al — Security Posture

**Honesty note:** this document distinguishes what is **code-ready** (implemented + tested in this repo) from what is **production-gated** (tooling ready, execution pending production access or human review). Documentation existing here does not mean a control is live in production — the launch gate list is `docs/PHASE1_LAUNCH_READINESS.md`.
**Grounded in:** the actual code (`backend/src/...`), `prisma/` (RLS + triggers), and the Phase 0 audit history (`audit-reports/phase0-2026-12/03-security.md`, `00-CONSOLIDATED-PLAN.md`).

---

## 1. Authentication

- **Double-token JWT:** short-lived access token (**15 min**, `backend/src/modules/auth/auth.service.ts`) + refresh token (**7 days**). Refresh tokens are stored **bcrypt-hashed** (`users.refresh_token_hash`) and rotated on refresh; the old hash is cleared on logout/rotation.
- **HttpOnly cookies:** access + refresh tokens are set as `httpOnly`, `secure` (production), `sameSite: 'lax'` cookies (`backend/src/modules/auth/auth.controller.ts`); the JWT strategy also accepts the `Authorization` header.
- **MFA (TOTP):** `otplib`-based TOTP; secret stored encrypted (`MFA_ENCRYPTION_KEY`), recovery codes supported. Platform admins: MFA mandatory per the RBAC matrix in `docs/architecture.md`.
- **Brute-force lockout:** 5 failed logins → **15-minute account lockout** (`failed_login_attempts` / `lockout_until`); every failed attempt is audited (`LOGIN_FAILED`). Counters reset on success.
- **Password storage:** **bcrypt, cost 12** (user + platform-admin flows).
- **Platform admin:** separate `ADMIN_JWT_SECRET` + `PlatformAdminGuard` + `@PlatformAdminRoute()` marker; global tenant guards defer to the admin chain (the cycle-1 guard-chain lockout fix, with regression specs `backend/src/common/guards/platform-admin-route.spec.ts` + e2e guard-chain tests).

## 2. Authorization (RBAC + feature gating)

- **Roles** (`UserRole` enum): `SUPER_ADMIN`, `CLINIC_OWNER`, `DOCTOR`, `NURSE`, `RECEPTIONIST`, `LABORATORY_STAFF`, `ACCOUNTANT`, `PATIENT`. Enforced by `RolesGuard` (`backend/src/common/guards/rbac.guard.ts`) + `@Roles()`; the capability matrix is in `docs/architecture.md` §3.
- **Feature gating:** `SubscriptionGuard` + `@RequireFeature()` resolve the tenant's `Plan` **by name** and check `plan.features` (this is why the demo seeder must create the plan catalog — decision D-08 in `docs/DECISIONS.md`).
- **Audit-log visibility** is role-scoped in `AuditService.findTenantAuditLogs` (doctor sees own actions + treated patients; owner/admin see all).

## 3. Tenant isolation

- **PostgreSQL RLS** — `ENABLE + FORCE` with a `tenant_isolation` policy on every tenant table; fail-closed when no tenant context is set; `app.current_tenant_id` is set transaction-locally from the verified JWT, never from browser input. Full detail (policies, `kartela_app` role, `runWithTenant`/`runWithoutRls`, child-table triggers): **`docs/DATABASE.md` §3**.
- **Booking portal hardening:** every public booking route validates the tenant exists + is active before any DB work and answers with a **generic 404** (no existence/suspension leak); public cancellation requires a stateless **HMAC-SHA256 ownership token** bound to appointment + tenant, timing-safe verification (`CANCELLATION_TOKEN_SECRET`, falls back to `PRESCRIPTION_SIGNING_KEY` with a startup warning).
- **Production status — gated:** RLS only binds once the app connects as the non-superuser `kartela_app` role. Staged rollout runbook: `docs/RLS_ROLLOUT.md`; verification suite: `scripts/test-rls.sh` (12/12 live assertions, CI job `rls-isolation`).

## 4. Audit logging

- **`AuditService`** (`backend/src/modules/audit/audit.service.ts`): structured entries (action, target table/id, old/new value, IP, user agent). Failed audit writes are logged loudly (Nest `Logger.error`) — never silently swallowed (SEC-11).
- **`AuditInterceptor`** maps routes to actions (e.g. `CREATE_PATIENT`, `VIEW_SOAP_NOTE`, `CREATE_PRESCRIPTION`) and strips **sensitive fields** (`password`, `password_hash`, `mfa_secret`, `mfa_recovery_codes`, `refresh_token_hash`, `password_reset_token`, `digital_signature`, `national_id`, `passport_number`, `insurance_policy_number`) before persisting old/new values.
- **Authoritative service-level actions** for lifecycle events: `SIGN_SOAP_NOTE`, `AMEND_SOAP_NOTE`, `VALIDATE_LAB_RESULT`, `REOPEN_LAB_RESULT`, `DISPENSE_MEDICATION`, `MERGE_PATIENT`, `REFUND_INVOICE`, `FHIR_OBSERVATION_CREATE` (interceptor de-duplication prevents double-auditing sign/amend).
- **`audit_logs` is append-only at the DB level** (no UPDATE policy; DELETE only via the maintenance bypass for retention purge) — `docs/DATABASE.md` §5.

## 5. Input validation & sanitization

- **Global `ValidationPipe`** with `whitelist: true` + `forbidNonWhitelisted: true` (`backend/src/main.ts`): unknown properties are rejected (400), DTOs are class-validator-annotated.
- **`XssSanitizeMiddleware`** (`backend/src/common/middleware/xss-sanitize.middleware.ts`, `sanitize-html`): strips HTML from request bodies/queries globally.
- **Bounded query parsing** where whole-object binding is unsafe (e.g. patients-list `search/page/limit` explicit binding, cycle 13).

## 6. Transport & browser security

- **Backend (production):** Helmet — CSP with PokPay allowlists, HSTS (preload), `crossOriginEmbedderPolicy`, `x-powered-by` disabled; CORS restricted to the frontend origin(s) with credentials.
- **Frontend CSP with per-request nonce** (`frontend/src/middleware.ts`): `'unsafe-inline'` removed from `script-src` (Next.js picks the nonce up automatically); `style-src` intentionally keeps `'unsafe-inline'`. Third-party scripts (Google Sign-In, Jitsi, Cloudflare Insights) are allowlisted external loads.
- **Known flexibility item (not launch-blocking):** the CSP `connect-src` hardcodes `localhost:4000` for the local backend; a manual browser smoke-test of Google Sign-In / Jitsi after CSP changes is advised (CHANGELOG cycle 4).

## 7. Rate limiting

- **App-level (express-rate-limit, `backend/src/main.ts`):** general API 200 req/15 min; stricter limiters on `/auth/login` + `/auth/mfa/verify`, registration (5/h), forgot-password (3/h), contact (5/h), resend-verification (5/h), token refresh. Windows/max configurable via `RATE_LIMIT_*` env vars.
- **`GenericRateLimitGuard`** (`backend/src/common/guards/generic-rate-limit.guard.ts`): in-memory per-IP limiter for public/unprotected endpoints — defaults 30 reads/min, 5 writes/min; overridable via `RATE_LIMIT_READS_PER_MIN` / `RATE_LIMIT_WRITES_PER_MIN` / `RATE_LIMIT_GENERIC_WINDOW_MS` (defaults unchanged; used by the perf stack to raise them).

## 8. Secret management

- **Env-var driven,** validated at startup (`EnvValidationService.validateRequired/validateProduction`); required secrets include `JWT_SECRET`, `REFRESH_JWT_SECRET`, `ADMIN_JWT_SECRET`, `PRESCRIPTION_SIGNING_KEY`, `MFA_ENCRYPTION_KEY`, `CRON_SECRET`, `DATABASE_URL`.
- **Cron endpoints fail closed:** `CRON_SECRET` unset or left at the historical weak default disables the endpoints (401); comparison is `timingSafeEqual` (`backend/src/modules/cron/cron.controller.ts`). Shell cron scripts abort on missing/weak secrets.
- **`deploy.sh` generates strong secrets** and no longer echoes demo credentials (cycle 2).
- **Rotation procedures:** `docs/CREDENTIAL_ROTATION.md` (Redis password leaked in git history, demo accounts, JWT/admin/signing/MFA secrets, repo-visibility decision). **Production rotation is pending** — launch gate #2.

## 9. Phase 0 remediation highlights (done, verified)

From `audit-reports/phase0-2026-12/00-CONSOLIDATED-PLAN.md` (cycles 1–14), all code-side:

- **Guard-chain lockout fix** — platform-admin API was denied by global guards before admin auth could run; `@PlatformAdminRoute()` marker + regression tests (cycle 1).
- **`reset-passwords.js` deleted** — a committed script that reset every password to a fixed value (cycle 1).
- **Cron secret hardening** — fail-closed + timing-safe (cycle 1).
- **Booking tenant validation + generic 404** and HMAC cancellation token (cycles 3/5, SEC-09).
- **CSP nonce** replacing the malformed directive (cycles 2/4, FE-01).
- **Refund caps** — refunds are capped by the refundable balance (grand total − prior refunds); over-refund rejected 400, terminal-state invoices 409 (`backend/src/modules/billing/billing.service.ts`).
- **Lab result validation lock** — authoritative `validated_at`/`validated_by` columns; validated results locked against edits (409) until reopened; order deletion respects the lock (cycles 3/4).
- **RLS prepared + tested** (12/12) and **immutability triggers** (7/7) with CI jobs; tenant-scoping refactor of booking/queue/admin/reports-export; background-job RLS wrapping (cycle 2).

## 10. Production-gated items (NOT code-ready in production)

Ordered launch critical path — `docs/PHASE1_LAUNCH_READINESS.md` §3:

1. **Make the repo private** (public repo; Redis password in git history).
2. **Credential rotation** — `docs/CREDENTIAL_ROTATION.md`.
3. **Staged RLS rollout** — `docs/RLS_ROLLOUT.md` + `scripts/rls-rollout.sh` (do NOT activate before step 2).
4. **Restore drill against a production backup** — `scripts/restore-drill.sh`.
5. **Offsite encrypted backups** — `scripts/backup.sh` + `verify-backup.sh`; RTO/RPO definition.
6. **Monitoring live** — `scripts/monitor.sh` + `healthcheck.sh` wired to a real alerting channel.
7. **Albanian medical-terminology human review** (~12 flagged terms).

## 11. Honest scope notes

- **Telemedicine is metadata-only** (session/room-token records; no video provider connected) and **imaging is metadata-only** (orders + PACS pointers) — both are labeled as such in the API (`GET /integrations/status`). Do not present them as functional video/PACS integrations.
- **Albanian integrations ship as stubs by default** (DPT fiscalization, AKSHI PKI, PokPay needs credentials) — README "Integration status".
- **No compliance certification is claimed.** Data-protection obligations (Albanian Law no. 124/2024 on personal-data protection; GDPR where applicable) require qualified legal review — see `docs/INCIDENT_RESPONSE.md` §5.
