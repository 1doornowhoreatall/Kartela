# Kartela.al — Phase 0 Security Audit

**Date:** 2026-12-21 · **Auditor:** lead (root agent; the delegated security agents terminated abnormally, so this report was authored directly from verified code evidence) · **Repo:** francesko004/Kartela @ main (fbaee22)
**Method:** static analysis + local runtime verification (PostgreSQL 16 container, RLS test suite). No production system was touched.

---

## 1. Executive Summary

**Overall risk rating: HIGH (was CRITICAL in June 2026) — materially improved by this audit cycle, but not yet production-safe.**

The application-layer security posture is genuinely strong for a v1 SaaS: bcrypt(12) password hashing with lockout, TOTP MFA with encrypted secrets, HttpOnly-cookie JWT auth with refresh rotation, deny-by-default RBAC, global whitelist ValidationPipe, helmet + tiered rate limiting, request IDs, and an audit interceptor with PHI redaction. Tenant isolation is architected correctly (AsyncLocalStorage tenant context, fail-closed `prisma.client` getter in production, per-request `SET LOCAL app.current_tenant_id`).

**The fatal gap was enforcement, not design:** PostgreSQL RLS existed only in SQL files the deploy pipeline never executes, and the app connects as a superuser (which bypasses RLS regardless). Tenant isolation in production was 100% application-level. Three further critical/high defects were found: a committed script that resets every user's password to a fixed value, a guard-chain regression that locked the entire platform-admin API, and a weak default cron secret.

**Fixed during this audit cycle (verified by build + 495 unit tests + live RLS test suite):**

| # | Defect | Fix |
|---|--------|-----|
| SEC-01 | RLS never enforced in production | New migration `20261221200000_enforce_rls_tenant_isolation` (ENABLE+FORCE+tenant policies on all 38 tenant tables; append-only audit_logs) + `prisma/rls_app_role.sql` (non-superuser app role) + `tests/rls/` suite proving isolation, fail-closed behavior, and append-only audit on live PostgreSQL 16. **Production rollout is a gated step** (see §5). |
| SEC-02 | Platform-admin API locked out by global guard chain | `@PlatformAdminRoute()` marker; global guards (Jwt/Roles/TenantHeader) defer to `PlatformAdminGuard`. Regression tests added (`platform-admin-route.spec.ts`). |
| SEC-03 | `reset-passwords.js` reset ALL users + platform admins to `Password123!` | File deleted. It was a bulk credential-reset utility with no access control; its presence invited production abuse. |
| SEC-06 | `CRON_SECRET` weak default `internal-cron-secret` in code + scripts | Backend cron controller now fails closed when unset/default and uses `timingSafeEqual`; both cron shell scripts abort when the secret is missing/weak; `audit-retention.sh` pointed at the correct endpoint (`/cron/audit-purge`). |
| SEC-12 | Direct `this.prisma.<model>` access bypassing tenant context (booking, queue, admin, reports-export) | All 25 call sites routed through `prisma.client` (tenant-scoped tx), `runWithTenant` (public booking portal), or `runWithoutRls` (platform-admin ops, explicitly annotated). Tests updated; suite green. |

Still open before production: credential rotation & hygiene (SEC-04, SEC-05), clinical-record immutability at the DB level (SEC-07), narrowing the `bypass_rls` hatch (SEC-08), public booking authorization (SEC-09), CSP repair (SEC-10), and audit coverage gaps (SEC-11).

---

## 2. Findings Register

### SEC-01 — CRITICAL — Row-Level Security not enforced (RESOLVED in code, gated rollout)
- **Evidence (pre-fix):** `deploy.sh:155-158` runs only `npx prisma migrate deploy`. The RLS DDL in `database/schema.sql:512-686` and `database/migrations/001-004` is never executed. Of the 10 shipped Prisma migrations, only `20260627200000` enabled RLS (2 tables: allergies, notification_preferences) — without FORCE. Compose creates the DB as superuser `kartela`/`postgres`; superusers bypass RLS even with FORCE.
- **Impact:** any application-level bug (missing tenant filter, IDOR) becomes a full cross-tenant data breach. No database-level defense in depth existed.
- **Fix (this cycle):** `prisma/migrations/20261221200000_enforce_rls_tenant_isolation/migration.sql` — ENABLE+FORCE+`tenant_isolation` policy (`USING/WITH CHECK`: bypass OR `tenant_id = current_setting('app.current_tenant_id', true)`) on all 38 tenant tables; `audit_logs` gets SELECT/INSERT policies + bypass-only DELETE (no UPDATE policy ⇒ append-only). `prisma/rls_app_role.sql` creates non-superuser `kartela_app` with DML-only grants.
- **Verification:** `tests/rls/01_seed_isolation_data.sql` + `02_isolation_assertions.sql` executed against PostgreSQL 16 as the non-superuser role — 12/12 assertions passed: tenant-A/B mutual invisibility, fail-closed without context, cross-tenant INSERT rejected (SQLSTATE 42501), own-tenant INSERT allowed, audit UPDATE denied, audit DELETE denied without bypass / allowed with bypass, bypass sees all. CI job `rls-isolation` added to run this suite on every change.
- **Remaining (gated, §5):** production DB role switch + background-job wrapping (billing offline-invoice job, recall sweep, monitoring use raw `$queryRaw` without tenant/bypass context and will see zero rows once RLS is active for their role) + staged rollout.

