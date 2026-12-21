# Changelog

All notable changes to this project are documented in this file.
Format follows Keep a Changelog; versions follow the Kartela.al release cycle.

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 17)

### Interoperability
- **FHIR write support extended to 5 resources:** `POST /fhir/MedicationRequest` (→ Prescription + PrescriptionItem — a DRAFT prescription with one item, mirroring the domain's create convention) and `POST /fhir/ServiceRequest` (→ LabOrder, ORDERED). Strict FHIR R4 validation (status/intent/dosage/code value sets; 400 on malformed, nothing silently coerced), tenant-scoped subject resolution (unknown AND cross-tenant 404, no existence leak), role-gated (CLINIC_OWNER/DOCTOR/NURSE), audited `FHIR_MEDICATIONREQUEST_CREATE` / `FHIR_SERVICEREQUEST_CREATE`. All 12 read resources + the Observation/Condition/AllergyIntolerance writes stay byte-identical; the CapabilityStatement now advertises `create` for 5 resources. fhir suite 187/187.

### Security / DevEx
- **CSP local-dev origin configurable:** `frontend/src/middleware.ts` reads a new `DEV_API_ORIGIN` env var for the `connect-src` local-backend origin (defaults to `http://localhost:4000`). **Production CSP is byte-identical when the var is unset** (verified programmatically against the prior build); the override *replaces* — never widens — the hardcoded origin (no wildcards, no dropped directives). Documented in `.env.example`. Lets dev/E2E stacks run the backend on any port without weakening production.

### Verification (cycle 17)
- Backend **1004/1004 unit tests** (68 suites); fhir 187/187; frontend build clean. **Note:** the CI release-gate workflows (`e2e-gate`, `perf-gate`) were exercised in CI for the first time this cycle and both **FAIL** — they are wired + YAML-valid but not yet proven end-to-end; tracked as a high-priority follow-up (see the consolidated plan §24), not yet production-ready gates.

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 16)

### Clinical
- **Clinical-template linkage on SOAP notes (backend):** `SOAPNote` gains `template_id` / `template_version` / `template_data` (plain nullable columns — deliberately no FK, so a future template hard-delete can never erase a note's historical linkage) + migration `20261227000000`. `createSoap`/`updateSoap` accept the three fields via a shared `resolveTemplateLinkage()` (template_data must be a plain object → 400; template_id validated in-tenant → 404 with no existence leak; version stored as given or snapshotted); SOAP reads return them. DRAFT/SIGNED lifecycle, amendments, and diagnoses untouched. This connects the cycle-15 template engine to encounters so a note records which versioned template it came from and the clinician's answers.
- **Frontend template rendering (encounter UI):** completes the clinical-template feature end-to-end. A "Use template" action (DOCTOR/CLINIC_OWNER) on the SOAP note editor — both the inline doctor-workspace editor and the standalone SOAP page — opens a picker: specialty → template list (name + version badge) → the template's sections render as a form (text/textarea/select/number/date, honoring `required` + `defaultValue`, bound by section key). On save the note carries `template_id` + `template_data` (the server snapshots `template_version`); with no template selected, behavior is unchanged. Template-created notes show their recorded answers read-only in the patient/clinical timeline (graceful fallbacks if the template is later removed). 21 new sq+en i18n keys (strict parity, en=sq=1829). Frontend build + i18n --strict verified green.

### Verification (cycle 16)
- Backend **945/945 unit tests** (67 suites); fresh-DB **25-migration chain zero drift**; `soap_notes` RLS unchanged (ENABLE+FORCE inherited by the new columns); emr suite 122/122. Frontend build clean + **i18n --strict parity clean** (en=sq=1829).

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 15)

### Clinical (Phase-4 foundation)
- **Configurable clinical template engine:** new `ClinicalTemplate` model (specialty, name, **versioned** JSON `content` of typed sections, soft-deactivate) + migration `20261226000000` with **RLS enabled + FORCE**. Full CRUD under `/emr/clinical-templates` (create/list/get/patch/delete) with role gating, server-side content validation (400 on malformed), **automatic version-bump on content change**, soft-delete (never hard-delete), and `CREATE/UPDATE/DEACTIVATE_CLINICAL_TEMPLATE` audits. This is the §8 "configurable specialty-specific forms" foundation — clinics define reusable, versioned templates per specialty that render into the encounter; the frontend renderer is the follow-up (the content contract + rendering notes are documented).

### Interoperability
- **FHIR write support extended:** `POST /fhir/Condition` (→ `diagnoses`, creating the appointment→SOAP-note→Diagnosis container chain per the domain convention) and `POST /fhir/AllergyIntolerance` (→ `allergies`). Strict FHIR R4 validation (status/category value sets; 400 on malformed, nothing silently coerced), tenant-scoped subject resolution (cross-tenant 404, no existence leak), role-gated like the Observation slice, audited `FHIR_CONDITION_CREATE` / `FHIR_ALLERGY_CREATE`. All 12 read resources + the Observation write stay byte-identical; CapabilityStatement now advertises `create` for Observation + Condition + AllergyIntolerance. (PUT/DELETE/versioning + the other 9 resources remain read-only — a later cycle.)

