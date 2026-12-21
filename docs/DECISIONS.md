# Kartela.al — Architecture Decision Log

A lightweight ADR-style log of the key architectural decisions made across the project. Each entry: **Decision → Context → Consequences**. Grounded in `audit-reports/phase0-2026-12/00-CONSOLIDATED-PLAN.md` (cycles 1–14) and `CHANGELOG.md`; implementation detail lives in `docs/DATABASE.md`, `docs/SECURITY.md`, and the code.

New decisions should be appended here (highest number first is fine — this log is chronological).

---

## D-01 — Prisma migrations are the single schema truth

**Decision:** `prisma/migrations/` (+ `prisma/schema.prisma`) is the only source of truth for the database schema. The legacy `database/` tree (`schema.sql`, `seed.sql`, hand-written SQL migrations) was retired in cycle 5 (2026-12-21); only `database/DEPRECATED.md` remains.
**Context:** Phase 0 found **three competing schema truths**: 12 of 47 models existed in `prisma/schema.prisma` but in no migration; the legacy SQL tree had diverged; and the recall migration used UUID columns against TEXT primary keys so it could never apply. `deploy.sh` only ever ran `prisma migrate deploy`, so the legacy RLS SQL was never executed in production either.
**Consequences:** one reproducible path (`npx prisma migrate deploy` from an empty DB, zero `migrate diff` drift, verified every cycle); hand-written SQL migrations must be idempotent and Prisma-compatible (see D-04); the fresh-DB drift gate runs every cycle to catch re-emergence (risk R10 closed by retirement). Deleted legacy files remain recoverable from git history.

## D-02 — TEXT ids everywhere (no UUID casts)

**Decision:** every primary key is `id String @id @default(uuid())` — a UUID value stored as **TEXT**. No PostgreSQL `uuid` column types.
**Context:** mixed typing broke the migration chain (UUID columns referencing TEXT primary keys — the recall-feature migration could never apply) and made FKs impossible to create (e.g. `SmsLog.tenant_id` with a stray `@db.Uuid`).
**Consequences:** one id type across the whole schema and all hand-written SQL (triggers, RLS policies, merge re-pointing); `@db.Uuid` annotations are forbidden; the fixed chain is reproducible from an empty database.

## D-03 — Tenant isolation via RLS + transaction-local context (never browser-supplied tenant_id)

**Decision:** tenant identity comes exclusively from the **verified JWT** and is pushed into PostgreSQL as a transaction-local setting (`SELECT set_config('app.current_tenant_id', …, true)` via `PrismaService.runWithTenant` / `TenantInterceptor`). Isolation is enforced by `ENABLE + FORCE` RLS with a `tenant_isolation` policy on every tenant table, failing closed when no context is set. Cross-tenant operations must go through the explicit, annotated `runWithoutRls` escape hatch.
**Context:** at audit start, isolation rested 100% on application-level `tenant_id` filters (risk R1, CRITICAL); earlier code paths read tenant id from client headers (a removed `x-tenant-id` localStorage island existed in 5 frontend pages). RLS was designed but never enforced (superuser connection + never-applied SQL).
**Consequences:** a code-level filter bug can no longer leak cross-tenant data *once RLS is active*; `app.bypass_rls` is the single, auditable maintenance escape hatch (also used by the immutability triggers); production activation is **gated** on the non-superuser `kartela_app` role cutover (`docs/RLS_ROLLOUT.md`) and must follow credential rotation (dependency map).

## D-04 — Tenant-consistency on child tables via triggers, not composite FKs