### SEC-02 — CRITICAL — Platform-admin API unreachable (RESOLVED)
- **Evidence:** global guard order `JwtAuthGuard → RolesGuard → TenantHeaderGuard → SubscriptionGuard` (app.module.ts:101-104) runs BEFORE controller guards. `RolesGuard` (rbac.guard.ts) denies by default when no `@Roles()` is present; the three platform-admin controllers (admin, admin/help, admin/blog; 27+ routes) carry none — they rely on `PlatformAdminGuard`, which runs later. Admin tokens live in a separate cookie (`adminAccessToken`) signed with `ADMIN_JWT_SECRET`, which the global JWT extractor/strategy cannot verify. Net effect: every `/admin/*` request 401s or 403s before authentication. Unit specs call services directly, so CI never caught it.
- **Fix:** `@PlatformAdminRoute()` marker (backend/src/common/decorators/platform-admin-route.decorator.ts); JwtAuthGuard, RolesGuard, TenantHeaderGuard defer on the marker; the three controllers carry it. Authentication/authorization remain enforced by `PlatformAdminGuard` (+ `CsrfGuard` on admin mutations). Default-deny preserved for all non-marked routes.
- **Verification:** `backend/src/common/guards/platform-admin-route.spec.ts` (4 tests) — marked routes defer; unmarked routes without `@Roles` still denied; unmarked routes without tenant header still rejected.

### SEC-03 — CRITICAL — Bulk password-reset script committed (RESOLVED)
- **Evidence:** `reset-passwords.js` executed `UPDATE users SET password_hash = <bcrypt of 'Password123!'>` over ALL rows, plus `platform_admins`. Anyone with repo read access and DB access could trivially take over every account; its mere presence normalizes a universal demo password.
- **Fix:** file deleted. Legitimate demo-account provisioning remains in `backend/scripts/seed-demo-accounts.ts` (dev only) and `database/seed.sql` (see SEC-04).

### SEC-04 — HIGH — Committed demo credentials for 8 seeded accounts incl. SUPER_ADMIN (OPEN)
- **Evidence:** `database/seed.sql` + `backend/scripts/seed-demo-accounts.ts` create accounts (`superadmin@kartela.al`, `clinic_owner@`, `doctor@`, `nurse@`, `receptionist@`, `lab@`, `accountant@`, `patient@`) all with `Password123!`; `deploy.sh` echoes these logins. README documents them.
- **Impact:** if seeding reaches any internet-reachable environment, every account is known-compromised. SUPER_ADMIN row grants platform control.
- **Remediation:** rotate/remove seeded accounts in production; gate seeding behind an explicit `ALLOW_DEMO_SEED=true` and never run it against production data; print generated random passwords for demo tenants instead of a fixed one; remove credential echo from deploy.sh output. **Requires production access — flagged, not executed.**

### SEC-05 — HIGH — Redis password leaked in git history (OPEN — rotation required)
- **Evidence:** `git show ac105c8:docker/redis.conf` contains a hardcoded `requirepass` value (current file correctly uses env injection). History is public (repo is public).
- **Remediation:** rotate the Redis password everywhere it was used; treat the old value as compromised. Consider `git filter-repo` only if the repo will stay public (history rewrite breaks clones — coordinate first).