### Documentation (master-spec §20)
- **Four required docs created, grounded in the repo:** `docs/DATABASE.md` (data model + RLS + immutability + audit), `docs/SECURITY.md` (auth/RBAC/RLS/audit/CSP/rate-limiting posture + the production-gated launch path), `docs/DECISIONS.md` (11 ADR-style entries), `docs/INCIDENT_RESPONSE.md` (SEV levels, tenant-isolation-first containment, immutable-audit evidence preservation, restore recovery, legal-review flags). Fabrication-checked; production-gated items explicitly marked.

### Verification (cycle 15)
- Backend build clean; **933/933 unit tests** (67 suites); fresh-DB **24-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; `clinical_templates` RLS enabled+forced; FHIR 128/128, emr/template 110/110.

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 14)

### Clinical
- **Append-only odontogram history:** new `OdontogramHistory` model (a change log: tooth, condition/procedure/notes snapshot, changer, timestamp — no unique constraint, many rows per tooth) + migration `20261225000000` with **RLS enabled + FORCE**. Every odontogram upsert now writes the current chart state AND appends a history row **in one transaction** (atomic). New `GET /emr/odontogram/:patientId/history` (newest-first, optional `?toothNumber=` filter, same roles as the chart read incl. PATIENT-self). Gives dentistry a full audit trail of tooth changes.

### Testing / CI
- **E2E clinical journeys wired into CI:** new `.github/workflows/e2e-gate.yml` runs the cycle-12 Playwright journeys (AUTH/PATIENT/BOOKING/SOAP-sign/INVOICE) as a regression gate on push-to-`main`, weekly, and manual (NOT every PR — it is heavy). Stands up PG+Redis service containers + backend + frontend, aligns the backend port to the CSP `connect-src` origin, seeds, runs the journeys, and **fails the job on any journey failure** (no gate masking); uploads the Playwright report on failure. Documented in `docs/E2E_CI.md`.

### Verification (cycle 14)
- Backend build clean; **833/833 unit tests** (64 suites); fresh-DB **22-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; `odontogram_history` RLS enabled+forced; e2e-gate.yml YAML-validated. (Broader FHIR write support — Condition/AllergyIntolerance — was scoped again but its agent stalled twice; carried to cycle 15.)

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 13)

### Bug fixes
- **Patients-list search restored (user-facing):** `GET /patients?search=...` returned **400 "property search should not exist"** — the endpoint bound the whole query object to `PaginationDto`, and the global ValidationPipe (`forbidNonWhitelisted`) rejected the `search` param. The controller now binds `search`/`page`/`limit` explicitly (with a bounded-int parser: malformed values fall back, out-of-range clamp), so stray params are ignored and the existing service-level filter (case-insensitive `full_name` / `national_id` / `phone`) works. Surfaced by the cycle-12 E2E run; regression tests added.

### Clinical / UX
- **SOAP-note sign UI:** closes the gap where signing existed only as an API. A "Sign note" action (DOCTOR/CLINIC_OWNER) on a DRAFT note opens a confirmation dialog (the note becomes immutable + audit-logged), calls `POST /emr/soap/:id/sign`, and reflects the SIGNED state (badge, signer, signed-at, lock + "file an amendment" notice). An amendment flow lists existing amendments and files new ones (`POST /emr/soap/:id/amendments`). Surfaced in the doctor-workspace history timeline, patient detail, and inline editor. 28 new sq+en i18n keys (strict parity).

### Verification (cycle 13)
- Backend **826/826 unit tests**; frontend build clean; **i18n --strict parity clean**. (Broader FHIR write support — Condition/AllergyIntolerance — was scoped this cycle but deferred: its agent stalled before writing; carried to cycle 14.)

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 12)

### Clinical / UX
- **Dentistry odontogram UI:** the tooth-chart frontend completing the odontogram feature (backend landed cycle 11). A 52-tooth FDI chart (upper + lower arches, color-coded by condition with a legend; unrecorded teeth render neutral, never assumed healthy) integrated into the DoctorWorkspace, the patient detail view, and the patient portal. Clicking a tooth (DOCTOR/CLINIC_OWNER) opens a modal to set condition/procedure/notes via `PUT /emr/odontogram/:patientId/:toothNumber`; PATIENT views their own chart read-only. Full sq+en i18n (strict parity).

### Performance / CI
- **k6 performance release gate in CI:** new `.github/workflows/perf-gate.yml` (separate from PR CI) runs the k6 threshold gate on push to `main`, weekly (Sun 03:00 UTC), and via `workflow_dispatch`. It stands up Postgres+Redis service containers, migrates + seeds (the cycle-9 plan seed prevents billing 403s), builds + starts the backend, installs pinned k6 2.4.0, raises the rate limits for the run, and **fails the job on any threshold breach** (no gate masking). Documented in `docs/PERFORMANCE_BASELINE.md` with re-baselining guidance.

### Testing
- **End-to-end core clinical journeys (Playwright):** automated the core journeys against a live local stack — **AUTH (API + UI login), PATIENT (create→list→open), BOOKING (book→calendar), SOAP (create→sign→immutability 409), INVOICE (build→fiscalize→PAID)**. A reusable harness (`tests/e2e/`: API-login → HttpOnly-cookie storageState reused by pages and API contexts, role/label selectors only — no test ids) with `scripts/e2e-local-stack.ps1` to bring the stack up/tear down and `npm run test:e2e:local` to run. **All 5 journeys pass live (7 passed, 0 failed, 0 skipped).** Public smoke specs unchanged.

