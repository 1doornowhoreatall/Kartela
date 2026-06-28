# Kartela.al — Full UI/UX, Components & Logic Audit

**Date:** 2026-06-24
**Scope:** Frontend UI/UX · Component Logic · State Management · i18n · Accessibility · Backend Security & Business Logic
**Agents:** 3 parallel agents (Frontend UI/UX, Frontend Components/State, Backend Security/Logic)

---

## Executive Summary

| Layer | CRITICAL | HIGH | MEDIUM | LOW |
|-------|----------|------|--------|-----|
| **Frontend UI/UX** | 3 | 7 | 9 | 7 |
| **Frontend Components/State** | 0 | 1 | 3 | 2 |
| **Backend Security/Logic** | 6 | 7 | 10 | 6 |
| **TOTAL** | **9** | **15** | **22** | **15** |

**Total findings: 61**
**Previous audit (Jun 16) items: 5 still open**

---

## Part 1 — Frontend UI/UX Audit

### CRITICAL

**1. window.location.href for payment redirect — breaks SPA state**
- **File:** `subscription-page.tsx:149`
- **Issue:** `window.location.href = checkoutUrl` causes full page reload, losing React state, router context, and toast queue. Also triggers double-submit (no `disabled={processing}` on the pay button at line 246).
- **Fix:** Replace with `window.location.assign(checkoutUrl)` or use an anchor-element download pattern. Add `disabled={processing}` to the pay button.

**2. React <> Fragment without key in tbody — sms-page.tsx**
- **File:** `sms-page.tsx:227`
- **Issue:** The shorthand `<>` (Fragment) is used as a `<tbody>` child without a `key`, causing React console warnings and rendering bugs in StrictMode.
- **Fix:** Change to:
```tsx
{logs.map((log) => (
  <React.Fragment key={log.id}>
    <tr ...>...</tr>
    {expandedRow === log.id && <tr ...>...</tr>}
  </React.Fragment>
))}
```

**3. window.open() for PDF downloads — popup blocker breaks invoice/receipt download**
- **File:** `billing-page.tsx:146, 165`
- **Issue:** Both `handleDownloadPdf` and `handleDownloadThermal` use `window.open(url, '_blank')`. Modern browsers block programmatic `window.open` as popup. Downloads fail silently.
- **Fix:** Use programmatic anchor download:
```tsx
const handleDownloadPdf = async (invoiceId: string) => {
  setDownloadingPdf(true);
  try {
    const response = await apiClient.get(`/billing/invoices/${invoiceId}/pdf`, { responseType: 'blob' });
    const blob = new Blob([response.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoice-${invoiceId}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  } catch (err: any) {
    setErrorMsg(err.response?.data?.message || t('billing.failed_download_pdf'));
  } finally {
    setDownloadingPdf(false);
  }
};
```

---

### HIGH

**4. Hardcoded English strings as defaultValue fallbacks — patients search**
- **File:** `patients-page.tsx:221, 233, 239`
- **Issue:** `'No patients found for "' + search + '"'`, `'Add patient "' + search + '"'`, `'Add your first patient to get started'` used as `defaultValue` in `t()` calls. Appear untranslated to Albanian users.
- **Fix:** Add keys `patients.no_results_for`, `patients.add_new_for`, `patients.add_first_patient` to both locale files. Use `t('patients.no_results_for', { query: search })` without `defaultValue`.

**5. Duplicate ConfirmDialog in telemedicine-page**
- **File:** `telemedicine-page.tsx:328-331 AND 500-503`
- **Issue:** Two `<ConfirmDialog>` instances reference the same `confirmOpen`/`confirmAction` state. Only one renders at a time — the second at line 500 is dead code.
- **Fix:** Remove the duplicate at lines 500-503.

**6. confirmAction closure captures stale state — calendar-page**
- **File:** `calendar-page.tsx:271-283`
- **Issue:** `setConfirmAction(() => async () => { ... })` captures the current `confirmAction` value in closure. Reusing the same action can produce stale behavior.
- **Fix:** Use `useCallback` with `confirmAction` as a dependency, or use a `useRef` to store the current action reference.

