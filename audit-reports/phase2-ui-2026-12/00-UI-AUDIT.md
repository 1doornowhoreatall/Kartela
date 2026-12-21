# Kartela.al â€” Frontend UI / content audit (Phase 2)

**Date:** 21 December 2026, 19:55â€“21:25 CET Â· **Environment:** production (`https://kartela.al`)  
**Branch:** `deploy/phase1` Â· **Deployed commits:** `b3c219d` (landing redirect), `90ce662` (plans, landing/about/contact/legal, roles, admin), plus final header/PDF fixes deployed live (see Â§8).  
**Method:** source review + live Playwright runs as a visitor, platform admin, clinic owner, super-admin, and all seven staff/patient roles; 201 pre-fix screenshots + 252 post-fix screenshots; automated route sweep (206 route visits after deploy) + targeted API role matrix + browser dashboards + contact-form/signup end-to-end tests.  
**Scope of this pass:** frontend UI/content, plan catalogue, visitorâ†’signupâ†’contactâ†’admin funnel, role navigation/permissions exposed by the UI, admin pages. Backend-only security work already completed in Phase 1 is referenced where it affects the UI.  
**Not done:** full WCAG audit, load test, DPT/PokPay/AKSHI provider work, real legal review, real SMTP.

---

## 1. Verdict

**The UI is now honest, the plans match the product, and the role accounts work â€” but this is still an early-access product, not a polished commercial EMR.**

The previous landing page was the least trustworthy part of the product: it invented customer logos, three testimonials with named doctors, 50+ clinics, 10,000+ patients, 100,000+ prescriptions, 99.9% uptime, a 14-day free trial, "ISO 27001 & GDPR compliant", "PACS integration", "real-time Fiskalizimi", and a national-healthcare badge. The About page invented four team members, a clinician-founder story and the same fake numbers. The contact page listed a fake Tirana street address, two phone numbers, opening hours and an email address whose domain has **no MX record**; the contact form returned success while silently dropping the message (no SMTP, failed send swallowed). Structured data advertised a 4.8/5 rating from 127 reviews, the same fake address/phone and non-existent social profiles.

All of that has been removed or replaced. The landing now describes only what is actually live, explicitly lists what is not, publishes the real plan limits/prices, and states that Kartela does not hold ISO 27001 or claim full GDPR compliance. A new DB-backed contact inbox and an admin Messages page make the contact form real. Basic and Premium now exist in the database with features matching the marketing. Free signup works end-to-end.

**Still open before real clinical use:** enable SMTP and switch registration back to email verification; connect DPT/AKSHI (or keep invoices clearly non-fiscal); finish telemedicine/AI before advertising them; fix the remaining mixed-language patient chart, analytics page and PDF diacritics; add offsite encrypted backups, alerting, a DPA and legal review; and switch Cloudflare from Flexible to Full (strict).

---

## 2. Test accounts (permanent, created for this audit)

All are real accounts in the live system; credentials are in `C:\Users\fshah\.ssh\kartela_accounts.txt` (ACL-restricted). Do **not** reuse these passwords for real users; disable/delete the accounts before onboarding real clinics.

| Role / purpose | Email | Where to sign in |
|---|---|---|
| Platform admin (cross-tenant) | `admin@kartela.al` | `https://kartela.al/admin/login` |
| Clinic owner (PREMIUM tenant "Kartela.al Operations") | `owner@kartela.al` | `/login` |
| Tenant super-admin (PREMIUM tenant) | `superadmin@kartela.al` | `/login` |
| Doctor | `doctor@kartela.al` | `/login` |
| Nurse | `nurse@kartela.al` | `/login` |
| Receptionist | `reception@kartela.al` | `/login` |
| Accountant | `accountant@kartela.al` | `/login` |
| Laboratory staff | `lab@kartela.al` | `/login` |
| Patient (linked to "Test Patient One") | `patient@kartela.al` | `/login` |
| Free-plan owner (FREE tenant, paywall testing) | `free@kartela.al` | `/login` |

All non-owner roles share one password; the owner/admin passwords are separate (all in the file). **This is the only place the passwords should be copied from.** The previous temporary `*@audit.kartela.al` accounts were renamed to these addresses; `signup-test` and `ui-signup` test tenants were deleted.

Sample data deliberately left in the PREMIUM tenant for testing: 1 patient ("Test Patient One"), 1 SOAP note, 1 finalized prescription, 1 paid invoice, 1 lab order, 1 imaging order, 1 inventory item, 1 appointment, 1 blog post, 1 help article. Contact-message test rows were deleted (inbox starts empty).

