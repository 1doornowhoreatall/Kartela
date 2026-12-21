# Kartela.al — P1 launch-readiness / UI-UX pass

**Date:** 21–22 December 2026 (CET) · **Environment:** production `https://kartela.al`  
**Branch:** `deploy/phase1` · **Commits:** `844b29e`, `eaa3d14`, `b7034ba`, `8908ee6`  
**Method:** four parallel implementation tracks + independent integration review + backend/frontend builds + live API and browser verification. One clinical agent and one replacement agent failed with model errors; the clinical track was completed manually and re-verified.

## Verdict

**The P1 code-only pass is complete and deployed.** The patient chart and analytics now have a consistent, polished EN/SQ UI, generated PDFs embed Unicode fonts correctly, login throttling is persistent and concurrency-safe, and admin sessions/audit filtering are usable. The remaining launch blockers are operational/provider work, not these UI defects.

- **Backend:** **72 suites / 1,054 tests passed**.
- **Frontend:** production build passed.
- **PDF:** 7 PDF suites / 18 tests passed; production invoice text extraction confirms `ë` and `—`, with **no U+FFFD replacement character**.
- **Live login burst:** 12 parallel failed logins produced exactly **5×401 + 7×429**, with `retry_after` and `Retry-After` behavior verified.
- **Admin:** refresh endpoint, single-flight retry, audit filters, and Admin → Create PATIENT UI verified.
- **Browser:** doctor chart, patient history, analytics, owner demographics, admin audit, and Admin → Create PATIENT verified in English and Albanian; no mojibake or horizontal overflow in the tested views.
- **Cleanup:** temporary P1 patient/account and Redis race-test counters were deleted. Final state remains **2 clinics, 9 users, 1 patient, 2 active subscriptions, 0 P1 test users/patients**.

---

## 1. Clinical UI / i18n / analytics

### Patient chart and doctor workspace

Changed:
- `frontend/src/components/dashboard/doctor-workspace.tsx`
- `frontend/src/components/dashboard/patient-detail-page.tsx`
- `frontend/src/components/dashboard/soap-page.tsx`
- `frontend/src/components/dashboard/inline-soap-editor.tsx`
- `frontend/src/components/dashboard/patient-timeline.tsx`
- `frontend/public/locales/en/common.json`
- `frontend/public/locales/sq/common.json`

What changed:
- Responsive, tabbed clinical workspace: Current visit, History, Dental, Prescriptions, Laboratory, Documents.
- Consistent English and Albanian labels, placeholders, save buttons, badges, filters, empty states, and error messages.
- Removed the mixed-language chart problem: the embedded SOAP editor no longer shows `Parametrat Vitalë`, `Pesha`, `Ruaj Vitalët`, `Subjektive`, etc. in English mode.
- History tab now localizes `Patient Timeline`, date filters, visit-type filters, empty states, visit badges, `Download PDF`, and `Copy link`.
- Non-clinical RBAC behavior preserved: owner/reception/accountant/lab still receive demographics/workflow data only; no clinical payload is exposed to them.
- Existing patient portal account creation remains intact.

### Analytics

Changed:
- `frontend/src/app/dashboard/analytics/page.tsx`
- `backend/src/modules/reports/reports.service.ts`
- `backend/src/modules/reports/reports-analytics.service.ts`
- `backend/src/modules/reports/reports-metrics.spec.ts` (new regression tests)

UI:
- New responsive analytics header and metric cards with real data only.
- Real monthly revenue chart, doctor activity, services, and forecast/estimate sections.
- Honest empty/loading/error states and low-data retention messaging.
- Removed hardcoded trend percentages, mixed EN/SQ labels, and “coming soon” placeholders.
- Mobile layout checked at 390 px with no horizontal overflow.

