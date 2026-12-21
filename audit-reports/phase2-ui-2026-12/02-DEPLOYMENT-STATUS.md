
---

## 8. Phase 2 — frontend UI / content remediation (21 Dec 2026, evening)

Full report: [00-UI-AUDIT.md](00-UI-AUDIT.md) (same folder). Summary of what changed on the live VPS after the first public launch:

- **Plans:** `FREE` / `BASIC` (4,990 ALL, 5 users, 500 patients, 5 GB, billing+lab) / `PREMIUM` (12,990 ALL, 15 users, 5,000 patients, 50 GB, +imaging) are active; legacy `PRO` is inactive; owner tenant + subscription moved to comp `PREMIUM`. 28 migrations applied.
- **Landing rebuilt honestly:** removed invented clinics/testimonials/stats/99.9% uptime/14-day trial/ISO/GDPR/Fiskalizimi/AI/telemedicine/PACS claims; added "Available now / Not live yet" disclosure, real pricing, FAQ, truthful security section, and a labelled illustrative preview. EN + SQ; desktop/mobile verified with no overflow.
- **About / Contact / Terms / Privacy / GDPR rewritten** to remove fabricated team, stats, address/phone/email and compliance claims. Contact form now stores to `contact_messages` and is read in the new `/admin/messages` inbox (no SMTP required); `support@kartela.al` (no MX) removed.
- **Signup unblocked:** `EMAIL_VERIFICATION_REQUIRED=false` while SMTP is a placeholder → free-plan signup auto-verifies and lands on `/dashboard`; the false "email sent"/"payment successful" copy is gone. Set back to `true` once real SMTP works.
- **Rate limits:** real client IP via `CF-Connecting-IP` (was the shared Cloudflare edge IP) and general limit 1,000 default / 2,000 deployed; the old 200/15min bucket logged active users out after a few pages. `/auth/me` now includes names (no more "Welcome, Team member").
- **Roles:** fixed nav↔API mismatches (doctor billing/reports, accountant notifications/subscription/documents, lab patients/users, patient users, superadmin wildcard); telemedicine hidden from nav and no plan advertises it; `/auth` role matrix + 9 browser dashboards verified.
- **Admin:** header no longer wraps/clips (compact single-line, verified at 1440; scrolls at 1024); `/admin/blog` + `/admin/help` list crashes fixed and CSRF enforced on their mutations; `/admin/messages` added; overview no longer fakes "Backend/Health Check: healthy".
- **Operational honesty:** billing UI/PDF/thermal receipts now say "Internal reference — not a fiscal invoice" while DPT is stub; imaging no longer claims PACS; FSDKSH insurance default removed; lab badges fixed; subscription self-serve PokPay dead-ends replaced by contact-only activation ("2 months free" instead of "-20%").
- **Test accounts** (for evaluation, not real use): see `C:\Users\fshah\.ssh\kartela_accounts.txt` — owner, superadmin, doctor, nurse, reception, accountant, lab, patient, free-plan owner (shared role password) + platform admin. Sample patient "Test Patient One" remains for testing.

**Still open (P0):** Cloudflare zone is Flexible (switch to Full (strict)); SMTP not configured; DPT/AKSHI not connected; offsite encrypted backups + alert webhook absent; no DPA/DPO/legal review. **P1 UI:** patient chart hardcoded Albanian, analytics placeholders/mixed language, FREE-plan nav gating, PDF diacritics, admin health wording, CSP localhost. Details in 00-UI-AUDIT.md §6.

---

## 9. Phase 3 — platform admin panel audit & repair (21 Dec 2026, late evening)

Full report: [03-ADMIN-AUDIT.md](03-ADMIN-AUDIT.md). The admin panel was **not a static mock**, but four key write paths were no-ops and two edit screens opened blank:

