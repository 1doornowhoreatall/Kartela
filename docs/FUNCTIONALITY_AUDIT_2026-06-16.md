# Kartela.al Functionality Audit

**Date:** 2026-06-16  
**Scope:** Albanian landing page, RBAC / roles, premium subscription packages, admin dashboard  
**Status:** Partially functional — multiple critical and high issues found

---

## 1. Albanian Landing Page & i18n

### Findings

| # | Issue | Severity | File(s) |
|---|-------|----------|---------|
| 1.1 | Landing page (`/`) is hardcoded entirely in English; Albanian visitors see English copy | **HIGH** | `frontend/src/app/page.tsx` |
| 1.2 | No language switcher on the landing page | **MEDIUM** | `frontend/src/app/page.tsx` |
| 1.3 | Root layout declares `html lang="sq"` and OG locale `sq_AL`, but i18n fallback is `en` and content is English | **MEDIUM** | `frontend/src/app/layout.tsx` |
| 1.4 | Terms, Privacy, GDPR pages exist but are English-only | **HIGH** | `frontend/src/app/terms/page.tsx`, `privacy/page.tsx`, `gdpr/page.tsx` |
| 1.5 | `sitemap.ts` uses `https://app.kartela.al` while `robots.ts` and metadata use `https://kartela.al` | **MEDIUM** | `frontend/src/app/sitemap.ts`, `robots.ts`, `layout.tsx` |
| 1.6 | `manifest.json` description is English-only | **LOW** | `frontend/public/manifest.json` |
| 1.7 | Top-level `/i18n/*.json` files exist but appear unused; only `frontend/public/locales/{sq,en}/common.json` are wired in | **LOW** | `frontend/src/lib/i18n.ts` |

### Recommended Fixes
- Internationalize `page.tsx` and `layout.tsx` metadata using the existing `react-i18next` setup.
- Add the `LanguageSwitch` component to the landing nav/hero.
- Create Albanian translations for all marketing/legal strings.
- Align SEO base URLs to one canonical domain.

---

## 2. Roles & Permissions (RBAC)

### Findings

| # | Issue | Severity | File(s) |
|---|-------|----------|---------|
| 2.1 | `RolesGuard` only checks list membership; there is no role hierarchy or "may not assign higher roles" logic | **CRITICAL** | `backend/src/common/guards/rbac.guard.ts` |
| 2.2 | A `CLINIC_OWNER` can `POST /users` with `"role": "SUPER_ADMIN"` and create a super admin | **CRITICAL** | `backend/src/modules/user/user.controller.ts`, `user.service.ts`, `dto/create-user.dto.ts` |
| 2.3 | `DOCTOR`, `NURSE`, `RECEPTIONIST` can `PATCH /users/:id` with `"role": "SUPER_ADMIN"` and escalate any user | **CRITICAL** | `backend/src/modules/user/user.controller.ts`, `user.service.ts`, `dto/update-user.dto.ts` |
| 2.4 | `UserService.create` and `UserService.update` write `dto.role` blindly with no validation | **CRITICAL** | `backend/src/modules/user/user.service.ts` |
| 2.5 | `UserController.update` is too permissive: non-owners can change names, phones, passwords, and roles | **HIGH** | `backend/src/modules/user/user.controller.ts` |
| 2.6 | `TenantHeaderGuard` validates UUID format but does not verify `X-Tenant-ID` matches JWT `tenant_id` | **MEDIUM** | `backend/src/common/guards/tenant-header.guard.ts` |
| 2.7 | `SUPER_ADMIN` is tenant-scoped, not platform-scoped; behaves as a clinic co-owner | **MEDIUM** | `prisma/schema.prisma`, seeds, controllers |
| 2.8 | No audit flag for role changes | **LOW** | `backend/src/common/interceptors/audit.interceptor.ts` |

### Recommended Fixes
- Add a role hierarchy service/helper.
- Reject `dto.role` when the requesting user's role is not allowed to assign it.
- Restrict role updates to `CLINIC_OWNER` only; prevent `CLINIC_OWNER` from assigning `SUPER_ADMIN`.
- Add `X-Tenant-ID` == JWT `tenant_id` consistency check in `TenantHeaderGuard`.
- Introduce a separate platform-level admin identity for cross-tenant administration.

---

## 3. Premium / Subscription Packages

### Findings