**Decision:** child tables (`prescription_items`, `invoice_items`, `payment_plan_installments`, `user_sessions`) carry a simple `tenant_id → tenants(id)` FK plus a `BEFORE INSERT/UPDATE` trigger (`enforce_child_tenant_match`, SQLSTATE `42501`) rejecting rows whose parent belongs to another tenant. Composite FKs `(tenant_id, parent_id)` were **rejected**.
**Context:** the cycle-4 draft used composite FKs, but Prisma's data model cannot represent them — they produced permanent `migrate diff` drift and broke the zero-drift property. The sweep also found real cross-tenant vulnerabilities in `payment-plan.service.ts` (unscoped read/write paths), now fixed.
**Consequences:** DB-level cross-tenant rejection with no drift (triggers, like RLS policies, live outside Prisma's model); the fresh-DB drift gate is what caught the first draft; `PrescriptionAudit` (has `tenant_id`, no trigger yet) is a known composite-FK candidate carried forward.

## D-05 — Signed-record immutability via DB triggers + amendment sub-resources

**Decision:** signed medical records are immutable **at the database level**: a trigger blocks UPDATE/DELETE of `SIGNED` SOAP notes and `FINALIZED` prescriptions. Corrections go through append-only sub-resources — `SOAPNoteAmendment` rows (changed diagnoses inserted as NEW rows) and new prescription versions. No silent overwrites anywhere.
**Context:** at audit start SOAP notes were silently editable forever, diagnoses were destroyed by delete-and-recreate on every edit, and finalized prescriptions were happily edited-and-re-signed (risk R3, CRITICAL clinical/legal). Prescriptions already had the DRAFT → FINALIZED + signature pattern; SOAP mirrored it (cycle 2).
**Consequences:** integrity survives application bugs and direct DB access (minus the documented `app.bypass_rls` maintenance hatch); the signed-note trigger allows **metadata-only** updates (`amendment_reason`, `superseded_by`) so amendment bookkeeping doesn't fight immutability (cycle 5 refinement, verified live 4/4); immutability suite 7/7 in CI; audit actions `SIGN_SOAP_NOTE` / `AMEND_SOAP_NOTE` are authoritative service-level entries.

## D-06 — Modular monolith (no premature microservices)

**Decision:** the backend is a single NestJS application with clean module boundaries (auth, patients, emr, billing, labs, booking, fhir, …— see `docs/folder_structure.md`), not a set of services.
**Context:** the Phase 0 architecture assessment found a "GOOD foundation" in the monolith: 37+ modules, clean layering, provider abstraction for external integrations (fiscalization/SMS/signature). The team is small and the domain is tightly coupled (one request often touches scheduling + clinical + billing).
**Consequences:** one deployable, one test suite (833/833 unit tests at cycle 14), simple transactional consistency (tenant transactions span modules); scaling path is vertical + the documented K8s/EKS option (`docs/deployment_and_scaling.md`) rather than service splits; module boundaries keep a future split possible without committing to it now.

## D-07 — FHIR is a read-through interop layer, not a FHIR-shaped database

**Decision:** the FHIR R4 module (`backend/src/modules/fhir/`) maps the **existing domain models** to FHIR resources through pure, unit-tested mappers. There are no FHIR-shaped tables; the domain schema is not reshaped around FHIR.
**Context:** master-spec cycle 5 called for FHIR R4 interoperability (12 resources). Storing FHIR natively would duplicate the EMR's data, complicate immutability/audit semantics, and fight the tenant model.
**Consequences:** reads are always consistent with the EMR (single source of truth); `CapabilityStatement` advertises the real resource set; raw `application/fhir+json` via the `@RawResponse()` envelope opt-out. Current state (honest scope): **12 read resources + Observation write only** (strict LOINC/UCUM validation, tenant-scoped subject resolution); broader writes (Condition/AllergyIntolerance, PUT/DELETE/versioning) are carried-forward items, not shipped features.

## D-08 — Demo seed creates the plan catalog (SubscriptionGuard resolves plans by name)

**Decision:** `SubscriptionGuard` resolves a tenant's plan by **`Plan.name`** (matching `Tenant.subscription_plan`) and checks `plan.features`; therefore the demo seeder upserts all five plans (FREE/BASIC/PRO/PREMIUM/ENTERPRISE) with features enabled.
**Context:** cycle 9 found a real bug: the seeder created no `Plan` rows, so every `@RequireFeature` route (billing, lab, imaging, ai_assist, telemedicine) returned **403** for the demo tenant.
**Consequences:** demo/CI stacks work out of the box (verified at runtime); plan pricing stays 0 in seed data (a business decision, not demo data); any future plan-name change must keep the enum ↔ `Plan.name` mapping in sync.

## D-09 — Patient merge: retire-not-delete + atomic re-point

**Decision:** merging duplicate patients **never deletes the source record**. `patients.merged_into_patient_id` (nullable self-FK, `ON DELETE SET NULL`) marks the source retired; `POST /patients/merge` (CLINIC_OWNER only) re-points ~14 relations in **one transaction**, dedupes allergies, field-merges the 1:1 `medical_infos`, and handles `@@unique([tenant_id, national_id])` collisions by clearing the source's national_id before the move (no transient unique violation). `MERGE_PATIENT` is audited after commit.
**Context:** clinical history and the audit trail must survive deduplication; a hard delete would destroy history and orphan audit references. Read-only duplicate detection (national_id / phone / name+DOB, masked) landed in cycle 8; the write operation completed in cycle 10; the dashboard UI in cycle 11.
**Consequences:** duplicates are never suggested again (detection excludes merged sources); if the survivor is ever deleted, the pointer clears and the source becomes an ordinary record again; the merge is tenant-scoped and role-gated, with a per-relation repoint summary surfaced to the user.

## D-10 — Lab validation lock uses authoritative columns, not audit-trail derivation

**Decision:** `LabResult.validated_at` / `validated_by` are real columns (migration `20261221500000`); the edit lock and the order-deletion lock read these columns directly.
**Context:** the alternative — deriving "is validated" from `audit_logs` — would lose the lock if an audit write failed (audit writes are fail-visible-but-non-fatal by design, so this is a real failure mode).
**Consequences:** the lock cannot be lost to an audit hiccup; validated results return 409 on edit until reopened (reason required); `deleteOrder` respects the same lock (cycle 4).

## D-11 — Tenant-scoped medication formulary that starts empty

**Decision:** the `Medication` catalog is tenant-scoped and **starts empty**; each clinic adds its own formulary. No national drug database is seeded or fabricated. Prescription items may optionally reference a catalog entry (`PrescriptionItem.medication_id`, `SetNull` on delete) while keeping free-text fields authoritative for non-catalog items.
**Context:** Phase 0's grounding rule — never invent clinical reference data. A fabricated national formulary would be unverifiable and clinically risky.
**Consequences:** drug-safety (allergy) matching checks both free-text and catalog names; dispensing records denormalize `medication_name` on purpose (the dispensed drug is recorded as dispensed, independent of later catalog edits); clinics bear the data-entry cost — a deliberate trade.
