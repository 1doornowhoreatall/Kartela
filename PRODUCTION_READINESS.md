# Kartela.al — Comprehensive Security & Production Readiness Audit

> **Historical document (June 2026).** This audit predates the Phase 0 remediation (cycles 1-9). Its line-number citations to the legacy `database/schema.sql` refer to a file since removed; the Prisma migration chain (`prisma/migrations/`) is now the single source of truth. For the current state see `audit-reports/phase0-2026-12/00-CONSOLIDATED-PLAN.md` and `CHANGELOG.md`. Findings herein may be stale or already remediated.

## Audit Metadata

| Field | Value |
|-------|-------|
| **Date** | 2026-06-17 |
| **VPS** | `167.104.219.243` |
| **Scope** | Auth, Database/RLS, Frontend, Backend Modules, Infrastructure/DevOps |
| **Total Findings** | 80+ |
| **Status** | **NOT PRODUCTION READY** — several critical issues must be addressed before going live |

---

## 1. CRITICAL SEVERITY (10)

### 1.1 `tenants` Table Has No RLS

- **File:** `database/schema.sql:83`
- **Impact:** Any authenticated database session can read/update all tenant records. A compromised tenant-scoped connection could modify another tenant's `is_active`, `subscription_plan`, or `email_verified` flags.
- **Fix:** Enable RLS on `tenants` with a policy scoped to `id = current_setting('app.current_tenant_id')`.

### 1.2 `bypass_rls` Flag Grants Unrestricted Cross-Tenant Access

- **File:** `database/schema.sql:537`, `backend/src/prisma/prisma.service.ts:54`
- **Impact:** The `runWithoutRls()` method sets `app.bypass_rls = 'true'` which disables RLS entirely. Used in **54 call sites** across auth, admin, and subscription services. If misused, it grants unrestricted access to ALL users across ALL tenants.
- **Fix:** Replace the blanket bypass with `SECURITY DEFINER` functions for specific cross-tenant lookups, or scope the bypass to specific operations.

### 1.3 No `FORCE ROW LEVEL SECURITY`

- **File:** `database/schema.sql:510-528`
- **Impact:** `ENABLE ROW LEVEL SECURITY` does NOT enforce RLS for the table owner. If the application connects as the table owner (common in development), RLS is silently bypassed for all tables.
- **Fix:** Add `ALTER TABLE ... FORCE ROW LEVEL SECURITY` for all tenant-scoped tables, or ensure the application connects as a non-owner role.

### 1.4 Monetary Values Use `DOUBLE PRECISION`

- **File:** `database/schema.sql:333-336` (invoices), `352-354` (invoice_items)
- **Impact:** Floating-point arithmetic causes rounding errors in financial calculations. For Albanian Lek (ALL), which is an integer currency, this is especially inappropriate.
- **Fix:** Use `NUMERIC(12,2)` or `INTEGER` (storing qindarka).

### 1.5 Path Traversal in Document Download

- **File:** `backend/src/modules/document/document.service.ts:92`
- **Impact:** `path.join(UPLOAD_DIR, doc.file_url)` resolves `..` sequences. If an attacker gains write access to the database, they could set `file_url` to `../../etc/passwd` and read arbitrary files from the server.
- **Fix:** Validate resolved path starts with `UPLOAD_DIR`:
  ```typescript
  const resolved = path.resolve(UPLOAD_DIR, doc.file_url);
  if (!resolved.startsWith(path.resolve(UPLOAD_DIR))) {
    throw new BadRequestException('Invalid file path');
  }
  ```

### 1.6 Prescription Signature Not Re-Computed on Update

- **File:** `backend/src/modules/prescription/prescription.service.ts:125-158`
- **Impact:** When a prescription is updated, medication items are deleted and recreated, but `digital_signature` and `signed_at` are **never re-computed**. The stored signature no longer matches the actual content, defeating tamper-prevention entirely.
- **Fix:** Either (a) re-sign on every update and store a signature history, or (b) make prescriptions immutable after signing and only allow cancellation + re-issuance.

### 1.7 Webhook Idempotency is Non-Functional (Double-Spend Risk)

- **File:** `backend/src/modules/webhook/webhook.controller.ts:69-78`
- **Impact:** `checkIdempotency` always returns `false` and `markIdempotency` only logs. Duplicate webhook deliveries will be processed multiple times — potentially activating subscriptions multiple times, creating duplicate payment records, or double-upgrading plans.
- **Fix:** Implement idempotency using Redis with TTL:
  ```typescript
  private async checkIdempotency(key: string): Promise<boolean> {
    const exists = await this.redis.get(`webhook:idempotency:${key}`);
    return !!exists;
  }
  private async markIdempotency(key: string): Promise<void> {
    await this.redis.set(`webhook:idempotency:${key}`, '1', 'EX', 86400);
  }
  ```