| # | Issue | Severity | File(s) |
|---|-------|----------|---------|
| 3.1 | Premium features are **not gated** by subscription plan | **CRITICAL** | All feature controllers |
| 3.2 | Plan limits (`max_users`, `max_patients`, `max_storage_mb`) are not enforced | **CRITICAL** | `backend/src/modules/user/user.service.ts`, `patient/patient.service.ts`, `document/document.service.ts` |
| 3.3 | No subscription lifecycle automation: no expiration, past-due, cancel, renew, upgrade/downgrade | **HIGH** | `backend/src/modules/subscription/subscription.service.ts` |
| 3.4 | Frontend subscription page creates subscriptions but does not redirect to PokPay checkout or confirm payment | **HIGH** | `frontend/src/components/dashboard/subscription-page.tsx` |
| 3.5 | Webhook idempotency is a stub (`checkIdempotency()` always returns `false`) | **HIGH** | `backend/src/modules/webhook/webhook.controller.ts` |
| 3.6 | Paid plan registration creates a `TRIAL` subscription without requiring payment | **MEDIUM** | `backend/src/modules/auth/auth.service.ts`, `frontend/src/app/(auth)/register/page.tsx` |
| 3.7 | Multiple active subscriptions can accumulate for one tenant | **MEDIUM** | `backend/src/modules/subscription/subscription.service.ts` |
| 3.8 | `.env.example` omits PokPay and webhook variables | **MEDIUM** | `.env.example`, `backend/.env.example` |
| 3.9 | Tenant `subscription_plan` enum is not downgraded on expiration/cancellation | **MEDIUM** | `backend/src/modules/subscription/subscription.service.ts` |
| 3.10 | No handling for refund, chargeback, or disputed statuses | **LOW** | `backend/src/modules/webhook/webhook.controller.ts` |

### Recommended Fixes
- Implement plan-based feature guards on backend endpoints.
- Enforce `max_users`, `max_patients`, `max_storage_mb` at creation time.
- Add cancel, upgrade, downgrade, renew endpoints; add an expiration cron.
- Return PokPay checkout URL from `POST /subscription/:id/pay`; redirect and confirm on frontend.
- Implement real idempotency using Redis or DB table.
- Document all PokPay/webhook env vars.

---

## 4. Admin / Super-Admin Dashboard

### Findings

| # | Issue | Severity | File(s) |
|---|-------|----------|---------|
| 4.1 | There is no dedicated admin dashboard route/page | **CRITICAL** | `frontend/src/app/dashboard/` |
| 4.2 | `SUPER_ADMIN` is not a platform admin; it is a tenant-scoped co-owner | **CRITICAL** | Entire RBAC layer |
| 4.3 | Several admin-ish UI pages are shown to `SUPER_ADMIN` but backend endpoints do not allow `SUPER_ADMIN` | **HIGH** | `frontend/src/components/dashboard/layout.tsx`, `user.controller.ts`, `tenant.controller.ts`, `reports.controller.ts` |
| 4.4 | No cross-tenant clinic/tenant management UI | **HIGH** | N/A |
| 4.5 | No global user search, password reset, or account disable UI | **HIGH** | N/A |
| 4.6 | No global audit log, subscription, or payment management UI | **HIGH** | N/A |
| 4.7 | No system settings / feature flags / maintenance mode UI | **MEDIUM** | N/A |

### Recommended Fixes
- Introduce a platform-level admin identity (`PLATFORM_ADMIN` or `PlatformAdmin` table).
- Create `/dashboard/admin` route group with bilingual pages.
- Add backend endpoints for cross-tenant tenant/user/subscription/audit management.
- Guard all admin endpoints with platform-admin-only authorization.
- Add admin link visible only to platform admins.

---

## 5. Immediate Priority Matrix

### Critical (fix before any production use)
1. Role escalation via `POST /users` and `PATCH /users/:id` (2.2, 2.3, 2.4).
2. Subscription feature gating and plan limits not enforced (3.1, 3.2).
3. No platform admin dashboard (4.1, 4.2).

### High
4. Albanian landing page is English-only (1.1, 1.4).
5. Subscription lifecycle missing (3.3, 3.4).
6. `SUPER_ADMIN` UI/backend permission mismatches (4.3).
7. Webhook idempotency stub (3.5).

### Medium
8. Tenant header consistency check (2.6).
9. Paid registration creates unpaid trial (3.6).
10. SEO domain mismatch (1.5).

### Low
11. Unused top-level i18n files (1.7).
12. Manifest localization (1.6).

---

## 6. Files to Focus On

### Backend
- `backend/src/common/guards/rbac.guard.ts`
- `backend/src/common/guards/tenant-header.guard.ts`
- `backend/src/modules/user/user.controller.ts`
- `backend/src/modules/user/user.service.ts`
- `backend/src/modules/user/dto/create-user.dto.ts`
- `backend/src/modules/user/dto/update-user.dto.ts`
- `backend/src/modules/subscription/subscription.service.ts`
- `backend/src/modules/subscription/subscription.controller.ts`
- `backend/src/modules/webhook/webhook.controller.ts`
- `backend/src/modules/pokpay/pokpay.service.ts`
- `backend/src/config/configuration.ts`
- `prisma/schema.prisma`

### Frontend
- `frontend/src/app/page.tsx`
- `frontend/src/app/layout.tsx`
- `frontend/src/app/terms/page.tsx`
- `frontend/src/app/privacy/page.tsx`
- `frontend/src/app/gdpr/page.tsx`
- `frontend/src/app/sitemap.ts`
- `frontend/src/app/robots.ts`
- `frontend/src/components/dashboard/layout.tsx`
- `frontend/src/components/dashboard/subscription-page.tsx`
- `frontend/src/lib/i18n.ts`
- `frontend/public/locales/sq/common.json`
- `frontend/public/locales/en/common.json`
- `frontend/public/manifest.json`

---

*Audit prepared as part of the 2026-06-16 functionality review and remediation sprint.*