### SEC-06 — HIGH — Weak default cron secret (RESOLVED)
- **Evidence (pre-fix):** `cron.controller.ts:25` defaulted `CRON_SECRET` to `'internal-cron-secret'`; `scripts/appointment-reminders.sh:16` and `scripts/audit-retention.sh:16` did the same. Anyone could trigger reminder sweeps / audit purges (and, pre-fix, `audit-retention.sh` hit the wrong endpoint entirely).
- **Fix:** cron controller fails closed when `CRON_SECRET` is unset or equals the historical default, and compares with `timingSafeEqual`; scripts abort with exit 1 on missing/weak secret; retention endpoint corrected to `/cron/audit-purge?retention_days=` (param re-supported server-side).

### SEC-07 — HIGH — Clinical record immutability incomplete (PARTIALLY RESOLVED)
- **Prescriptions:** have a DRAFT→FINALIZED lifecycle with HMAC signature + audit, BUT `prescription.service.ts:167,261` allow editing FINALIZED prescriptions (logs `EDITED_AFTER_FINAL`, re-signs). Signature covers the meds string only.
- **SOAP notes / diagnoses / vitals:** no sign/finalize state at all — silently editable forever; diagnoses are delete-and-recreate on edit (history destroyed). No amendment mechanism anywhere (grep `amend` = 0).
- **Audit logs:** were deletable via `FOR ALL` policies; NOW append-only at the DB level via the SEC-01 migration (no UPDATE policy; DELETE only via bypass). Application retention purge still hard-deletes >365d — recommend archive-before-purge.
- **Remediation (P0 feature work):** DB triggers blocking UPDATE/DELETE on finalized rows; SOAP sign/finalize + amendment sub-resource (replicate the prescription pattern); `AuditService.log()` must not swallow write errors.

### SEC-08 — HIGH — Global `app.bypass_rls` escape hatch (OPEN — hardening backlog)
- **Evidence:** `runWithoutRls()` sets `app.bypass_rls=true` for the whole transaction; ~92 call sites, including clinically adjacent code (e.g. `recall.service.ts` queries patients cross-tenant). The RLS policies accept this hatch, so a compromised/misused `runWithoutRls` bypasses isolation entirely.
- **Remediation:** replace the global hatch with narrow per-operation policies or a dedicated DB role for auth/lookup operations; audit all ~92 call sites; add an alert when bypass is used outside an allowlist of services.

### SEC-09 — MEDIUM — Public booking portal authorization gaps (PARTIALLY MITIGATED)
- **Evidence:** `booking.controller.ts` takes `tenant_id` from `@Query` with no validation; `cancelBooking` cancels by appointment id with only tenant scoping (no patient ownership proof); `createBooking` hardcodes `date_of_birth: new Date('1990-01-01')`.
- **Mitigated by:** SEC-01 (RLS now scopes all booking queries even if app-level filters fail) and the `runWithTenant` refactor (tenant context is now set server-side from the parameter, not trusted from arbitrary clients for cross-tenant reads).
- **Still open:** cancellation needs an ownership token (e.g. confirmation code / SMS-linked token); tenant_id should be validated as an active tenant; the fabricated DOB must prompt for real data at check-in.

### SEC-10 — MEDIUM — Malformed + unsafe CSP (OPEN — frontend)
- **Evidence:** `frontend/next.config.js:35` — the `script-src` directive literally contains a `/* TODO … */` comment (invalid CSP; browsers may discard the directive) plus `'unsafe-inline'` scripts. See fe-audit report FE-01.
- **Remediation:** remove the comment, move to nonce-based script-src, drop `unsafe-inline` once inline scripts are eliminated.

### SEC-11 — MEDIUM — Audit coverage gaps (OPEN)
- **Evidence:** the audit interceptor relies on a URL allowlist; consent signing, queue operations, telemedicine, and inventory produce no audit entries. `AuditService.log()` swallows write failures (a failed audit write is silent).
- **Remediation:** `@Auditable()`-style metadata on sensitive handlers; fail-visible audit writes (log + metric/alert, never silent).

### SEC-13 — LOW — Storage & upload limits (OPEN)
- `max_storage_mb` plan limit is never enforced (still true since June audit); document storage is local-disk only; the tenant `upload-url` endpoint returns a fabricated pre-signed URL with no storage backend (tenant.service.ts stub); Twilio SMS provider is dead code (`twilio` not a dependency).

### SEC-14 — LOW — Telemedicine room tokens (OPEN)
- Room names + random tokens only; no real media provider wired. Tokens grant room entry — ensure they are single-use, short-lived, and never logged.

---

## 3. Authentication Flow Assessment