---

## 3. What was fixed in this pass

### 3.1 Visitor / content

- **Landing page rewritten** (`frontend/src/app/page.tsx`, `frontend/public/locales/{en,sq}/common.json`). New structure: honest hero with an explicitly labelled "Product preview / illustrative â€” not live patient data" mock (no fake "Live" 1,247 patients), facts strip, "Available today" six features, **"What's live â€” and what isn't"** two-column disclosure, security controls with a "we do not claim ISO/GDPR certification" note, three plan cards from the real catalogue, six honest FAQs, CTA and footer. Removed framer-motion scroll effects and fake social proof. EN and SQ fully translated; no overflow at 390/768/1024/1366/1440/1534/1917 px.
- **Plans added**: migration `20261229000000_seed_basic_premium_plans` seeds `BASIC` (4,990 ALL/month; 5 users; 500 patients; 5,120 MB; billing+lab) and `PREMIUM` (12,990 ALL/month; 15; 5,000; 51,200 MB; +imaging). `FREE` aligned to 2 users / 50 patients / 500 MB + `emr/appointments/prescriptions` features. Legacy `PRO` set inactive and existing PRO tenant/subscription moved to PREMIUM (owner tenant is comp PREMIUM, amount 0). Public API now returns `FREE, BASIC, PREMIUM` only.
- **Pricing CTAs are honest**: Free â†’ `/register`; Basic/Premium â†’ `/contact?plan=basic|premium`. No "Start Free Trial", no fake "No credit card" beside paid plans, no dead checkout button.
- **About page rewritten** (`/about`): no fake 50+/10,000+/100,000+/99.9% stats, no invented team, no "founded by clinicians", no "full regulatory compliance"; states the real hosting location (Istanbul, YottaSrc), the real gaps (no ISO, no GDP certification, no offsite backups) and "what we do not claim".
- **Contact page rewritten** (`/contact`): fake address/phones/hours removed; form posts to a real DB-backed endpoint; explains the admin inbox, sets response expectations ("aim to reply within two business days"), warns not to send patient data, and explains paid plans are activated after a call. Prefills `?plan=basic|premium` and `?inquiry=sales|support|privacy`.
- **Contact backend + admin inbox**: new `contact_messages` table/migration, `ContactModule` (`POST /api/v1/contact`, validation, 5/hour IP limit), and `GET/PATCH /admin/contact-messages` (+`/read`, `/archive`) gated by `PlatformAdminGuard` + CSRF. New `/admin/messages` page with New/Read/Archived filters, opened-message view, **Mark read** on open, archive action and `mailto:` reply. **Bug found while testing:** an older `EmailModule` `ContactController` was also registered on `POST /contact`, silently swallowed SMTP failures and returned 200, so messages were lost. It was deleted; the new controller now handles the route.
- **Blog & Help public pages fixed**: `/blog` crashed with `posts.find is not a function` and `/help` with `articles.reduce is not a function` because the API envelopes were not unwrapped and Help's grouped object was treated as an array. Both list pages, both detail pages (double `data.data` envelope) and the admin list pages (`q.map` / `p.map` crashes) now unwrap correctly. Published one truthful blog post ("Kartela is in early access: what works today") and one help article ("Your first clinic setup") so the pages are no longer empty.
- **Structured data/SEO corrected** (`structured-data.tsx`, `layout.tsx`, `sitemap.ts`, `robots.ts`): removed fake 4.8/127 aggregate rating, fake address/phone/email/social handles, "full Fiskalizimi and GDPR compliance", "4,990 PRO includes everything", 14-day trial, and the non-existent `/en` alternate. Metadata title/description/OG/Twitter now describe the real product; geo tags reduced to country `AL`; sitemap no longer includes the dead `/en` or token-only `/booking`; `/admin/` disallowed.
- **Legal pages rewritten** (`/terms`, `/privacy`, `/gdpr`): honest early-access drafts; clinic = controller, Kartela = processor; no DPO/DPA claimed; no ISO/full-GDPR claim; factual security list including the Cloudflare Flexible caveat; real retention (14-day local backups, 365-day audit); subprocessors YottaSrc/Cloudflare/Let's Encrypt; contact channel = contact form; explicit "not legal advice â€” have a lawyer review" banner.
- **404 page** is now bilingual (`Faqja â€¦ / The page â€¦`), and `/help` article count reads "1 article" not "1 articles".

### 3.2 Signup / auth UX