### Verification (cycle 12)
- Frontend build clean; **i18n --strict parity clean**; E2E **7/7 live**; backend untouched this cycle. The E2E run also surfaced four pre-existing app issues (tracked for follow-up, not fixed here): patients-list `?search=` returns 400, the CSP hardcodes `connect-src localhost:4000`, there is no UI for SOAP signing, and booking is gated by doctor availability.

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 11)

### Clinical / UX
- **Patient merge dashboard UI:** completes the duplicate→merge workflow (backend landed cycles 8 + 10). A "Duplicates" action on the patients page opens a modal that lists duplicate groups from `GET /patients/duplicates` (criterion, masked identifiers, suggested survivor), lets a CLINIC_OWNER pick survivor + duplicate (pre-selected from the suggestion), confirm with an explanation that the source is retired not deleted, and `POST /patients/merge` — then shows a per-relation repoint summary and refreshes. Role-gated (list: owner/doctor/nurse/receptionist; merge: CLINIC_OWNER only), with friendly 403/404/409 handling and full sq+en i18n (55 new keys, strict-parity clean).
- **Dentistry odontogram (backend):** new `OdontogramEntry` model (FDI two-digit notation, current-chart per tooth via `@@unique([tenant_id, patient_id, tooth_number])`) + migration `20261224000000` with **RLS enabled + FORCE**. `GET /emr/odontogram/:patientId` returns the full 52-tooth chart (unrecorded teeth are `recorded=false`, deliberately not assumed healthy); `PUT /emr/odontogram/:patientId/:toothNumber` upserts a tooth's condition/procedure. FDI validity enforced by a DB CHECK **and** an API 400 (empirically verified: CHECK constraints cause zero Prisma migrate-diff drift). Roles: read DOCTOR/NURSE/CLINIC_OWNER/PATIENT(self), write DOCTOR/CLINIC_OWNER. Audited (`RECORD_/UPDATE_ODONTOGRAM_ENTRY`). The tooth-chart UI is a later frontend cycle.

### Interoperability
- **FHIR write slice (Observation):** `POST /fhir/Observation` accepts a FHIR Observation (raw `application/fhir+json`, 201 with the created row re-mapped through the read mapper). Strictly validated — only `status=final`, one of the 7 vital LOINC codes selects the target `vital_signs` column, `value[x]` unit must agree with the LOINC UCUM unit (no silent conversion/coercion), `subject` Patient reference resolves **within the tenant** (unknown and cross-tenant both 404, no existence leak). Gated to CLINIC_OWNER/DOCTOR/NURSE (stricter than FHIR reads), audited `FHIR_OBSERVATION_CREATE`. All 12 read resources untouched; CapabilityStatement now truthfully advertises `create` for Observation only.

### Verification (cycle 11)
- Backend build clean; **824/824 unit tests** (64 suites); frontend build clean; **i18n --strict parity clean**; fresh-DB **22-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; `odontogram_entries` RLS enabled+forced.

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 10)

### Clinical
- **Patient merge (write operation):** completes cycle 8's read-only duplicate detection. New `patients.merged_into_patient_id` self-relation (nullable, ON DELETE SET NULL) + migration `20261223000000`. `POST /patients/merge` (CLINIC_OWNER only, tenant-scoped, single transaction) retires a duplicate SOURCE record into the correct TARGET: re-points ~14 patient_id relations (appointments, vitals, SOAP notes, prescriptions, medication administrations, lab orders, imaging, invoices, documents, recurring appointments, intake forms, recall logs, consent signatures, portal user accounts), **dedupes allergies** against `@@unique([tenant_id, patient_id, allergen])`, **field-merges 1:1 medical_infos** (target wins, list union), and handles the `@@unique([tenant_id, national_id])` collision by clearing the source's national_id *before* moving it to the target (no transient violation). The source row is never deleted (history/audit preserved) and `MERGE_PATIENT` is audited after commit. Duplicate detection now excludes already-merged sources.

### Performance
- **Release-gate thresholding:** k6 baseline (`tests/perf/baseline.js`) now enforces per-endpoint p95/p99 thresholds derived from the measured baseline with ~30% headroom, plus an aggregate backstop and a zero-failure gate; a breach fails the run (non-zero exit). `scripts/perf-baseline.sh` surfaces the gate (locates k6 off-PATH). Documented in `docs/PERFORMANCE_BASELINE.md` with a re-baselining procedure.

### Docs
- **`docs/folder_structure.md` corrected** against the repo (Next.js 16 not 15, root `prisma/` not `backend/prisma/`, the real 39-module + frontend layout, legacy `database/` tree noted as removed). **`PRODUCTION_READINESS.md`** got a historical-document banner (its `database/schema.sql` line citations refer to a removed file; body findings left intact).

### Verification (cycle 10)
- Backend build clean; **776/776 unit tests** (61 suites); fresh-DB **21-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; merge service reviewed (constraint-ordering, unique-collision, 1:1 merge, transactionality, gating).

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 9)

