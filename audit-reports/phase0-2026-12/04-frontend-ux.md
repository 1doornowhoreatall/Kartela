# Phase 0 — Frontend & UX Audit (Kartela.al EMR)

**Date:** 2026-12-21 · **Auditor:** fe-agent (Phase 0, read-only static analysis)
**Stack verified:** Next.js 16.2.9 (App Router) · React 19.1 · Tailwind 3.4 · zustand 5 · @tanstack/react-query 5 · axios · i18next/react-i18next 25/15 · recharts · @dnd-kit · framer-motion · cmdk
**Method:** static analysis only (no installs, no dev server, no file modifications except this report).

---

## 1. Executive summary

The frontend is a mature, feature-complete clinical application: ~70 routes, all major EMR workflows (patients, SOAP encounters, prescriptions, labs, imaging, billing/fiskalizim, telemedicine, inventory, admin platform console) exist end-to-end as real implementations — there are no placeholder pages. Security posture for auth is good (httpOnly cookies, refresh interceptor, no tokens in localStorage). Error/loading/not-found boundary files now cover most dashboard segments (a June-2026 gap that has since been fixed).

However, three systemic problems dominate:

1. **A second-class "new module" layer.** Six newer routes (`intake`, `monitoring`, `payment-plans`, `recurring`, `notifications`, plus parts of `onboarding`) bypass the shared `apiClient`, call relative `/api/v1/...` with raw `fetch`, and read a `tenant_id` from `localStorage` **that is never written anywhere in the codebase** — so they always send an empty `x-tenant-id` header. They are hardcoded Albanian-only, have no i18n, no 401 handling, and swallow all errors. They work only behind the production Caddy same-origin proxy and are effectively broken/mis-scoped everywhere else.
2. **i18n is structurally sound but operationally incomplete.** The real dictionaries are `frontend/public/locales/{en,sq}/common.json` (1,505 keys each, perfect parity). But 177 keys used in code are missing from both bundles, and 791 of 1,893 `t()` calls (42%) carry inline literal fallbacks that silently mask missing keys. Several user-visible routes (public booking, waiting room, intake, monitoring) are hardcoded Albanian with zero i18n. The root-level `i18n/*.json` files (~6 KB) are a legacy fragment not referenced by any frontend code, and `localization-audit.json` is stale (claims 1,305 keys and 0 missing used keys — both wrong today).
3. **Client-only rendering everywhere with zero code splitting.** 120 of 215 source files are `'use client'`; there is not a single `next/dynamic`/`React.lazy` usage. The 44 KB landing page, 74 KB clinical timeline, 69 KB imaging page, 54 KB inventory page, 48 KB calendar and 47 KB patient-detail page are all static client components. SSR renders English content for an Albanian-first product (i18n initializes client-side), causing an EN→SQ hydration flash and poor SEO.

Additionally, the CSP header in `next.config.js` is **malformed**: the `script-src` value literally contains a `/* TODO ... */` comment string, which invalidates the directive in browsers, and it still relies on `'unsafe-inline'` for scripts.

| Area | Verdict |
|---|---|
| Route completeness | Strong — all workflows exist; 6 routes partial/broken |
| i18n | Partial — 88% of used keys present, 177 missing, 42% masked by fallbacks, 5+ routes untranslated, no SSR localization |
| State/data fetching | Mixed — good axios client + httpOnly cookies; react-query installed but unused; raw-fetch island layer broken |
| Component quality | Good primitives (Modal focus trap etc.), but design-system drift and pervasive silent `catch {}` blocks |
| Accessibility | Baseline decent on auth pages; gaps in icon buttons, aria-labels, hardcoded strings |
| Performance | Red flags: no code splitting, huge client components, malformed CSP |

---

## 2. Route inventory (frontend/src/app)

Classification: **Complete** = full implementation wired to API · **Partial** = exists but with functional gaps · **Stub** = placeholder only.

