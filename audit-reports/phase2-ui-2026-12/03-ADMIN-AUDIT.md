# Kartela.al — Platform Admin Panel audit

**Date:** 21 December 2026, 21:30–22:30 CET · **Environment:** production (`https://kartela.al/admin`, API `https://api.kartela.al`)  
**Auditor:** platform admin session (`admin@kartela.al`) + API with/without CSRF + DB inspection.  
**Verdict:** **Not a static mock — but it was a working shell around broken write paths.** The pages read real DB data and several buttons worked, but four of the most important admin actions were **no-ops**, two edit screens opened **blank**, plans could not be configured with features, and **none of the admin writes were audited**. All of that is fixed and verified in this pass. Two real operational gaps remain unbuilt (see §5).

**User's recollection was partly right:** the panel was not all fake data — clinics/users/subscriptions/plans/blog/help/audit all hit live endpoints. But the panel could not actually run a clinic lifecycle: a clinic created in the panel could not sign in, suspending a clinic did nothing, cancelling a subscription did nothing, blog/help edit forms were empty, and the audit log recorded zero admin actions.

---

## 1. What was tested

| Area | Method |
|---|---|
| Login / session / logout | API + browser; wrong password, non-admin token, missing cookie, logout, cookie lifetime (code) |
| CSRF | Authenticated POST/PATCH/DELETE with and without `X-CSRF-TOKEN` |
| Overview | API + browser; compared counts/distribution against SQL; health wording |
| Clinics | Create via UI, edit plan via API/UI, suspend/reactivate, login + existing-token checks, delete absence |
| Users | Create via UI (owner flow), edit patient, edit staff, role/tenant rules, list/search, phone field |
| Subscriptions | Status change → tenant plan → feature access; active counts; plan distribution |
| Plans | Create/update/deactivate via API + UI, features editor, in-use guard, rename guard |
| Blog / Help | Create/publish, edit page prefill, save via UI, public detail, delete test rows |
| Messages | Contact form → inbox, mark read, archive (from Phase 2 pass); empty state |
| Audit | SQL `ADMIN_%` counts before/after; API shape; browser display; platform-wide rows |
| Around the panel | Non-admin access, headers at 1440, CSRF missing (401), DB state after tests |

Evidence: 15 admin screenshots in `screenshots/admin-fix-*.jpg` and `defect-admin-*.jpg`; SQL snapshots in the transcript; all test clinics/users/plans/posts were deleted after verification.

---

## 2. Page-by-page status (before → after this pass)

| Page | Real data? | Before | Now |
|---|---|---|---|
| `/admin` Overview | yes | counts/distribution overstated; "All Systems Operational" for API+DB only; admin activity absent | active clinics only, distinct; honest "API & database operational" + note; admin actions appear in Recent Activity |
| `/admin/tenants` | yes | **Suspend = no-op**; rows showed unverified/PRO clinics as active | suspend blocks login + existing tokens; reactivation works |
| `/admin/tenants/new` | yes | created unverified PRO clinic with **no owner and no subscription** → unusable | creates verified FREE clinic + ACTIVE FREE subscription; redirects to pre-filled owner form |
| `/admin/tenants/[id]/edit` | yes | plan dropdown exposed inactive PRO/ENTERPRISE; plan change did not update subscription | FREE/BASIC/PREMIUM only; plan change updates subscription + tenant; suspension explained |
| `/admin/users` | yes | patient row existed but edit was broken; phone omitted | list complete; patient/staff edit rules enforced |
| `/admin/users/new` | yes | worked for staff; no patient role (correct — see gap); onboarding was disconnected from clinic creation | accepts `?tenant=` prefill + CLINIC_OWNER default; full UI flow verified |
| `/admin/users/[id]/edit` | yes | **patient edit opened as CLINIC_OWNER and PATCH returned 400**; patient could be moved | role/tenant locked for PATIENT/SUPER_ADMIN; PATCH 200; backend blocks moving/role change |
| `/admin/subscriptions` | yes | **status change did not revoke or grant anything**; counts included cancelled/inactive | status change updates tenant plan + SubscriptionGuard refuses inactive; counts only ACTIVE, distinct clinics |
| `/admin/plans` | yes | no features column; create/edit forms had **no features control**; could deactivate in-use plan; arbitrary name | Features column; feature checkboxes; enum name; read-only on edit; in-use deactivation/rename blocked |
| `/admin/plans/new` + edit | yes | could only set price/limits; features always `{}` | create/edit with EMR/appointments/prescriptions/billing/lab/imaging; backend allow-list |
| `/admin/blog` | yes | list crash fixed in Phase 2; **edit page loaded blank** | prefill fixed; save via UI verified |
| `/admin/help` | yes | list crash fixed; **edit page loaded blank**; create ignored "Published" | prefill fixed; create honors `published`; save via UI verified |
| `/admin/messages` | yes | new in Phase 2; works | unchanged; empty state verified |
| `/admin/audit` | yes | **0 `ADMIN_*` rows** despite 249 user audit rows; plan actions impossible; user column could not show admins | admin rows with `platform_admin_id`; "Platform admin" + "Platform-wide"; ADMIN_LOGIN + all mutations visible |