- **Signup was a dead end**: without SMTP the register page still said "We sent a verification link" and, worse, `register.payment_success` = "Payment successful! Your clinic is now active." on the verify step; password hint said 8 chars / `Aa1!` while the validator requires 12 + upper/lowercase/number/symbol. Fixed:
  - new `EMAIL_VERIFICATION_REQUIRED` config (default true; deployed `false` while SMTP is a placeholder). With `false`, registration auto-verifies the tenant, skips mail, returns `email_verification_required:false` and the UI goes straight to `/dashboard`.
  - register page now shows honest "we couldn't send email" text + contact link when delivery fails, correct password hint, correct plan copy ("Start with the free plan", no plan toggle when only Free is available), no payment-success lie, and a note that paid plans are activated after a call.
  - **Verified in a browser:** `ui-signup@audit.kartela.al` filled the public form and landed on `/dashboard`; the test tenant was then deleted. API `signup-test@audit.kartela.al` also returned `verification_required=false`, `delivery=skipped`, login 200.
- **Landing redirect bug** (separate commit `b3c219d`): anonymous visitors were bounced to `/login` because `hydrate()` â†’ `/auth/me` 401 triggered the global interceptor redirect. Redirect now applies only to `/dashboard*`.
- **Rate-limit / logout bug**: general limiter was 200 requests/15 min keyed to the **Cloudflare edge IP**, shared by every visitor in a colo; normal owner browsing (`/auth/me` etc.) hit 429, `hydrate()` treated 429 as logged out and redirected to `/login`. Fixed: `CF-Connecting-IP` is mirrored into `X-Forwarded-For` (origin is Cloudflare-only, so not spoofable), default general limit 1,000 (deployed 2,000), auth/login remains 15/15 min, registration 5/h, contact 5/h. Re-ran the sweep with no 429s.
- **`/auth/me` omitted first/last name**, so the dashboard greeted everyone as "Welcome, Team member". JwtStrategy now selects `first_name`, `last_name`, `phone`; greeting reads "Welcome, Kartela Owner".
- **Missing nav translations** (`nav.waiting_room`, `nav.recurring`, `nav.intake`, `nav.payment_plans`, `nav.analytics`, `nav.notification_prefs`, `nav.patient_portal`, `nav.monitoring`) rendered raw keys; added EN/SQ.
- **Header layout**: at 768â€“1023 px the landing nav disappeared but the hamburger was `md:hidden` and desktop controls were `md:flex`, leaving no menu; admin nav wrapped onto two lines at 1440 and overflowed at 1024. Landing now uses one `lg` breakpoint (hamburger + full mobile menu at 768; verified), desktop controls grouped as language switch â”‚ Sign in â”‚ CTA. Admin nav is compact, single-line, non-wrapping, fits exactly at 1440 (`navScroll = navClient = 1007`), and scrolls at narrower widths; admin's own name is hidden below 2xl.

### 3.3 Roles / navigation / permissions

- **`SUPER_ADMIN` was half-wired**: the dashboard nav gave it every staff screen, but 30+ controllers rejected it. `RolesGuard` now treats tenant `SUPER_ADMIN` as a tenant-wide wildcard (still scoped by RLS); verified on patients, users, labs, imaging, reports, notifications, subscription, tenant.
- **Nav â†” API mismatches fixed:**
  - Doctor no longer sees Billing/Reports in the sidebar (both returned 403); doctor keeps patients/appointments/clinical pages; quick action "Telemedicine" replaced with "Pending labs".
  - Accountant now has notifications, subscription, subscription usage, and patient documents (all returned 403 while visible in nav or patient chart).
  - Lab staff now has patients, users (doctor picker), notifications; lab list/detail loads without `/patients` 403.
  - Patient no longer calls `/users` from Calendar/Labs (which returned 403 with visible "Forbidden" on Calendar); add/delete buttons hidden on Labs; patient only sees own data.
  - Reception settings integrations call is skipped/handled; reception is not shown Labs.
  - **Telemedicine removed from the sidebar** and not offered in any plan; direct URL now returns the truthful message "â€¦not available yet. It is not included in any current plan." rather than "Please upgrade". AI is likewise not offered.
- **Verified API role matrix after fixes** (login 200 for all):
  - doctor: patients/appointments/notifications 200; billing/reports 403 (nav hidden);
  - nurse: patients/labs/notifications 200;
  - reception: patients/billing/notifications 200;
  - accountant: patients/billing/subscription/usage/notifications/documents 200;
  - lab: patients/users/labs/imaging/notifications 200;
  - patient: patients/appointments/prescriptions/labs/invoices/notifications 200;
  - superadmin: all of the above + users/reports/tenant 200;
  - free owner: patients/subscription/notifications 200; billing/labs/imaging 403 (paywall);
  - owner: all 200.
  - Browser dashboards for all 9 accounts render with no raw `nav.*` keys, no "Team member", no "Forbidden".

