# Kartela.al — Phase 0 Consolidated Plan

**Date:** 2026-12-21 · **Repo:** francesko004/Kartela @ main (fbaee22) · **Status:** Phase 0 complete; remediation cycle 1 in progress

Source reports (this directory):

| # | Report | Author |
|---|--------|--------|
| 01 | 01-architecture-backend.md | arch-agent |
| 02 | 02-database.md | db-agent |
| 03 | 03-security.md | lead (delegated agents failed; authored from verified evidence) |
| 04 | 04-frontend-ux.md | fe-agent |
| 05 | 05-api-completeness.md | api-agent |
| 06 | 06-operations.md | ops-agent |

---

## 1. Current-State Summary (12-area audit)

| Area | Verdict | One-liner |
|------|---------|-----------|
| 1. Architecture | GOOD foundation, enforcement gaps | NestJS 11 monolith, 37 modules, clean layering, provider abstraction; RLS/bypass inconsistencies |
| 2. Existing functionality | ~60-70% of spec | 231 endpoints; auth/patients/EMR/appointments/billing/prescriptions/lab/queue/recall/intake/subscriptions (PokPay) real; telemedicine+imaging metadata-only; FHIR absent |
| 3. Database & migrations | WAS BROKEN, now reproducible | 12 of 47 models had no CREATE TABLE; recall migration could never apply (UUID vs TEXT); 3 competing schema truths. Fixed: 11-migration chain applies clean on fresh PG16; zero residual drift |
| 4. Auth & authorization | STRONG app layer, one lockout | bcrypt12+lockout+TOTP MFA+refresh rotation; guard-chain lockout of platform-admin API found and fixed with regression tests |
| 5. Tenant isolation | Design GOOD, enforcement WAS NONE | App-level filters only; RLS migration now prepared+tested (12/12 live assertions); gated production rollout defined |
| 6. UI/UX | COMPLETE routes, polish debt | ~70 routes all implemented; i18n ~88% key coverage; 5 pages with broken tenant-header fetch; malformed CSP; client-only rendering |
| 7. API completeness | ~60% weighted | Strong foundations (versioning, envelope, validation, rate limits); clinical lifecycle (SOAP sign/amend) missing; allergy CRUD/med catalog/lab workflow absent |
| 8. Security | HIGH risk, improving | 4 criticals found; 3 fixed this cycle (reset-passwords.js deleted, cron secret hardened, guard lockout fixed); RLS ready-but-gated; credential rotation pending production access |
| 9. Performance | Acceptable for v1 | Per-request DB transaction is heavy at scale; no query-level perf testing done; 120/215 FE files client-side, no code splitting |
| 10. Clinical workflows | Biggest product gap | No SOAP draft→sign→finalize, no amendments, diagnoses history destroyed on edit; prescriptions DO have lifecycle (the pattern to copy) |
| 11. Deployment/ops | PARTIALLY READY | Container hygiene good; deploy path divergent (CI vs deploy.sh); DR unproven; crons broken/unscheduled; deploy.sh .env generation fixed this cycle |
| 12. Preserve | — | httpOnly-cookie auth, TOTP MFA, audit interceptor w/ PHI redaction, provider abstraction (fiscalization/SMS/signature), SOAP feature set, en/sq key parity (1,505 keys), Modal a11y, PokPay integration, DPT fiscalization guards |

### Test/build status at end of this cycle

- Backend: **builds clean; 495/495 tests pass** (45 suites incl. new guard-chain spec; was 66 failing at audit start).
- Frontend: **builds clean** (Next.js 16.2.9 production build).
- Migrations: **fresh-DB reproducible** (11 migrations, zero schema drift vs prisma/schema.prisma).
- RLS: **12/12 live isolation assertions pass** on PostgreSQL 16 as non-superuser role.

---

## 2. Risk Register

| ID | Risk | Sev | Likelihood | Status |
|----|------|-----|------------|--------|
| R1 | Cross-tenant data exposure via app-level filter bug (no DB enforcement in prod yet) | CRITICAL | Medium | Mitigation prepared: RLS migration+role+tests ready; gated rollout §5 of 03-security.md |
| R2 | Production credentials compromised (demo Password123! accounts; Redis pw in git history; repo is PUBLIC) | CRITICAL | High | OPEN — rotation requires production access; repo visibility decision needed |
| R3 | Signed medical records silently altered (no DB immutability; SOAP has no signing at all) | CRITICAL | High (clinical/legal) | Partial: audit_logs now DB-append-only; SOAP lifecycle + prescription freeze = P0 feature work |
| R4 | Data loss (backups local-only, unencrypted, restore unproven) | HIGH | Medium | OPEN — ops OPS-C2; needs offsite encrypted backups + restore drill |
| R5 | Fresh deploy broken (was: deploy.sh .env missing required secrets; UID mismatch 1000 vs 1001) | HIGH | High on fresh installs | Partial: .env generation fixed; UID mismatch + Caddy/domain scheme OPEN |
| R6 | Guard-chain regressions recur silently (unit tests bypass guards) | HIGH | Medium | Mitigated: guard-chain spec added; e2e guard tests still needed |
| R7 | Background jobs silently no-op under RLS (raw SQL without tenant/bypass context) | HIGH | Certain if RLS activated unprepared | Documented in rollout gate §5; wrap before activation |
| R8 | Public booking portal abuse (unauthenticated cancel by ID, tenant probing) | MEDIUM | Medium | Partially mitigated by RLS scoping; ownership token = P1 |
| R9 | i18n erosion (177 missing keys; 42% fallback-masked) undermines Albanian-first promise | MEDIUM | High over time | OPEN — i18n CI gate proposed |
| R10 | Schema drift re-emerges (database/schema.sql vs prisma still divergent) | MEDIUM | High | database/ tree should be retired after production converges on prisma migrations |
| R11 | Telemedicine/imaging presented as functional but are metadata-only | MEDIUM | — | Product honesty: label as planned in UI/docs |
| R12 | Subscription lockout of legally-required records on payment failure | MEDIUM | Low | Policy gap — define continuity rules before billing enforcement |

---

## 3. Prioritized Implementation Roadmap

### Cycle 1 — DONE THIS SESSION (safe, verified)