---

## 3. Critical findings (all fixed & verified live)

### A-01 — No admin action was audited (0 of 249 rows)
**Root cause:** `writeAuditLog()` wrote the *platform admin* id into `audit_logs.user_id`, which has an FK to `users(id)`. Platform admins live in `platform_admins`, so every insert failed and the catch block only logged. Plan writes additionally passed `tenant_id = ''`, violating the NOT NULL tenant FK. SQL: `where action like 'ADMIN_%'` returned **0** rows out of 249; the audit UI showed only clinic-user events.

**Fix:** migration `20261229000002_admin_audit_trail` — `audit_logs.tenant_id` nullable (global actions), new `platform_admin_id` FK/index. `writeAuditLog` sets `platform_admin_id`, `user_id=null`, `tenant_id=null` for plan actions; `ADMIN_LOGIN` added. `findAllAuditLogs` + dashboard include `platformAdmin`; audit UI shows "Platform admin" and "Platform-wide".
**Verified:** 13 admin rows across `ADMIN_LOGIN`, `ADMIN_CREATE_TENANT`, `ADMIN_CREATE_USER`, `ADMIN_UPDATE_USER`, `ADMIN_UPDATE_TENANT`, `ADMIN_UPDATE_SUBSCRIPTION`, `ADMIN_CREATE_PLAN`, `ADMIN_UPDATE_PLAN`, `ADMIN_DEACTIVATE_PLAN`; API returns `platformAdmin`; UI renders it; dashboard Recent Activity shows `Platform admin: Platform Admin — <clinic>`; plan rows show clinic "Platform-wide".

### A-02 — A clinic created in the panel could never sign in
**Evidence before fix:** `POST /admin/tenants` → `201`, `subscription_plan:"PRO"`, `email_verified:false`, no subscription row. Creating an owner then logging in → **401 `Please verify your email address before logging in.`** No verification mail exists for admin-created clinics; `PRO` is **inactive**; the unverified PRO plan still granted billing/lab/imaging to a clinic with no subscription and no payment.
**Fix:** platform-created clinics now default to `FREE`, `email_verified=true` (`email_verified_at`), and get an ACTIVE FREE subscription in the same transaction. Clinic creation toast redirects to `/admin/users/new?tenant=<id>` with clinic preselected and role `CLINIC_OWNER` (one linear onboarding flow).
**Verified in browser:** `/admin/tenants/new` → automatically at `/admin/users/new?tenant=…` with clinic + CLINIC_OWNER preselected → create owner → `/admin/users` → new owner login **200** → `/billing/invoices` **403** (FREE).
**Still a 2-step flow** (clinic, then owner) but now guided; no email invite — admin sets the password.

### A-03 — "Suspend clinic" did nothing
**Evidence before fix:** PATCH tenant `is_active:false` → 200, then owner login **200**, and the owner's existing token still read `/billing/invoices` **200**. `is_active` was written and never read.
**Fix:** enforced in `login`, MFA verification, `refreshToken`, `JwtStrategy.validate` (every request, so existing tokens die immediately), and `SubscriptionGuard`. Admin UI explains "unchecked signs everyone out and blocks sign-in".
**Verified:** suspended → login **401**, existing token `/billing/invoices` **401**; reactivated → login **200**.

