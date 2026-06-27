# Kartela.al EMR — Full Production-Readiness Audit (Consolidated)
**Date:** 2026-06-27
**Auditors:** Hermes Agent — 11 skills, 3 parallel agents, 6 personas
**Scope:** Backend Security, Frontend Quality, Infrastructure, Mock/Stub Detection, RBAC, Compliance

---

## Executive Summary

**Verdict: 🔴 NO-GO for Production with Real Patients**

Kartela.al is architecturally sound with strong fundamentals (JWT, RLS on 28 tables, Docker hardening, security headers, rate limiting, audit logging). However, **10 critical blockers** prevent safe production use: 3 stubbed providers (fiscalization, SMS, signatures), missing offsite backups, no webhook signature verification, 6 RLS-disabled tenant tables, prescription safety service completely disconnected, PokPay in staging, and self-registration allowing paid plans for free.

---

## Risk Assessment Summary

| Severity | Count | Key Issues |
|----------|-------|------------|
| 🔴 CRITICAL | 10 | 3 stub providers, no offsite backups, webhook no signature, RLS off on 6 tables, prescription safety not wired, PokPay staging, self-reg paid plans, prisma client fallback |
| 🟠 HIGH | 12 | No DKIM, DMARC p=none, prescription safety not invoked, Google OAuth auto-verify, login rate limiter broken, admin JWT fallback + 7d expiry, CSP unsafe-inline, no monitoring, 0 frontend tests, AI controller missing TenantInterceptor, webhook RLS bypass |
| 🟡 MEDIUM | 15 | 83 untranslated strings, window.location.href, 20GB build cache, hardcoded English, no audit retention, SMS no rate limit, PDF exports not audited, Redis password in git, admin no loading.tsx, no backup verification, CSP TODO in prod headers |
| 🟢 LOW | 10 | console.error in audit, Google fake fiscal code, MFA temp token secret, request logger PII, no ThrottlerModule, SPF soft fail, backup retention 14 days, logrotate create mode, Caddy as root, uploads dir 777 |

---

## 🔴 CRITICAL Findings (BLOCKERS — Must Fix Before Production)

### C1. Fiscalization Provider is STUB — Tax Law Violation
**Evidence:** `FISCALIZATION_PROVIDER=stub` in production `.env`
**Impact:** Invoices generate fake `STUB-` prefix NSLF/NIVF codes. Albania requires real DPT fiscalization. **Tax law violation.**
**Fix:** Obtain AKSHI certificate, set `FISCALIZATION_PROVIDER=production` + DPT endpoint/cert paths

### C2. SMS Provider is STUB — Patients Miss Reminders
**Evidence:** `SMS_PROVIDER=stub` in production `.env`
**Impact:** Appointment reminders, prescription notifications, lab alerts silently fail
**Fix:** Configure Twilio: `SMS_PROVIDER=twilio` + credentials

### C3. Prescription Signatures LOCAL — NOT Legally Binding
**Evidence:** `SIGNATURE_PROVIDER=local`, code warns "NOT legally binding"
**Impact:** Albanian law requires AKSHI PKI signatures for e-prescriptions
**Fix:** Implement `AkshiPkiSignatureProvider` (currently throws "not implemented")

### C4. No Off-Site Backups — Data Loss Risk
**Evidence:** `AWS_S3_BUCKET`, `RCLONE_REMOTE`, `BACKUP_UPLOAD_COMMAND` all empty. Backup log shows WARNING.
**Impact:** VPS failure = total patient data loss
**Fix:** Configure S3/rclone offsite sync in `.env`

### C5. PokPay Webhook Has No Signature Verification
**Evidence:** `subscription.service.ts:250` — `handleWebhook(payload)` accepts any POST with `orderId` + `status`. No HMAC check.
**Impact:** Attackers can forge webhooks to mark subscriptions as paid — **revenue bypass**
**Fix:** Verify PokPay webhook signature using `POKPAY_KEY_SECRET` + HMAC-SHA256

### C6. RLS Disabled on 6 Tenant-Scoped Tables — Cross-Tenant Leakage
**Evidence:** `doctor_availabilities`, `doctor_breaks`, `doctor_time_off`, `inventory_categories`, `inventory_items`, `inventory_movements` — all have `tenant_id` but `rowsecurity=false`
**Impact:** Doctor schedules and inventory data can leak across tenants
**Fix:** `ALTER TABLE <table> ENABLE ROW LEVEL SECURITY; CREATE POLICY tenant_isolation ON <table> USING (tenant_id = current_setting('app.current_tenant_id', true));`

