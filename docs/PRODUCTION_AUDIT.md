# Kartela.al — Site-Wide Production Audit

> **Date:** 2026-06-15  
> **Auditor:** AI Code Review  
> **Scope:** Backend (NestJS), Frontend (Next.js), Database (PostgreSQL/Prisma), Infrastructure (Docker/K8s), Security, UX/UI, Payments  
> **Status:** BLOCKED — Must resolve Critical & High issues before VPS deployment

---

## 1. Executive Summary

Kartela.al is a well-architected multi-tenant EMR SaaS with solid foundations (JWT + MFA, PostgreSQL RLS, Docker/K8s). However, **it is NOT production-ready** in its current state. The most critical blocker is the **complete absence of a SaaS subscription & payment system**, which is required for tenant onboarding. Additionally, there are security hardening gaps, missing UX flows, and unimplemented production integrations (fiscalization, SMS, email, storage) that must be addressed before go-live.

---

## 2. Critical Issues (Must Fix Before Production)

### 2.1 SaaS Subscription & Payments — MISSING ENTIRELY
- **Severity:** CRITICAL
- **Impact:** No revenue model. Tenants cannot subscribe or pay. No plan enforcement.
- **Current State:** `Tenant.subscription_plan` is a plain string defaulting to `"FREE"`. No billing cycles, no payment gateway, no checkout flow, no webhooks, no plan feature gating.
- **Required Action:** Implement full subscription lifecycle with PokPay integration.

### 2.2 JWT Stored in localStorage — XSS Vulnerability
- **Severity:** CRITICAL
- **Impact:** Access token in `localStorage` is vulnerable to XSS theft. Any injected script can steal the JWT and impersonate the user.
- **Current State:** `frontend/src/lib/api-client.ts` reads `accessToken` from `localStorage`.
- **Required Action:** Move access token to **HttpOnly cookie** (same as refresh token) or use a BFF (Backend-for-Frontend) pattern. At minimum, implement strict CSP and XSS sanitization. Short 15-minute expiration mitigates but does not eliminate the risk.

### 2.3 No Rate Limiting on `/auth/register`
- **Severity:** CRITICAL
- **Impact:** Attackers can mass-register accounts, exhaust database, and spam tenants.
- **Current State:** `main.ts` only limits `/auth/login` and `/auth/mfa/verify`. `/auth/register` is unprotected.
- **Required Action:** Add rate limiting to `/auth/register` (e.g., 5 per hour per IP).

### 2.4 No HTTPS / TLS Auto-Config in Caddyfile
- **Severity:** CRITICAL
- **Impact:** Production deployment will serve over HTTP unless manually configured.
- **Current State:** `docker/Caddyfile` only has basic reverse proxy. No `auto_https`, no TLS, no certificate management.
- **Required Action:** Update Caddyfile to enable automatic HTTPS, HTTP→HTTPS redirect, and security headers.

### 2.5 Bcrypt Rounds Too Low (10)
- **Severity:** HIGH
- **Impact:** Password hashes are faster to crack. OWASP recommends 12+ for 2024+.
- **Current State:** `bcrypt.hash(..., 10)` in auth service.
- **Required Action:** Increase to `12` or `13` rounds.

### 2.6 No Email Verification on Registration
- **Severity:** HIGH
- **Impact:** Anyone can register with any email, creating fake tenants and spam.
- **Current State:** Registration immediately creates a tenant and returns tokens.
- **Required Action:** Add email verification flow (send token, verify before activation). Also required for password reset emails in production.

### 2.7 No Terms of Service / Privacy Policy Acceptance
- **Severity:** HIGH
- **Impact:** Legal compliance risk (GDPR, Albanian Law 9887). EMR platforms must have explicit consent.
- **Required Action:** Add ToS/PP checkbox during registration with stored consent timestamp.

### 2.8 No Plan Selection During Registration
- **Severity:** HIGH
- **Impact:** Users cannot choose a plan. All tenants default to FREE with no upgrade path.
- **Required Action:** Build a subscription selection step before registration completion.

---

## 3. High-Priority Issues (Should Fix Before Production)