### 3.4 Admin UI

- **Overview** no longer hardcodes "Backend: healthy" and "Health Check: healthy" while only probing the DB; it now reports only API + Database, and shows "Unknown / Status unavailable" instead of green checks if stats fail to load. Note: "All Systems Operational" still means "API and DB only" â€” Redis/cron/disk are not part of that badge (open, low).
- **Blog/Help admin lists** no longer crash on `{data,meta}`; verified both pages show the created content.
- **Admin blog/help mutations now require CSRF** (`CsrfGuard` added to `BlogAdminController` and `HelpAdminController`). The admin client fetches `/admin/csrf-token` before mutations and sends `X-CSRF-TOKEN`; create/publish worked.
- **Messages** inbox added (see 3.1).
- Admin plan table shows FREE/BASIC/PREMIUM active and legacy PRO inactive; verified.

### 3.5 Honesty in operational screens

- **Billing page**: subtitle "real-time Albanian Fiskalizimi integration" â†’ "Invoices, payments and PDF receipts. DPT fiscalization is not connected yet."; button "FISCALIZE & PRINT INVOICE" â†’ "RECORD PAYMENT & PRINT INVOICE"; success panel "FISCALIZIMI STATE: SUCCESSFUL / Invoice declared successfully to DPT" â†’ "PAYMENT RECORDED / Saved locally as paid. This is not a fiscal invoice."; fake NSLF/NIVF/DPT verification URL block replaced by one "Internal reference" + warning; registry "NSLF: â€¦" â†’ "Internal reference: â€¦"; amber banner explains stub mode. The invoice PDF and thermal receipt now detect `FISCALIZATION_PROVIDER=stub` and print "INTERNAL REFERENCE â€” NOT A FISCAL INVOICE / NOT A FISCAL RECEIPT" with a not-valid-for-tax note and no QR/NSLF/NIVF (verified by extracting text from a live PDF). **The stub still creates a real `PAID` invoice with an internal UUID in `fiscal_code`; it just no longer presents it as a fiscal code.** Real DPT integration remains open.
- **Imaging page**: "Imaging / PACS â€” Manage imaging orders and PACS studies" â†’ "Imaging â€” Manage imaging orders and manually record study references (PACS is not integrated)"; completion modal description says the PACS fields are manual notes. **PACS itself is still not integrated.**
- **Patients list**: no longer shows a default "FSDKSH" insurance badge for every patient; shows "No insurance recorded" when the field is empty. "1 patients" now "1 patient". Lab order "Dr. {owner}" now plain `{first} {last}` (owner is not a doctor). Lab status pills changed from dark-on-dark (invisible "ORDERED") to light tinted badges.
- **Subscription page**: removed dead self-serve "Subscribe"/"Pay Now" PokPay flow (no credentials; would fail) â†’ plan actions link to the contact form with `?plan=`; amber note explains manual activation; removed false "-20%" (actual yearly price is 10Ã— monthly = 2 months free); added plan features for EMR/appointments/prescriptions on all cards; owner shows PREMIUM.

### 3.6 Earlier Phase-1 fixes that this UI pass relies on (already deployed before this audit)

Prescription trigger RETURN OLDâ†’NEW fix (finalize now persists FINALIZED), PATIENT fail-closed at login/JWT + ownership patches, refund Decimal coercion, admin login/CSRF restore, query-DTO 400 fixes, FREE/PRO seeding, Caddy Let's Encrypt + Flexible compatibility, Node 22 images, backup restore drill. Prescription finalize was re-verified live: `DRAFT â†’ FINALIZED` with signature/timestamp persisted in PostgreSQL.

---

## 4. Findings register

Severity: **C** critical (data loss/security/false safety claim), **H** high (broken core journey, material lie), **M** medium (role/UX/accuracy), **L** low/minor. Status refers to this pass; "Open" items are listed in Â§6.