Backend data fixes:
- `revenue_by_month` and `doctor_performance` now contain real data instead of empty arrays.
- Monthly appointment counts are joined **by month**, not by array position.
- No-show rate uses resolved appointments (`COMPLETED + NO_SHOW`) rather than all scheduled appointments.
- Retention uses patients with completed visits, not every registered patient.
- Forecasts require at least three observations; appointment counts are mapped by month.
- Patients with no visits are excluded from churn-risk lists.
- `has_enough_data` and `patients_with_visits` are returned for honest UI decisions.
- Average appointment duration is calculated from actual rows.

Production sample after deploy: `revenue_by_month` had 2 entries, `doctor_performance` had 1 entry, `has_enough_data=false`, `risk_scores=[]`. This is intentionally honest for the small sample dataset.

---

## 2. Unicode PDF output

Changed:
- `backend/src/modules/billing/invoice-pdf.service.ts`
- `backend/src/modules/billing/thermal-receipt.service.ts`
- `backend/src/modules/emr/emr-pdf.service.ts`
- `backend/src/modules/lab/lab-pdf.service.ts`
- `backend/src/modules/patient/patient-pdf.service.ts`
- `backend/src/modules/prescription/prescription-pdf.service.ts`
- `backend/src/modules/pdf-branding/pdf-format-helper.service.ts`
- `backend/src/common/pdf/unicode-fonts.ts` (+ tests)
- `backend/assets/fonts/DejaVuSans.ttf`
- `backend/assets/fonts/DejaVuSans-Bold.ttf`
- `backend/assets/fonts/LICENSE.txt`
- `docker/Dockerfile.backend`

Implementation:
- Embedded DejaVu Sans regular and bold with a redistributable license.
- All PDF services register the fonts before drawing text.
- Shared resolver supports local source, compiled output, and `/usr/src/app/assets/fonts` in production.
- Docker now copies `backend/assets` into the runtime image.
- Fiscal honesty preserved: stub invoices still say `INTERNAL REFERENCE — NOT A FISCAL INVOICE` and do not claim DPT integration.

Production verification:
- Live invoice PDF returned 200 (26,687 bytes).
- Extracted text contains `Nëntotali` and `INTERNAL REFERENCE — NOT A FISCAL INVOICE`.
- Codepoints include `U+00EB` and `U+2014`; `U+FFFD` is absent.
- The console may display those Unicode characters as `�` in some terminals; the actual PDF text extraction is correct.

---

## 3. Redis-backed login throttling

Changed:
- `backend/src/redis/redis.service.ts`
- `backend/src/common/guards/login-rate-limit.guard.ts`
- `backend/src/modules/auth/auth.service.ts`
- `backend/src/modules/auth/auth.controller.ts`
- `backend/src/main.ts`
- `backend/src/common/filters/http-exception.filter.ts`
- related auth/guard specs

Policy now:
- **Per account:** 5 login attempts per 15 minutes.
- **Per IP:** 100 login/MFA attempts per 15 minutes.
- Successful authentication clears the account failure/reservation buckets but does not reset the IP counter.
- Failed attempts are recorded for nonexistent users, wrong passwords, and failed MFA codes.
- `/auth/me` and unrelated endpoints are not counted.
- Existing account lockout behavior remains in place.
- Redis outage logs a warning and fails open rather than creating a global lockout.

Concurrency fix from integration review:
- The first implementation used a check-then-act counter and allowed parallel guesses to pass before failures were recorded.
- Now an atomic Redis Lua reservation runs **before** user lookup/bcrypt/MFA verification.
- A separate epoch changes on successful login. Failure recording checks that epoch, so an old in-flight failure cannot re-lock an account after a successful login.
- Parallel reservation tests and stale-failure tests were added.
- `HttpExceptionFilter` now preserves `retry_after` and emits `Retry-After` for service-thrown 429s as well as guard rejections.

Production burst result: **5×401, 7×429** for 12 parallel wrong-password attempts against a nonexistent account. The test account’s Redis keys were removed afterwards.

---

## 4. Admin session and audit UX