### 3.1 Missing Production Integrations
| Integration | Status | Impact |
|-------------|--------|--------|
| Email/SMTP | Missing | No password reset emails, no appointment reminders, no invoice notifications |
| SMS | Stubbed | No appointment reminders, no 2FA via SMS fallback |
| Fiscalization (DPT) | Stubbed | Cannot legally invoice patients in Albania |
| Digital Signature (AKSHI) | Local/Stubbed | Prescriptions not legally valid |
| File Storage | Local | Files lost on container restart. Need S3/MinIO |
| PACS/DICOM | Planned | No imaging integration |

### 3.2 No Frontend Error Boundaries / Toast System
- **Severity:** HIGH
- **Current State:** Errors show only inline red banners. No global toast/notification system.
- **Required Action:** Add a toast provider and Next.js error boundaries.

### 3.3 No Role-Based Route Guards on Frontend
- **Severity:** HIGH
- **Current State:** Frontend does not enforce role-based access. Any authenticated user can navigate to any URL.
- **Required Action:** Add route guards that check `user.role` before rendering sensitive pages.

### 3.4 No Audit Log Viewer
- **Severity:** HIGH
- **Current State:** Audit logs are written to DB but not viewable in the UI.
- **Required Action:** Build an audit log viewer for clinic owners and super admins.

### 3.5 No User Invitation System
- **Severity:** HIGH
- **Current State:** Only clinic owner can register. Staff must be added by the owner somehow, but no invitation flow exists.
- **Required Action:** Build an invitation system (email + role assignment).