| ID | Area | Severity | Finding | Status |
|---|---|---|---|---|
| V-01 | Landing | C | Fake client logos, named doctors/testimonials, 50+ clinics, 10,000+ patients, 100,000+ prescriptions, 99.9% uptime, 14-day trial, GDPR, national-platform claim | **Fixed** |
| V-02 | Landing/About | C | "Fiskalizimi ready", "AI Assist", "Telemedicine", "PACS integration", "full regulatory compliance", "ISO 27001 & GDPR Compliant", fake 4-member team and founder story | **Fixed** |
| V-03 | Contact | C | Fake street address, two phone numbers, hours, `support@kartela.al`/`info@kartela.al`/`privacy@kartela.al` with **no MX**; form returned success while dropping the message in a swallowed SMTP failure | **Fixed** (new DB inbox; no email sending) |
| V-04 | Blog/Help | H | `/blog` and `/help` threw client-side TypeErrors; admin list pages crashed; detail pages double-unwrapped | **Fixed**; one real post + one real help article published |
| V-05 | SEO | H | Structured data: fake aggregateRating 4.8/127, fake address/phone/social, "full Fiskalizimi/GDPR", PRO "all features" | **Fixed** |
| V-06 | SEO | M | `/en` alternate and sitemap entries 404; `/booking` in sitemap without token | **Fixed** |
| V-07 | Legal | C | Terms/Privacy/GDPR claimed full compliance, DPO, E2E encryption, encryption at rest, routine security assessments, all rights supported; no DPO/DPA exist | **Rewritten** as honest early-access drafts; legal review still open |
| V-08 | Header | H | Landing 768â€“1023 px had no visible menu; admin nav wrapped to 2 lines at 1440 and overflowed at 1024 | **Fixed**; verified single-line/fit and mobile menu |
| A-01 | Signup | H | Verify step claimed email sent and "Payment successful! Your clinic is now active" when no mail/payment happened; account could not log in | **Fixed** (auto-verify when `EMAIL_VERIFICATION_REQUIRED=false`; honest failed-delivery UI) |
| A-02 | Signup | M | Password hint "Minimum 8 characters, Aa1!" vs actual 12+complexity validator | **Fixed** |
| A-03 | Signup | L | Interval/plan toggle shown with only one free plan; hardcoded "Select plan"/"1 users"; `payment_success` string | **Fixed** |
| A-04 | Dashboard | M | Raw `nav.*` keys rendered in sidebar | **Fixed** EN/SQ |
| A-05 | Dashboard | M | `/auth/me` omitted names â†’ "Welcome, Team member" for every account | **Fixed** |
| A-06 | Cross-cutting | C | 200/15min limiter keyed to shared Cloudflare edge IP + `/auth/me` 429 treated as logout; audit hit 429 after ~75 pages and every later role was logged out | **Fixed** (real client IP, 1000 default / 2000 deployed; no 429 in re-run) |
| R-01 | Roles | H | Nav offered pages that returned 403: doctor billing/reports; accountant notifications/subscription/documents; lab patients/users/notifications; patient users (calendar/labs); superadmin almost everything; nurse settings | **Fixed** (API roles + nav + skip patient `/users`; superadmin wildcard) |
| R-02 | Telemedicine | H | Nav visible to owner/doctor/nurse, but 403 said "upgrade" even though no plan offers it | **Fixed**: hidden from nav; guard says "not available yet, not included in any current plan" |
| R-03 | Billing | C | "Real-time Fiskalizimi", "FISCALIZE", fake NSLF/NIVF/DPT link, PDF/thermal presented stub UUID as fiscal code | **Fixed UI + PDFs**; DPT integration open |
| R-04 | Imaging | M | "Imaging / PACS â€” Manage PACS studies" though PACS not integrated | **Fixed copy**; PACS open |
| R-05 | Patients | M | Default insurance badge "FSDKSH" for patients with no insurance; "1 patients" | **Fixed** |
| R-06 | Labs | L | Dark-on-dark ORDERED status; "Dr. Kartela Owner" for non-doctor; patient saw New/Delete actions that 403 | **Fixed** |
| R-07 | Subscription | H | Self-serve trial + PokPay checkout would fail (no creds); free-plan switch and "Pay Now" dead ends; "-20%" false | **Fixed** (contact-only; 2 months free) |
| R-08 | Patient chart | H | Patient detail page is hardcoded Albanian (`Vizita`, `Historiku`, `Parametrat VitalÃ«`, `41 vjet`, `Ruaj VitalÃ«t`) while the shell is English (screenshot) | **Open** |
| R-09 | Analytics | H | Mixed English/Albanian labels; "Te dhÃ«na nÃ« dispozicion sÃ« shpejti" placeholders for revenue/provider performance; 100% abandonment / 0% no-show on one patient looks wrong | **Open** |
| R-10 | Reports | L | "Dr. Dr. Arta Berisha"; non-doctor owner listed under "Doctor workload" | **Open** |
| R-11 | Subscription/plan gating | M | Free owner still sees Billing/Labs/Imaging in sidebar; clicking gives 403 error page instead of an upgrade prompt | **Open** |
| R-12 | Settings | L | `/integrations/status` 403 for every non-owner role (silently caught); patient also sees the section | **Open** |
| R-13 | PDF | M | Albanian diacritics render as replacement chars (`Nï¿½ntotali`, `ï¿½` for em dash) with the built-in Helvetica font | **Open** |
| R-14 | Admin | M | Overview "All Systems Operational" only covers API+DB; Redis/cron not checked; "Backend"/"Health Check" fake items removed | **Fixed** partially; wording open |
| R-15 | Admin | H | `/admin/blog` and `/admin/help` crashed on list data; blog/help mutations lacked CSRF | **Fixed** |
| R-16 | Booking | L | `/booking` shows "Rezervim Online â€” Link i pasaktÃ«" without token; removed from sitemap; not linked from landing | **Open/by design** |
| R-17 | i18n | M | About/Contact/Blog/Help/Booking are English-only; legal pages and landing are EN/SQ; patient chart/analytics mixed | **Open** (documented) |
| S-01 | Transport | C | Cloudflare zone is still **Flexible**: browserâ†”Cloudflare is HTTPS, Cloudflareâ†”origin is HTTP | **Open ops**; switch to Full (strict); origin has valid Let's Encrypt certs |
| S-02 | Email | H | No SMTP; signup auto-verified; password reset/contact notifications do not send mail | **Open ops**; set SMTP + `EMAIL_VERIFICATION_REQUIRED=true` |
| S-03 | Backups/alerting | H | Daily local backups + tested restore; no offsite encrypted copy; `ALERT_WEBHOOK` empty (logs only) | **Open ops** |
| S-04 | Legal/DPA | H | No signed DPA, no DPO, legal pages are drafts; no independent review | **Open** |
| S-05 | Security headers | L | Frontend CSP `connect-src` still includes `http://localhost:4000` in production | **Open** |
| S-06 | Test data | M | Sample patient/clinical rows + 10 test logins (9 tenant users + platform admin) remain in production by request | **Open** (cleanup before real onboarding) |