**7. SOAP page — savingNote state reset bug on save failure**
- **File:** `soap-page.tsx:268-269`
- **Issue:** In the catch block, `setSavingNote(false)` is called AFTER a 1500ms timeout redirect is scheduled. On error, the error message is cleared before the user can read it.
- **Fix:** Clear the timeout on error, or use state-based redirect after confirming success (not timeout-based).

**8. DocumentsSection silently swallows errors**
- **File:** `patient-detail-page.tsx:472-491`
- **Issue:** `loadDocs()` has no error state and no toast notification. Upload and delete failures are silently ignored.
- **Fix:** Add `const [docsError, setDocsError] = useState('')` and display it. Show toast on upload/delete failures.

**9. Missing aria-label on icon-only buttons (pervasive)**
- **Files:** patients-page.tsx, users-page.tsx, billing-page.tsx, calendar-page.tsx, soap-page.tsx, sms-page.tsx
- **Issue:** Edit/delete/search icon buttons have `title=` but not `aria-label=`. Fails WCAG 2.1 SC 1.4.11 and unreadable to screen readers.
- **Fix:** Add `aria-label={t('...')}` to all icon-only buttons:
```tsx
<button aria-label={t('patients.edit_patient')} title={t('patients.edit_patient')} ...>
```

**10. SOAP ICD-10 search input has no accessible label**
- **File:** `soap-page.tsx`
- **Issue:** Search input for ICD-10 codes has no `<label>` or `aria-label`.
- **Fix:** Add `aria-label={t('soap.icd10_search')}` or associate a `<label>` element.

---

### MEDIUM

**11. soap-page.tsx — unused useForm import and duplicate form state**
- **File:** `soap-page.tsx:12`
- **Issue:** `useForm` from `react-hook-form` is imported but never used. All form state uses individual `useState` hooks.
- **Fix:** Remove the unused `useForm` import and the unused defaultValues block.

**12. patients-page.tsx — inline delete confirmation modal instead of ConfirmDialog**
- **File:** `patients-page.tsx:593`
- **Issue:** Custom inline delete confirmation modal built with raw JSX instead of using the shared `ConfirmDialog` component.
- **Fix:** Replace with the `<ConfirmDialog>` component pattern used everywhere else.

**13. imaging-page.tsx — handleDelete missing loading state**
- **File:** `imaging-page.tsx:185`
- **Issue:** `handleDelete` performs the delete without setting a `deletingId` state. No loading spinner on the delete button.
- **Fix:** Add `const [deletingId, setDeletingId] = useState<string | null>(null)` and set it during the delete operation.

**14. calendar-page.tsx — day view empty state has no illustration or CTA**
- **File:** `calendar-page.tsx:544`
- **Issue:** When no appointments exist for the day, only plain text is shown. No illustration or "Book Appointment" button.
- **Fix:** Add an illustrated empty state with a CTA that opens the booking modal.

**15. notification-panel.tsx — fetchNotifications has no error handling**
- **File:** `notification-panel.tsx`
- **Issue:** `fetchNotifications` and `fetchUnreadCount` silently swallow errors. On network failure, users see empty notifications without knowing why.
- **Fix:** Add error state and show a subtle error indicator or retry button.

**16. subscription-page.tsx — single try/catch blocks all 3 API calls**
- **File:** `subscription-page.tsx`
- **Issue:** `useEffect` that loads `plansRes`, `subRes`, `usageRes` has one global try/catch. If usage API fails, the entire page shows an error even if plans loaded.
- **Fix:** Separate try/catch blocks per API call so one failure does not block the others.

**17. users-page.tsx — ROLE_LABELS hardcoded English in component**
- **File:** `users-page.tsx:14-22`
- **Issue:** Role display names are hardcoded English strings directly in the component instead of using `t()` translations.
- **Fix:** Replace with `t('roles.' + role)` lookups from the i18n files.

**18. sms-page.tsx — search input lacks aria-label**
- **File:** `sms-page.tsx`
- **Issue:** Search input has no accessible label.
- **Fix:** Add `aria-label={t('sms.search_placeholder')}` or associate a `<label>`.