### 3.6 Missing Environment Variables in .env.example
- **Severity:** HIGH
- **Missing:** `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `APP_DOMAIN`, `API_DOMAIN`, `RATE_LIMIT_*`, `NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS`, `POKPAY_*`, `SMTP_*`, `AWS_*` or `S3_*`.
- **Required Action:** Expand `.env.example` to include all production variables.

### 3.7 No Database Migration Strategy in Production Docker
- **Severity:** HIGH
- **Current State:** `docker-compose.prod.yml` does not run Prisma migrations on startup.
- **Required Action:** Add a migration service or init container.

### 3.8 No Health Checks for Database / Redis
- **Severity:** HIGH
- **Current State:** `health.controller` only checks the app itself. No DB/Redis connectivity checks.
- **Required Action:** Add DB and Redis ping to health checks for Docker/K8s readiness probes.

### 3.9 No Log Rotation / External Logging
- **Severity:** MEDIUM
- **Current State:** Logs go to stdout only. No rotation or external aggregation (e.g., CloudWatch, Datadog).
- **Required Action:** Add Docker log rotation or integrate with a logging service.

### 3.10 No Request Timeout / Body Size Limits
- **Severity:** MEDIUM
- **Current State:** No timeout or body size limits in NestJS. Large file uploads could crash the server.
- **Required Action:** Add `body-parser` limits and request timeouts.

---

## 4. UX/UI Audit

### 4.1 Landing Page / Marketing
- **Status:** MISSING
- **Current State:** Root `/` redirects to login or dashboard. No public landing page for marketing.
- **Required Action:** Build a public landing page with pricing, features, testimonials, and CTA.

### 4.2 Subscription / Pricing Page
- **Status:** MISSING
- **Required Action:** Build a pricing page showing FREE, BASIC, PREMIUM plans with Albanian Lek (ALL) pricing.

### 4.3 Password Strength Indicator
- **Status:** MISSING
- **Current State:** Registration rejects weak passwords but gives no real-time feedback.
- **Required Action:** Add a visual password strength meter.

### 4.4 Mobile Responsiveness
- **Status:** PARTIAL
- **Current State:** Login and register pages are responsive. Dashboard likely needs mobile sidebar/menu.
- **Required Action:** Test all dashboard pages on mobile. Add a collapsible mobile nav.

### 4.5 Loading States
- **Status:** PARTIAL
- **Current State:** Only login has a spinner. Other pages lack skeleton screens.
- **Required Action:** Add skeleton screens for data-heavy pages (patients, calendar, billing).

### 4.6 Dark Mode Toggle
- **Status:** MISSING
- **Current State:** `next-themes` is installed but no toggle UI exists.
- **Required Action:** Add a theme toggle in the dashboard header.

### 4.7 404 / Error Pages
- **Status:** MISSING
- **Required Action:** Add custom 404 and 500 pages.

### 4.8 No Onboarding Wizard
- **Status:** MISSING
- **Required Action:** New clinic owners should see a 3-step onboarding: Plan → Payment → Clinic Setup.

---

## 5. Functionality Audit

### 5.1 Authentication — MOSTLY GOOD
- **Strengths:** JWT + refresh, MFA, account lockout, password reset, bcrypt.
- **Weaknesses:**
  - No OAuth/Social login (nice-to-have)
  - No session management UI (list active sessions, revoke)
  - No "Remember me" backend logic (checkbox exists but does nothing)
  - No password expiry policy

### 5.2 Patient Management — GOOD
- **Strengths:** CRUD, medical info, GDPR export/deletion.
- **Weaknesses:**
  - No bulk import (CSV/Excel)
  - No patient search by NID/national_id in frontend
  - No duplicate patient detection

### 5.3 Appointments — GOOD
- **Strengths:** Scheduling, status tracking.
- **Weaknesses:**
  - No calendar sync (Google/Outlook)
  - No recurring appointments
  - No SMS/email reminders

### 5.4 EMR / SOAP — GOOD
- **Strengths:** AI-assisted, ICD-10 suggestions, translation.
- **Weaknesses:**
  - No template system for common SOAPs
  - No print/export for SOAP notes

### 5.5 Billing — PARTIAL
- **Strengths:** Invoice creation, line items, payment recording.
- **Weaknesses:**
  - Fiscalization is stubbed (BLOCKER for Albania)
  - No payment gateway for clinic billing (patient payments)
  - No invoice PDF generation
  - No automated invoice reminders

### 5.6 Prescriptions — PARTIAL
- **Strengths:** Digital signature placeholder, items.
- **Weaknesses:**
  - No actual AKSHI PKI integration
  - No drug interaction checking
  - No pharmacy integration

### 5.7 Laboratory — GOOD
- **Weaknesses:**
  - No HL7/FHIR integration
  - No automatic result import from lab machines

### 5.8 Imaging — PLANNED
- **Weaknesses:**
  - No DICOM viewer
  - No PACS integration

### 5.9 Telemedicine — PLANNED
- **Weaknesses:**
  - No WebRTC integration
  - No video call UI

### 5.10 Reports — PARTIAL
- **Weaknesses:**
  - No export to Excel/PDF
  - No advanced filtering
  - No scheduled reports

---

## 6. Security Audit

| Category | Status | Notes |
|----------|--------|-------|
| Auth (JWT + MFA) | ✅ Strong | Short-lived tokens, refresh rotation, lockout |
| RBAC | ✅ Strong | Roles and guards implemented |
| RLS | ✅ Strong | PostgreSQL RLS with tenant context |
| XSS | ⚠️ Partial | Middleware exists, but localStorage JWT is a risk |
| CSRF | ⚠️ Partial | No explicit CSRF tokens. SameSite=strict cookies help. |
| Rate Limiting | ⚠️ Partial | Missing on register, general limit may be too high (200/15min) |
| CSP | ⚠️ Partial | Enabled in prod but may need PokPay domains added |
| Input Validation | ✅ Strong | Global ValidationPipe with whitelist |
| Password Policy | ✅ Strong | 12 chars, complexity enforced |
| Encryption | ✅ Strong | MFA secrets encrypted with AES-256-GCM |
| Audit Logging | ✅ Strong | All actions logged with IP/UA |
| HTTPS | ❌ Missing | Caddy not configured for auto HTTPS |
| HSTS | ✅ Strong | Enabled in prod via Helmet |
| Dependency Scanning | ❌ Missing | No `npm audit` or Snyk integration |
| Secrets Management | ❌ Missing | `.env` files used. Need Vault or secrets manager for prod. |

---

## 7. Infrastructure & Deployment Audit

| Category | Status | Notes |
|----------|--------|-------|
| Docker (Dev) | ✅ Good | Hot reload, volumes |
| Docker (Prod) | ⚠️ Partial | Missing HTTPS, migrations, backups |
| K8s Manifests | ✅ Good | HPA, Ingress, CronJobs present |
| CI/CD | ❌ Missing | No GitHub Actions / GitLab CI file found |
| Monitoring | ❌ Missing | No Prometheus/Grafana in Docker stack |
| Alerting | ❌ Missing | No PagerDuty/Slack alerts |
| Backups | ❌ Missing | No DB backup strategy in Docker/K8s |
| Log Rotation | ❌ Missing | No log limits in Docker compose |
| CDN | ❌ Missing | No Cloudflare/AWS CloudFront setup in compose |
| WAF | ❌ Missing | No firewall rules beyond K8s ingress |

---

## 8. PokPay Integration Requirements

### 8.1 What PokPay Provides
- Albanian payment processor (cards, 3-D Secure)
- Base URLs: `https://api.pokpay.io` (prod) / `https://api-staging.pokpay.io` (staging)
- **SDK Order Flow:**
  1. Backend: `POST /auth/sdk/login` → get `accessToken`
  2. Backend: `POST /merchants/{merchantId}/sdk-orders` → create order → get `orderId`
  3. Frontend: Render `GuestCheckoutForm` with `orderId`
  4. Frontend: On success → redirect to confirmation
  5. Backend: Webhook or polling to confirm payment status