---

## 5. What was untrue â€” before â†’ after

| Old text / behaviour | Reality | Now |
|---|---|---|
| "Albania's National Healthcare EMR Platform" | Not a national system; early-access startup | "Clinic software for Albania" |
| "Trusted by leading healthcare providers" + 6 invented clinic logos | No customers | Removed |
| 3 named doctor testimonials + "40% faster intake / 15 hours saved / 100% fiscal compliance" | Invented | Removed; no social proof until real |
| 50+ clinics Â· 10,000+ patients Â· 100,000+ prescriptions Â· 99.9% uptime | Invented | Removed; "Available now / Not live yet" lists |
| "Free 14-day trial" / "Start Free Trial" | No trial; free plan has no time limit | "Free plan available Â· No card required"; FAQ answers "No, not a trial" |
| "GDPR compliant" / "ISO 27001 & GDPR Compliant" | No certification, no DPO/DPA | "We do not claim ISO 27001 certification or full GDPR compliance" |
| "Fiskalizimi Ready / full tax compliance" / "real-time Fiskalizimi" | DPT is stub; invoices are not fiscal | "DPT fiscalization is not connected"; billing banner + PDF disclaimer |
| "AI Assist", "Telemedicine", "PACS integration", "SMS" | Disabled / not integrated | "Not live yet"; no plan includes them; nav hidden |
| "Cryptographically signed prescriptions compliant with Albanian regulations" | Local hash/signature, not qualified e-signature | "Locally signed prescriptions; finalized records locked" |
| Fake office/phone/email/hours; support email with no MX | No office/phone/support mailbox | Contact form â†’ DB inbox; "no phone line yet"; no patient data |
| AggregateRating 4.8 / 127 | No reviews | Removed |
| Fake team + founder story + fake mission stats | No public team | Removed; "why we're building" + real hosting/compliance position |
| Register: "We sent a verification link" + "Payment successful! Your clinic is now active" | No mail, no payment, account locked | Auto-verified when SMTP off; honest failure text; no payment claim |
| Subscription: PokPay "Pay Now" / "Subscribe" / "-20%" | No PokPay creds; yearly is 2 months free | Contact-only activation; "2 months free" |

---

## 6. What is still open (prioritised)