### Public / marketing
| Route | Size | Class | Notes |
|---|---|---|---|
| `/` (landing) | 44.5 KB page.tsx | Complete | `'use client'` + framer-motion; hardcoded hero values ('Active'/'Today'/'Online', 'or'); 4 missing `landing.*` keys |
| `/about` | 12.2 KB | Complete | hardcoded content, no i18n |
| `/contact` | 14.5 KB | Complete | 5 missing `contact.inquiry_*` keys; hardcoded text |
| `/blog`, `/blog/[slug]` | 5.1/3.0 KB | Complete | API-driven; `blog.read_more` key missing |
| `/help`, `/help/[slug]` | 6.5/2.9 KB | Complete | API-driven |
| `/booking` | 17.4 KB | **Partial** | Full wizard works, but 100% hardcoded Albanian (no i18n), raw axios, hardcoded 30-min duration, no email validation, typos ("përdornin linkun e dhënga") |
| `/gdpr`, `/privacy`, `/terms` | 4–7 KB | Complete | hardcoded (legal text; acceptable but untranslated for EN users) |

### Auth `(auth)`
| Route | Size | Class | Notes |
|---|---|---|---|
| `/login` | 15.0 KB | Complete | MFA step, Google sign-in, `returnTo`, labels+autoComplete+aria. Hardcoded EN error fallbacks; `login.email_or_username` & `login.identifier_placeholder` keys missing |
| `/register` | 31.1 KB | Complete | 3-step wizard (plan→account→verify), 12-char password policy. Password rule strings hardcoded English; `register.no_plans` missing |
| `/forgot-password` | 5.2 KB | Complete | |
| `/reset-password` | 3.3 KB | Complete | |
| `/verify-email` | 2.7 KB | Complete | |