- [x] Fix migration chain: recall migration UUID→TEXT; SmsLog @db.Uuid removed; baseline migration for 12 missing tables; fresh-DB reproducibility verified.
- [x] Tenant-scoping refactor: booking (runWithTenant), queue/reports-export (prisma.client), admin (runWithoutRls, annotated).
- [x] RLS enforcement migration + app role + 12-assertion test suite + CI job.
- [x] Guard-chain lockout fix + regression tests.
- [x] reset-passwords.js deleted; cron secret fail-closed + timing-safe; audit-retention endpoint fixed.
- [x] CI: tests now gating (continue-on-error removed); RLS job added; deploy job gets pre-deploy backup + migrate deploy.
- [x] deploy.sh .env generation: ADMIN_JWT_SECRET, CRON_SECRET, literal SMTP values.
- [x] Test suite green: 495/495; backend+frontend build clean.

### Cycle 2 — P0 (next; requires production access or staging)

1. **Credential hygiene:** rotate Redis password; remove/rotate seeded demo accounts in prod; delete credential echo from deploy.sh; decide repo visibility (recommend: make PRIVATE — public repo exposes healthcare code + history).
2. **RLS production rollout** per 03-security.md §5: wrap background jobs (billing offline invoices, recall sweep, monitoring), create kartela_app role, staged apply, verify.
3. **SOAP note lifecycle:** DRAFT→SIGNED state, signed_by/signed_at, post-sign immutability (DB trigger), amendment sub-resource, diagnosis history preservation (mirror prescription pattern).
4. **Freeze FINALIZED prescriptions** at DB level (trigger); archive-before-purge for audit retention.
5. **E2E guard-chain tests** (admin login → tenant CRUD; intake submit) so guard wiring can't silently regress.

### Cycle 3 — P1 (clinical completeness)

1. Allergy CRUD API (model exists, powers safety checks, no endpoints).
2. Medication catalog + medication request workflow.
3. Lab workflow: test catalog, specimens, barcodes, reference ranges, validation/approval before result release.
4. Audit coverage: @Auditable() metadata for consent/queue/telemedicine/inventory; fail-visible AuditService.log.
5. Booking portal: cancellation ownership token; tenant validation; DOB collection.
6. CSP repair (nonce-based) + remove malformed directive.
7. Fix 5 broken tenant-header fetch pages (intake, monitoring, payment-plans, recurring, notifications) → apiClient.

### Cycle 4 — P1 (ops hardening)

1. Offsite ENCRYPTED backups + scheduled restore drill + RTO/RPO definition.
2. UID mismatch (1000 vs 1001), Caddy domain scheme unification, proxy security headers/rate limiting.
3. Cron installation (setup-vps.sh installs all crons; monitor.sh localhost probe fix; recall-sweep trigger).
4. Image versioning (git-SHA tags) + rollback path.

### Cycle 5 — P2 (product depth)

1. i18n completion: 177 missing keys, strip fallback literals, CI i18n-parity gate, SSR localization (sq default).
2. Billing: refunds, price lists, balances/aging, insurance-claims architecture.
3. Patient duplicate detection/merge; ICD-10 search beyond the 8-entry cache.
4. Code splitting (next/dynamic), react-query adoption, SSR i18n.
5. FHIR R4 interoperability layer (Patient/Practitioner/Organization/Appointment/Encounter/Condition/AllergyIntolerance/Observation/MedicationRequest/ServiceRequest/DiagnosticReport/DocumentReference).
6. Specialty templates (dentistry odontogram first), AI scribe with human-approval gating.

---

## 4. Dependency Map

```
[Credential rotation R2] ──> [RLS prod rollout] (don't activate RLS on compromised creds)
      │                            │
      │                            v
      │                   [Wrap bg jobs R7] ──> [Stage RLS] ──> [Prod RLS]
      │
[Repo visibility] ──> [history rewrite optional] (coordinate; breaks clones)

[Migration chain FIXED] ──> [prisma as single schema truth]
      │                        │
      │                        v
      │                  [Retire database/schema.sql tree R10] (after prod converges)
      │
      └──> [CI rls-isolation job] (already added)

[SOAP lifecycle C2.3] ──> [DB immutability triggers] ──> [Amendments] ──> [Kartela Quality / FHIR later]
[Prescription freeze C2.4] independent, small

[Allergy CRUD C3.1] ──> [Medication catalog] ──> [Med request workflow + allergy checks]
[Lab catalog C3.3] ──> [Specimens/barcodes] ──> [Validation workflow] ──> [Result release to portal]

[Guard e2e tests C2.5] ──> protects [admin API] & [intake submit]

[i18n keys C5.1] independent; [CSP repair C3.6] independent; [5 broken FE pages C3.7] depends on apiClient (exists)

[Backups R4] independent — schedule ASAP regardless of other work
```

Critical path to a defensible production posture: **credential rotation → background-job wrap → RLS staged rollout → SOAP lifecycle**. Everything else can parallelize.

---

## 5. Testing Strategy

| Layer | Now | Target |
|-------|-----|--------|
| Unit (backend) | 495 tests, gating in CI | Keep gating; every new service ships with specs |
| RLS/integration | NEW: tests/rls suite (12 assertions) + CI job | Extend: per-module tenant-isolation integration tests against real PG (composite FK tests, RLS-on assertions) |
| Guard-chain | NEW: platform-admin-route.spec.ts | E2E: admin login→CRUD, intake submit, cross-role denial matrix |
| E2E (Playwright) | smoke.spec.ts only (+live variant, manual) | Automate the 6 core journeys: register→invite→patient→book→check-in→consult→sign→invoice→portal |
| Migration CI | NONE | Job: fresh PG16 → migrate deploy → migrate status clean (catches the class of bug fixed this cycle) |
| i18n parity | NONE | CI diff of en/sq key sets; fail on missing keys (fe-audit FE-03) |
| Security | manual audits | Cross-tenant pen-test checklist per release; dependency scanning (npm audit CI); secret scanning (gitleaks) |
| Load | NONE | Baseline k6 run on booking+encounter paths before pilot |

Release criteria (unchanged from master spec): no open critical/high; cross-tenant tests pass; signed-record lifecycle tests pass; audit operational; backup restore tested; both languages complete for released scope; monitoring live; rollback documented.

---

## 6. Agent Task Allocation (proposed, next cycles)