### C7. PokPay in STAGING — No Real Payment Processing
**Evidence:** `POKPAY_ENV=staging`, `POKPAY_KEY_ID=your-pokpay-key-...`
**Impact:** No real payments possible. Platform cannot generate revenue.
**Fix:** Obtain production PokPay credentials

### C8. PrescriptionSafetyService EXISTS But NEVER INVOKED
**Evidence:** `prescription-safety.service.ts` has 20 test files and comprehensive checks (drug interactions, allergies, dosage). But `prescription.module.ts` doesn't register it as a provider, and `prescription.service.ts` never calls it.
**Impact:** Doctors can prescribe medications patients are allergic to, with critical drug interactions, zero warnings. **Patient safety risk.**
**Fix:** Register `PrescriptionSafetyService` in module providers, inject into `PrescriptionService`, call `checkPrescriptionSafety()` before creating prescription

### C9. Self-Registration Accepts plan_id — Paid Plans for Free
**Evidence:** `auth.service.ts:96` — accepts `dto.plan_id` from client, creates subscription with `status: 'TRIAL'`. No payment verification.
**Impact:** Attacker self-registers with any plan_id, gets TRIAL access without payment
**Fix:** Only allow free plans during self-registration. Paid plans must go through PokPay checkout first.

### C10. Prisma Client Getter Silently Bypasses RLS
**Evidence:** `prisma.service.ts:16` — `return store?.tx || this;` falls back to raw PrismaClient when TenantContext missing
**Impact:** Any controller missing `@UseInterceptors(TenantInterceptor)` silently bypasses tenant isolation. AI controller currently affected.
**Fix:** In production, throw error: `if (!store?.tx && process.env.NODE_ENV === 'production') throw new Error('Tenant context not set');`

---

## 🟠 HIGH Findings (Fix This Sprint)

### H1. Login Rate Limiter is a NO-OP
**Evidence:** `login-rate-limit.guard.ts:21` reads `body?.email` but LoginDto uses `identifier`. `recordFailedAttempt()` and `clearAttempts()` are never called.
**Impact:** Redis-based rate limiting provides zero protection. Only DB lockout (5 attempts) works.
**Fix:** Change `body?.email` → `body?.identifier`, call `recordFailedAttempt()` after failed login, `clearAttempts()` after success

### H2. Google OAuth Auto-Verifies Email + Creates Free PRO Subscription
**Evidence:** `google-auth.service.ts:67` auto-sets `email_verified: true`, line 108 creates `ACTIVE` subscription with `amount: 0`
**Impact:** Bypasses email verification, grants free PRO access
**Fix:** Require email verification, use `TRIAL` status, require payment for activation

### H3. Admin JWT Falls Back to User JWT Secret
**Evidence:** `admin.module.ts:9` — `const adminSecret = process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET;`
**Impact:** If ADMIN_JWT_SECRET not set, admin tokens use same secret as user tokens
**Fix:** Remove fallback, require ADMIN_JWT_SECRET, fail fast if missing

### H4. Admin Token Expires in 7 Days — No Refresh, No Revocation
**Evidence:** `admin.module.ts:16` — `expiresIn: '7d'`
**Impact:** Stolen admin token valid for 7 days with no way to revoke
**Fix:** Reduce to 15-30 min with refresh token, or implement session revocation list

### H5. AI Controller Missing TenantInterceptor
**Evidence:** `ai.controller.ts` has no `@UseInterceptors(TenantInterceptor)`
**Impact:** If AI service queries tenant data, it would bypass RLS
**Fix:** Add `@UseInterceptors(TenantInterceptor, AuditInterceptor)`

### H6. No DKIM DNS Record
**Evidence:** `dig TXT brevo._domainkey.kartela.al` returns empty
**Fix:** Enable DKIM in Brevo dashboard, publish TXT record

### H7. DMARC p=none — No Enforcement
**Evidence:** `_dmarc.kartela.al` → `p=none`
**Fix:** Upgrade to `p=quarantine` after DKIM, then `p=reject`

### H8. CSP Contains `unsafe-inline` + TODO Comment in Production
**Evidence:** Production CSP header includes `/* TODO: Replace 'unsafe-inline' with nonce-based CSP */`
**Fix:** Remove TODO from CSP string, implement nonce-based CSP

### H9. No Monitoring/Alerting Stack
**Evidence:** No Prometheus/Grafana/Uptime Kuma
**Fix:** Deploy Uptime Kuma with alerts on API latency, error rate, disk, container health