### A-04 — Cancelling a subscription did nothing
**Evidence before fix:** PATCH subscription `CANCELLED` → 200; tenant stayed `PRO`; owner login **200**; `/billing/invoices` **200**. `SubscriptionGuard` only inspected `tenant.subscription_plan`, never the subscription row. The confirm dialog promised "this will revoke access".
**Fix:** `updateSubscription` updates subscription **and** tenant plan atomically (`ACTIVE/TRIAL` → subscription plan; `CANCELLED/EXPIRED/PAST_DUE` → FREE). `SubscriptionGuard` additionally requires the latest subscription to be `ACTIVE` or `TRIAL` for gated features. Dashboard counts only ACTIVE rows and distinct clinics.
**Verified:** cancel → tenant plan **FREE**, billing **403**, login **200**; plan distribution excludes inactive/cancelled; FREE count reflects active subscriptions only.

### A-05 — Admin blog/help edit pages opened blank
**Evidence before fix:** `/admin/blog/<id>/edit` inputs `title=""`, `slug=""`, `content=""`; same for help. List endpoints return `{data:[...],meta}`, edit pages did `(res.data || []).find(...)`; the TypeError was swallowed and the empty form rendered. Saving would have failed validation or overwritten content.
**Fix:** unwrap `res.data.data` in both edit pages. **Verified in browser:** title/slug/content loaded; saved title "Audit test post … edited" and "Audit test help … edited" via the actual forms → redirected to list; API reflects changes.

### A-06 — "Published" checkbox ignored on Help create
CreateHelpArticleDto had no `published` field; service hardcoded `published:false`. Fix: DTO + service honor `published` (default false). **Verified:** API create with `published:true` → `201 published=true`; public `/help/<slug>` → 200.

### A-07 — Plan management could not configure a real plan
**Before:** create/edit forms contained only name/display/price/limits/sort/active — **no features**, so newly created plans granted nothing, and no one could see or change what a plan actually includes. `name` was free text; `updatePlan` allowed renaming an in-use plan (which makes clinics fail "Subscription plan not found"); deactivating FREE/PREMIUM/PRO was unguarded; list had no Features column.
**Fix:**
- Plan create: enum select (FREE/BASIC/PREMIUM/ENTERPRISE), feature checkboxes (EMR, appointments, prescriptions, billing, lab, imaging; telemedicine/AI deliberately not exposed).
- Plan edit: name read-only, features prefilled/editable.
- Backend: `CreatePlanDto.name`/`UpdatePlanDto.name` restricted to `SubscriptionPlan` enum; `features` validated as object and filtered to the six safe keys; rename blocked while subscriptions/tenants use the plan; deactivation blocked while in use; `assertPlanNotInUse` message reports counts.
- List: Features column.
**Verified:** create ENTERPRISE with `telemedicine:true` → stored only the 6 allowed keys (telemedicine dropped); update features via API and via UI → stored; deactivate while 1 clinic on it → **400 "Cannot deactivate plan ENTERPRISE: 1 clinic(s)…"**; move clinic to FREE → deactivate **200**; plan edit page loads read-only name + correct checkboxes.
**Note:** FREE/BASIC/PREMIUM cannot be deactivated while in use (correct); landing-page prices/features remain hardcoded (§5).

### A-08 — Patient account could not be edited in the admin panel
**Evidence before fix:** Edit patient `patient@kartela.al`: role select showed **CLINIC_OWNER**; tenant select was editable; submit → **PATCH 400**, body "Invalid role…"; form stayed on page. `AdminCreatableRole` deliberately excludes PATIENT, but the UI sent `role:"PATIENT"` (or, worse, visually suggested changing it to owner).
**Fix:** role/tenant are read-only for PATIENT and SUPER_ADMIN; those fields are omitted from the payload; backend rejects moving or re-roleing PATIENT/SUPER_ADMIN. Staff accounts still fully editable.
**Verified:** role shows "PATIENT — managed by clinic", tenant/role disabled; Save → **PATCH 200**, redirected `/admin/users`.

### A-09 — Health wording overstated what is checked
Overview said "All Systems Operational" / "All Operational"; only API process + one DB query run. Now: "API & database operational", "Checked services operational", note "Health checks cover the API process and database only. Redis, disk and cron are not measured.", and the fake Backend/Health Check fallback items are gone. **Verified** in browser.

### A-10 — Admin user list omitted phone
`findAllUsers` select lacked `phone`, so every edit form showed an empty phone even when DB had one. Added; **verified** in patient edit after save.