| Agent | Scope | First tasks |
|-------|-------|-------------|
| Principal Architect (lead) | Boundaries, schema truth, guard-chain, integration reviews | Retire database/ tree; composite tenant FKs; review RLS rollout |
| Backend Engineer | API + services | SOAP lifecycle; allergy CRUD; med catalog; lab workflow |
| Frontend Engineer | apps/web | 5 broken pages → apiClient; CSP nonce; i18n gaps; code splitting |
| Healthcare Workflow Specialist | Clinical content | SOAP template review; specialty form specs (dentistry first); Albanian terminology review |
| Security Engineer | Sec program | Credential rotation checklist; bypass_rls narrowing; pen-test checklist; secret scanning |
| UX/UI Specialist | Design system | Role-driven dashboard QA; WCAG 2.2 AA pass; empty/loading states |
| QA Engineer | Test automation | E2E guard-chain tests; migration CI job; Playwright journeys |
| DevOps Engineer | Infra | RLS staged rollout; encrypted offsite backups + restore drill; UID/Caddy/cron fixes; image versioning |
| AI Engineer | AI features | Deferred until core EMR stable (Kartela Scribe design only; human-approval gating) |
| Product Manager | Requirements | Acceptance criteria per cycle item; subscription-continuity policy (R12); pricing validation |

Rules: one writer per file scope; Principal Architect resolves conflicts; no agent deploys to production; production-affecting migrations require explicit human approval per master spec §21.

---

## 7. Changes Made To The Repository This Cycle