### 1.8 No Off-Site Backup Storage

- **File:** `scripts/backup.sh:69-71`
- **Impact:** S3/rclone upload is **commented out**. All backups are local to the VPS. A VPS failure loses both the database and all backups.
- **Fix:** Uncomment and configure S3/rclone upload. Add upload file backups for `/app/uploads`.

### 1.9 `.dockerignore` Does Not Exclude `.env` Files

- **File:** `.dockerignore`
- **Impact:** The backend build context is the repo root (`.`). If `backend/.env` exists during `docker build`, it could be baked into the image layer, exposing all secrets.
- **Fix:** Add `.env*` and `**/.env*` to `.dockerignore`.

### 1.10 Google OAuth Does Not Verify `email_verified`

- **File:** `backend/src/modules/auth/google-auth.service.ts:27-31`
- **Impact:** The code checks `if (!email)` but does NOT check `payload.email_verified`. An attacker with a Google account that has an unverified email could authenticate.
- **Fix:** Add `if (!payload.email_verified) throw new UnauthorizedException(...)`.

---

## 2. HIGH SEVERITY (20)

### 2.1 MFA Can Be Disabled Without Any Verification

- **File:** `backend/src/modules/auth/auth.service.ts:459-467`, `auth.controller.ts:120-124`
- **Impact:** The `disableMfa` endpoint requires only a valid JWT. No MFA code, password, or confirmation required. If an attacker obtains a short-lived access token (e.g., via XSS), they can disable MFA entirely.
- **Fix:** Require MFA code or password re-entry to disable MFA.

### 2.2 Admin JWT Token Stored in localStorage

- **File:** `frontend/src/store/use-admin-session-store.ts:26-27`
- **Impact:** The admin bearer token (JWT) is stored in `localStorage`, accessible to any JavaScript on the page. Any XSS vulnerability could exfiltrate the admin token.
- **Fix:** Store tokens in `httpOnly` cookies set by the server. The regular user session already uses `withCredentials: true` (cookie-based).

### 2.3 Orphaned Access Token in localStorage (Google OAuth)

- **File:** `frontend/src/app/(auth)/login/page.tsx:59`
- **Impact:** `localStorage.setItem('accessToken', accessToken)` persists a token that is never cleaned up on logout and never used by the API client. Orphaned sensitive data in browser storage.
- **Fix:** Remove this line entirely.

### 2.4 No CSP/Security Headers on Frontend

- **File:** `frontend/next.config.js`
- **Impact:** No `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Strict-Transport-Security`, or `Referrer-Policy` headers configured. The app can be embedded in iframes (clickjacking), has no XSS script injection protection, and no HSTS enforcement.
- **Fix:** Add security headers via `next.config.js` `headers()` function or middleware.

### 2.5 Audit Logging Misses Critical Operations

- **File:** `backend/src/common/interceptors/audit.interceptor.ts`
- **Impact:** The following operations have **no audit trail**:
  - Login / Logout events
  - Password reset requests
  - Vital signs (PHI)
  - Diagnoses (PHI)
  - Lab results (PHI)
  - Imaging orders
  - Telemedicine sessions
  - Billing payments
  - Subscription changes
  - Data export / bulk operations
  - Admin operations (tenant suspension, user impersonation)
- **Fix:** Extend the audit interceptor to cover all PHI and financial operations.

### 2.6 `old_value` Never Populated in Audit Logs

- **File:** `backend/src/common/interceptors/audit.interceptor.ts:43`
- **Impact:** `oldValue` is declared but never assigned. The interceptor only captures `newValue`. There is no pre-update snapshot, making it impossible to track what changed.
- **Fix:** Query the existing record before update and store the diff.

### 2.7 `user_sessions` Has No RLS and No `tenant_id`

- **File:** `database/schema.sql:124`
- **Impact:** Session tokens for all tenants are globally visible to any database connection. No tenant isolation at the DB level.
- **Fix:** Add `tenant_id` column and enable RLS.

### 2.8 `telemedicine_messages.sender_id` Has No FK Constraint

- **File:** `database/schema.sql:407`
- **Impact:** Orphaned sender references possible. Cannot enforce that a message sender belongs to the correct tenant. A message could reference any UUID, including users from other tenants.
- **Fix:** Add `REFERENCES users(id)` or `REFERENCES patients(id)`.

### 2.9 Audit Log Partitions Only Cover Q2-Q4 2026