### Clinical
- **Medication dispensing / pharmacy workflow:** new `MedicationAdministration` model (a dispensing record: patient, optional prescription/item link, medication_name, quantity, dispenser, status, notes) + migration `20261222000000` with **RLS enabled + FORCE** and the standard tenant-isolation policy. Endpoints: `POST /medications/administrations` (dispense), `GET /medications/administrations/:patientId` (per-patient dispensing history, PATIENT-self scoped), `GET /medications/administrations` (tenant-scoped paginated list). Audit action `DISPENSE_MEDICATION`. Completes the medication module arc (catalog → history → dispensing).
- **PrescriptionAudit tenant FK:** the bundled schema hardening adds the missing `prescription_audits.tenant_id -> tenants(id)` FK.

### Demo / Dev environment
- **Demo seed now creates the plan catalog:** the seeder upserts all five plans (FREE/BASIC/PRO/PREMIUM/ENTERPRISE) with all features enabled + tiered limits. **Fixes a real bug:** `SubscriptionGuard` resolves a tenant's plan by name and checks `plan.features`, but the demo seed created no `Plan` rows — so every `@RequireFeature` route (billing, lab, imaging, ai_assist, telemedicine) returned **403** for the seeded demo tenant. Verified at runtime: plans created, demo tenant references PRO. (Prices intentionally left at 0 — pricing is a business decision, not demo data.)

### Docs
- **README quickstart drift corrected:** `db:seed` description (it is the Prisma/TS seeder, not psql), env template path (`backend/.env.example`), and the missing root `npm install` step. A full-repo audit confirmed no actionable legacy `database/` SQL instructions remain in docs/ or README (remaining mentions are intentional historical/deprecation notes).

### Verification (cycle 9)
- Backend build clean; **748/748 unit tests** (59 suites); fresh-DB **20-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; `medication_administrations` RLS enabled+forced confirmed; seeder plan catalog verified at runtime.
- (Cycle-8 performance work finalized separately: env-configurable rate limits with unchanged defaults + per-endpoint k6 baseline — see `docs/PERFORMANCE_BASELINE.md`, commit c8aa5ed.)

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 8)

### Billing
- **Dedicated `InvoiceStatus.REFUNDED`:** a full refund now moves the invoice to `REFUNDED` (migration `20261221900000`) instead of conflating it with administrative `CANCELLED`. Partial refunds still leave the invoice `PAID`. Balances and aging exclude both `CANCELLED` and `REFUNDED`; re-refund protection covers both terminal states. The reports-export status label map gained `REFUNDED` (the only exhaustive `InvoiceStatus` map).

### Clinical
- **Medication history (read-only):** `GET /medications/history/:patientId` returns a patient's chronological medication timeline (prescriptions + items + prescriber + catalog link), staff-role or PATIENT-self scoped, tenant-scoped. Dispensing/pharmacy workflow deferred (needs its own model — documented).
- **Duplicate patient detection (read-only):** `GET /patients/duplicates` surfaces likely duplicates within a tenant (same national_id, same phone, or same normalized name + date-of-birth), with identifiers masked and a suggested primary (earliest record). Detection only — the merge/write operation is deferred to a schema cycle.

### Performance
- **Rate limits made env-configurable:** `GenericRateLimitGuard` now reads `RATE_LIMIT_READS_PER_MIN` (default 30), `RATE_LIMIT_WRITES_PER_MIN` (default 5), `RATE_LIMIT_GENERIC_WINDOW_MS` (default 60000). **Defaults unchanged** — production behavior is identical unless explicitly overridden. `scripts/perf-baseline.sh` raises them for the throwaway perf stack.
- **First measured k6 baseline:** 1,029 requests, **0% failure**, p50 31.3 ms / p90 106.4 ms / p95 141.8 ms / max 960.5 ms across health + patients + appointments + invoices (`tests/perf/results.json`; `docs/PERFORMANCE_BASELINE.md`).

### Verification (cycle 8)
- Backend build clean; **734/734 unit tests** (58 suites); fresh-DB migration chain (19 migrations) zero drift; billing 52/52, medication history 7/7, duplicate detection 21/21.

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 7)

### Interoperability (FHIR completion)
- **FHIR R4 layer completed to the full 12-resource set** from the master spec: added **MedicationRequest** (per prescription item, with dosage instructions), **ServiceRequest** (lab orders), **DiagnosticReport** (lab results, final/preliminary by validation state), and **DocumentReference** (documents with category + attachment pointer). Pure unit-tested mappers; tenant-scoped; read-only. CapabilityStatement now advertises all 12 resources. FHIR tests: 29 mapper + 11 service.

### Performance baseline (tooling + finding)
- Perf scripts made **cookie-aware** (the access token is an HttpOnly `accessToken` cookie removed from the body) and **rate-limit-aware** (separate 2xx / 429 / 401-403 / other; latency on 2xx only). Verified login + all target paths against the seeded demo stack.
- **Finding:** the default `GenericRateLimitGuard` (30 reads/min, 5 writes/min) makes sustained load-testing measure 429 rejections, not endpoint latency. A meaningful baseline requires a perf-env rate-limit override or low-rate sequential sampling. Corrected `docs/PERFORMANCE_BASELINE.md` accordingly (withdrew the earlier rate-limit-contaminated health numbers).