### P0 â€” before any real patient data
1. **Cloudflare SSL mode â†’ Full (strict).** The zone is Flexible; the origin has valid Let's Encrypt certs. One click in Cloudflare; no server change. Until then credentials/PHI travel HTTP between Cloudflare and the VPS. Privacy page currently discloses this.
2. **SMTP** (transactional provider/mailbox + SPF/DKIM) and set `EMAIL_VERIFICATION_REQUIRED=true`; verify registration, resend, password reset. Until then signup is auto-verified and resets cannot complete.
3. **Invoices are not fiscal.** Connect DPT + AKSHI or keep the "not a fiscal invoice" state out of real billing use. The PDF/UI now says so.
4. **Offsite encrypted backups + alerting.** Local backup/restore drill passes; no offsite copy, no alert webhook. A disk loss currently loses the clinic.
5. **DPA/DPO/legal review.** Current legal pages are honest drafts, not counsel-reviewed; no signed DPA/DPO.
6. **Access controls around test data.** Change all test-account passwords before real use; ideally delete the free/role accounts and sample patient after evaluation.

### P1 â€” visible quality gaps
7. **Patient chart i18n** (`R-08`): translate the hardcoded Albanian labels/strings to the active language (or make the whole chart SQ-only with an explicit language notice). This is the most visible UI inconsistency left.
8. **Analytics page** (`R-09`): unify language, remove "coming soon" placeholders or label them as roadmap, and recompute/validate abandonment/no-show/retention; a 100% abandonment rate on a single completed visit is not credible.
9. **Free-plan gating UX** (`R-11`): hide gated sidebar items for FREE tenants or render a clear "included in Basic/Premium â€” talk to us" screen instead of the raw 403.
10. **PDF diacritics** (`R-13`): embed a Unicode font (e.g. DejaVu Sans) or use ASCII-safe copies; `Nï¿½ntotali` looks broken on a legal-ish document.
11. **Admin overview wording** (`R-14`): say "API & database operational" (or add Redis/cron checks) instead of "All Systems Operational".
12. **Settings/integrations** (`R-12`): hide the integrations status card for non-owners or allow read-only status safely.
13. **Reports** (`R-10`): suppress `Dr.` when the name already starts with it; list only users with DOCTOR role in Doctor Workload.
14. **CSP** (`S-05`): only include `http://localhost:4000` in dev; production `connect-src` should be `'self'` + `https://api.kartela.al`.

### P2 â€” roadmap
15. Telemedicine/AI: do not re-enable in plans until provider/DPA/clinical-safety work is complete; the guard and nav already hide them.
16. Booking link UX: better token-missing explanation (current message is honest but sparse); not linked from landing.
17. Full i18n of About/Contact/Blog/Help/Booking (SQ versions or an explicit "English only" note).
18. Admin audit/subscription mutation flows were not exhaustively tested (plan create/delete and content create/publish were).

---

## 7. Screenshots and evidence

All under `audit-reports/phase2-ui-2026-12/`:

- `screenshots-before/` â€” 201 pre-fix screenshots (old landing, fake about stats, fake contact, old admin crash/login, role 403s, old billing/imaging/analytics/subscription).
- `screenshots/` â€” 252 post-fix screenshots:
  - `final-landing-en-desktop.jpg`, `final-landing-sq-desktop.jpg`, `final-landing-en-mobile.jpg`, `final-landing-sq-mobile.jpg` (full page)
  - `final-landing-header-1534.jpg`, `final-landing-menu-768.jpg`
  - `final-admin-overview.jpg`, `final-admin-blog.jpg`, `final-admin-help.jpg`, `final-admin-messages.jpg`
  - `final-contact-success.jpg`, `visitor--contact.jpg`
  - `after-role-owner.jpg`, `after-role-superadmin.jpg`, `after-role-doctor.jpg`, `after-role-nurse.jpg`, `after-role-reception.jpg`, `after-role-accountant.jpg`, `after-role-lab.jpg`, `after-role-patient.jpg`, `after-role-freeowner.jpg`
  - `after-blog-detail.jpg`, `after-public-help.jpg`, `after-admin-overview2.jpg`
  - `owner--dashboard-patients-c89â€¦jpg` (mixed-language chart), `owner--dashboard-analytics.jpg` (mixed/placeholder), `owner--dashboard-billing.jpg` (post-fix labels), `owner--dashboard-subscription.jpg` (pre-fix Pro/-20%), `after-admin-messages.jpg` (test rows, now deleted)
  - `user-header-crop.png` â€” crop of the user's header report
- `evidence/sweep.jsonl`, `sweep-summary.json`, `sweep-run.log` â€” post-deploy route sweep (visitor + owner + doctor + nurse + reception + accountant + lab + patient + superadmin + freeowner + admin).
- `evidence/sweep-before.*` â€” pre-fix sweep (shows the 429 cascade).
- Reports: this file, `02-DEPLOYMENT-STATUS.md`, `01-VPS-AUDIT.md`.