### A-11 — Clinic staff form offered forbidden roles + a false password claim
`/dashboard/users/new` listed PATIENT and SUPER_ADMIN and claimed "User will be prompted to change this on first login." Backend rejects PATIENT for all staff and only SUPER_ADMIN can assign SUPER_ADMIN; no forced-change flow exists. Removed PATIENT; replaced copy with honest "Min. 8 characters … Not forced to change on first sign-in — share it securely." (SUPER_ADMIN remains selectable for a super-admin; an owner selecting it gets 403 — low, see §5.)

### A-12 — Dashboard subscription stats
`activeSubscriptions` counted subscription rows; plan distribution grouped **all** subscriptions regardless of status. Now counts distinct clinics with `status=ACTIVE` and groups only ACTIVE. **Verified** against SQL after assign/cancel.

### A-13 — CSRF / auth checks
- Admin mutations without `X-CSRF-TOKEN` → **401** (observed on `POST /admin/tenants`); with token + cookie → 201/200. CSRF is enforced on clinic, user, subscription, plan, blog, help, message mutations.
- Admin API with no admin cookie → 401.
- Admin logout clears cookie; `/admin/auth/me` → 401 after logout (verified in final run).
- Non-admin user token cannot access `/admin/*` (separate admin JWT secret + `PlatformAdminGuard`); verified.
- Admin lockout: 5 failed attempts → 15 min (implementation inspected; **not** triggered live to avoid locking the only admin account).
- Admin session: 15-minute admin cookie / 30-minute JWT; no refresh endpoint (see §5).

---

## 4. Mismatch / mock inventory (what "looked real" but wasn't)

| Surface | Looked like | Actually |
|---|---|---|
| Suspend clinic confirm | "This will disable…" | only set a boolean nobody read |
| Subscription cancel confirm | "This will revoke access" | status flipped; access unchanged; tenant remained PRO |
| Create clinic | "Clinic created" | clinic unverified, PRO, no owner, no subscription → unusable |
| Blog/Help Edit | populated edit page | blank form (list envelope exception swallowed) |
| Help "Published" | publish on create | always saved false |
| Plan features | plan editor | no control existed; plans couldn't be configured |
| Audit log | "Audit Logs" page with real user events | **zero** admin events; admin writes failed FK silently |
| Patient edit | user edit form | showed CLINIC_OWNER and 400'd |
| "All Systems Operational" | full platform health | API + DB only |
| Clinic users "prompted to change password" | forced password change | no such flow |
| Admin plan deactivate | safe toggle | could break all clinics on that plan |

The panel was also **not** a static demo: counts, clinic list, user list, subscriptions, plans, blog/help/messages and audit all read PostgreSQL; plan create, blog create/edit, messages, CSRF and clinic/user creation were real. The failures were integration/state bugs, not fake arrays.

---

## 5. Still open (not built in this pass)

### High
1. **No way to create a linked PATIENT account from any UI/API.** Admin users exclude PATIENT (correct, because an unlinked PATIENT is blocked at login); clinic staff creation also rejects PATIENT; there is no invite flow. `patient@kartela.al` exists only because it was seeded directly in SQL. Real onboarding of patient portals needs: admin/clinic selects a patient → creates/invites a PATIENT user with `patient_id` → verification/invite email → enforce one account per patient. **This is the largest remaining admin gap.**
2. **No invitation / email delivery for admin-created users.** Admin sets the password and must share it out-of-band; no forced change; no "invite" email (SMTP still missing). Resetting a password from admin edit works, but is silent.
3. **No delete/erase flow** for clinics or users (deactivate only). GDPR erasure/anonymisation and retention policy for tenant records still need a process; audit logs are `RESTRICT` on tenant delete.
4. **Plan catalogue consistency:** FREE/BASIC/PREMIUM prices and feature bullets on the public landing page are hardcoded; editing plans in admin changes `/subscription`/guards, not the landing page. Changing prices/limits requires a code deploy. Existing subscriptions keep their amount when plan price changes (expected), but there is no billing history for platform subscriptions.
5. **Subscriptions page is status-only.** Plan changes happen on the clinic edit page; amount, period dates and plan history cannot be edited here; no invoice/payment list for platform subscriptions. Confirmation copy and effects are now consistent.
6. **SUPER_ADMIN / patient/system roles:** admin cannot create SUPER_ADMIN; clinic UI shows SUPER_ADMIN to owners who get 403; no platform-level "roles" screen. (PATIENT is covered by gap 1.)