### Verification (cycle 7)
- Backend build clean; **706/706 unit tests** (55 suites); FHIR fully green (29 mapper + 11 service tests). No frontend changes this cycle.

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 6)

### Interoperability
- **FHIR R4 read-only layer:** new `fhir` module — `GET /fhir/metadata` (CapabilityStatement), `GET /fhir/:ResourceType` (searchset Bundle), `GET /fhir/:ResourceType/:id` (read). Implements Patient, Practitioner, Organization, Appointment, Encounter, Condition, AllergyIntolerance, and Observation (LOINC-coded vital signs) via pure, unit-tested mappers. Tenant-scoped + staff-role-guarded; emits raw `application/fhir+json` through a new backward-compatible `@RawResponse()` opt-out of the response envelope. Read-only; write operations and the remaining resources (MedicationRequest, ServiceRequest, DiagnosticReport, DocumentReference) are documented follow-ups.

### Billing
- **Partial refunds:** `POST /billing/invoices/:id/refund` now accepts an optional `amount`. Partial refunds book a negative payment and leave the invoice PAID (outstanding drops automatically); full refunds keep the CANCELLED terminal state. The refundable balance is capped by prior refunds so an invoice can never be over-refunded. No schema change.

### Internationalization
- **AST-based fallback removal (completion of cycle 5):** a ts-morph codemod (`scripts/codemod-strip-fallbacks-ast.mjs`) removed the remaining **139 static inline fallbacks** (mostly multi-line / JSX-apostrophe lines the line-based pass couldn't parse safely). Inline-fallback calls are now **2** (both dynamic `defaultValue` expressions, deliberately kept). Frontend build + `check-i18n --strict` green.

### Demo data & performance
- **Clinical demo seeder:** `backend/scripts/seed-demo-clinical.ts` (wired into `npm run seed`) populates a realistic synthetic clinic — 10 patients, 14 appointments, SOAP notes (3 signed), diagnoses, prescriptions (2 finalized), lab orders/results (validated), vitals, allergies, invoices/payments — idempotently and tenant-scoped. Verified against a throwaway PostgreSQL 16.
- **Performance baseline:** `tests/perf/baseline.js` (k6) + `tests/perf/smoke-load.mjs` (dependency-free) + `scripts/perf-baseline.sh` (local throwaway stack). First measured baseline (health endpoint, 3 VUs): **15,639 requests, p50/p95/p99 = 1.6 / 3.7 / 8.0 ms**. `docs/PERFORMANCE_BASELINE.md` documents methodology + re-run.

### Honesty labeling
- `GET /integrations/status` now reports **telemedicine** explicitly as metadata-only (session + room-token records; no video/media provider connected).

### Verification (cycle 6)
- Backend build clean; **695/695 unit tests** (55 suites); e2e **23/23**; fresh-DB **18-migration chain zero drift**; frontend production build clean; i18n `--strict` exit 0; fallback checker exit 0 (2 dynamic kept).

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 5)

### Clinical / product
- **Medication catalog (tenant-scoped formulary):** new `Medication` model + `medication` module (GET/POST/PATCH/DELETE `/medications`, tenant-scoped, role-guarded, audited). Prescriptions can now reference a catalog entry via optional `PrescriptionItem.medication_id` (SetNull on delete); drug-safety matching now also checks the catalog name/generic_name against patient allergies. Migration `20261221700000` (also adds the missing `prescription_audits` tenant FK). Catalog starts empty — no invented national drug data; clinics add their own formulary.
- **SOAP amendment metadata is now real:** `amendSoap` stamps the original note's `amendment_reason` + `superseded_by`. Migration `20261221800000` refines the signed-note trigger so a SIGNED note accepts **metadata-only** updates (amendment_reason/superseded_by/updated_at) while clinical content, status, and signature columns remain immutable (verified live: clinical edit blocked, metadata stamp allowed, status change blocked, DRAFT editable).
- **Billing refunds + balances + aging + price list:** `POST /billing/invoices/:id/refund` (full-refund MVP: negative payment + CANCELLED terminal state + authoritative REFUND_INVOICE audit; re-refund rejected), `GET /billing/balances` (per-patient outstanding), `GET /billing/aging` (current/1-30/31-60/61-90/90+ buckets), `GET /billing/services` (active BillingItems as the price list). No schema change; partial refunds + a dedicated REFUNDED invoice status are documented follow-ups.

### Security
- **Public booking portal tenant validation (SEC-09 completion):** every public booking route now verifies the `tenant_id` exists and is active before any DB work, rejecting with a generic 404 "Invalid or inactive clinic" (no existence/suspension leak). Cancellation-token flow untouched; token errors still 401 first.

### Internationalization
- **Inline fallback literals stripped:** `scripts/codemod-strip-fallbacks.mjs` removed **659 redundant static fallbacks** across 64 files so the locale bundles are the single source of truth (static fallback calls 798 → 139). Dynamic fallbacks and multi-line/JSX-apostrophe lines are deliberately preserved (139 remain, 21 DIFFERS — the cleanup worklist for a future AST pass). Two dynamic `defaultValue` concatenations briefly mangled by a first codemod draft were restored; the codemod was hardened to skip non-literal `defaultValue` values and re-runs are idempotent. Report: `audit-reports/phase0-2026-12/i18n-fallback-removal.md`.