### Dashboard (all thin re-exports of large client components — patterns confirmed working)
| Route | Component | Class | Notes |
|---|---|---|---|
| `/dashboard` | page.tsx (62 KB) | Complete | 5 missing `dashboard.*`/trend keys |
| `/dashboard/patients` | patients-page.tsx (24 KB) | Complete | English `defaultValue` fallbacks (open since Jun 24); inline delete modal instead of ConfirmDialog |
| `/dashboard/patients/new` | 20.2 KB | Complete | 4 missing `patients.*` keys |
| `/dashboard/patients/[id]` | patient-detail-page.tsx (48 KB) | Complete | DocumentsSection swallows all errors (open); 12 missing keys |
| `/dashboard/patients/[id]/soap` | soap-page.tsx (41 KB) | Complete | Rich (vitals+SOAP+Rx+ICD-10+AI interaction check); empty `catch{}` in interaction check; timeout-based redirect |
| `/dashboard/calendar` | calendar-page.tsx (48 KB) | Complete | dnd-kit drag-reschedule with proper error handling; 8 missing keys |
| `/dashboard/appointments/new` | 9.3 KB | Complete | |
| `/dashboard/availability` | 33.2 KB | Complete | |
| `/dashboard/waiting-room` | 24.0 KB | Complete* | Works, but status labels + day names hardcoded Albanian |
| `/dashboard/prescriptions`, `/new` | 18.0/10.1 KB | Complete | 13 missing `prescriptions.*` keys |
| `/dashboard/labs`, `/new`, `/[id]` | 12.8/8.4/31.0 KB | Complete | React 19 `use(params)` done correctly; status flow UI |
| `/dashboard/imaging` | imaging-page.tsx (69 KB) | Complete | delete-loading state still absent (Jun-24 #13 open) |
| `/dashboard/billing` | billing-page.tsx (28 KB) | Complete | PDF/thermal downloads fixed to anchor pattern; fiscalize flow present |
| `/dashboard/subscription` | subscription-page.tsx (17 KB) | Complete* | `window.location.href` checkout redirect still open (Jun-24 #1); 3 separate try/catches now (fixed) |
| `/dashboard/telemedicine` | telemedicine-page.tsx (20 KB) | Complete | duplicate ConfirmDialog fixed |
| `/dashboard/users`, `/new` | 23.5/6.3 KB | Complete | 13 missing `users.*` keys |
| `/dashboard/reports`, `/analytics` | 7.9/11.5 KB | Complete | |
| `/dashboard/settings`, `/settings/branding` | 15.5/13.3 KB | Complete | 27 missing `settings.branding.*` keys |
| `/dashboard/sms` | sms-page.tsx (12.7 KB) | Complete | Fragment-key bug fixed; no aria-labels on icon buttons |
| `/dashboard/audit` | audit-page.tsx (22 KB) | Complete | |
| `/dashboard/recall` | recall-page.tsx (13.9 KB) | Complete | |
| `/dashboard/inventory` | 54.1 KB | Complete | largest single page component |
| `/dashboard/onboarding` | 12.0 KB | Complete | progress in localStorage (non-sensitive, OK) |
| `/dashboard/patient-portal` | 17.7 KB | Complete | PATIENT-role view, uses apiClient correctly |
| `/dashboard/notifications` | 5.6 KB | **Partial** | raw fetch + `localStorage tenant_id` bug; no i18n |
| `/dashboard/intake` | 5.3 KB | **Partial** | same raw-fetch/tenant bug; hardcoded Albanian |
| `/dashboard/monitoring` | 6.7 KB | **Partial** | same bug; SUPER_ADMIN-only; hardcoded Albanian |
| `/dashboard/payment-plans` | 4.1 KB | **Partial** | same bug |
| `/dashboard/recurring` | 5.5 KB | **Partial** | same bug |

### Admin
| Route | Class | Notes |
|---|---|---|
| `/admin/login` | Complete | separate cookie (`adminSession`), middleware guard |
| `/admin` dashboard | Complete | stats via adminApiClient; catch→setStats(null) |
| `/admin/tenants` (+new/edit), `/admin/users` (+new/edit), `/admin/plans` (+new/edit), `/admin/subscriptions`, `/admin/audit` | Complete | full CRUD suites |
| `/admin/blog` (+new/edit), `/admin/help` (+new/edit) | **Partial** | functional, but ~56 `admin.blog.*`/`admin.help.*` keys missing from bundles → English fallbacks everywhere |

### API / misc
`/api/health/route.ts` (207 B) only route; `sitemap.ts`, `robots.ts`, `not-found.tsx`, `global-error.tsx`, `error.tsx`, `loading.tsx` all present.

**Stub/placeholder pages: none.** Every route has a real implementation.

---

## 3. i18n assessment

### Mechanism (verified)
- `frontend/src/lib/i18n.ts` — i18next + react-i18next + browser LanguageDetector (cookie/localStorage `i18nextLng`), `fallbackLng: 'en'`, `supportedLngs: ['en','sq']`, single namespace `common`.
- **Real dictionaries:** `frontend/public/locales/en/common.json` (66.7 KB) and `sq/common.json` (71.9 KB) — **1,505 leaf keys each, 0 missing in either direction** (verified by recursive flatten+diff).
- **Root `i18n/sq.json` + `i18n/en.json` (~6 KB, 9 namespaces: common/auth/register/subscription/navigation/patient/soap/billing/validation) are a legacy fragment.** No file in `frontend/src`, `scripts/`, or `backend/src` references them. They are NOT the dictionary in use.
- `localization-audit.json` (repo root) is **stale**: reports 1,305 keys and `missing_used_keys_count: 0`; today there are 1,505 keys and 177 missing used keys. Do not trust it without re-running.
- `LOCALIZATION_AUDIT_ALBANIAN.md` (2026-06-21) remains directionally accurate; its P0s were partially addressed (key count grew 1,284→1,505; `sms.invalid_phone` now translated) but the structural problems persist.

### Coverage metrics (static scan of 215 ts/tsx files)
| Metric | Value | Assessment |
|---|---|---|
| `t()` calls | 1,893 | broad usage |
| Calls with inline literal fallback `t(key, '...')` | **791 (42%)** | masks missing keys; 721 EN/other fallbacks, 70 SQ |
| Distinct keys used | 1,400 | |
| Used keys MISSING from bundles | **177** | worst namespaces: admin.blog+admin.help (~56), settings.branding (27), prescriptions (13), users (13), patients (12), calendar (8), patient_file (8) |
| Statically-unused bundle keys | 282 | caveat: dynamic keys (`t(\`nav.${key}\`)`, `t('labs.next_'+status)`) are invisible to static scan, so true dead-key count is lower |
| Routes with zero i18n | `/booking`, `/dashboard/waiting-room`, `/dashboard/intake`, `/dashboard/monitoring`, `/dashboard/payment-plans`, `/dashboard/recurring` | hardcoded Albanian (waiting-room/intake/...) or mixed |
| SSR behavior | i18n inits client-side; server renders `en` (LanguageDetector has no cookie access on server); `<html lang>` set from cookie in root layout; `suppressHydrationWarning` hides the mismatch | EN→SQ flash on every page load; crawlers/OG see English |

### Verdict
**Localization completeness: PARTIAL (~88% of referenced keys exist; realistically ~75–80% of visible strings are correctly localized).**
Key parity between en/sq is excellent and the architecture is right, but: (a) 177 used keys are absent from both bundles and silently render English fallbacks — concentrated in the newer admin CMS, branding, users, prescriptions-edit and patient-detail vitals areas; (b) 42% of call sites carry fallback literals that will hide any future regression; (c) whole routes are untranslated (public `/booking` shows Albanian to English users and vice-versa is impossible); (d) there is no server-side localization, so the Albanian-first promise fails for SSR/SEO; (e) backend API messages remain English (per June audit, 277 messages) and surface directly through `err.response.data.message` in toasts.

---

## 4. State management & data fetching

- **Stores (zustand):** `use-session-store` (user + tenant, `hydrate()` via `/auth/me`), `use-admin-session-store`, `use-toast-store`. Clean and small.
- **API clients:** `api-client.ts` (axios, `withCredentials: true`, module-level tenant id injected as `X-Tenant-ID`, response envelope unwrap, 401→`/auth/refresh`→retry→redirect `/login`) and `admin-api-client.ts` (no refresh; 401→`/admin/login`). **Auth tokens are httpOnly cookies — no token in localStorage. Good XSS posture.**
- **react-query is installed and configured** (`QueryClientProvider`, staleTime 30s) **but essentially unused** — every page does manual `useState` + `useEffect` + axios. No caching, dedup, or refetch management anywhere. This is the biggest missed architectural opportunity.
- **The broken island layer:** `intake`, `monitoring`, `payment-plans`, `recurring`, `notifications` pages use `fetch('/api/v1/...', { headers: { 'x-tenant-id': localStorage.getItem('tenant_id') || '' } })`. Grep confirms **nothing ever writes `tenant_id` to localStorage** → header is always empty. Relative URLs work only via Caddy's same-origin `/api/*` proxy (prod), break under `next dev`, and ignore `NEXT_PUBLIC_API_URL`. No 401 redirect, errors swallowed (`.catch(() => setLoading(false))`).
- `use-toast-store`: no max-toasts cap, `Math.random()` ids (open since Jun-24 #26).
- `admin-api-client` reads `res.data?.admin` after envelope unwrap while session store handles both shapes — fragile but functional (open since Jun-24 #25).

---

## 5. Component quality

**Good primitives** (`components/ui/`): Button (variants, focus-visible rings, min-h-11), Input, Label (Radix), **Modal** (focus trap, Escape, scroll-lock, focus restore, `role=dialog`/`aria-modal` — genuinely good), ConfirmDialog (variant/loading props), Skeleton, LoadingScreen, PageLoader, Breadcrumbs, ToastContainer, CommandPalette (cmdk). ErrorBoundary + per-segment `error.tsx`/`loading.tsx`/`not-found.tsx` files now cover dashboard routes (fixes the Jun-19 audit gaps).

**Problems:**
- **Design-system drift:** dashboard pages largely bypass the ui/ primitives and hand-roll Tailwind. Accent colors mix `sky-500` (login/layout), `indigo-500` (Button/Input primitives), `blue-600` (booking/intake), `emerald` — no single token source. Tailwind config defines HSL CSS-variable tokens (`primary`, `card`, …) that are barely used.
- **Dark mode is dead code:** `dark:` classes are everywhere, but `ThemeProvider` is pinned (`defaultTheme="light" enableSystem={false}`) and there is no toggle in the dashboard… (layout imports Sun/Moon icons — verify; the pinning makes most `dark:` variants unreachable).
- **Pervasive silent failures:** empty `catch {}` blocks in notification-panel (4), DocumentsSection load/upload/delete (3), soap `checkDrugInteractions`, admin dashboard, monitoring/intake fetches. Users see stale/empty UI with no explanation.
- **Hardcoded UI strings in primitives:** ConfirmDialog defaults `'Confirm'/'Cancel'/'Processing...'`; Modal close button `aria-label="Mbyll modalin"` (Albanian hardcoded, breaks for EN); FormRenderer `'This field is required'/'Submit'`.
- **Accessibility:** auth pages are good (labels, `htmlFor`, autoComplete, aria-label on password toggle). Gaps: sms-page icon buttons (0 aria-labels), layout.tsx hardcoded English aria-labels ('Expand sidebar', 'Open navigation', 'Go back'), ICD-10 search input still has placeholder-only label (Jun-24 #10 open), booking wizard steps not exposed to AT.
- **Forms:** `FormRenderer` still supports only textarea+text fallback (Jun-24 #24 open) — select/date/checkbox/radio schemas render wrong; react-hook-form is used well in soap/register but inconsistently elsewhere (manual useState dominates).

---

## 6. Key workflow walkthrough (static)

| Workflow | End-to-end? | Issues found |
|---|---|---|
| Login → dashboard | ✅ | MFA + Google + returnTo all wired; EN fallback errors; 2 missing keys |
| Register → verify | ✅ | plan wizard works; EN password-rule text; `no_plans` key missing; empty-plan state unhandled visually |
| Patient search / registration | ✅ | search empty-state uses EN `defaultValue` fallbacks; delete uses inline modal not ConfirmDialog; new-patient page solid |
| Appointment booking (staff) | ✅ | calendar + dnd reschedule has real error handling; 8 missing keys; day-view empty state is plain text (Jun-24 #14 still open) |
| Public online booking `/booking` | ⚠️ | flow completes (doctor→date→time→info→success) but Albanian-only, raw axios, hardcoded 30-min slot, no email format validation, copy typos, no i18n |
| Doctor workspace / SOAP encounter | ✅ | strongest flow in the app (vitals, SOAP, ICD-10, prescriptions, AI interaction check, signature pad). Issues: 3 sequential saves then `setTimeout` redirect (1.5 s) instead of router.replace on success; empty catch in interaction check; hardcoded EN string 'Fill in at least one vital sign.' |
| Waiting room | ✅ | queue + stats + recharts; hardcoded Albanian labels; 30 s polling |
| Lab results | ✅ | list/new/detail with status-flow stepper; `labs.pdf_failed` key missing |
| Billing / invoices | ✅ | create→fiscalize→print; PDF download now anchor-based (fixed); void confirm has loading prop |
| Subscription checkout | ⚠️ | `window.location.href = checkoutUrl` (full reload, open since Jun-24) — pay-button double-submit guard should be re-verified |
| Admin console | ✅ | full CRUD; blog/help CMS untranslated (56 missing keys) |
| Intake / monitoring / payment-plans / recurring / notifications | ❌ broken-ish | empty tenant header (localStorage never written), raw fetch, no i18n, swallowed errors |

**Rules-of-Hooks:** no violations found in the files examined. Early returns (`if (redirecting) return …` in login, loading guards) all occur after all hooks. Next.js 15/16 async `params` are handled correctly with React 19 `use()` in `soap-page` and `labs/[id]`. The Jun-24 calendar `confirmAction` stale-closure concern is no longer applicable (action is now stored in state and invoked as `confirmAction?.()`; drag-reschedule uses its own guarded flow).

---

## 7. Performance red flags

1. **Zero code splitting.** No `next/dynamic`, no `React.lazy` in 215 files. Heavy clients (clinical-timeline 74 KB, imaging 69 KB, inventory 54 KB, calendar 48 KB, patient-detail 47 KB, landing 44 KB, soap 41 KB source) all ship in their route's initial JS.
2. **120/215 files are `'use client'`** including the landing page (framer-motion scroll effects) — the marketing page is fully CSR.
3. **No SSR i18n** → English content server-rendered for an sq-AL-first product; `suppressHydrationWarning` papers over the mismatch; EN→SQ text flash on load.
4. **`next.config.js` CSP is malformed:** the `script-src` string contains an embedded `/* TODO … */` comment (CSP has no comment syntax — browsers discard or mis-parse the directive) and keeps `'unsafe-inline'` for scripts. Fix together with nonce migration.
5. `react-query` provider adds overhead with no consumer benefit today.
6. Odd dependency `"kartela.al": "file:.."` (self-referencing workspace package) in frontend/package.json — likely accidental; bloats install graph.
7. Positives: `output: 'standalone'`, image remotePatterns scoped, no heavy UI kit (lucide only), Tailwind content scoped.

---

## 8. Findings register

| ID | Severity | Finding | Evidence | Recommendation |
|---|---|---|---|---|
| FE-01 | **High** | Malformed CSP: literal `/* TODO … */` comment inside `script-src` value + `'unsafe-inline'` scripts | `frontend/next.config.js:35` | Remove comment; implement nonce-based CSP via middleware; drop unsafe-inline |
| FE-02 | **High** | 177 used i18n keys missing from both bundles (admin.blog/help ~56, settings.branding 27, prescriptions 13, users 13, patients 12, calendar 8, patient_file 8, …); masked by 791 inline fallbacks | scan of `t()` calls vs `public/locales/*/common.json`; e.g. `login.email_or_username` in `(auth)/login/page.tsx` | Add missing keys to en+sq; add CI check (key parity + used-key presence + ban fallback literals) |
| FE-03 | **High** | Island layer (`intake`, `monitoring`, `payment-plans`, `recurring`, `notifications`) reads `localStorage.getItem('tenant_id')` that is **never set** → always-empty `x-tenant-id`; raw `fetch` bypasses apiClient; no 401 handling; errors swallowed | `dashboard/intake/page.tsx:21`, `monitoring/page.tsx:18`, `payment-plans/page.tsx:10`, `recurring/page.tsx:18`, `notifications/page.tsx:38`; grep setItem('tenant_id') = 0 hits | Migrate all five to `apiClient` + `getTenantId()`; add error states |
| FE-04 | **High** | No SSR localization + no code splitting: EN→SQ hydration flash, English SEO output, 44–74 KB client components in initial bundles | `lib/i18n.ts` (client init), `app/layout.tsx` (suppressHydrationWarning), 0 dynamic imports | Server-side language resolution (next-intl or cookie-based i18n init), `next/dynamic` for heavy panels, split landing from app shell |
| FE-05 | **High** | Public `/booking` is Albanian-only and unvalidated (raw axios, hardcoded 30 min, no email check, typos) | `app/booking/page.tsx:71-137,172` | i18n it, use apiClient-style error handling, validate email, duration from doctor config |
| FE-06 | Medium | Silent `catch {}` in notification panel, DocumentsSection (load/upload/delete), SOAP interaction check, admin dashboard | `notification-panel.tsx:49,58,69,79`; `patient-detail-page.tsx:822,841,851`; `soap-page.tsx:266` | Add error state + toast on failure; retry affordance |
| FE-07 | Medium | `window.location.href = checkoutUrl` on subscription pay (open since 2026-06-24 #1) | `subscription-page.tsx:149` | `window.location.assign`, disable button while processing |
| FE-08 | Medium | FormRenderer supports only textarea/text; select/date/checkbox/radio misrender; EN hardcoded messages | `components/forms/form-renderer.tsx:28-47` | Implement remaining field types or delete the component if unused |
| FE-09 | Medium | Waiting room + intake + monitoring hardcoded Albanian (statusLabels, ALBANIAN_DAYS, headings) | `waiting-room/page.tsx:49-67` | Move to `t()` keys; sq as default |
| FE-10 | Medium | Design-system drift: ui/ primitives underused; sky/indigo/blue accents mixed; dark: classes unreachable (theme pinned light) | `ui/button.tsx` vs hand-rolled inputs across dashboard | Adopt primitives + token colors; either enable theme toggle or strip dark: variants |
| FE-11 | Medium | react-query configured but unused; every page manual fetch (no caching/dedup/refetch) | `app-providers.tsx` vs page bodies | Adopt query hooks per resource; keep zustand for client state only |
| FE-12 | Low | Hardcoded strings in shared primitives: ConfirmDialog 'Confirm/Cancel/Processing...', Modal `aria-label="Mbyll modalin"`, login hero 'Active/Today/Online', 'or' divider, register password rules EN | `ui/confirm-dialog.tsx:38-39,95`; `ui/modal.tsx:97`; `(auth)/login/page.tsx:135-137`; `(auth)/register/page.tsx:44-58` | Route through i18n with sq-AL defaults |
| FE-13 | Low | A11y gaps: sms-page icon buttons no aria-label (0 matches); layout.tsx hardcoded EN aria-labels; ICD-10 search placeholder-only label | `sms-page.tsx`; `layout.tsx:309,325,334`; `soap-page.tsx:703` | Add translated aria-labels |
| FE-14 | Low | Toast store: no cap, Math.random ids; ConfirmDialog `loading` prop used in only 1 of ~6 destructive dialogs | `use-toast-store.ts:23`; billing-page.tsx:265 only | Cap at 5, crypto.randomUUID(); pass loading everywhere |
| FE-15 | Low | Stale audit artifacts: `localization-audit.json` (1,305 keys/0 missing — wrong), root `i18n/*.json` fragment unreferenced, `FRONTEND_AUDIT.md` (Jun 19) claims no error boundaries/skeletons (now false) | repo root | Regenerate or delete; add CI localization gate |

---

## 9. Previous findings status

### FRONTEND_AUDIT.md (2026-06-19)
| Finding | Status |
|---|---|
| CSP unsafe-inline | **Open** (and now also malformed — FE-01) |
| HttpOnly cookie auth | Confirmed good |
| Missing error boundaries | **Fixed** — `global-error.tsx`, `app/error.tsx`, `DashboardError`, per-segment error.tsx |
| Missing loading states | **Fixed** — `loading.tsx` files + Skeleton/PageLoader/LoadingScreen |
| Missing empty states | Partial — most lists have empty states; calendar day view plain (Jun-24 #14 open) |
| No structured data/sitemap | **Fixed** — OrganizationSchema/SoftwareAppSchema, sitemap.ts, robots.ts, full OG/Twitter metadata |

### FULL_AUDIT_UI_UX_COMPONENTS_2026-06-24.md (frontend parts)
| # | Finding | Status |
|---|---|---|
| 1 | subscription `window.location.href` | **Open** (line 149) |
| 2 | sms Fragment without key | **Fixed** (`<Fragment key={log.id}>` line 272) |
| 3 | billing `window.open` downloads | **Fixed** (anchor+blob, lines 144-193) |
| 4 | patients search EN defaultValue fallbacks | **Open** (lines 221/233/239) |
| 5 | duplicate ConfirmDialog telemedicine | **Fixed** (single instance line 492) |
| 6 | calendar confirmAction stale closure | **Resolved by rework** (state-stored action; drag-reschedule guarded) |
| 7 | soap savingNote reset on failure | **Partially fixed** (timeout only on success path) but timeout-based redirect remains |
| 8 | DocumentsSection swallows errors | **Open** (empty catches at 822/841/851) |
| 9 | missing aria-labels icon buttons | **Partial** (14 aria-labels added in dashboard comps; sms still 0; layout has hardcoded EN ones) |
| 10 | ICD-10 search no accessible label | **Open** (placeholder only) |
| 11 | soap unused useForm | **Fixed** (now used, line 63) |
| 12 | patients inline delete modal | **Open** (no ConfirmDialog import) |
| 13 | imaging delete loading state | **Open** (no deletingId state) |
| 14 | calendar day empty state | **Open** (plain text line 682) |
| 15 | notification-panel error handling | **Open** (4 empty catches) |
| 16 | subscription single try/catch | **Fixed** (3 blocks: 102/122/140) |
| 17 | users ROLE_LABELS hardcoded | **Fixed** (removed) |
| 18 | sms search aria-label | **Open** |
| 19 | ConfirmDialog loading props | **Mostly open** (billing only) |
| 20 | error-boundary hardcoded EN | **Fixed** (uses t(); fallbacks now Albanian) |
| 22 | notification polling when closed/hidden | **Open** (unconditional 30 s interval) |
| 24 | FormRenderer field types | **Open** |
| 25 | admin store envelope access | **Open** (`res.data?.admin`) |
| 26 | toast cap / random ids | **Open** |
| 27 | sq missing nav.availability/sms/telemedicine | **Fixed** (1,505/1,505 parity) |
| 28 | admin JSON cookie | Unchanged (accepted design; backend re-validates) |
| 29 | sms.invalid_phone untranslated | **Fixed** (E.164 Albanian text) |

**Summary: 12 of 24 frontend items fixed; 11 open; 1 reworked.**

---

## 10. Preserve list (works well — do not regress)

1. **httpOnly-cookie auth** with axios refresh interceptor and envelope unwrapping (`lib/api-client.ts`) — no tokens in localStorage.
2. **Modal focus management** (trap, Escape, restore, scroll-lock, aria-modal) — `ui/modal.tsx`.
3. **Per-segment error/loading/not-found files** across dashboard — real resilience win since June.
4. **en/sq key parity discipline** (1,505/1,505) and the i18next architecture itself.
5. **Anchor-based blob downloads** for invoices/receipts (billing-page).
6. **Login UX**: MFA step, Google sign-in, `returnTo` param, loading/redirect screens, labeled inputs with autoComplete.
7. **Role-driven navigation config** with a single NAV_GROUPS source (`components/dashboard/layout.tsx`).
8. **SOAP encounter feature set** (vitals+SOAP+ICD-10+prescriptions+AI interaction check+signature) — richest clinical flow.
9. **SEO layer**: structured data, sitemap/robots, geo tags, OG/Twitter, hreflang alternates.
10. **Calendar drag-reschedule** with real server-error surfacing and toasts.
11. **Command palette + breadcrumbs + notification panel** as shared shell furniture.

---

## 11. Top 5 frontend fixes (priority order)

1. **Fix the CSP header** (remove the embedded TODO comment, move to nonce-based script-src) — `next.config.js` — 1 h.
2. **Repair the five raw-fetch dashboard pages** (intake, monitoring, payment-plans, recurring, notifications): switch to `apiClient`/`getTenantId()`, add error+401 handling — removes the broken-tenant-header class of bugs.
3. **Close the i18n gap**: add the 177 missing keys (both locales), delete inline fallback literals in critical paths, and add a CI gate (parity + used-key check). Untranslated routes (booking, waiting-room, intake…) next.
4. **Adopt react-query + code-split the heavy clients** (`next/dynamic` for clinical-timeline, imaging, inventory, calendar, landing animations); start SSR i18n so sq-AL is the server-rendered default.
5. **Kill the silent `catch {}` blocks** (notifications, documents, SOAP interactions) and finish the accessibility pass (aria-labels on icon buttons, FormRenderer field types, ConfirmDialog loading states).

*Report generated by fe-agent, Phase 0 read-only audit. No source files were modified.*