### Medium / low
7. **Admin session ends after 15 minutes** with no refresh token/silent renew; a long editing session can be logged out mid-form. No idle-warning. (Admin cookie 15 min; JWT 30 min.)
8. **Audit page shows the latest 500 entries only**, no action/user/clinic/date filters, no export, no pagination server-side. Plan actions are visible but platform-wide rows have no clinic. Failed admin logins are not audited (only counted for lockout). Historical admin actions before this fix were never recorded — unrecoverable.
9. **Admin has no MFA** (password + lockout + CSRF only). For a cross-tenant control plane handling PHI, TOTP on platform admins is strongly recommended.
10. **Admin pages are English-only** (i18n keys are EN; SQ falls back) and not phone-optimised (tables scroll horizontally; header nav scrolls). Fine for desktop ops, not for mobile.
11. **No admin-side notifications** for new contact messages, new signups, failed payments, or backup failures (contact inbox is pull-only; alert webhook still empty).
12. **Clinic user passwords**: admin requires 12+complexity, clinic staff form minimum 8 (backend 8); inconsistent policy. No password history / forced rotation.
13. **Admin plan deletion is soft only** (is_active=false) and no reactivate button beyond Edit → Active (works). Inactive plans remain in list by design.
14. **`/admin/login` is rate-limited only by general limiter + per-account lockout**; no IP-based throttle on admin login specifically (brute force across many accounts not throttled as tightly as clinic login).

---

## 6. Verification summary (live, after final deploy)

- Schema: **29 migrations**; `audit_logs.platform_admin_id` exists; `_prisma_migrations` includes `20261229000002_admin_audit_trail`.
- Admin login 200; logout clears cookie; `/admin/auth/me` 401 after logout; owner token at `/admin/tenants` 401; no-cookie `/admin/tenants` 401; POST `/admin/tenants` without CSRF 401.
- Onboarding: tenant create → plan FREE, verified true, FREE ACTIVE sub; owner login 200; billing 403. Plan edit to BASIC → sub BASIC ACTIVE; billing 200. Suspend → login 401 + existing token 401; reactivate → login 200. Cancel → tenant FREE; billing 403. **All verified in the API; onboarding, plan edit, content edit, patient edit and audit display were additionally verified in the browser.**
- Plans: create ENTERPRISE with disallowed feature → filtered; update features (API + UI); deactivate in use → 400; move clinic → FREE; deactivate → 200.
- Content: help create `published:true` → public 200; blog/help edit pages prefill correct values; UI saves succeed.
- Patient edit: role locked, tenant disabled, PATCH 200, redirect.
- Audit: ADMIN_* rows present with correct admin email and clinic; dashboard "Platform admin: Platform Admin"; audit UI shows Platform admin/Platform-wide.
- Final clean DB after deleting all test fixtures: **2 clinics** (`Kartela.al Operations` PREMIUM, `Kartela.al Free Plan` FREE), **9 users**, **1 patient**, **2 ACTIVE subscriptions**, **4 plans** (FREE/BASIC/PREMIUM active, PRO inactive), **1 blog**, **1 help**, **0 contact messages**, **12 admin audit rows** (ADMIN_LOGIN + ADMIN_UPDATE_USER from the final verification), 273 audit rows total.
- Final auth checks: admin API without cookie **401**; owner token at `/admin/tenants` **401**; admin mutation without CSRF **401**; logout **200** then `/admin/auth/me` **401**; patient edit role/tenant both disabled and PATCH **200** → `/admin/users`; admin mobile 390 px has no page overflow (header 65 px).
- Tests: full backend suite **68 suites / 1,004 tests**; admin spec 15/15; frontend production build clean.

---

## 7. Screenshots

- `screenshots/admin-fix-dashboard.jpg` — honest health wording, real admin activity, corrected distribution.
- `screenshots/admin-fix-audit.jpg` — ADMIN_* rows with "Platform admin" + "Platform-wide".
- `screenshots/admin-fix-plans-list.jpg` — Features column + ENTERPRISE test plan (removed after audit).
- `screenshots/admin-fix-plan-edit.jpg` — feature checkboxes, read-only name.
- `screenshots/admin-fix-onboarding-prefilled.jpg` — clinic creation lands on pre-filled owner form.
- `screenshots/admin-fix-blog-edit.jpg`, `screenshots/admin-fix-help-edit.jpg` — pre-filled edit forms.
- `screenshots/admin-fix-patient-edit.jpg` — PATIENT role/tenant locked.
- `screenshots/admin-fix-tenants.jpg` — clinics list.
- `screenshots/admin-final-audit.jpg`, `admin-final-dashboard.jpg`, `admin-final-tenants.jpg`, `admin-final-plans.jpg`, `admin-final-patient-edit.jpg`, `admin-final-mobile.jpg` — final clean state after removing all test fixtures.
- Before-fix evidence: `defect-admin-blog-edit-blank.jpg`, `defect-admin-help-edit-blank.jpg`, `defect-admin-patient-edit-before.jpg` / `-after.jpg` (400), plus the SQL/transcript evidence above.