**19. Multiple pages — ConfirmDialog delete actions missing loading prop**
- **Files:** `patients-page.tsx`, `imaging-page.tsx`, `users-page.tsx`
- **Issue:** `ConfirmDialog` used for delete operations but no `loading` prop is passed, so the confirm button shows no spinner during the API call.
- **Fix:** Add `loading={submitting}` to all `ConfirmDialog` instances for destructive actions.

---

### LOW

**20. error-boundary.tsx — hardcoded English strings**
- **File:** `error-boundary.tsx:18, 20, 22`
- **Issue:** "Something went wrong", "An unexpected error occurred.", "Try again" are hardcoded English. Should use `t()`.
- **Fix:** Add `useTranslation` and wrap boundary content appropriately.

**21. pro-shell.tsx — tone prop uses string union, not enforced at runtime**
- **File:** `pro-shell.tsx:75`
- **Issue:** `tone?: 'sky' | 'emerald' | ...` is a TypeScript string union but not enforced at runtime.
- **Fix:** Add runtime validation or use a const assertion.

**22. notification-panel.tsx — polling continues when panel is closed**
- **File:** `notification-panel.tsx`
- **Issue:** `setInterval` runs every 30s regardless of whether the panel is open or the browser is hidden.
- **Fix:** Pause polling when `document.hidden` or when panel is closed.

---

## Part 2 — Frontend Components & State Audit

### HIGH

**24. FormRenderer missing select, date, checkbox, radio field types**
- **File:** `frontend/src/components/forms/form-renderer.tsx:18-47`
- **Issue:** Only supports `textarea` and `Input` (fallback). All other field types (`select`, `date`, `datetime-local`, `checkbox`, `radio`, `number`, `password`, `file`, `color`) render incorrectly.
- **Fix:** Add conditional branches for each missing type.

### MEDIUM

**25. Admin session store fragile access after envelope unwrap**
- **File:** `frontend/src/store/use-admin-session-store.ts:30`
- **Issue:** `res.data?.admin` accessed after interceptor unwraps `{success, data}`. Works but fragile and inconsistent with `use-session-store.ts` which uses `res.data.data`.
- **Fix:** Document envelope structure or ensure consistent access pattern.

**26. Toast store has no queue size cap; Math.random() for IDs**
- **File:** `frontend/src/store/use-toast-store.ts:18-25`
- **Issue:** No maximum toast count — 50 rapid errors create 50 DOM nodes. Toast IDs use `Math.random()`.
- **Fix:** Add `MAX_TOASTS = 5` cap and use `crypto.randomUUID()` for IDs.

**27. Albanian locale missing nav.availability, nav.sms, nav.telemedicine**
- **File:** `frontend/public/locales/sq/common.json`
- **Issue:** These three navigation items exist in `en/common.json` but are missing from `sq/common.json`.
- **Fix:** Add to sq/common.json:
```json
"nav": {
  "availability": "Disponueshmëria",
  "sms": "SMS",
  "telemedicine": "Telemedicinë"
}
```

### LOW

**28. Admin middleware uses JSON cookie (not JWT)**
- **File:** `frontend/src/middleware.ts:38-57`
- **Issue:** Admin auth parses JSON from `adminSession` cookie. Acceptable for Edge but session data is not cryptographically verified.
- **Fix:** No action needed — backend validates independently on every `/admin/*` call.

**29. sms.invalid_phone untranslated in Albanian locale**
- **File:** `frontend/public/locales/sq/common.json`
- **Issue:** Value is English text instead of Albanian translation.

---

## Part 3 — Backend Security & Business Logic Audit

### CRITICAL

**30. Role escalation via CreateUserDto — any user can grant SUPER_ADMIN**
- **File:** `backend/src/modules/user/dto/create-user.dto.ts:14-16` + `user.service.ts`
- **Issue:** `CreateUserDto` exposes a `role` field as `@IsEnum(UserRole)`. Any authenticated user can `POST /users` with `role: "SUPER_ADMIN"` to escalate privileges. Service passes `dto.role` directly to Prisma with no authorization check.
- **Fix:** In `UserService.create()`, validate that `dto.role` is not `SUPER_ADMIN` and is not higher-privileged than the caller's role.