| Area | Change |
|------|--------|
| Migrations | Fixed 20260628200000 (UUID→TEXT); added 20261221000000_add_missing_tables_from_schema (12 tables); added 20261221200000_enforce_rls_tenant_isolation (38 tables + append-only audit) |
| Schema | prisma/schema.prisma: SmsLog @db.Uuid removed |
| New files | prisma/rls_app_role.sql; tests/rls/01_seed_isolation_data.sql; tests/rls/02_isolation_assertions.sql; scripts/test-rls.sh; backend/src/common/decorators/platform-admin-route.decorator.ts; backend/src/common/guards/platform-admin-route.spec.ts |
| Backend code | booking/queue/admin/reports-export tenant-scoping; cron.controller fail-closed secret; 3 admin controllers + 3 global guards marker-aware |
| Frontend | none (deliberately untouched this cycle) |
| CI/CD | tests gating; rls-isolation job; deploy backup+migrations |
| Scripts | deploy.sh .env fixes; appointment-reminders.sh + audit-retention.sh fail-closed secrets, endpoint fix |
| Deleted | reset-passwords.js |
| Docs | audit-reports/phase0-2026-12/* (7 reports) |

*All changes verified: backend build + 495 tests green; frontend build green; fresh-database migration chain verified; RLS suite 12/12 on live PostgreSQL 16.*

---

## 8. Cycle 2 Status (2026-12-21, second swarm)

Seven parallel agents executed the P0/P1 backlog; all changes integrated and verified by the lead.

| Workstream | Agent | Result |
|------------|-------|--------|
| SOAP sign/finalize lifecycle + amendments + DB trigger | soap-agent | Done — schema, migration 20261221300000, 3 endpoints, 32/32 emr tests |
| FINALIZED prescription freeze + service 409s | rxfreeze-agent | Done — migration 20261221400000, 46/46 prescription tests |
| Frontend prescription UX (DRAFT-only edit, status field) | lead | Done — edit modal gated, list guard fixed |
| Background-job RLS wrapping (billing offline invoices) + deploy.sh credential echo removal | jobs-agent | Done — only unwrapped raw-SQL path wrapped; recall/monitoring verified already safe |
| Allergy CRUD API | allergy-agent | Done — 4 endpoints, tenant+role scoped, audited, feeds drug-safety; 26/26 tests |
| CSP repair + 5 broken tenant-header pages | fe-agent2 | Done — valid CSP, apiClient migration, en/sq keys; frontend build green |
| Audit coverage (consent/queue/telemedicine/inventory) + fail-visible log() | audit2-agent | Done — allowlist extended, queue interceptor added; 96/96 tests |
| E2E guard-chain tests | e2e-agent | Done — 12/12, mutation-verified, DB-free |
| i18n parity tooling + CI gate | i18n2-agent (+lead fix) | Done — check-i18n.mjs, 179-key worklist report, i18n-parity CI job |
| Migration-chain reproducibility fix (cycle-1 regression) | lead | Done — regenerated alignment migration from a CLEAN DB; 14-migration chain reaches zero drift |
| Immutability trigger test suite | lead | Done — tests/rls/03_immutability_triggers.sql, 7/7 on PostgreSQL 16, wired into CI |

**Integration verification (lead):** backend build clean; 572/572 unit tests; e2e guard chain 12/12; RLS isolation 12/12; immutability triggers 7/7; fresh-DB migration chain zero drift; frontend production build clean; all shell scripts bash-syntax-checked; CI YAML validated.

**Carried forward to cycle 3:** translate the 179-key i18n worklist then flip the CI gate to --strict; nonce-based CSP; booking cancellation ownership token; composite tenant FKs; retire the database/schema.sql tree after production converges on Prisma migrations; credential rotation + staged RLS rollout (production access required); SOAP amendment_reason/superseded_by metadata policy decision; admin.service platform_admins lockout-counter raw SQL wrap (non-RLS table, consistency only).

---

## 9. Cycle 3 Status (2026-12-21, third swarm)

| Workstream | Agent | Result |
|------------|-------|--------|
| i18n: translate 179 keys + flip CI to --strict | i18n3-agent | Done — 1,687 keys/bundle, parity exact, strict gate green |
| Booking cancellation ownership token (SEC-09) | booking-token-agent | Done — stateless HMAC, no schema change; 39/39 booking tests |
| Public booking cancel UI (token display/persist/cancel) | lead | Done — frontend/src/app/booking/page.tsx |
| Lab result validation workflow | lab2-agent + lead | Done — validate/reopen endpoints; authoritative validated_at/validated_by columns (migration 20261221500000); 29/29 lab tests |
| max_storage_mb enforcement + admin lockout-counter wrap | hardening-agent | Done — assertPlanLimit additive param; runWithoutRls wrap; 587/587 targeted |
| README + database/ deprecation marker | lead | Done |

**Integration verification (lead):** backend build clean; **599/599 unit tests** (51 suites); fresh-DB **15-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; i18n **--strict** exit 0; frontend production build clean.

**Albanian terms flagged for human medical-terminology review (from i18n3-agent):** admin.help.order/order_index ("Rradha"/"Indeksi i Rradhjes"), admin.blog.excerpt + admin.help.excerpt ("Përmbledhja"), admin.blog.featured ("I theksuar"), settings.branding ("kurtat" receipts, "vula" stamp, "Ngjyra Parësore/Dytësore"), soap.remove_medication ("Hiq medikamentin"), users.editing ("Duke ndryshuar"), prescriptions.new_value/old_value ("E re"/"Vjetër"), dashboard.no_trend_data, billing_desk.discount_percent, landing.no_credit_card, common.saved/day/type/prev, and the labs/prescriptions/patient_file PDF-download-failure genitive forms. None block the gate; a qualified Albanian medical translator should confirm before production.

**Carried forward to cycle 4:** nonce-based CSP (remove 'unsafe-inline' scripts); composite tenant FKs (defense-in-depth on child tables); retire database/schema.sql tree after production converges; credential rotation + staged RLS rollout (production access); SOAP amendment_reason/superseded_by metadata policy; lab deleteOrder should respect the validation lock; i18n fallback-literal removal (798 call sites) once terminology is reviewed; E2E for booking cancel + lab validate flows; performance baselining.

---

## 10. Cycle 4 Status (2026-12-21, fourth swarm)

| Workstream | Agent | Result |
|------------|-------|--------|
| Tenant scoping on child tables + DB cross-tenant rejection | db-hard-agent (+ lead rewrite) | Done — tenant_id + simple FK + `enforce_child_tenant_match` trigger on 4 child tables; migration rewritten Prisma-compatible (composite FKs caused permanent drift); **real cross-tenant vulns fixed in payment-plan.service.ts**; trigger verified live |
| Nonce-based CSP | csp-agent | Done — per-request nonce, 'unsafe-inline' gone from script-src, prod+dev verified; manual browser check advised for Google Sign-In / Jitsi |
| Lab delete lock + SOAP audit de-dup | lab-fixes-agent | Done — deleteOrder blocked while validated; interceptor no longer double-audits soap sign/amend |
| E2E booking-token + lab-validation flows | e2e2-agent | Done — 11 DB-free tests on the real AppModule + guard chain; e2e made deterministic (--runInBand) |
| RLS rollout runbook + credential rotation + restore drill | runbook-agent | Done — docs/RLS_ROLLOUT.md, docs/CREDENTIAL_ROTATION.md, scripts/rls-rollout.sh, scripts/restore-drill.sh (execution still needs production access) |
| i18n fallback-literal inventory | fallback-inv-agent | Done — 798 fallbacks classified: 97 DIFFERS (review candidates), 0 missing; feeds terminology review before removal |
| deploy.sh + CI migrations as owner role | lead | Done — DDL survives the RLS role cutover |

**Integration verification (lead):** backend build clean; **612/612 unit tests** (51 suites); e2e **23/23** (--runInBand); fresh-DB **16-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; tenant-match trigger verified live on PostgreSQL 16; i18n --strict exit 0; fallback checker exit 0; frontend production build clean; CI YAML + shell scripts validated.

**Key integrator correction:** the composite-FK migration draft broke the zero-drift property (Prisma cannot represent composite FKs). Rewritten as simple tenant FK + trigger — same DB-level cross-tenant rejection, no drift. This is why the fresh-DB drift gate is run every cycle.

**Carried forward to cycle 5:** human review of the 97 DIFFERS i18n fallbacks + the ~12 flagged Albanian medical terms, THEN remove inline fallbacks; retire database/schema.sql tree after production converges on Prisma migrations; credential rotation + staged RLS rollout + restore drill (production access); SOAP amendment_reason/superseded_by metadata policy; medication catalog + medication-request workflow; billing refunds / price lists / balances; performance baselining (k6); PrescribeAudit composite-FK candidate (has tenant_id, no composite FK yet).

---

## 11. Cycle 5 Status (2026-12-21, fifth swarm — two agents hit provider quota mid-flight; lead completed their work)

| Workstream | Agent | Result |
|------------|-------|--------|
| Medication catalog + prescription integration + prescription_audits FK | med-catalog-agent (died at final typecheck; lead verified) | Done — Medication model + module + migration 20261221700000; prescription medication_id link; safety matching extended |
| Billing refunds / balances / aging / price list | billing2-agent (first attempt died pre-write; lead finished specs) | Done — refund MVP + balances + aging + price list; no schema change; 24/24 specs |
| i18n inline-fallback removal | i18n-codemod-agent (died building scanner; lead built it) | Done — codemod stripped 659 fallbacks / 64 files; 2 dynamic lines restored + codemod hardened; build + strict gate green |
| SOAP amendment metadata (trigger refinement) | soap-meta-agent | Done — metadata-only updates allowed on SIGNED; clinical content still immutable; 4/4 live trigger tests |
| Retire legacy database/ tree | db-retire-agent | Done — schema.sql/seed.sql/migrations deleted; seed re-pointed to Prisma/TS seeder; docs updated |
| Public booking tenant validation (SEC-09 completion) | booking-tenant-agent | Done — tenant exists+active check on all public routes; generic 404 (no leak); 45/45 booking tests |

**Integration verification (lead):** backend build clean; **662/662 unit tests** (53 suites); e2e **23/23** (booking e2e mock fixed for the new tenant validation); fresh-DB **18-migration chain zero drift / zero orphans**; RLS isolation **12/12**; immutability triggers **7/7**; SOAP-metadata trigger **4/4 live**; i18n --strict exit 0; frontend production build clean.

**Carried forward to cycle 6:** human review of the ~12 Albanian medical terms + the 21 remaining DIFFERS i18n fallbacks (multi-line/JSX-apostrophe lines needing an AST pass, e.g. ts-morph); credential rotation + staged RLS rollout + restore drill (production access); port demo clinical data to the TS seeder (or confirm the gap is acceptable); medication dispensing/pharmacy workflow + medication history; partial refunds + a dedicated InvoiceStatus.REFUNDED; performance baselining (k6); FHIR R4 interoperability layer; specialty templates (dentistry odontogram first); duplicate-patient detection/merge; telemedicine/imaging metadata-only honesty labeling in UI.

---

## 12. Cycle 6 Status (2026-12-21, sixth swarm — provider quota failures throughout; lead completed FHIR + refunds + perf + honesty labeling directly)

| Workstream | Agent | Result |
|------------|-------|--------|
| FHIR R4 read-only layer | lead (fhir + fhir2 agents died pre-implementation) | Done — 8 resources (Patient/Practitioner/Organization/Appointment/Encounter/Condition/AllergyIntolerance/Observation), pure mappers, CapabilityStatement, raw FHIR via @RawResponse(); 21 mapper + 8 service tests |
| Partial refunds (billing) | lead (agent died pre-write) | Done — optional amount, capped by prior refunds, no schema change; billing 28/28 |
| i18n AST fallback cleanup | i18n-ast-agent | Done — ts-morph codemod removed 139 more fallbacks (141 -> 2 dynamic kept); build + strict green |
| Demo clinical seeder | seeder2-agent | Done — seed-demo-clinical.ts wired into npm run seed; verified vs throwaway PG16 (idempotent) |
| Performance baseline | lead (perf agent died post-recon) | Done — k6 + Node smoke scripts + runner; health baseline 15,639 req, p99 8.0 ms; docs/PERFORMANCE_BASELINE.md |
| Honesty labeling | lead | Done — /integrations/status telemedicine metadata-only label |

**Integration verification (lead):** backend build clean; **695/695 unit tests** (55 suites); e2e **23/23**; fresh-DB **18-migration chain zero drift**; frontend production build clean; i18n --strict exit 0; fallback checker exit 0 (2 dynamic kept).

**Provider note:** the subagent provider hit quota/PI_AI_ERROR failures on most cycle-6 launches (fhir, fhir2, seeder, perf, refunds agents all died mid-task). The lead completed the orphaned workstreams directly; seeder2 and i18n-ast completed independently.

**Carried forward to cycle 7:** human review of the Albanian medical terms + the 2 dynamic i18n fallbacks; credential rotation + staged RLS rollout + restore drill (production access); medication dispensing/pharmacy workflow + medication history; a dedicated InvoiceStatus.REFUNDED (schema cycle); FHIR write operations + remaining resources (MedicationRequest, ServiceRequest, DiagnosticReport, DocumentReference); authenticated perf baseline (needs working seeded login — k6 path); specialty templates (dentistry odontogram first); duplicate-patient detection/merge; composite tenant FKs for PrescriptionAudit; retire database/ references in remaining docs.

---

## 13. Cycle 7 Status (2026-12-21, lead-led — subagent provider still quota-limited)

| Workstream | Owner | Result |
|------------|-------|--------|
| FHIR R4 completion (12-resource set) | lead | Done — added MedicationRequest, ServiceRequest, DiagnosticReport, DocumentReference; pure mappers; CapabilityStatement advertises all 12; 29 mapper + 11 service tests |
| Authenticated perf baseline | lead | In progress — fixed two perf-script bugs (login field `identifier`, response token `accessToken` camelCase); capturing clinical-path numbers |

**Integration verification (lead, mid-cycle):** backend build clean; **706/706 unit tests** (55 suites); FHIR fully green.

**Carried forward to cycle 8:** human review of the Albanian medical terms + the 2 dynamic i18n fallbacks; credential rotation + staged RLS rollout + restore drill (production access); medication dispensing/pharmacy workflow + medication history; a dedicated InvoiceStatus.REFUNDED (schema cycle); FHIR write operations; specialty templates (dentistry odontogram first); duplicate-patient detection/merge; composite tenant FKs for PrescriptionAudit; retire database/ references in remaining docs; install k6 + capture a full k6 baseline (Node smoke used until then).

---

## 14. Cycle 8 Status (2026-12-21, eighth swarm — 2 agents completed, 2 died to quota and were finished by the lead)

| Workstream | Owner | Result |
|------------|-------|--------|
| InvoiceStatus.REFUNDED (schema + refund logic + balances/aging + reports label) | lead (invoice-refunded agent died pre-work) | Done — migration 20261221900000; full refund -> REFUNDED; balances/aging exclude CANCELLED+REFUNDED; billing 52/52; fresh-DB zero drift |
| Duplicate patient detection (read-only) | duplicate-detect-agent | Done — GET /patients/duplicates (national_id / phone / name+DOB), masked, suggested primary; 21/21 tests; merge deferred to a schema cycle |
| Medication history (read-only) | lead (med-history agent died mid-write) | Done — GET /medications/history/:patientId; 7/7 tests; dispensing deferred |
| Rate-limit env-config + k6 baseline | ratelimit-perf-agent (stalled before doc; lead finalized) | Done — guard limits env-configurable (defaults unchanged); first k6 baseline 1,029 req / 0% fail / p50 31ms / p95 142ms |

**Integration verification (lead):** backend build clean; **734/734 unit tests** (58 suites); fresh-DB **19-migration chain zero drift**; billing 52/52, medication history 7/7, duplicate 21/21.

**Carried forward to cycle 9:** human review of the Albanian medical terms + the 2 dynamic i18n fallbacks; credential rotation + staged RLS rollout + restore drill (production access); medication dispensing/pharmacy workflow (Dispensing/MedicationAdministration model); patient merge/write operation (needs a merge/staging schema + re-pointing ~15 relations); FHIR write operations; specialty templates (dentistry odontogram first); composite tenant FKs for PrescriptionAudit; retire database/ references in remaining docs; per-endpoint k6 breakdown + release-gate thresholding.

---

## 15. Cycle 9 Status (2026-12-21, ninth swarm — 2 agents completed, ratelimit agent finished its long run, lead fixed the seed gap + finalized docs)

| Workstream | Owner | Result |
|------------|-------|--------|
| Medication dispensing/pharmacy workflow + PrescriptionAudit FK | med-dispensing-agent | Done — MedicationAdministration model + migration 20261222000000 (RLS enabled+FORCE), 3 endpoints, DISPENSE_MEDICATION audit; medication 38/38; fresh-DB zero drift |
| Retire legacy database/ doc references + README drift | docs-cleanup-agent | Done — no actionable legacy SQL instructions remain; README quickstart corrected (db:seed, env path, root npm install) |
| Demo seed plan catalog (SubscriptionGuard 403 fix) | lead | Done — seeder upserts all 5 plans w/ all features; fixes the 403 on every @RequireFeature route for the demo tenant; verified at runtime |
| Perf baseline finalization (per-endpoint, p99, 2 bug fixes) | ratelimit-perf-agent (finished) | Done — env-configurable rate limits (defaults unchanged), k6 installed, cookie-shape + subscription-seed bugs fixed, per-endpoint baseline committed (c8aa5ed) |

**Integration verification (lead):** backend build clean; **748/748 unit tests** (59 suites); fresh-DB **20-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; medication_administrations RLS enabled+forced; seeder plan catalog verified at runtime.

**Carried forward to cycle 10:** human review of the Albanian medical terms + the 2 dynamic i18n fallbacks; credential rotation + staged RLS rollout + restore drill (production access); patient merge/write operation (merge/staging schema + re-point ~15 relations + @@unique(national_id) handling); FHIR write operations; specialty templates (dentistry odontogram first); PRODUCTION_READINESS.md legacy schema citations (historical); docs/folder_structure.md stale facts (Next.js 15 -> 16.2.9, backend/prisma -> root prisma); release-gate thresholding on the k6 baseline.

---

## 16. Cycle 10 Status (2026-12-21, tenth swarm — all 3 agents completed)

| Workstream | Owner | Result |
|------------|-------|--------|
| Patient merge (write) completing duplicate detection | patient-merge-agent | Done — merged_into_patient_id self-FK + migration 20261223000000; POST /patients/merge (CLINIC_OWNER, transactional): ~14 relations re-pointed, allergy dedupe, 1:1 medical-info field-merge, national_id collision handled by clear-source-then-move (no transient unique violation), source never deleted, MERGE_PATIENT audit; duplicates exclude merged sources |
| Perf release-gate thresholds | perf-gate-agent | Done — per-endpoint k6 p95/p99 gates (~30% headroom) + aggregate backstop + zero-failure gate; breach fails the run; documented + re-baselining procedure |
| Docs stale facts | docs-stale-agent | Done — folder_structure.md corrected (Next.js 16, root prisma/, real 39-module + frontend layout); PRODUCTION_READINESS.md historical banner |

**Integration verification (lead):** backend build clean; **776/776 unit tests** (61 suites); fresh-DB **21-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; merge service reviewed (constraint ordering, unique collisions, 1:1 merge, transactionality, gating).

**Carried forward to cycle 11:** human review of the Albanian medical terms + the 2 dynamic i18n fallbacks; credential rotation + staged RLS rollout + restore drill (production access); FHIR write operations; specialty templates (dentistry odontogram first); merge UX in the frontend (the merge endpoint exists but the dashboard has no merge UI yet — wire GET /patients/duplicates suggestions + POST /patients/merge into the patient UI); release-gate CI integration (run the k6 gate in CI, not just locally).

---

## 17. Cycle 11 Status (2026-12-21, eleventh swarm — all 3 agents completed)

| Workstream | Owner | Result |
|------------|-------|--------|
| Patient merge dashboard UI | merge-ui-agent | Done — duplicates modal (list -> merge -> result), CLINIC_OWNER merge gating, 55 sq+en i18n keys (strict parity), role-gated, friendly error handling; frontend build + i18n --strict green |
| Dentistry odontogram (backend) | odontogram-agent | Done — OdontogramEntry (FDI notation, current-chart per tooth) + migration 20261224000000 (RLS enabled+FORCE); GET full 52-tooth chart + PUT upsert; DB CHECK + API 400 for FDI validity (CHECK verified drift-free); audited; emr+odontogram 61 tests |
| FHIR write slice (Observation) | fhir-write-agent | Done — POST /fhir/Observation -> vital_signs, strict LOINC/UCUM validation, tenant-scoped subject resolution (cross-tenant 404), CLINIC_OWNER/DOCTOR/NURSE gate, FHIR_OBSERVATION_CREATE audit; reads byte-identical; fhir 70/70 |

**Integration verification (lead):** backend build clean; **824/824 unit tests** (64 suites); frontend build clean; **i18n --strict parity clean**; fresh-DB **22-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; odontogram_entries RLS enabled+forced.

**Carried forward to cycle 12:** human review of the Albanian medical terms + the 2 dynamic i18n fallbacks; credential rotation + staged RLS rollout + restore drill (production access); odontogram tooth-chart UI (frontend — constants exported for it); broader FHIR write support (Observation-grade model + per-resource create mappers + PUT/DELETE/versioning + OperationOutcome errors); release-gate CI integration (k6 gate in CI); append-only odontogram history (if needed).

---

## 18. Cycle 12 Status (2026-12-21, twelfth swarm — all 3 agents completed; E2E ran long but delivered all journeys live)

| Workstream | Owner | Result |
|------------|-------|--------|
| Odontogram tooth-chart UI | odontogram-ui-agent | Done — 52-tooth FDI chart (color-coded, neutral-unrecorded) in DoctorWorkspace + patient detail + portal; click-to-record modal (DOCTOR/CLINIC_OWNER), PATIENT read-only; full sq+en i18n; frontend build + i18n --strict green |
| k6 release-gate CI | k6-ci-agent | Done — .github/workflows/perf-gate.yml (push-to-main + weekly + manual), service containers, pinned k6 2.4.0, rate-limit raises, fails on breach (no masking); documented |
| E2E core clinical journeys | e2e-journeys-agent | Done — AUTH/PATIENT/BOOKING/SOAP-sign/INVOICE all PASS LIVE (7 passed, 0 failed, 0 skipped); reusable harness (API-login -> HttpOnly-cookie storageState, role/label selectors); scripts/e2e-local-stack.ps1 + npm run test:e2e:local |

**Integration verification (lead):** frontend build clean; i18n --strict parity clean; E2E 7/7 live; backend untouched this cycle.

**App issues surfaced by the E2E run (tracked, NOT fixed this cycle):** (1) GET /patients?search= -> 400 'property search should not exist' — whole-object @Query() binding vs @Query('search'); the patients-list search box is broken for users — HIGH-priority user-facing bug; (2) frontend/src/middleware.ts CSP hardcodes connect-src localhost:4000 (local backend must run on :4000); (3) no UI for POST /emr/soap/:id/sign (E2E signs via API); (4) booking gated by doctor weekly availability (E2E seeds a schedule).

**Carried forward to cycle 13:** FIX the patients-list ?search= 400 bug (user-facing); human review of the Albanian medical terms + the 2 dynamic i18n fallbacks; credential rotation + staged RLS rollout + restore drill (production access); SOAP-sign UI; broader FHIR write support; append-only odontogram history; CSP localhost:4000 flexibility; consider wiring the E2E journeys into CI (currently local-only).

---

## 19. Cycle 13 Status (2026-12-21, thirteenth swarm — patient-search fix + SOAP-sign UI delivered; fhir-write agent stalled and was deferred)

| Workstream | Owner | Result |
|------------|-------|--------|
| Patients-list ?search= 400 fix (user-facing bug from cycle-12 E2E) | lead (patient-search-fix agent died pre-write) | Done — controller binds search/page/limit explicitly + bounded-int parser; existing service filter (name/national_id/phone, insensitive) now reachable; regression tests; patient suites 28/28 |
| SOAP-note sign UI | soap-sign-ui-agent | Done — sign + amendment flow (DOCTOR/CLINIC_OWNER), SIGNED state + immutability/amendment surfaced, timeline/detail/editor integration, 28 sq+en i18n keys; frontend build + i18n --strict green |
| Broader FHIR writes (Condition/AllergyIntolerance) | fhir-write2-agent | DEFERRED — agent stalled during recon (FHIR value-set research) before writing; carried to cycle 14 |

**Integration verification (lead):** backend **826/826 unit tests**; frontend build clean; i18n --strict parity clean.

**Carried forward to cycle 14:** broader FHIR write support (Condition/AllergyIntolerance, then PUT/DELETE/versioning + OperationOutcome); human review of the Albanian medical terms + the 2 dynamic i18n fallbacks; credential rotation + staged RLS rollout + restore drill (production access); append-only odontogram history; CSP localhost:4000 flexibility; wire the E2E journeys into CI (currently local-only); the remaining E2E-surfaced issues (no significance beyond the fixed search bug).

---

## 20. Cycle 14 Status (2026-12-21, fourteenth swarm — odontogram history + E2E-in-CI delivered by lead/agent; broader FHIR writes stalled twice and deferred)

| Workstream | Owner | Result |
|------------|-------|--------|
| Append-only odontogram history | lead (odontogram-history agent died pre-write; lead completed from its schema design) | Done — OdontogramHistory model + migration 20261225000000 (RLS enabled+FORCE); upsert writes chart + history atomically in one transaction; GET /emr/odontogram/:patientId/history; odontogram tests 23/23 |
| E2E clinical journeys in CI | e2e-ci-agent2 (first attempt died in recon) | Done — .github/workflows/e2e-gate.yml (push-to-main + weekly + manual; service containers + backend + frontend; CSP/port aligned; fails on journey breach; report artifact); docs/E2E_CI.md |
| Broader FHIR writes (Condition/AllergyIntolerance) | fhir-write3-agent | DEFERRED (2nd stall — agent died during FHIR value-set recon both times); carried to cycle 15 |

**Integration verification (lead):** backend build clean; **833/833 unit tests** (64 suites); fresh-DB **22-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; odontogram_history RLS enabled+forced; e2e-gate.yml YAML-validated.

**Carried forward to cycle 15:** broader FHIR write support (Condition/AllergyIntolerance — lead to implement directly given repeated agent stalls, then PUT/DELETE/versioning + OperationOutcome); CSP localhost:4000 flexibility; human review of the Albanian medical terms + the 2 dynamic i18n fallbacks; credential rotation + staged RLS rollout + restore drill (production access); confirm the e2e-gate's first CI run via workflow_dispatch.

---

## 21. PHASE 0 COMPLETE → PHASE 1 (production launch) — 2026-12-21

**Phase 0 (audit + remediation, cycles 1–14) is CODE-COMPLETE.** Final verified state: backend **833/833** unit tests (64 suites); frontend build + **i18n --strict** parity clean; fresh-DB **22-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; FHIR R4 (12 read resources + Observation write); clinical workflows complete (duplicate→merge API+UI, medication dispensing+history, odontogram chart+history+UI, SOAP sign+amendment, lab validation, booking); perf baseline + k6 release gate (local + CI); E2E journeys (local + CI).

**The next phase is Phase 1: production launch.** A full launch-readiness assessment is in **`docs/PHASE1_LAUNCH_READINESS.md`** — it maps every release criterion to its state (5 ready, 2 tooling-ready-but-run-gated, 1 gated) and gives an ordered launch checklist. **Nothing blocks on code;** the launch critical path is gated on: (1) make the repo **private** (public + Redis password in history), (2) **credential rotation**, (3) **staged RLS rollout**, (4) **restore drill** against a prod backup, (5) **offsite encrypted backups**, (6) **monitoring live**, (7) **Albanian medical-terminology human review**. Order matters: do not activate RLS before credential rotation.

Incremental, non-launch-blocking code items remain tracked above (broader FHIR writes, CSP flexibility, e2e-gate first CI run).

---

## 22. Cycle 15 Status (2026-12-21, fifteenth swarm — all 3 agents completed; the fhir agent needed a convergence nudge to start writing)

| Workstream | Owner | Result |
|------------|-------|--------|
| Configurable clinical template engine (§8 Phase-4 foundation) | clinical-template-agent | Done — ClinicalTemplate model (specialty, versioned JSON content, soft-delete) + migration 20261226000000 (RLS enabled+FORCE); full CRUD under /emr/clinical-templates with validation + auto version-bump + audits; emr 110/110; fresh-DB zero drift + RLS functional proof |
| FHIR write support (Condition + AllergyIntolerance) | fhir-write4-agent (nudged to converge) | Done — POST /fhir/Condition (-> diagnoses via appointment->SOAP->Diagnosis chain) + POST /fhir/AllergyIntolerance (-> allergies); strict R4 validation, tenant-scoped subject (cross-tenant 404), audited; reads + Observation byte-identical; fhir 128/128 |
| Required docs (§20) | docs-agent | Done — DATABASE.md, SECURITY.md, DECISIONS.md (11 ADRs), INCIDENT_RESPONSE.md; grounded in the repo, fabrication-checked, production-gated items marked |

**Integration verification (lead):** backend build clean; **933/933 unit tests** (67 suites); fresh-DB **24-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; clinical_templates RLS enabled+forced; FHIR 128/128, emr/template 110/110.

**Carried forward to cycle 16:** frontend rendering of clinical templates into the encounter (the content contract + rendering notes are documented — specialty picker -> template list -> render form; record template_id+version on the encounter); full FHIR write support (PUT/DELETE/versioning + the other 9 resources; a Condition status column + AllergyIntolerance status/category columns would let those round-trip); CSP localhost:4000 flexibility; e2e-gate first CI run confirmation; human review of the Albanian medical terms + the 2 dynamic i18n fallbacks; credential rotation + staged RLS rollout + restore drill (production access).

---

## 23. Cycle 16 Status (2026-12-21, sixteenth cycle — backend template linkage delivered; frontend renderer deferred after 3 stalled agent attempts)

| Workstream | Owner | Result |
|------------|-------|--------|
| SOAP-note clinical-template linkage (backend) | template-backend-agent | Done (commit 6464ed6) — SOAPNote.template_id/template_version/template_data (plain nullable columns, no FK by design) + migration 20261227000000; createSoap/updateSoap accept + validate the fields (resolveTemplateLinkage); SOAP reads return them; +13 specs; emr 122/122; fresh-DB 25 migrations zero drift; RLS unchanged |
| Frontend template rendering (encounter UI) | template-frontend-agent (3rd attempt succeeded) | Done — 'Use template' picker (specialty -> template list -> section form) on both SOAP save paths; saves template_id + template_data (server snapshots version); template-created notes show answers read-only in the patient/clinical timeline; DOCTOR/CLINIC_OWNER gated; 21 sq+en i18n keys; frontend build + i18n --strict green. (Two earlier agent attempts stalled in recon; the third completed.) |

**Integration verification (lead):** backend **945/945 unit tests** (67 suites); fresh-DB **25-migration chain zero drift**; soap_notes RLS unchanged.

**Carried forward to cycle 17:** full FHIR write support (PUT/DELETE/versioning + the other 9 resources; a Condition status column + AllergyIntolerance status/category columns would let those round-trip); CSP localhost:4000 flexibility; e2e-gate first CI run confirmation; human review of the Albanian medical terms + the 2 dynamic i18n fallbacks; credential rotation + staged RLS rollout + restore drill (production access). (Clinical-template rendering is now COMPLETE end-to-end: engine cycle 15 + SOAP linkage + encounter UI cycle 16.)

---

## 24. Cycle 17 Status (2026-12-21, seventeenth cycle — FHIR writes to 5 resources + CSP flexibility; FIRST CI RUN OF THE GATES REVEALED THEY ARE BROKEN)

| Workstream | Owner | Result |
|------------|-------|--------|
| FHIR writes: MedicationRequest + ServiceRequest | fhir-write5-agent | Done — POST /fhir/MedicationRequest (-> Prescription+Item DRAFT) + POST /fhir/ServiceRequest (-> LabOrder ORDERED); strict R4 validation, tenant-scoped subject (cross-tenant 404), role-gated, audited; writable resources now 5 (Observation/Condition/AllergyIntolerance/MedicationRequest/ServiceRequest); reads + prior writes byte-identical; fhir 187/187 |
| CSP local-dev origin flexibility | csp-fix-agent | Done — frontend/src/middleware.ts reads DEV_API_ORIGIN for connect-src (default localhost:4000); production CSP byte-identical when unset (verified programmatically); override replaces-not-widens; documented in .env.example; frontend build green |
| e2e-gate / perf-gate first CI run | lead (triggered e2e-gate via workflow_dispatch) | **BOTH GATES FAIL IN CI** — e2e-gate failed early (~3 min, job-level, no specific step; likely a service-container/setup-stage failure); perf-gate also failed (possibly CI-runner-slower threshold breach or setup). They are wired + YAML-valid but NOT yet proven end-to-end. HIGH-PRIORITY FOLLOW-UP: the 'CI release gates' reported in cycles 14-16 are not production-ready until a real run passes. |

**Integration verification (lead):** backend **1004/1004 unit tests** (68 suites); fhir 187/187; frontend build clean; stray CSP verification scripts removed; working tree clean.

**Carried forward to cycle 18:** **FIX THE CI RELEASE GATES (e2e-gate + perf-gate) so a real run passes — HIGH PRIORITY, they are currently broken (diagnose via the GitHub Actions logs; the e2e-gate fails at setup stage, the perf-gate may need CI-calibrated thresholds)**; full FHIR write support (PUT/DELETE/versioning + the other resources); human review of the Albanian medical terms + the 2 dynamic i18n fallbacks; credential rotation + staged RLS rollout + restore drill (production access).

---

## 25. CRITICAL FINDING (cycle 18): THE ENTIRE CI IS DOWN — repo/environment-level, NOT workflow content

Chasing the cycle-17 carryover ("e2e-gate first CI run confirmation") uncovered that **the whole CI pipeline is broken**, not just the gates.

**What was found (via the GitHub Actions API):**
- The `e2e-gate` (triggered via workflow_dispatch) **fails at job-init: 0 steps, ~6s, conclusion=failure** — re-triggered, identical.
- The `perf-gate` fails **identically** (0 steps, ~6s) on its push-to-main run.
- The **main `Kartela CI/CD` workflow fails on EVERY run** (pushes to main AND PRs): its three running jobs — *Backend build and tests*, *i18n parity gate*, *Frontend build* — **all fail at job-init (0 steps, ~7s)**; the other four jobs are skipped (they depend on the first three).

**Decisive isolation test:** a temporary minimal diagnostic workflow (`.github/workflows/ci-diagnostic.yml`, since removed) — a single `ubuntu-latest` job whose only step is `echo`, no services, no setup — **also failed at job-init (0 steps, 5s)**. A bare `echo` job cannot fail due to workflow content.

**Conclusion:** the cause is **100% repo/environment-level** — GitHub Actions runner provisioning or the repo/org Actions configuration — **NOT the workflow YAML** (which is valid; even a minimal job fails before any step runs). The job-init logs/annotations are not retrievable via the API (404 — no step logs exist for a job that fails at init).

**Impact (honest correction):** the "CI gating" reported across cycles 1–17 was *defined in YAML* but **the CI jobs have never actually run successfully** — so no automated safety net (backend tests, frontend build, i18n parity, RLS isolation, perf/E2E gates) is presently executing in CI. Local verification (the `npm test`/build/RLS runs documented each cycle) remains valid; only the *CI execution* is down.

**Not fixable by editing files — requires human/admin action:**
1. GitHub → repo → **Actions** → open a failed run → click the failed job → read the **job-init error message** (visible in the UI, not via the API).
2. Repo **Settings → Actions → General** (Actions permissions, fork PR policy) and any **org-level runner groups / policies**.
3. **Billing/quota** (Actions minutes) — an exhausted quota or billing issue can fail jobs at init.
4. If none of those reveal it, it may be a **GitHub platform issue** for this repo/org → GitHub support.

Once a job can run, the existing gates (perf-gate thresholds may need CI-calibration for slower runners; e2e-gate as written) should be re-verified. The temporary diagnostic workflow was removed (commit 518d94c); it can be re-added as a one-job smoke test to confirm the fix.
