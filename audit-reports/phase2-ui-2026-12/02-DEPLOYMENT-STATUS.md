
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