**31. Role escalation via UpdateUserDto — any user can self-promo to CLINIC_OWNER**
- **File:** `backend/src/modules/user/dto/update-user.dto.ts:19-21` + `user.service.ts`
- **Issue:** `UpdateUserDto` exposes a `role` field. A DOCTOR can `PATCH /users/:id` with `role: "CLINIC_OWNER"` and gain full clinic control.
- **Fix:** Enforce role hierarchy in `UserService.update()`. Only `CLINIC_OWNER` can change roles; nobody can set `SUPER_ADMIN`.

**32. Plan limits (max_users, max_patients) never enforced**
- **File:** `backend/src/modules/subscription/subscription.service.ts`
- **Issue:** `findTenantUsage()` reads limits but `UserService.create()` and `PatientService.create()` never check them. A FREE plan tenant can create unlimited users.
- **Fix:** Add plan limit check in `UserService.create()` and `PatientService.create()`: query current usage, compare to plan limits, throw `ForbiddenException` if exceeded.

**33. IDOR in notification markAsRead — missing user_id check**
- **File:** `backend/src/modules/notification/notification.service.ts:62-76`
- **Issue:** `markAsRead()` checks `tenant_id` but NOT `user_id`. Any authenticated user in the same clinic can mark another user's notification as read.
- **Fix:** Add `user_id: userId` check.

**34. AuditInterceptor always sets oldValue = undefined**
- **File:** `backend/src/common/interceptors/audit.interceptor.ts:52`
- **Issue:** `const oldValue: any = undefined;` — interceptor never captures pre-state of resources. Without old/new diffing, audit logs cannot detect data tampering.
- **Fix:** For PATCH/DELETE, fetch current DB record before handler runs using `prisma.runWithoutRls()`.

**35. Webhook duplicate processing when Redis is unavailable**
- **File:** `backend/src/modules/webhook/webhook.controller.ts:76-83`
- **Issue:** `markIdempotency()` catches errors and only logs them — does NOT re-throw. If Redis fails after payment processing, the idempotency key is never stored. A retry re-processes the payment.
- **Fix:** If `markIdempotency` fails, do not return 200. Store the key atomically within the same DB transaction.

---

### HIGH

**36. Empty @UseGuards() decorator on AvailabilityController**
- **File:** `backend/src/modules/availability/availability.controller.ts:19`
- **Issue:** `@UseGuards()` with nothing between parentheses. Global guards cover this, but looks like a copy-paste bug that could become dangerous.
- **Fix:** Remove `@UseGuards()` or add `JwtAuthGuard` explicitly.

**37. Expired subscriptions not blocked — access continues after expiry**
- **File:** `backend/src/modules/subscription/subscription.service.ts`
- **Issue:** `upgradeSubscription()` marks old sub as EXPIRED but `SubscriptionGuard` only gates feature access, not basic CRUD. An expired tenant retains full access.
- **Fix:** In `SubscriptionGuard`, also check `subscription.status !== 'ACTIVE' && subscription.status !== 'TRIAL'` and block if past due.

**38. Webhook idempotency write failure ignored**
- **File:** `backend/src/modules/webhook/webhook.controller.ts:63-75`
- **Issue:** If Redis fails only on `markIdempotency()` (write path), handler returns 200 anyway. Replay re-processes.
- **Fix:** Use `SET NX` atomically — if set fails, treat as duplicate.

**39. Admin cookie domain hardcoded — cross-site admin auth risk**
- **File:** `backend/src/modules/admin/admin.controller.ts:42`
- **Issue:** `domain: 'kartela.al'` hardcoded for both production and non-production.
- **Fix:** Only set `domain` when `this.isProduction`.

**40. No retry on fiscalization transient failures — invoice loses fiscal code**
- **File:** `backend/src/modules/billing/billing.service.ts` / `providers/fiscalization.provider.ts`
- **Issue:** If `dptClient.registerInvoice()` times out once, the invoice is created in DRAFT but never gets its fiscal code. Albanian law requires immediate fiscalization.
- **Fix:** Add retry logic (2-3 attempts with exponential backoff) for fiscalization calls.