### H10. Zero Frontend Test Files
**Evidence:** 0 frontend test files found
**Fix:** Add Playwright E2E + React Testing Library component tests

### H11. Webhook Handler Lacks RLS Context
**Evidence:** `handleWebhook()` uses `this.prisma.client` but webhook controller is `@Public()` with no `TenantInterceptor`
**Impact:** RLS blocks the query (empty result), webhook silently fails to find payment
**Fix:** Use `this.prisma.runWithoutRls()` in webhook handler

### H12. 63 OS Updates Pending (44 Security)
**Evidence:** `apt list --upgradable` shows 63 packages, 44 security
**Fix:** `apt update && apt upgrade -y`, configure unattended-upgrades

---

## 🟡 MEDIUM Findings

| # | Finding | Impact |
|---|---------|--------|
| M1 | 83/1360 i18n strings untranslated (6%) | Albanian users see English in 6% of UI |
| M2 | 3 `window.location.href` in auth paths | Full page reloads, slower UX |
| M3 | 20GB Docker build cache reclaimable | Disk pressure risk |
| M4 | Hardcoded English strings in 8+ files | Mixed-language UI |
| M5 | No audit log retention policy | Logs grow indefinitely, GDPR concern |
| M6 | SMS endpoints no dedicated rate limit | Bulk SMS abuse, Twilio cost |
| M7 | PDF exports not audited | GDPR requires tracking data exports |
| M8 | Redis password in git-tracked `redis.conf` | Secret leak to anyone with repo access |
| M9 | Admin routes missing loading.tsx (blog, help) | Blank screens during data loading |
| M10 | No backup verification script | Silent backup corruption |
| M11 | Admin logout is @Public() | CSRF could force-clear admin session |
| M12 | TenantHeaderGuard allows X-Tenant-ID override | Unnecessary attack surface |
| M13 | Inventory RLS policies inconsistent NULLIF usage | Unexpected RLS behavior |
| M14 | LoginRateLimitGuard fails open when Redis down | DoS Redis to disable rate limiting |
| M15 | Google OAuth creates fake fiscal_code | Tenants can't fiscalize without real NIPT |

---

## 🟢 LOW Findings

| # | Finding |
|---|---------|
| L1 | `console.error` in AuditService instead of NestJS Logger |
| L2 | Google OAuth creates fake fiscal_code (NIPT) |
| L3 | MFA temp token uses same JWT secret as access tokens |
| L4 | Request logger logs full URLs (may contain PII in query params) |
| L5 | No `@nestjs/throttler` — all rate limiting via express-rate-limit only |
| L6 | SPF uses soft fail (`~all`) instead of hard fail (`-all`) |
| L7 | Backup retention only 14 days (medical records may require longer) |
| L8 | Logrotate creates 644 (world-readable) backup logs |
| L9 | Caddy container runs as root (no `user:` directive) |
| L10 | Uploads parent directory is 777 (world-writable) |

---

## ✅ Strengths (31 Controls Verified)

| Area | Status | Evidence |
|------|--------|----------|
| JWT access tokens | ✅ | 15min expiry, refresh tokens, bcrypt(12) |
| Account lockout | ✅ | 5 failed attempts → 15min lock |
| Rate limiting (general) | ✅ | 200/15min general, 15/15min auth, separate register/reset |
| MFA | ✅ | AES-256-GCM encrypted secrets, hashed recovery codes |
| Security headers | ✅ | CSP, HSTS preload, X-Frame DENY, X-Content-Type-Options |
| Firewall | ✅ | UFW active, only 80/443/22 |
| Docker hardening | ✅ | Non-root users, cap_drop: ALL, CPU/memory limits, log rotation |
| Port exposure | ✅ | Only Caddy publishes ports; Postgres/Redis internal only |
| RLS (28 tables) | ✅ | 28 of 37 tables have RLS + policies |
| Admin auth separation | ✅ | PlatformAdminGuard separate, adminAccessToken cookie |
| Audit logging | ✅ | AuditInterceptor with sensitive field masking |
| Backend tests | ✅ | 20 spec files |
| Dashboard error states | ✅ | All 16 routes have loading.tsx + error.tsx + not-found.tsx |
| NAV_ITEMS coverage | ✅ | All 18 routes in NAV_ITEMS |
| No XSS vectors | ✅ | No dangerouslySetInnerHTML |
| No localStorage tokens | ✅ | httpOnly cookies |
| No console.log | ✅ | 0 in backend production code |
| SSL/TLS | ✅ | Valid until Sep 6, 2026 |
| Daily backups | ✅ | Cron 2 AM, integrity verified OK |
| PostgreSQL tuning | ✅ | shared_buffers=128MB, max_connections=50 |
| Redis persistence | ✅ | AOF enabled, password set |
| .env permissions | ✅ | 600, root-owned |
| Log rotation | ✅ | /etc/logrotate.d/kartela configured |
| Prescription safety code | ✅ | Comprehensive (when connected) — 30+ drug interactions |
| DTO validation | ✅ | All DTOs have class-validator decorators |
| Tenant-scoped writes | ✅ | Billing/subscription use { id, tenant_id } |
| Prisma RLS bypass controlled | ✅ | runWithoutRls() has warning log |
| Swagger disabled in prod | ✅ | |
| Cookie security | ✅ | SameSite=Lax, domain set, path=/ |
| Password reset | ✅ | SHA-256 hashed tokens, 1hr expiry |
| Refresh token rotation | ✅ | Hash comparison detects theft |