- **Admin audit trail repaired.** Every platform-admin write had been failing its audit insert (`audit_logs.user_id` pointed at `users`, not `platform_admins`; plan writes used `tenant_id=''`), so `ADMIN_%` rows = **0**. Migration `20261229000002_admin_audit_trail` (29th migration) makes `tenant_id` nullable and adds `platform_admin_id` FK. Admin logins + all tenant/user/subscription/plan writes are now recorded (verified live across 13 rows covering ADMIN_LOGIN, ADMIN_CREATE_TENANT, ADMIN_CREATE_USER, ADMIN_UPDATE_USER, ADMIN_UPDATE_TENANT, ADMIN_UPDATE_SUBSCRIPTION, ADMIN_CREATE_PLAN, ADMIN_UPDATE_PLAN, ADMIN_DEACTIVATE_PLAN; test-clinic/plan rows were then removed). Audit page shows "Platform admin" and "Platform-wide".
- **New clinic onboarding fixed.** `POST /admin/tenants` used to create an unverified clinic on the default PRO plan with **no owner and no subscription** — its owner got 401 "verify email". Now creates a verified FREE clinic + ACTIVE FREE subscription; the UI redirects straight to `/admin/users/new?tenant=…` prefilled with CLINIC_OWNER. Verified in browser: create clinic → create owner → owner login 200 → billing 403 (FREE) → assign BASIC → billing 200.
- **Suspend clinic actually suspends.** `is_active=false` used to change a flag nothing read. Enforced in login, MFA, refresh, JwtStrategy (every request) and SubscriptionGuard. Verified: suspended → login + existing token 401; reactivated → login 200.
- **Cancel subscription actually revokes.** Status change used to leave the tenant on PRO and billing 200. Now subscription + tenant plan update atomically; SubscriptionGuard requires latest subscription ACTIVE/TRIAL. Verified cancel → tenant FREE, billing 403; dashboard counts distinct ACTIVE clinics and only ACTIVE plans.
- **Blog/help edit pages fixed** (blank because `{data,meta}` wasn't unwrapped); help create now honors `published`.
- **Plan management made real:** feature checkboxes (EMR/appointments/prescriptions/billing/lab/imaging only; telemedicine/AI excluded), enum-restricted names, read-only name on edit, backend feature allow-list, rename/deactivate blocked while clinics use the plan, Features column on list. Verified create/update/deactivate + UI.
- **Patient edit fixed:** role/tenant locked for PATIENT/SUPER_ADMIN; backend blocks moving/re-roleing; PATCH 200 verified. Admin user list now includes phone.
- **Honest health wording:** "API & database operational", note that Redis/disk/cron are not checked.
- **Clinic staff form** no longer offers PATIENT and no longer claims a forced password change.

**Still open, admin side:** no UI/API to create a linked PATIENT account (patient@kartela.al was seeded by SQL — largest gap); no email invite/forced password change; no delete/erase flow; landing prices/features remain hardcoded; subscriptions page is status-only; admin session 15 min with no refresh; no MFA; audit page last 500 with no filters/export; failed admin logins not audited; plan edits don't update the public landing page.

**Clean state after admin tests:** 2 clinics, 9 users, 1 patient, 2 ACTIVE subscriptions, 4 plans (FREE/BASIC/PREMIUM active, PRO inactive), 1 blog, 1 help, 0 contact messages, 273 audit rows (12 ADMIN_*). Test clinics/users/plan/content and their audit rows removed. Backend: 68 suites / 1,004 tests pass; frontend build clean.

---

## 10. Phase 4 — role / permission separation (21 Dec 2026, 22:35–23:20)

Full report + matrix: [04-RBAC.md](04-RBAC.md).

- **Policy:** owner is business/admin only (no clinical records); super-admin is the only full tenant break-glass role; owner, reception, accountant and lab never receive SOAP/diagnoses/prescriptions/vitals; staff writes are exclusive; patient portal accounts are linked.
- **Backend:** 78-permission catalog + `@Permissions` decorator replaces all `@Roles` endpoint decorators (219 decorators); fail-closed guard; `/auth/me` + login/MFA/register now return `{permissions, features, plan, subscription_status}`; features recomputed per request; patient payload scoped server-side; 21 controllers feature-gated (`emr`, `appointments`, `prescriptions`, `billing`, `lab`, `imaging`); role-policy: only super-admin assigns/manages owner/super-admin, every staff mutation checks rank; patient account creation via `POST /users/patient-account` (owner/super-admin) and admin panel `POST /admin/users` with `role=PATIENT` + `patient_id`; admin patient picker `GET /admin/tenants/:id/patients`.
- **Frontend:** session carries permissions/features; sidebar items permission+feature gated; route overrides for `/patients/new`, `/patients/:id/soap`, `/users/new`, `/labs/new`, `/imaging/new`, `/prescriptions/new`, `/settings/branding`; quick actions and major actions gated; non-clinical patient view is demographics-only + portal/account/appointments/invoices/documents as allowed; owner can create portal accounts from the patient page; admin Users can create linked PATIENT accounts.
- **Verified live:** 9 accounts `/auth/me` (owner 24 perms, super-admin 78, doctor 37, nurse 24, reception 25, accountant 13, lab 7, patient 16; FREE owner features only emr/appointments/prescriptions); 105 GET endpoint checks matched policy; owner/reception patient payloads contain no clinical keys; doctor's does; owner cannot assign/edit owner or super-admin; doctor cannot edit another doctor's availability; 14 browser route redirects matched; 9 sidebars matched; portal creation via owner API, owner UI and admin API all worked (patient login 200, own list 1, own write 403); duplicates 409; missing patient_id 400; intake submit = reception 404 (allowed, fake id) / doctor+nurse 403. Test data removed (2 tenants, 9 users, 1 patient, 2 active subs, 0 rbac test users/patients).
- **Tests:** backend 69 suites / 1,033 tests; includes 27 permission-matrix/guard/decorator-coverage assertions; frontend build clean.
- **Open decisions:** owner has no calendar/clinical access by design; FHIR write is super-admin only; no portal invite email/forced password change; patient registration (reception) vs portal creation (owner/admin) split; auth login limiter 15/15min per IP (in-memory) may affect shared NATs; super-admin holds patient-self permissions as break-glass artifact.

---

## 11. Addendum — admin logout screen fix (21 Dec 2026, 23:15–23:30)

User reported "logged out and still can see the dashboard" with `/admin/login` showing the full admin nav + Logout button. Root cause: `frontend/src/app/admin/layout.tsx` rendered the admin header/nav on every admin route including `/admin/login`; the session was already gone (cookie cleared, `/admin/auth/me` 401, `/admin` redirects), only the admin chrome remained around the login form.

Fix (frontend only, commit `deploy/phase1`): login is a standalone screen with no header/nav/Logout; authenticated-on-login redirect moved to an effect; logout does `window.location.replace('/admin/login')` after API logout + `clearSession`; login uses `router.replace('/admin')`; 401 uses `window.location.replace`; no 401 hydrate probe on the login page; middleware sends `Cache-Control: no-store` for `/admin*` so Back/bfcache cannot restore admin pages.

Verified in browser: login page before login header=0; login → `/admin` header=1/nav=9; Logout → `/admin/login` header=0/nav=0/Logout=0, admin cookie absent, `/admin/auth/me` 401; Back stays clean login; `GET /admin` redirects clean login; login again works; fresh tab `/admin` redirects clean login. Screenshots: `final-admin-login-clean.jpg`, `final-admin-logout-clean.jpg`, defect `defect-admin-logout-header.jpg`. Detail: 03-ADMIN-AUDIT.md §9.

---

## 12. Phase 5 — P1 launch-readiness UI/UX pass (21–22 Dec 2026)

Full report: [05-P1-LAUNCH-READINESS.md](05-P1-LAUNCH-READINESS.md). Commits `844b29e`, `eaa3d14`, `b7034ba`, `8908ee6`.

- **Clinical UI + i18n:** responsive doctor workspace, patient history, embedded SOAP editor and analytics now have complete EN/SQ labels, placeholders, errors and empty states. Non-clinical RBAC scoping is unchanged.
- **Analytics backend:** real `revenue_by_month` and `doctor_performance`; month-keyed appointment joins; no-show rate over resolved appointments; retention over patients with visits; no forecasts below three observations; no-visit patients excluded from churn-risk lists; real average duration.
- **PDF:** embedded DejaVu Sans regular/bold + license in `backend/assets/fonts`; all PDF generators and shared footer/watermark helpers use Unicode fonts; Docker copies `backend/assets` into the runtime image. Live invoice extraction contains `ë` and `—`, no U+FFFD.
- **Login throttling:** Redis-backed per-account reservation (5 attempts/15 min) + per-IP cap (100/15 min), failure recording on wrong user/password/MFA, success reset, atomic Lua reservation before credential verification, epoch-checked stale-failure protection, `Retry-After`/`retry_after` propagation. Parallel live burst: 5×401 + 7×429; test keys cleaned.
- **Admin:** guarded+CSRF `/admin/auth/refresh`, single-flight 401 retry, visible-tab session manager, server-side audit filters/pagination, full EN/SQ audit UI, patient picker and role-lock polish. Admin → Create PATIENT verified in browser with patient login 200.
- **Verification:** backend 72 suites / 1,054 tests; frontend production build; PDF 7 suites / 18 tests; live doctor chart/history/analytics/admin audit in EN+SQ, mobile 390 px no overflow, owner demographics no clinical leak, admin patient creation login 200. Temporary P1 patient/account removed.
- **Remaining P0:** Cloudflare Full (strict), SMTP, DPT/AKSHI, offsite encrypted backups/alert webhook, DPA/DPO/legal review. **Next:** SMTP/email flows, then admin MFA and portal invites/forced rotation.