Notable evidence:
- Pre-fix landing: `screenshots-before/visitor--home.jpg` (fake dashboard "Live", 1,247 patients, 99.9% uptime, "Fiskalizimi compliance", fake trust bar).
- Pre-fix about: `screenshots-before/visitor--about.jpg` (50+/10,000+/100,000+/99.9%).
- Post-fix landing: `final-landing-en-desktop.jpg`.
- Pre-fix contact: `screenshots-before/visitor--contact.jpg` (fake address/phones).
- Post-fix contact: `visitor--contact.jpg`.
- Admin header before/after: `screenshots/admin--admin.jpg` (first post-deploy capture; nav items wrapped onto two lines at 1440) vs `final-admin-overview.jpg` (all 9 items share `y = 10`; measured `navScroll = navClient = 1007`, no page overflow).
- Patient chart mixed language: `owner--dashboard-patients-c89c92c6-382c-4385-9006-a88f61a4a08b.jpg`.
- Analytics mixed/placeholder: `owner--dashboard-analytics.jpg`.
- Old billing claims: `owner--dashboard-billing.jpg` in `screenshots-before` / first post-deploy screenshot; new: `after` billing screenshot with banner.
- Role 403s: `evidence/sweep-before.log` and `evidence/sweep-run.log`.

---

## 8. Verification log (final state)

- Builds: backend `npm run build` clean; frontend `npm run build` clean; backend unit tests **68 suites / 1,004 tests pass** (after final role changes + spec updates).
- Live: `https://kartela.al/` 200, `/login` 200, `/contact` 200, `/api/v1/health/ready` 200 (database+redis), `/admin/*` 200; containers healthy.
- Plans: `public-plans` = `FREE:0, BASIC:4990, PREMIUM:12990`; DB `plans=FREE:0:true, BASIC:4990:true, PREMIUM:12990:true, PRO:4990:false`; owner tenant = PREMIUM / subscription PREMIUM amount 0.
- DB: 28 migrations; `contact_messages` exists; 2 tenants; 9 users; 1 patient; 1 blog post; 1 help article; contact messages 0 after test cleanup.
- Contact: invalid payload â†’ 400; 3 valid submissions â†’ 201, visible in admin inbox with counts `NEW:3`; mark-read 200; UI contact submit â†’ "Message received", admin inbox sees `ui-test@example.al`; all test messages deleted after.
- Signup: API + browser signup with FREE plan â†’ auto-verified, `/dashboard`; verification email skipped; both test tenants deleted.
- Roles: matrix above (all 200/403 as expected); 9 browser dashboards render cleanly.
- Header: 1534/1366/1024 desktop nav + CTA fit no overflow; 768 hamburger opens full menu (Product, Security, Pricing, FAQ, Contact, Sign in, Create account); admin nav 9 items single line, scroll 1007 = client 1007 at 1440.
- PDF: live invoice PDF text contains `INTERNAL REFERENCE â€” NOT A FISCAL INVOICE`, `DPT fiscalization is not connected`, no NSLF/NIVF/verification URL (pypdf extraction).
- Landing: EN/SQ desktop + mobile full-page screenshots; no horizontal overflow at 390/768/1024/1366/1440/1534/1917; no fake logo/99.9%/Start Free Trial strings; no client errors.
- Blog/Help: `/blog` shows the post; `/help` shows "Getting started (1 article)"; both detail pages render content; admin list pages show both.
- Not verified: admin subscription edit, tenant delete/archive, user edit flows; real PokPay/DPT; real SMTP; real mobile device; screen-reader/WCAG; long-term backup retention/offsite.

---

## 9. Honest launch recommendation

- **Usable today as a free early-access pilot** with a small number of clinics, staff accounts, and no real billing/fiscalization â€” **after** switching Cloudflare to Full (strict), changing/removing the test accounts, and having a lawyer review the legal drafts. The free plan, signup, patient records, appointments, prescriptions, lab/imaging order workflows, admin and role separation work.
- **Not ready for paid clinical production** until SMTP, DPT/AKSHI (or a clear non-fiscal invoicing policy), offsite encrypted backups, alerting, DPA/DPO and the P1 UI fixes are done. Do not market it as compliant or fiscal until those exist.
- **Landing page claim now safe to publish:** every statement on it is either implemented (Verified in Â§8) or clearly labelled "Not live yet". Keep it that way: update the page when telemedicine/AI/DPT actually ship, not before.
- The test accounts are deliberately simple so you can try every role. Treat them as disposable; disable them before real clinics onboard.