- **File:** `database/schema.sql:430-435`
- **Impact:** No partition for 2026-Q1 or earlier — audit logs before April 1, 2026 will fail to insert. No automated partition creation — after Q4 2026, all audit log inserts will fail.
- **Fix:** Add earlier partitions and set up `pg_partman` or a cron job for automatic partition creation.

### 2.10 PII/PHI Stored in Plaintext With No Column Encryption

- **File:** `database/schema.sql:141-142` (national_id, passport_number), `163-168` (medical info), `221-223` (SOAP notes)
- **Impact:** Sensitive patient data (national IDs, passport numbers, medical histories, diagnoses, lab results, doctor-patient communications) stored in plaintext. For GDPR compliance (Albania is an EU candidate country), encryption at rest and potentially column-level encryption should be considered.
- **Fix:** Use `pgcrypto` for column-level encryption on PII fields. Enable disk-level encryption for the database volume.

### 2.11 Mass Assignment in Admin `updateTenant`

- **File:** `backend/src/modules/admin/admin.service.ts:101`, `admin/dto/tenant-admin.dto.ts:24-39`
- **Impact:** The entire DTO is passed directly as `data: dto` to Prisma. The `is_active` field lacks `@IsBoolean()` validation. Protected fields like `subscription_plan`, `email_verified`, `verification_token` could potentially be set.
- **Fix:** Explicitly pick only allowed fields before passing to Prisma.

### 2.12 Admin `updateSubscription` Accepts Unvalidated Status String

- **File:** `backend/src/modules/admin/admin.service.ts:178-184`, `admin.controller.ts:63`
- **Impact:** Status is accepted as raw `string` from `@Body('status')` with no DTO validation or enum check. An attacker with admin access could set the status to any arbitrary string, corrupting subscription state.
- **Fix:** Create a DTO with `@IsEnum(['ACTIVE', 'CANCELLED', 'EXPIRED', 'TRIAL', 'SUSPENDED'])`.

### 2.13 No UUID Validation on Any Path Parameters

- **Files:** All controller files across all 9 modules (37 instances)
- **Impact:** No controller uses `ParseUUIDPipe` on `@Param('id')`. Attackers can send arbitrary strings, causing unexpected behavior in URL parsing, audit logging, and error messages.
- **Fix:** Add `@Param('id', new ParseUUIDPipe()) id: string` to all path parameters.

### 2.14 Patient Role Can Access All Patient Records (IDOR)

- **File:** `backend/src/modules/patient/patient.controller.ts:33,43`
- **Impact:** The `PATIENT` role is included in `findAll` and `findOne` endpoints. The service filters by `tenant_id` but **not by patient identity**. A patient user could access other patients' records within the same tenant. Same issue exists in prescription, EMR, lab, document, and billing controllers.
- **Fix:** For `PATIENT` role, add an additional filter to only return records where `patient_id` matches the authenticated user's associated patient record.

### 2.15 Fiscalization Silently Falls Back to Stub in Production

- **File:** `backend/src/modules/billing/providers/fiscalization.provider.ts:280-298`
- **Impact:** If the DPT (Albanian Tax Authority) API is down or misconfigured, invoices will be marked as "fiscalized" with a **fake stub fiscal code** without any alert. This creates a legal/compliance risk — invoices may appear fiscalized but are not actually registered with the tax authority.
- **Fix:** In production mode, do not fall back to stub. Throw an error and add monitoring/alerting for DPT failures.

### 2.16 XSS Sanitizer is Regex-Based and Bypassable

- **File:** `backend/src/common/middleware/xss-sanitize.middleware.ts:6-13`
- **Impact:** Regex-based HTML sanitization is fundamentally unreliable. Bypasses include nested tags, case variations, encoding, and `data:` URI variants. The sanitizer also strips `data:` URIs which could break legitimate base64 data in medical records.
- **Fix:** Replace with a proper HTML sanitization library like `DOMPurify` (server-side via `jsdom`) or `sanitize-html`.

### 2.17 K8s: No NetworkPolicy

- **File:** `k8s/` (missing)
- **Impact:** No network segmentation between pods. Any compromised pod can access all other services including the database.
- **Fix:** Add NetworkPolicy restricting database access to only backend pods.

### 2.18 K8s: No Container Security Contexts