---

## 8. Recommendation

- **Admin panel is now usable for early-access operations:** you can onboard a clinic → create its owner → assign FREE/BASIC/PREMIUM → verify the clinic can sign in and sees the right modules → suspend/reactivate → cancel/restore subscription → edit content → see who did what. That was not true before this pass.
- **Do not run paid/real clinics through it yet** until the P0 items from Phase 2 are done (Cloudflare Full strict, SMTP, DPT/AKSHI, offsite backups, legal/DPA) **and** a linked-patient invite flow exists (gap 1). Until then, patient portal accounts must be seeded manually.
- Treat the admin panel as a **single-operator tool**: no MFA, 15-minute sessions, no admin invite/roles. If more than one person gets platform-admin access, add TOTP first.

---

## 9. Addendum (23:15–23:30 CET) — "logged out and still see the dashboard"

**User report:** after Logout the screen still showed the admin navigation and a Logout button on `/admin/login`.

**Reproduced:** login → `/admin` (header + 9 nav links + Logout) → click Logout → URL becomes `/admin/login`, `adminAccessToken` cookie is gone, `/api/v1/admin/auth/me` = 401, `/admin` redirects to `/admin/login` — **but the page still rendered the full admin header, 9 nav links and a Logout button around the login form**.

**Root cause:** `frontend/src/app/admin/layout.tsx` wrapped **every** admin route, including `/admin/login`, in the authenticated header/nav. After logout `isAuthenticated` became `false`, the layout did not redirect (already on login) and fell through to `return <layout><header…nav…Logout/> {children}</layout>`. The session itself was gone; only the admin chrome remained — which is why it looked like the dashboard was still open. The same chrome also appeared on a first visit to `/admin/login`.

**Fix:**
- `/admin/login` is now a standalone screen: layout returns only `{children}` (no header, nav, Logout, or mobile nav) when `pathname === '/admin/login'`. Auth redirect moved into a `useEffect` (`router.replace('/admin')` when authenticated on the login page) instead of calling `router.push` during render.
- Logout now does a full `window.location.replace('/admin/login')` after the API call + `clearSession()`, so the dashboard history entry is replaced and no client-router cache of admin pages survives.
- Login success uses `router.replace('/admin')`; 401 handling uses `window.location.replace('/admin/login')`.
- No session probe (401) is fired while on the login page, removing a possible late-hydrate race that could clear a just-created session.
- Middleware adds `Cache-Control: no-store, max-age=0` + `Pragma: no-cache` to `/admin*` responses so browsers cannot restore admin pages from bfcache after logout.

**Verified live (browser):**

| Step | Result |
|---|---|
| `/admin/login` before login | header 0, nav links 0, Logout 0, login form 1; `Cache-Control: no-store, max-age=0` |
| Login | `/admin`; header 1, nav links 9, Logout 1 |
| Click Logout | `/admin/login`; header 0, nav 0, Logout 0, form 1; `adminAccessToken` cookie absent; `/admin/auth/me` **401** |
| Browser Back | stays `/admin/login`, bare login form (no dashboard restored) |
| `GET /admin` after logout | redirects `/admin/login`, header 0, form 1 |
| Login again | `/admin`, header 1, nav 9 |
| New tab → `/admin` after logout | `/admin/login`, header 0, form 1 |

Before/after screenshots: `admin-issue-logout-header.jpg` / `admin-issue-logout-header-before.jpg` (old header visible on login) and `admin-final-login-clean.jpg`, `admin-final-logout-clean.jpg` (new bare login). The dashboard itself was never reachable after logout — confirmed by cookie, `/admin/auth/me` 401 and `/admin` redirect. The fix is purely the admin shell leaking onto the login screen, plus cache/history hardening.