### Database / repo hygiene
- **Legacy `database/` tree retired:** `schema.sql`, `seed.sql`, and `migrations/00x_*.sql` deleted (recoverable from git history); `database/DEPRECATED.md` rewritten. The Prisma migration chain is now the single source of truth. Root `db:seed`/`seed` scripts re-pointed to the Prisma/TS seeder; README + docs updated. Demo-data gap (clinical seed rows not ported to the TS seeder) is documented, not invented.

### Testing & integration fixes
- Backend e2e booking mock updated for the new tenant validation (`is_active:true`); full e2e green at 23/23.
- Billing service spec DI fixed (missing AuditService provider) + new specs for refund/balances/aging/price list (24/24).

### Verification (cycle 5)
- Backend build clean; **662/662 unit tests** (53 suites); e2e **23/23**; fresh-DB **18-migration chain zero drift, zero orphans**; RLS isolation **12/12**; immutability triggers **7/7**; SOAP-metadata trigger **4/4 live**; i18n `--strict` exit 0; fallback checker exit 0; frontend production build clean.

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 4)

### Database hardening (defense in depth)
- **Tenant scoping on child tables + DB-level cross-tenant rejection:** `prescription_items`, `invoice_items`, `payment_plan_installments`, and `user_sessions` gained a `tenant_id` column (backfilled from the parent, NOT NULL when no orphans), a plain tenant index, a simple `tenant_id → tenants(id)` FK, and RLS. A `BEFORE INSERT/UPDATE` trigger (`enforce_child_tenant_match`) rejects any child row whose parent belongs to a different tenant (SQLSTATE 42501). Migration `20261221600000`.
  - **Integrator note:** the first draft used composite FKs `(tenant_id, parent_id)`, which Prisma's data model cannot represent — they caused permanent `migrate diff` drift. Rewritten to the Prisma-compatible simple-FK + trigger form; **zero drift restored** and the trigger verified live (cross-tenant `invoice_item` rejected).
- **Real cross-tenant vulnerabilities fixed** in `payment-plan.service.ts` (found during the sweep): `recordPayment` (any tenant could mark another tenant's installment PAID), `cancel` (unscoped plan update), and `findByInvoice` (unscoped cross-tenant read) are now tenant-scoped.

### Frontend security
- **Nonce-based CSP:** per-request nonce via middleware; `'unsafe-inline'` removed from `script-src` (kept in `style-src`). Next.js auto-nonces its own scripts; the one first-party inline script (next-themes theme) is plumbed with the nonce. Verified on prod + dev builds (0 unnonce scripts on `/`, `/login`, `/terms`, `/privacy`, `/register`); nonce rotates per request. Google Sign-In / Jitsi load external allowlisted scripts (third-party CSPs govern them) — a manual browser smoke-test of those two flows is advised.

### Clinical workflow
- **Lab order deletion respects the validation lock:** `deleteOrder` now rejects (409) while any result is validated, guiding to reopen first.
- **SOAP audit de-duplicated:** the audit interceptor no longer emits a generic `CREATE_SOAP_NOTE` for `POST /emr/soap/:id/sign` and `/amendments` — the service's authoritative `SIGN_SOAP_NOTE` / `AMEND_SOAP_NOTE` entries stand alone.

### Testing & tooling
- **E2E for the cycle-3 security workflows:** `backend/test/booking-lab-flows.e2e-spec.ts` (11 tests, DB-free, real AppModule + real guard chain) — booking cancellation token (issue / valid / tampered / foreign-tenant / missing) and lab validation lock (validate / re-validate 409 / edit-locked 409 / reopen / edit-after-reopen).
- **Backend e2e made deterministic:** `test:e2e` now runs `--runInBand` (parallel workers contended on the shared in-memory rate limiter, causing an intermittent failure; sequential is stable at 23/23).

### Ops readiness (artifacts; execution still requires production access)
- **`docs/RLS_ROLLOUT.md`** — staged RLS activation runbook with pre-flight, per-step verification, and rollback.
- **`docs/CREDENTIAL_ROTATION.md`** — rotation checklist (Redis history leak, demo accounts, JWT/admin/signing/MFA secrets, repo-visibility decision).
- **`scripts/rls-rollout.sh`** — guarded, idempotent RLS activation helper (explicit flag, mandatory backup, read-only probes, rollback on failure).
- **`scripts/restore-drill.sh`** — backup restore drill into a throwaway DB (addresses "DR unproven").
- **`deploy.sh` + CI deploy now run migrations as the database OWNER** (not the post-cutover non-superuser app role), so DDL keeps working after the RLS switch.

### i18n
- **Fallback-literal inventory:** `scripts/check-i18n-fallbacks.mjs` + `audit-reports/phase0-2026-12/i18n-fallback-inventory.md` classify all 798 inline-fallback `t()` calls: **97 DIFFERS** from the bundle values (latent bugs / terminology-review candidates), 0 key-missing. Feeds the terminology review before fallback removal.

### Verification (cycle 4)
- Backend build clean; **612/612 unit tests** (51 suites); e2e **23/23** (`--runInBand`); fresh-DB **16-migration chain zero drift**; RLS isolation **12/12**; immutability triggers **7/7**; tenant-match trigger verified live; i18n `--strict` exit 0; fallback checker exit 0; frontend production build clean; CI YAML + all shell scripts validated.

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 3)