- **File:** `k8s/deployment.yaml`
- **Impact:** Missing `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, and `capabilities.drop: ["ALL"]` on all containers.
- **Fix:** Add container-level security contexts to all deployments.

### 2.19 No SAST/DAST/Container Scanning in CI/CD

- **File:** `.github/workflows/ci-cd.yml`
- **Impact:** The pipeline has no vulnerability scanning (no Trivy, Snyk, CodeQL, or similar). Vulnerable dependencies or container images could be deployed to production undetected.
- **Fix:** Add Trivy container scanning and `npm audit` to the CI pipeline.

### 2.20 Demo Accounts Seeded in Production

- **File:** `deploy.sh:161-165`, `backend/scripts/seed-demo-accounts.ts:15`
- **Impact:** Eight accounts with the known password `Password123!` are created in production. These accounts have full access to all roles and can be used to access real patient data.
- **Fix:** Disable demo account seeding in production deploys, or gate it behind an explicit flag.

---

## 3. MEDIUM SEVERITY (20)

### 3.1 Weak Password Policy on Reset/Staff-Creation Forms

- **File:** `frontend/src/app/(auth)/reset-password/page.tsx:50`, `frontend/src/components/dashboard/users-page.tsx:265-271`
- **Impact:** Reset password and staff creation forms only enforce `minLength={8}`, inconsistent with the 12-character registration policy.
- **Fix:** Enforce the same 12-character policy across all password forms.

### 3.2 Zero CHECK Constraints in Entire SQL Schema

- **File:** `database/schema.sql` (all tables)
- **Impact:** No database-level validation for: monetary amounts >= 0, vital signs within clinical ranges, enum values for gender/severity/status, duration > 0, quantities > 0, etc.
- **Fix:** Add CHECK constraints for all numeric ranges and enum-like fields.

### 3.3 Session Hydration Trusts localStorage Without Server Validation

- **File:** `frontend/src/store/use-session-store.ts:39-50`, `use-admin-session-store.ts:40-53`
- **Impact:** The `hydrate()` method reads from `localStorage` and sets the user as authenticated without any server-side validation. Tampered `localStorage` data could impersonate any user role, including `SUPER_ADMIN`.
- **Fix:** Validate the session with a server-side call (e.g., `/auth/me`) on hydration.

### 3.4 Wildcard Image Remote Patterns in Next.js Config

- **File:** `frontend/next.config.js:9-14`
- **Impact:** `hostname: '**'` allows Next.js image optimization to fetch images from any HTTPS domain. Could be abused for SSRF-like attacks through the image optimization endpoint.
- **Fix:** Restrict to specific domains (e.g., `*.kartela.al`, `*.googleusercontent.com`).

### 3.5 No CSRF Protection on Cookie-Based Endpoints

- **File:** `backend/src/main.ts`
- **Impact:** No explicit CSRF token mechanism. While `sameSite: 'strict'` provides strong protection for modern browsers, defense-in-depth would include CSRF tokens.
- **Fix:** Implement double-submit cookie pattern or `csurf` middleware.

### 3.6 Patient PII Displayed Without Data Masking

- **Files:** Multiple dashboard components (`patients-page.tsx:216`, `patient-detail-page.tsx:83`, `calendar-page.tsx:603`)
- **Impact:** National IDs, phone numbers, dates of birth, addresses, insurance policy numbers displayed in plain text in list views. For a healthcare application subject to GDPR, PII should be masked or partially redacted.
- **Fix:** Mask PII in list views, show full details only on explicit need.

### 3.7 Cache Key Includes Full URL (Cache Flooding Risk)

- **File:** `backend/src/common/interceptors/cache.interceptor.ts:69-73`
- **Impact:** Cache keys include query parameters. An attacker could generate many unique cache entries by varying query parameters, potentially exhausting Redis memory.
- **Fix:** Build cache keys from the route path only, excluding query parameters.

### 3.8 Redis KEYS Command Used in Production

- **File:** `backend/src/common/interceptors/cache-invalidate.interceptor.ts:36`
- **Impact:** `client.keys(fullPattern)` scans the entire Redis keyspace, which is O(N) and blocks Redis in production.
- **Fix:** Use `SCAN` instead of `KEYS`.

### 3.9 Prisma Schema vs Raw SQL Schema Discrepancies

| Discrepancy | Prisma | Raw SQL |
|-------------|--------|---------|
| ID type | `TEXT` | `UUID` |
| Timestamps | `TIMESTAMP(3)` | `TIMESTAMP WITH TIME ZONE` |
| `mfa_recovery_codes` | Present | Missing |
| `platform_admins` table | Present | Missing entirely |
| `date_of_birth` type | `TIMESTAMP(3)` | `DATE` |

- **Fix:** Synchronize schemas. Use `UUID` and `TIMESTAMPTZ` consistently.

### 3.10 `platform_admins` Table Missing from SQL Schema and Migrations

- **File:** `prisma/schema.prisma:96`
- **Impact:** Defined in Prisma but absent from `database/schema.sql` and the Prisma migration. The table may only exist if `prisma db push` was run, without RLS or proper indexes.
- **Fix:** Add the table to `schema.sql` and create a proper migration.

### 3.11 Missing Indexes for Common Queries

| Missing Index | Use Case |
|---------------|----------|
| `appointments(tenant_id, scheduled_at)` | Today's appointments / calendar view |
| `appointments(tenant_id, status)` | Dashboard filters |
| `patients(tenant_id, email)` | Patient lookup by email |
| `users(tenant_id, role)` | List all doctors in clinic |
| `lab_orders(tenant_id, status)` | Pending lab orders dashboard |
| `audit_logs(tenant_id, action, created_at)` | Action-based audit filtering |
| `user_sessions(expires_at)` | Expired session cleanup |

### 3.12 `prescription_items` and `invoice_items` Have No `tenant_id` or RLS

- **File:** `database/schema.sql:263,347`
- **Impact:** No tenant isolation at the DB level. Direct queries on these tables bypass tenant isolation. Isolation depends entirely on joining through parent tables.
- **Fix:** Add `tenant_id` column and enable RLS, or document as intentional and ensure all queries go through parent tables.

### 3.13 `RolesGuard` Permits Access When No Roles Are Decorated

- **File:** `backend/src/common/guards/rbac.guard.ts:15-17`
- **Impact:** If a route handler has no `@Roles()` decorator, access is granted to any authenticated user. A developer adding a new endpoint without the decorator could inadvertently expose it.
- **Fix:** Consider a "deny by default" approach where a `@Public()` or `@Roles()` decorator is required.

### 3.14 Admin Login Has No Rate Limiting or MFA

- **File:** `backend/src/modules/admin/admin.controller.ts:13-17`, `main.ts:113-114`
- **Impact:** The admin login endpoint is not covered by the auth rate limiter. Admin authentication has no MFA requirement — a single password is sufficient for full platform admin access.
- **Fix:** Add rate limiting for `/api/v1/admin/auth/login` and require MFA.

### 3.15 Empty JWT Secret Fallback in Configuration

- **File:** `backend/src/config/configuration.ts:15`, `jwt.strategy.ts:16`
- **Impact:** If `JWT_SECRET` is not configured, the strategy falls back to an empty string `''`, allowing anyone to forge valid JWT tokens.
- **Fix:** Throw an error instead of falling back to an empty string.

### 3.16 `TenantHeaderGuard` Trusts Header When User Has No `tenant_id`

- **File:** `backend/src/common/guards/tenant-header.guard.ts:25-33`
- **Impact:** If a user has no `tenant_id` in their JWT payload (and is not a platform admin), they could specify any tenant ID via the `X-Tenant-ID` header.
- **Fix:** Reject requests where `user.tenant_id` is missing but the user is not a platform admin.

### 3.17 No Enum Validation on `payment_method` in Billing

- **File:** `backend/src/modules/billing/billing.controller.ts:36-40`
- **Impact:** `payment_method` is accepted as a raw string without `@IsEnum(PaymentMethod)` validation. Invalid values could corrupt payment records.
- **Fix:** Add `@IsEnum(PaymentMethod)` validation or create a DTO.

### 3.18 No Docker Network Segmentation in Prod Compose

- **File:** `docker-compose.prod.yml`
- **Impact:** All services share the default bridge network. Postgres, Redis, backend, frontend, and Caddy can all communicate freely with no isolation.
- **Fix:** Define custom networks to isolate database access to only the backend.

### 3.19 CSP Includes `unsafe-inline` and `unsafe-eval` in K8s Ingress

- **File:** `k8s/ingress.yaml:16`
- **Impact:** Weakens XSS protection significantly. `unsafe-inline` allows inline scripts, which is the primary XSS vector.
- **Fix:** Remove `unsafe-inline` and `unsafe-eval` from CSP. Use nonces or hashes instead.

### 3.20 No PodDisruptionBudget in K8s

- **File:** `k8s/` (missing)
- **Impact:** No protection against voluntary disruptions (node drains, cluster upgrades). Could cause downtime during maintenance.
- **Fix:** Add PodDisruptionBudget with `minAvailable: 1` for backend and frontend.

---

## 4. LOW SEVERITY (15)

| # | Issue | File | Impact |
|---|-------|------|--------|
| 4.1 | Excessive `any` types across frontend | All dashboard components | Compiler cannot catch type mismatches |
| 4.2 | `alert()`/`confirm()` used instead of toast system | Admin pages, calendar | Poor UX, blocking dialogs |
| 4.3 | Swagger exposed without authentication | `main.ts:216-223` | Full API surface visible to attackers |
| 4.4 | Body temperature validation range too narrow | `vital-signs.dto.ts:33-36` | `@Min(25)` may reject hypothermia patients |
| 4.5 | `gender` field has no enum validation | `create-patient.dto.ts:12-14` | Any arbitrary string accepted |
| 4.6 | `pdf_url` in lab results accepts arbitrary string | `create-lab-result.dto.ts:24-26` | Potential phishing/XSS vector |
| 4.7 | Subscription upgrade without payment verification | `subscription.service.ts:254-301` | Could exploit for free trial periods |
| 4.8 | Fire-and-forget email sending (silent failures) | `auth.service.ts:126,330,584` | No error logging on email delivery failure |
| 4.9 | `javascript:` protocol in not-found link | `not-found.tsx:30` | Poor practice, potential vector if dynamic |
| 4.10 | Non-functional "Remember Me" checkbox | `login/page.tsx:268-275` | Decorative only, no state binding |
| 4.11 | Audit URL matching is fragile | `audit.interceptor.ts:45-46` | `url.includes()` may match unintended routes |
| 4.12 | Column names leaked in P2002 errors | `prisma-exception.filter.ts:23-24` | Reveals internal DB schema to clients |
| 4.13 | VPS IP hardcoded in deploy script | `deploy.sh:5,69,193` | Information disclosure |
| 4.14 | Dev compose exposes Postgres/Redis to host | `docker-compose.yml:11,28` | Risky if used accidentally in prod |
| 4.15 | No automated rollback in CI/CD | `.github/workflows/ci-cd.yml` | Failed deploys require manual intervention |

---

## 5. DATABASE & RLS

### 5.1 RLS Policy Design Gaps

- **Missing `WITH CHECK` clauses:** Only `users`, `subscriptions`, and `subscription_payments` have explicit `WITH CHECK`. All other 16 tables use `FOR ALL` with only `USING`, which implicitly reuses `USING` for INSERT checks — fragile.
- **Inconsistent bypass support:** `bypass_rls` works for `users`, `subscriptions`, `subscription_payments` but NOT for `patients`, `appointments`, etc. This causes subtle bugs — e.g., `admin.service.ts:50-52` uses `runWithoutRls` to count patients, but the `patients` policy does not support bypass, so counts always return 0.

### 5.2 No Soft-Delete Pattern

- No `deleted_at` or `is_deleted` column on any table.
- `ON DELETE CASCADE` chains mean a single `DELETE FROM tenants WHERE id = ...` irreversibly destroys all clinical records, prescriptions, lab results, etc.
- For healthcare data, regulatory requirements often mandate that records are never truly deleted.

### 5.3 `mfa_secret` and `password_reset_token` Stored in Plaintext

- **File:** `database/schema.sql:113,115`
- The MFA secret (even if encrypted at the application level) and password reset tokens are stored directly in the users table. If the DB is compromised, reset tokens can be used directly.

### 5.4 Email Verification Token Has No Expiration

- **File:** `backend/src/modules/auth/auth.service.ts:534-561`
- The `verifyEmail` method checks if a `verification_token` matches but never checks for expiration. A leaked verification token is valid indefinitely.

### 5.5 Verification Token Stored in Plaintext

- **File:** `backend/src/modules/auth/auth.service.ts:69`
- Unlike the password reset token (stored as SHA-256 hash), the email verification token is stored in plaintext. If the database is compromised, all pending verification tokens are exposed.

### 5.6 `subscription_payments.plan_id` Has No FK to `plans`

- **File:** `database/schema.sql:492`
- `plan_id` is `UUID NOT NULL` but has no `REFERENCES plans(id)`. Orphaned plan references possible.

### 5.7 Redundant Index

- **File:** `prisma/migrations/20240616000000_init/migration.sql:500`
- `users_email_idx` duplicates the unique constraint index `users_email_key`. Wastes space.

---

## 6. COMPLIANCE (Albania / GDPR)

| Check | Status | Notes |
|-------|--------|-------|
| GDPR compliance | PARTIAL | Audit logs present, but data retention policy needed |
| Fiskalizimi integration | STUB | Currently `stub` — required for Albanian e-invoicing before billing goes live |
| Digital prescription signing | PARTIAL | Local signing configured — verify legal validity; signature not re-computed on update |
| Patient consent management | MISSING | No explicit consent workflow in UI |
| Data localization | NEEDS VERIFY | Ensure patient data stays within Albania/EU |
| Terms of service | NEEDS VERIFY | Frontend has checkbox but no actual document linked; `accept_terms` validation allows `false` |
| Privacy policy | MISSING | Required for GDPR compliance |
| PHI encryption at rest | MISSING | All PHI stored in plaintext |
| Right to erasure | MISSING | No mechanism for patient data anonymization/deletion |
| Data breach notification | MISSING | No alerting system for potential data breaches |
| Audit logs contain PHI | RISK | Full request bodies (including PHI) stored in audit records |

---

## 7. INFRASTRUCTURE

### 7.1 Docker Image Security

| Aspect | Status |
|--------|--------|
| Base image | `node:20-alpine` — good, minimal |
| Non-root user | Backend: `nestjs` (UID 1001), Frontend: `nextjs` (UID 1001) — good |
| Multi-stage build | 3-stage build — good |
| Secrets in build layers | No `.env` COPY'd — good (but `.dockerignore` gap, see 1.9) |
| Image pinning | Not pinned to digest — low risk |

### 7.2 Kubernetes Security Gaps

| Missing | Severity |
|---------|----------|
| NetworkPolicy | HIGH |
| Container security contexts (`allowPrivilegeEscalation: false`, `readOnlyRootFilesystem`, `capabilities.drop: ALL`) | HIGH |
| Migration CronJob security context (runs as root) | HIGH |
| Duplicate migration CronJob (`kartela-migrate-prod` + `kartela-migrate`) | CRITICAL |
| PodDisruptionBudget | MEDIUM |
| Seccomp/AppArmor profiles | MEDIUM |
| `automountServiceAccountToken: false` | MEDIUM |
| Explicit `permissions:` in GitHub Actions workflow | MEDIUM |

### 7.3 CI/CD Pipeline Gaps

| Missing | Severity |
|---------|----------|
| SAST/DAST scanning | HIGH |
| Container image scanning (Trivy) | HIGH |
| Artifact signing (cosign) | MEDIUM |
| Automated rollback on failure | MEDIUM |
| `--ignore-scripts` on `npm ci` | LOW |

### 7.4 Backup Strategy Gaps

| Issue | Severity |
|-------|----------|
| No off-site backup (S3 commented out) | CRITICAL |
| No backup for uploaded files (`/app/uploads`) | HIGH |
| No backup failure alerting | HIGH |
| No backup verification/restore testing | HIGH |
| No Redis backup | MEDIUM |
| No backup encryption at rest | MEDIUM |

### 7.5 Secret Management Issues

| Issue | File |
|-------|------|
| Weak/predictable dev secrets in docker-compose defaults | `docker-compose.yml` |
| Redis fallback password is `changeme` | `docker-compose.prod.yml:29` |
| Demo account password hardcoded in source | `seed-demo-accounts.ts:15` |
| Secrets printed to stdout during deploy | `deploy.sh:119-123` |
| Google OAuth Client ID in local `.env` files | `backend/.env:15`, `frontend/.env.local:3` |

---

## 8. PRODUCTION LAUNCH CHECKLIST

### Security
- [ ] **Rotate all secrets** — JWT, DB, signing keys changed from defaults
- [ ] **Fix `.dockerignore`** — Add `.env*` exclusion
- [ ] **Enable RLS on `tenants` table** — Add policy and `FORCE ROW LEVEL SECURITY`
- [ ] **Fix webhook idempotency** — Implement Redis-based deduplication
- [ ] **Fix prescription signing** — Re-sign on update or make immutable
- [ ] **Fix document path traversal** — Add path prefix validation
- [ ] **Verify Google `email_verified`** — Add check in OAuth flow
- [ ] **Require MFA for admin** — Add MFA and rate limiting to admin login
- [ ] **Require MFA confirmation to disable MFA** — Add secondary verification
- [ ] **Remove demo accounts** — Disable seeding in production
- [ ] **Fix patient IDOR** — Scope patient access to authenticated user's records
- [ ] **Add UUID validation** — Use `ParseUUIDPipe` on all path parameters
- [ ] **Fix XSS sanitizer** — Replace regex with proper library
- [ ] **Add CSRF protection** — Implement double-submit cookie pattern

### Frontend
- [ ] **Add security headers** — CSP, HSTS, X-Frame-Options via `next.config.js`
- [ ] **Remove admin JWT from localStorage** — Migrate to httpOnly cookies
- [ ] **Remove orphaned accessToken** — Delete `login/page.tsx:59`
- [ ] **Add server-side session validation** — Validate on dashboard hydration
- [ ] **Unify password policies** — 12 chars on all password forms
- [ ] **Restrict image remote patterns** — Remove wildcard `**`

### Database
- [ ] **Fix monetary types** — Change `DOUBLE PRECISION` to `NUMERIC(12,2)`
- [ ] **Add CHECK constraints** — Numeric ranges and enum validations
- [ ] **Add missing indexes** — Appointments by date, lab orders by status, etc.
- [ ] **Fix audit log partitions** — Add earlier partitions and auto-creation
- [ ] **Synchronize schemas** — Align Prisma and raw SQL schemas
- [ ] **Add soft-delete pattern** — `deleted_at` columns for healthcare data

### Infrastructure
- [ ] **Enable off-site backups** — Uncomment S3/rclone in `backup.sh`
- [ ] **Add upload file backups** — Include `/app/uploads` in backup strategy
- [ ] **Add backup alerting** — Email/Slack notification on failure
- [ ] **Add K8s NetworkPolicy** — Restrict database access to backend pods
- [ ] **Add container security contexts** — `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem`, `capabilities.drop: ALL`
- [ ] **Remove duplicate CronJob** — Keep only `kartela-migrate-prod`
- [ ] **Add CI/CD scanning** — Trivy, `npm audit`, container image scanning
- [ ] **Configure DNS** — `app.kartela.al` and `api.kartela.al` A records point to VPS
- [ ] **SSL enabled** — Caddy auto-provisions Let's Encrypt certificates
- [ ] **Firewall active** — Only 22, 80, 443 open
- [ ] **Configure SMTP** — For email verification and password reset
- [ ] **Configure payment provider** — PokPay credentials for subscriptions
- [ ] **Configure Fiskalizimi** — Switch from stub to real DPT provider

### Compliance
- [ ] **Upload terms of service** — Link actual document to registration checkbox
- [ ] **Upload privacy policy** — Required for GDPR compliance
- [ ] **Add patient consent workflow** — Explicit consent for data processing
- [ ] **Add data retention policy** — Define and implement retention periods
- [ ] **Verify data localization** — Ensure patient data stays within Albania/EU

---

## 9. IMMEDIATE RECOMMENDATIONS (Top 10)

1. **Rotate all secrets NOW** — Current `.env` and docker-compose values are predictable and may be compromised
2. **Fix `.dockerignore`** — Add `.env*` to prevent secret leakage into Docker images
3. **Enable RLS on `tenants`** — This is the most critical multi-tenancy gap
4. **Fix webhook idempotency** — Financial integrity issue; double-spend is possible today
5. **Add security headers to frontend** — CSP, HSTS, X-Frame-Options (single highest-impact frontend fix)
6. **Enable off-site backups** — Uncomment S3 upload and add upload file backups
7. **Remove demo accounts from production** — Known password `Password123!` is a trivial entry point
8. **Fix prescription tamper-evidence** — Re-sign on update or make immutable after signing
9. **Add K8s NetworkPolicy and security contexts** — Prevent lateral movement if a pod is compromised
10. **Add CI/CD vulnerability scanning** — Trivy + `npm audit` before deployment

---

## 10. POSITIVE SECURITY OBSERVATIONS

The codebase demonstrates several strong security practices:

| Practice | Implementation |
|----------|---------------|
| Password hashing | bcrypt cost factor 12, consistent everywhere |
| Password validation | 12 chars, complexity rules enforced in DTOs |
| JWT implementation | Separate secrets, 15-min access tokens, 7-day refresh, rotation |
| Cookie security | HttpOnly, SameSite strict, scoped paths, Secure in production |
| Rate limiting | Per-endpoint limits on login, register, forgot-password, refresh, resend |
| MFA implementation | AES-256-GCM encryption, recovery codes, TOTP via otplib |
| Account lockout | 5 attempts = 15-minute lockout |
| Email enumeration protection | Generic responses on forgot-password and resend |
| Helmet headers | CSP, HSTS configured in production |
| RBAC | Comprehensive role-based guards across all controllers |
| Multi-tenancy | Tenant-scoped RLS via `runWithTenant` (with gaps noted above) |
| Webhook security | HMAC signature verification with timing-safe comparison |
| Role hierarchy | Policy prevents privilege escalation in user management |
| Plan limits | Enforcement before creating patients and users |
| Docker security | Non-root users, multi-stage builds, Alpine base images |
| K8s deployments | Rolling updates, health probes, resource limits, HPA |
| Caddy security | HSTS, X-Frame-Options DENY, X-Content-Type-Options, Referrer-Policy |

---

**Audit completed by:** OpenCode Agent
**Date:** 2026-06-17
**VPS:** 167.104.219.243