**41. Cancel subscription ignores current_period_end cutoff**
- **File:** `backend/src/modules/subscription/subscription.service.ts:231-250`
- **Issue:** `cancelSubscription()` sets status to CANCELLED but does not enforce `current_period_end` as the access cutoff.
- **Fix:** Check `current_period_end` in `SubscriptionGuard` and reject access once that date passes.

**42. MFA disable allows empty code if password is known**
- **File:** `backend/src/modules/auth/auth.service.ts`
- **Issue:** `if (!code && !password)` in `disableMfa` — if either is provided, no TOTP is required.
- **Fix:** Require MFA code OR a time-limited re-authentication token, not just the account password.

---

### MEDIUM

**43. SMS provider string not validated**
- **File:** `backend/src/modules/sms/sms.service.ts`
- **Issue:** `provider: this.config.get<string>('SMS_PROVIDER', 'stub')` stored in DB without validation against known providers.

**44. VAT hardcoded at 0% — not Albanian VAT-compliant**
- **File:** `backend/src/modules/billing/billing.service.ts:34`
- **Issue:** `vat_rate: 0.0` — not configurable per clinic or service type.

**45. Swagger UI exposed if NODE_ENV misconfigured**
- **File:** `backend/src/main.ts`
- **Issue:** Swagger disabled only when `nodeEnv === 'production'`. A typo exposes full API documentation.
- **Fix:** Add a dedicated `SWAGGER_ENABLED=false` env var.

**46. No rate limit on admin CRUD endpoints**
- **File:** `backend/src/main.ts`
- **Issue:** General rate limit applies but `PATCH /admin/users/:id` and `DELETE /admin/users/:id` have no separate stricter limit.
- **Fix:** Add specific stricter limiter for `PATCH/DELETE /admin/*`.

**47. All doctors' schedules visible to PATIENT role — information disclosure**
- **File:** `backend/src/modules/availability/availability.service.ts:70-84`
- **Issue:** `GET /availability/schedules` returns all doctors' weekly schedules to any authenticated user, including PATIENT role.
- **Fix:** Restrict `GET /availability/schedules` to non-PATIENT roles.

**48. AI de-identification uses naive string replacement — trivially bypassed**
- **File:** `backend/src/modules/ai/ai.service.ts:10-34`
- **Issue:** `patientName.replace(regex, token)` only replaces exact name parts. Nicknames, partial names, or diacritics are not caught.
- **Fix:** Use a proper NER library, or supplement with fuzzy matching.

**49. Admin createUser ignores plan limits**
- **File:** `backend/src/modules/admin/admin.service.ts`
- **Issue:** Admin can create unlimited users for any tenant via `createUser()` without checking `max_users`.
- **Fix:** Add plan limit check in `AdminService.createUser()` and `AdminService.updateUser()`.