---

## Priority Action Plan

### Phase 1: Critical Blockers (Before Any Real Patient Data)
| # | Issue | Effort | Type |
|---|-------|--------|------|
| C6 | Enable RLS on 6 tables | 30 min | Code/SQL |
| C8 | Wire PrescriptionSafetyService | 2 hours | Code |
| C10 | Prisma client getter throw in prod | 30 min | Code |
| C9 | Block paid plan_id in self-registration | 1 hour | Code |
| C5 | Add webhook signature verification | 4 hours | Code |
| H1 | Fix login rate limiter field name | 30 min | Code |
| H11 | Webhook use runWithoutRls | 30 min | Code |

### Phase 2: Business/External (Requires User Action)
| # | Issue | Effort | Type |
|---|-------|--------|------|
| C1 | DPT fiscalization cert + config | 1-2 days | Business |
| C2 | Twilio SMS setup | 2 hours | Business |
| C3 | Akshi PKI implementation | 3-5 days | Dev + Business |
| C4 | Offsite backup (S3/rclone) | 2 hours | DevOps |
| C7 | PokPay production keys | 1 day | Business |

### Phase 3: Hardening (This Sprint)
| # | Issue | Effort |
|---|-------|--------|
| H2 | Google OAuth: remove auto-verify, fix free PRO | 2 hours |
| H3 | Remove admin JWT fallback to user secret | 30 min |
| H4 | Reduce admin token to 30min + refresh | 2 hours |
| H5 | Add TenantInterceptor to AI controller | 15 min |
| H6 | Add DKIM DNS record | 30 min |
| H7 | Strengthen DMARC to p=quarantine | 15 min |
| H8 | Fix CSP (remove TODO, nonces) | 4 hours |
| H12 | Apply OS security updates | 30 min |

### Phase 4: Polish (Next Sprint)
| # | Issue | Effort |
|---|-------|--------|
| M1 | Translate 83 i18n strings | 2 hours |
| M3 | Clean 20GB Docker cache | 5 min |
| M5 | Add audit log retention policy | 2 hours |
| M8 | Remove Redis password from git | 30 min |
| H9 | Deploy Uptime Kuma monitoring | 4 hours |
| H10 | Add frontend E2E tests | 2-3 days |
| M4 | Translate hardcoded English strings | 2 hours |

---

## Release Prerequisites Checklist

- [ ] **C1:** Fiscalization provider set to production with real DPT cert
- [ ] **C2:** SMS provider set to Twilio with real credentials
- [ ] **C3:** Prescription signatures use Akshi PKI (legally binding)
- [ ] **C4:** Offsite backups configured and verified
- [ ] **C5:** PokPay webhook signature verification implemented
- [ ] **C6:** RLS enabled on all 6 remaining tenant tables
- [ ] **C7:** PokPay set to production mode with real keys
- [ ] **C8:** PrescriptionSafetyService wired into PrescriptionService
- [ ] **C9:** Self-registration blocks paid plan_id
- [ ] **C10:** Prisma client getter throws in production when tenant context missing
- [ ] **H1:** Login rate limiter uses correct field name
- [ ] Rollback plan documented and tested
- [ ] Monitoring and alerts configured
- [ ] Feature flags / kill switch available
- [ ] Documentation updated
- [ ] Support team briefed

**Final Verdict: NO-GO** until all 10 critical blockers are resolved.