| Aspect | Status | Notes |
|--------|--------|-------|
| Password hashing | GOOD | bcrypt cost 12; lockout after failed attempts (`failed_login_attempts`, `lockout_until`) |
| Access/refresh tokens | GOOD | HttpOnly cookies + Bearer; refresh rotation; logout revocation |
| MFA | GOOD | TOTP (otplib) + recovery codes; secret encrypted with MFA_ENCRYPTION_KEY |
| Email verification / reset | GOOD | token flows rate-limited (3/h reset, 5/h resend) |
| Google OAuth | GOOD | google-auth-library ID-token verification |
| Rate limiting | GOOD | tiered (auth 15/15min, general 200/15min) via express-rate-limit + Redis |
| Admin auth | BROKEN→FIXED | separate ADMIN_JWT_SECRET cookie; was unreachable through the global guard chain (SEC-02) |
| Session revocation | PARTIAL | refresh tokens stored server-side and revocable; access tokens are stateless JWTs until expiry (short TTL mitigates) |

## 4. Tenant Isolation Code Assessment

- **Derivation:** tenant context comes from the JWT claim / TenantInterceptor — NOT from client headers alone. `TenantHeaderGuard` verifies `X-Tenant-ID` matches the authenticated tenant when both are present. This is correct.
- **Fail-closed:** `PrismaService.client` throws in production when tenant context is missing (prisma.service.ts:13-20). Excellent design; the December refactor removed the remaining bypass paths (SEC-12).
- **Enforcement layers after this cycle:** (1) application tenant filters, (2) tenant-scoped transactional client, (3) PostgreSQL RLS (migration prepared, tested, gated rollout), (4) future: composite tenant FKs (db-agent recommendation, not yet implemented).
- **Residual risks:** `runWithoutRls` hatch (SEC-08); raw `$queryRaw` background jobs (billing offline invoices, recall sweep, monitoring) need wrapping before RLS activation; `booking`/`queue` services were fixed this cycle but their specs cannot prove runtime behavior — the RLS suite + e2e cover this.

## 5. Production Rollout Gates (do not skip)

1. **Rotate first:** Redis password (SEC-05), any secrets ever committed, seeded demo credentials (SEC-04).
2. **Wrap background jobs:** billing `processOfflineInvoices`, recall sweep, monitoring raw SQL → `runWithoutRls` (or tenant-scoped rewrites). Otherwise they silently return zero rows post-activation.
3. **Create app role:** run `prisma/rls_app_role.sql`; switch backend `DATABASE_URL` to `kartela_app`; keep migrations on the owner role.
4. **Stage:** apply the RLS migration in a staging environment first; run `scripts/test-rls.sh` against it; verify the app's health + key flows; then production.
5. **Monitor:** watch for `prisma.client` fail-closed throws and zero-row anomalies in the first 48h.

## 6. Previous Findings Status (SECURITY_AUDIT.md, June 2026)

| ID | June finding | Status now |
|----|--------------|------------|
| SEC-001 | RLS disabled | **Was still true at audit time** (worse: believed partially fixed since June). Now migration-ready + tested; gated rollout (§5). |
| SEC-002 | Secrets in version control | Partially fixed (no .env tracked; history clean for .env) — BUT Redis password remains in history (SEC-05 here). |
| SEC-003 | Hardcoded Redis password in redis.conf | File fixed (env injection); history leak remains (SEC-05). |
| SEC-004 | Weak development secrets in prod | deploy.sh now generates strong secrets incl. previously missing ADMIN_JWT_SECRET/CRON_SECRET (OPS-H1 fix). Verify production .env rotation. |
| SEC-005 | No automated backups | backup.sh + cron exist now; offsite/encryption/restore-testing still open (ops report OPS-C2). |
| SEC-006 | CSP unsafe-inline | Still open, and now additionally malformed (SEC-10). |
| SEC-007 | Google Client ID exposed | Acceptable (client IDs are public by design) — no action. |

## 7. Dependency Notes (static assessment)

- `bcrypt@6`, `helmet@8`, `express-rate-limit@7`, `otplib@12`: current majors, no known systemic issues.
- `eslint@8.57` (dev): EOL — tooling risk only, not runtime.
- `glob@7` transitive (via old tooling): deprecated — replace via dependency updates when convenient.
- Prisma 7.8 + NestJS 11 + Next 16.2: supported majors. NOTE: frontend is Next.js **16.2.9**, not 15 as some docs claim — documentation drift.

---

*Report authored by the lead agent after delegated security agents terminated abnormally. All findings verified against code at main/fbaee22 plus live PostgreSQL 16 testing. No production systems were accessed.*