### Security & clinical workflow
- **Booking cancellation ownership token (SEC-09):** the public booking portal now issues a stateless HMAC-SHA256 cancellation token (bound to appointment + tenant, timing-safe verification, optional TTL via `CANCELLATION_TOKEN_TTL_MINUTES`) at booking time; `POST /booking/:id/cancel` requires it. Public frontend booking page displays/copies the token, persists it client-side, and offers a cancel action. No schema change. Set `CANCELLATION_TOKEN_SECRET` in production (falls back to `PRESCRIPTION_SIGNING_KEY` with a startup warning).
- **Lab result validation workflow:** results can no longer be edited after sign-off. New `POST /labs/results/:id/validate` and `POST /labs/results/:id/reopen` (reason required) with `VALIDATE_LAB_RESULT`/`REOPEN_LAB_RESULT` audit entries. The lock is authoritative on new `LabResult.validated_at`/`validated_by` columns (migration `20261221500000_add_lab_result_validation`) — chosen over audit-trail derivation so the lock cannot be lost if an audit write fails. Editing a validated result returns 409 until reopened.
- **Storage plan limit enforced:** `max_storage_mb` (long-standing open finding) is now enforced on document upload via the shared `assertPlanLimit` helper (additive optional `additionalAmount` parameter; existing max_users/max_patients callers unaffected).
- **Admin lockout counters:** `platform_admins` failed-login increment/reset raw writes wrapped in `runWithoutRls` for consistency with the RLS rollout.

### Internationalization
- **All 179 missing translation keys added** to en+sq bundles (1,508 → 1,687 keys each, exact parity); CI `i18n-parity` job flipped to `--strict` (fails on any used-but-missing key). ~12 Albanian medical/UI terms flagged for human review (see plan §9).

### Docs & housekeeping
- README corrected: Prisma migrations are the single source of truth (legacy `database/` tree marked DEPRECATED with a marker file), accurate stack versions, demo-credential warning, new test commands, audit-report links.

### Verification (cycle 3)
- Backend build clean; **599/599 unit tests** (51 suites); fresh-DB **15-migration chain** applies with **zero schema drift**; RLS isolation **12/12**; immutability triggers **7/7**; i18n **--strict** exit 0; frontend production build clean.

## [Unreleased] — 2026-12-21 (Phase 0 remediation cycle 2)

### Clinical record integrity (P0)
- **SOAP note sign/finalize lifecycle + amendments:** SOAPNote gains `status` (DRAFT/SIGNED), `signed_by`, `signed_at`, `amendment_reason`, `superseded_by`; new `soap_note_amendments` table (migration `20261221300000_soap_note_lifecycle`, idempotent). New endpoints: `POST /emr/soap/:id/sign`, `POST /emr/soap/:id/amendments`, `GET /emr/soap/:id/amendments`; editing a signed note now returns 409; amendments append NEW diagnosis rows (history never destroyed). DB trigger blocks UPDATE/DELETE on SIGNED notes (bypass via `app.bypass_rls` for maintenance).
- **FINALIZED prescriptions frozen:** DB trigger (`20261221400000_freeze_finalized_prescriptions`) blocks UPDATE/DELETE of FINALIZED rows; service returns 409 instead of the old silent edit-and-re-sign. Frontend edit modal gated to DRAFT with a signed/read-only notice; prescriptions list edit-guard fixed (`prescription_status` field).
- **Immutability verified live:** `tests/rls/03_immutability_triggers.sql` — 7/7 assertions on PostgreSQL 16 (signed soap + finalized Rx block UPDATE/DELETE, bypass works, DRAFT stays editable). Wired into `scripts/test-rls.sh` + CI.

### RLS readiness
- **Migration chain made genuinely reproducible:** the `20261221000000` alignment migration was regenerated from a CLEAN database (the cycle-1 version had been generated against a dirty DB and used ALTERs that could never run on a fresh database). It now creates the 12 missing tables + `SmsStatus` enum and applies the full column/FK/index drift — fresh `prisma migrate deploy` (14 migrations) reaches a database structurally identical to `prisma/schema.prisma` (`migrate diff` exit 0).
- **Background jobs wrapped for RLS:** `billing.processOfflineInvoices` (the only unwrapped cross-tenant raw-SQL path) now runs its scan under `runWithoutRls` and per-invoice work under `runWithTenant`, with the external DPT call kept outside any DB transaction. Recall + monitoring raw SQL verified already wrapped.
- **`deploy.sh` no longer echoes demo credentials** — replaced with a production warning.