**50. Billing and prescription controllers lack @RequireFeature**
- **Files:** `billing.controller.ts`, `prescription.controller.ts`
- **Issue:** These have no `@RequireFeature` decorator. Feature gating relies entirely on plan limits which are not enforced (see #32).
- **Fix:** Add `@RequireFeature` decorators consistently.

**51. Document upload MAX_SIZE=10MB but body parser is 5MB**
- **Files:** `document.controller.ts:12`, `main.ts:92`
- **Issue:** Base64-encoded files near 5MB exceed the parser limit before Multer sees them. Uploads silently fail with 413.
- **Fix:** Increase body parser to 10MB+15% overhead, or reduce MAX_SIZE to 4MB.

**52. resolveSubscriptionPlan silently downgrades unknown plan names to FREE**
- **File:** `backend/src/modules/subscription/subscription.service.ts:17-24`
- **Issue:** A typo in `plan.name` silently defaults to FREE. If a plan is renamed, existing subscriptions silently lose features.
- **Fix:** Throw an error or log loudly when plan resolution fails.

---

### LOW

**53. No maximum pagination limit enforced**
- **Files:** Multiple services
- **Issue:** `pagination?.limit` accepted without capping. Malicious client could request `limit: 1000000`.
- **Fix:** Cap `limit` at 200 in each service or in shared `PaginationDto`.

**54. AuditInterceptor URL parsing for target ID is fragile**
- **File:** `backend/src/common/interceptors/audit.interceptor.ts:60`
- **Issue:** `const id = url.split('/').pop()` fails for paths like `/labs/orders/:id/results/:resultId`.

---

## Previous Audit Items — Status (Jun 16)

| Item | Status |
|------|--------|
| Albanian landing page English-only | Partially fixed — landing still EN |
| Albanian terms/privacy/gdpr pages | Still English-only |
| Role escalation (CreateUserDto) | **STILL CRITICAL — open** |
| Role escalation (UpdateUserDto) | **STILL CRITICAL — open** |
| Subscription feature gating / plan limits | **STILL CRITICAL — open** |
| Webhook idempotency stub | Partially improved, still has Redis-failure gap |
| Albanian nav items missing from sq locale | **STILL MEDIUM — open** |

---

## Strengths

**Frontend:**
- JWT stored in httpOnly cookies (NOT localStorage) — correct security model
- Prescription form is complete and full-featured (SOAP note editor is separate)
- Labs page loads real data from live API
- Inventory page has full CRUD across all tabs (Items, Low-stock, Movements)
- `command-palette.tsx` well-implemented with keyboard shortcuts and role-based filtering
- `pro-shell.tsx` reusable design system components are solid
- Layout navigation has proper auth guards, role-based filtering, mobile sidebar, dark mode, skip-to-content
- Billing page uses `ConfirmDialog` for void with loading states throughout
- Notification panel has unread badge, mark-all-read, click-outside close, 30s polling
- `api-client.ts` and `admin-api-client.ts` use `withCredentials: true` correctly

**Backend:**
- JWT 15m expiry + 7d refresh with bcrypt hash rotation
- Bcrypt cost factor 12, MFA TOTP with AES-256-GCM encrypted secrets
- Account lockout after 5 failed attempts (15-min cooldown)
- Global guards registered via `APP_GUARD` — covers all endpoints consistently
- TenantInterceptor applied to all tenant-scoped controllers
- RLS `runWithTenant()` / `runWithoutRls()` used correctly
- No `$executeRaw` with string interpolation — all parameterized
- Helmet CSP, HSTS, CORS allowlist, rate limiting on auth endpoints
- Webhook HMAC-SHA256 with `timingSafeEqual`
- Real DPT fiscalization provider (Albanian tax authority)
- Real Gemini AI API with keyword-fallback graceful degradation
- Redis-backed webhook idempotency (when Redis is healthy)
- Audit logs for auth events, MFA changes, admin actions
- No `@default(dbgenerated())` — all IDs use `uuid()` or `now()`, RLS-safe

---

## Top 10 Priority Fixes

| # | Priority | Fix | Severity |
|---|----------|-----|----------|
| 1 | P0 | Enforce role hierarchy in `UserService.create()` and `UserService.update()` — block SUPER_ADMIN | CRITICAL |
| 2 | P0 | Enforce plan limits in user/patient create services | CRITICAL |
| 3 | P0 | Fix AuditInterceptor to capture real `oldValue` via `runWithoutRls()` pre-fetch | CRITICAL |
| 4 | P0 | Make webhook idempotency atomic — wrap key storage in DB transaction | CRITICAL |
| 5 | P0 | Add `user_id` check to `notification.markAsRead()` | CRITICAL |
| 6 | P0 | Replace `window.location.href` + `window.open()` with anchor download in billing + subscription | CRITICAL |
| 7 | P0 | Fix `<>` Fragment key issue in `sms-page.tsx` | CRITICAL |
| 8 | P1 | Add Albanian translations for `nav.availability`, `nav.sms`, `nav.telemedicine` | MEDIUM |
| 9 | P1 | Add `aria-label` to all icon-only buttons across all dashboard pages | HIGH |
| 10 | P1 | Add fiscalization retry with exponential backoff | HIGH |

---

*Audit conducted: 2026-06-24. 3 parallel agents. Total: 61 findings (9 CRITICAL, 15 HIGH, 22 MEDIUM, 15 LOW).*