- **Locales:** `en`, `it`, `al` (Albanian supported!)
- **Test Cards:** 4242 4242 4242 4242 (Visa, no 3DS)

### 8.2 What We Need to Build
1. **Backend:**
   - `PokPayService` — authenticate, create SDK orders, confirm orders, handle webhooks
   - `SubscriptionService` — manage plans, billing cycles, tenant status
   - `PaymentController` — endpoints for frontend to initiate and confirm payments
   - Webhook endpoint: `POST /webhooks/pokpay` — handle payment confirmations
   - Prisma migration: add `Subscription`, `SubscriptionPayment`, `Plan` tables

2. **Frontend:**
   - Install `@nebula-ltd/pok-payments-js`
   - Add pricing page (`/pricing`)
   - Add subscription checkout step to registration flow
   - Add `GuestCheckoutForm` for plan payment
   - Add subscription management page in dashboard

3. **Environment:**
   - Add `POKPAY_KEY_ID`, `POKPAY_KEY_SECRET`, `POKPAY_MERCHANT_ID`, `POKPAY_ENV` to `.env`

---

## 9. Recommended Action Plan

### Phase 1: Critical Blockers (This Session)
1. ✅ Build production audit document
2. 🔲 Implement PokPay subscription backend module
3. 🔲 Add Prisma schema for subscriptions & payments
4. 🔲 Update registration flow with plan selection + payment
5. 🔲 Add subscription management UI
6. 🔲 Fix JWT in localStorage (move to HttpOnly cookie)
7. 🔲 Add rate limiting on `/auth/register`
8. 🔲 Update Caddyfile for HTTPS
9. 🔲 Increase bcrypt rounds to 12
10. 🔲 Add email verification flow

### Phase 2: High Priority (Before VPS)
11. 🔲 Add email service (SMTP/Resend)
12. 🔲 Add frontend error boundaries + toast system
13. 🔲 Add frontend role guards
14. 🔲 Add audit log viewer
15. 🔲 Add user invitation system
16. 🔲 Add migration strategy to Docker prod
17. 🔲 Add health checks for DB/Redis
18. 🔲 Add log rotation to Docker

### Phase 3: Post-Launch
19. 🔲 Build public landing page
20. 🔲 Integrate real fiscalization (DPT)
21. 🔲 Integrate real digital signature (AKSHI)
22. 🔲 Add S3/MinIO for file storage
23. 🔲 Add SMS provider (Twilio/Albanian)
24. 🔲 Add CI/CD pipeline
25. 🔲 Add monitoring (Prometheus/Grafana)
26. 🔲 Add patient portal features

---

## 10. Conclusion

**Kartela.al is a strong MVP foundation but requires significant work before production deployment.** The architecture is sound, the auth/multi-tenancy is robust, and the clinical workflows are functional. The absolute blockers are:

1. **Payment/Subscription system** (PokPay integration)
2. **Security hardening** (HTTPS, localStorage JWT, rate limiting)
3. **Email verification & legal compliance**
4. **Production integration stubs** (fiscalization, email, storage)

Without these, deploying to a VPS would result in a non-functional SaaS that cannot onboard paying customers, cannot legally operate in Albania, and has security vulnerabilities.

**Recommendation:** Complete Phase 1 (Critical Blockers) before VPS deployment. Complete Phase 2 (High Priority) within 1-2 weeks of launch.

---

*End of Audit*