### API & security coverage
- **Allergy CRUD API:** `GET/POST /patients/:patientId/allergies`, `PATCH/DELETE /patients/allergies/:id` — tenant-scoped, role-guarded, DTO-validated, audited (CREATE/UPDATE/DELETE_ALLERGY); structured allergies feed the existing prescription drug-safety checks automatically.
- **Audit coverage closed (SEC-11):** consent signing, queue check-in/status changes, telemedicine start/end, and inventory stock movements now emit audit entries (allowlist extended; queue controller was missing the interceptor entirely); `AuditService.log()` failures are now loud (Nest Logger.error) instead of silent.
- **E2E guard-chain tests:** `backend/test/guard-chain.e2e-spec.ts` — 12 tests booting the real AppModule + real guard pipeline (DB-free): admin routes reachable past global guards with a valid admin cookie (SEC-02 regression catcher), 401/400/403 matrix for tenant routes, default-deny preserved. Mutation-verified.

### Frontend
- **CSP repaired (FE-01):** removed the malformed embedded TODO comment from `script-src`; directives now valid; `connect-src` extended for dev backend; nonce-based CSP documented as follow-up.
- **5 broken pages migrated to the shared API client (FE-03):** intake, payment-plans, notifications, recurring, monitoring — removed the dead `localStorage` `x-tenant-id` fetch island; added error states + 401 handling; new `common.load_error/save_error/action_error` keys (en+sq parity).
- **i18n parity gate:** `scripts/check-i18n.mjs` (dependency-free) + `i18n-parity` CI job + missing-key worklist report.

### Verification (cycle 2)
- Backend build clean; **572/572 unit tests** (50 suites); e2e guard chain **12/12**; RLS isolation **12/12**; immutability triggers **7/7**; fresh-DB migration chain **zero drift**; frontend production build clean; all shell scripts bash-syntax-checked.

## [Unreleased] — 2026-12-21 (Phase 0 audit + remediation cycle 1)

### Security
- **RLS enforcement (prepared, tested, gated rollout):** new migration `20261221200000_enforce_rls_tenant_isolation` enables + forces Row-Level Security with tenant isolation policies on all 38 tenant tables and makes `audit_logs` append-only (no UPDATE policy; DELETE only via the maintenance bypass). Non-superuser application role script: `prisma/rls_app_role.sql`. Live verification suite: `tests/rls/` (12 assertions, all passing on PostgreSQL 16) + `scripts/test-rls.sh` + CI job `rls-isolation`. Production activation requires the staged rollout in `audit-reports/phase0-2026-12/03-security.md` §5.
- **Platform-admin API lockout fixed:** global guards (Jwt/Roles/TenantHeader) previously denied every `/admin/*` route before `PlatformAdminGuard` could authenticate (no `@Roles` on admin routes + separate admin token secret). Added `@PlatformAdminRoute()` marker; guards now defer to the platform-admin guard chain. Regression tests: `backend/src/common/guards/platform-admin-route.spec.ts`.
- **Removed `reset-passwords.js`** — a committed script that reset every user and platform admin password to a fixed value.
- **Cron endpoints fail closed:** `CRON_SECRET` no longer defaults to `internal-cron-secret`; unset/weak secret disables the endpoints (401) and comparison is timing-safe. Cron shell scripts abort on missing/weak secret.
- **Tenant-scoping refactor:** `booking` (public portal) now runs inside `runWithTenant` transactions; `queue` + `reports-export` use the tenant-scoped `prisma.client`; `admin` platform operations are explicitly wrapped in `runWithoutRls` with annotations.

### Database
- **Migration chain is reproducible again:** fixed `20260628200000_add_recall_feature` (UUID columns referencing TEXT primary keys — could never apply); added `20261221000000_add_missing_tables_from_schema` creating the 12 models that existed in `prisma/schema.prisma` but in no migration (platform_admins, sms_logs, notifications, appointment_status_history, recurring_appointments, patient_intake_forms, invoice_payment_plans, payment_plan_installments, prescription_audits, consent_signatures, billing_items, invoice_share_logs). Fresh `prisma migrate deploy` now yields a complete schema with zero drift.
- Removed stray `@db.Uuid` from `SmsLog` (inconsistent with all other models; made its tenant FK uncreatable).

### CI/CD & Ops
- Backend unit tests are now **gating** in CI (`continue-on-error` removed after the suite was brought to green).
- New `rls-isolation` CI job runs the RLS test suite against a throwaway PostgreSQL 16 database on every change.
- Deploy job now takes a pre-deploy database backup and runs `prisma migrate deploy` explicitly, with failure messaging.
- `deploy.sh` .env generation now includes `ADMIN_JWT_SECRET` and `CRON_SECRET` (compose hard-requires them) and writes literal SMTP values (Compose does not expand `${VAR:-default}` inside .env files).
- `scripts/audit-retention.sh` now targets the correct endpoint (`/cron/audit-purge?retention_days=`); the cron endpoint re-accepts the retention-days override.

### Tests
- Backend suite green: 45 suites / 495 tests (was 11 failed suites / 66 failed tests at audit start). Stale mocks refreshed across 12 spec files; no production behavior was weakened.

### Documentation
- Phase 0 audit reports: `audit-reports/phase0-2026-12/` (architecture, database, security, frontend/UX, API completeness, operations, consolidated plan with roadmap, dependency map, risk register, testing strategy, agent allocation).

## [Previous] — up to 2026-06-29

See `git log` and `audit-reports/` (June 2026 audit series). Feature branches: scheduling calendar, availability, prescriptions + lab emails, waiting room/SOAP, billing PDF/invoices, tenant branding, role dashboards, notifications/i18n, and associated fixes.