Changed:
- `backend/src/modules/admin/admin.controller.ts`
- `backend/src/modules/admin/admin.service.ts`
- `backend/src/modules/admin/dto/admin-audit-query.dto.ts`
- `frontend/src/lib/admin-api-client.ts`
- `frontend/src/components/admin/admin-session-manager.tsx`
- `frontend/src/app/admin/layout.tsx`
- `frontend/src/app/admin/audit/page.tsx`
- `frontend/src/app/admin/users/new/page.tsx`
- `frontend/src/app/admin/users/[id]/edit/page.tsx`

Implemented:
- `POST /admin/auth/refresh`, guarded by the existing platform-admin cookie and CSRF protection.
- Single-flight 401 refresh/retry in the admin API client.
- Visibility-aware session manager refreshing every 10 minutes while the page is visible; no refresh loop after logout.
- Audit filters for action, clinic, actor type/ID, from/to date, page, and bounded page size.
- Server-side pagination metadata and a new filter UI with clear empty states.
- Platform admin / platform-wide labels preserved.
- Admin audit UI restored to full EN/SQ translations after the review caught a hardcoded-English regression.
- `status.FINALIZED` now has an Albanian translation.
- Admin → Create PATIENT flow verified in the browser: linked patient picker, account creation, patient login 200.
- Clinic user edit role/tenant locking preserved.

---

## 5. Evidence

Key screenshots under `audit-reports/phase2-ui-2026-12/screenshots/`:

- `p1-doctor-chart-final-en.jpg` — English clinical workspace with localized vitals and SOAP editor.
- `p1-doctor-chart-final-sq2.jpg` — Albanian clinical workspace after final locale cleanup.
- `p1-doctor-history-final-en.jpg` — localized history tab.
- `p1-doctor-history-final-sq.jpg` — Albanian history tab.
- `p1-analytics-en.jpg` — real-data analytics UI.
- `p1-analytics-sq-final.jpg` — Albanian analytics UI.
- `p1-analytics-mobile.jpg` — 390 px layout.
- `p1-owner-patient-demographics.jpg` — owner’s non-clinical patient view.
- `p1-admin-audit-en.jpg` / `p1-admin-audit-sq.jpg` — localized admin audit filters and rows.
- `p1-admin-patient-create.jpg` — linked PATIENT account form.

Earlier visual pass screenshots (`p1-doctor-chart-en.jpg`, `p1-analytics-en.jpg`) are retained as comparison evidence; the `*-final*` images are the current deployed state.

---

## 6. Remaining launch blockers (not fixed in this pass)

### P0 — operational/provider work
1. **Cloudflare SSL mode:** still needs **Full (strict)**. Current Flexible compatibility mode is not the desired final transport configuration.
2. **SMTP:** not configured. Email verification, password reset delivery, contact notifications, portal invites, and forced password-change flows remain unavailable.
3. **DPT / AKSHI:** not connected. Invoices remain explicitly non-fiscal.
4. **Offsite encrypted backups + alert webhook:** local backup/restore exists, but offsite recovery and alerting are still missing.
5. **DPA / DPO / legal review:** still required before real clinical production.

### P1 / next code decisions
- **Admin MFA** is not implemented; admin session refresh is implemented instead.
- **Portal invite emails and forced password rotation** require SMTP.
- **Owner calendar read** and **FHIR write** remain product decisions from the RBAC report.
- **Patient portal invite flow** currently uses manually shared temporary passwords.
- **General rate limiting** is still per-process for non-login endpoints; login throttling is Redis-backed.
- **Full WCAG audit, load testing, and exhaustive button-by-button UI coverage** were not performed.
- **Google login** retains its existing tenant/email-verification behavior and should be reviewed separately before production onboarding.
- **No admin session server-side token revocation** beyond cookie expiry; refresh improves UX but does not revoke a copied JWT.

---

## 7. Recommended next step

Do the **SMTP + email-flow track** next: configure a real transactional provider, then implement verification, password reset, contact notifications, patient portal invites, and forced password rotation. In parallel, switch Cloudflare to **Full (strict)** and add offsite backups/alerting. After that, revisit admin MFA and the remaining product decisions (owner calendar read, FHIR write).

The P1 UI/UX work itself is ready for review on production.
