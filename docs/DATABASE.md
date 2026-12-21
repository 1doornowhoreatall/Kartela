# Kartela.al — Database Guide

**Status:** code-complete and verified; production RLS activation is gated (see §3.4).
**Grounded in:** `prisma/schema.prisma`, the migration chain in `prisma/migrations/`, and the Phase 0 audit (`audit-reports/phase0-2026-12/02-database.md`, `00-CONSOLIDATED-PLAN.md`).
Companions: `docs/SECURITY.md` (security posture), `docs/DECISIONS.md` (why the schema looks like this), `docs/RLS_ROLLOUT.md` (production activation runbook).

---

## 1. Single source of truth: Prisma migrations

- **`prisma/migrations/` is the only schema truth.** The legacy `database/` tree (`schema.sql`, `seed.sql`, hand-written migrations) was **retired in cycle 5** (2026-12-21); only `database/DEPRECATED.md` remains as a marker. Deleted files are recoverable from git history.
- The chain runs from `20240616000000_init` onward and is reproducible from an empty database: fresh `npx prisma migrate deploy` reaches a schema with **zero drift** vs `prisma/schema.prisma` (verified every Phase 0 cycle; the cycle-14 verification covered a **22-migration chain** — the chain keeps growing as Phase 1 work lands, so treat any migration count in docs as a snapshot, not a constant).
- Idempotency convention: hand-written SQL migrations use `IF EXISTS / IF NOT EXISTS` guards so they are safe to re-run.
- **TEXT ids everywhere.** Every model uses `id String @id @default(uuid())` — a UUID value stored as TEXT, never a PostgreSQL `uuid` cast. (A past migration typed some columns `@db.Uuid` against TEXT primary keys and could never apply; fixed in cycle 1 — see `CHANGELOG.md`.)
- **UTC timestamps.** All `created_at` / `updated_at` are Prisma `DateTime` → PostgreSQL `timestamp(3)`, stored in UTC.
- Client generation: `npm run prisma:generate` (output `backend/node_modules/.prisma/client`).

## 2. Domain groups

All tenant-scoped tables carry a `tenant_id` column with an FK to `tenants(id)` and an index. Model list below; full definitions in `prisma/schema.prisma` (deliberately not reproduced here).

| Group | Models | Notes |
|-------|--------|-------|
| SaaS / tenants | `Tenant`, `Plan`, `Subscription`, `SubscriptionPayment` | One row per clinic; plan catalog + PokPay subscription payments. `PlatformAdmin` is platform-level (no `tenant_id`). |
| Identity / users | `User`, `UserSession` | Roles via `UserRole` enum; MFA secret + recovery codes; refresh-token hash; lockout counters. Sessions carry `tenant_id` + cross-tenant trigger (§3.3). |
| Patients | `Patient`, `MedicalInfo`, `Allergy`, `PatientIntakeForm`, `ConsentSignature` | `@@unique([tenant_id, national_id])`; merge support via `merged_into_patient_id` (§5). |
| Practitioners | `User` (staff roles), `DoctorAvailability`, `DoctorTimeOff`, `DoctorBreak` | Weekly availability, leave blocks, breaks — all tenant-scoped. |
| Scheduling / appointments | `Appointment`, `AppointmentStatusHistory`, `RecurringAppointment` | Status lifecycle `BOOKED → … → COMPLETED/CANCELLED/NO_SHOW`; every status change appends to the history table. |
| Clinical | `SOAPNote`, `Diagnosis`, `SOAPNoteAmendment`, `VitalSign`, `OdontogramEntry`, `OdontogramHistory` | SOAP sign/amend lifecycle (§4); odontogram = current chart (FDI notation) + append-only history. |
| Medication | `Medication`, `Prescription`, `PrescriptionItem`, `PrescriptionAudit`, `MedicationAdministration` | Tenant-scoped formulary (starts empty by design — no national drug data is seeded); prescription lifecycle DRAFT → FINALIZED frozen at DB level (§4); dispensing records. |
| Lab / Imaging | `LabOrder`, `LabResult`, `ImagingOrder` | Lab results have an authoritative validation lock (`validated_at`/`validated_by`, migration `20261221500000`). Imaging is **metadata-only** (order records + PACS pointers; no PACS/DICOM integration connected). |
| Documents | `Document` | File metadata + URL, category enum; upload enforces the tenant plan's `max_storage_mb`. |
| Finance / billing | `Invoice`, `InvoiceItem`, `Payment`, `InvoicePaymentPlan`, `PaymentPlanInstallment`, `BillingItem`, `InvoiceShareLog` | Fiscal fields (`fiscal_code`, `fiscal_url`) for Albanian DPT fiscalization (provider is a stub by default); `InvoiceStatus.REFUNDED` is distinct from `CANCELLED`. |
| Clinic operations | `InventoryCategory`, `InventoryItem`, `InventoryMovement`, `RecallLog`, `Notification`, `NotificationPreference`, `SmsLog` | Stock ledger (append-only movements), recall sweep log, in-app/SMS notification plumbing. |
| Security / audit | `AuditLog` | Append-only (§5). |
| Integrations | `TelemedicineSession`, `TelemedicineMessage` | **Metadata-only** (room name/token records; no video provider connected — labeled as such at `GET /integrations/status`). FHIR R4 is a read-through interop layer with **no FHIR-shaped tables** (see `docs/DECISIONS.md` D-07). Content tables (`BlogPost`, `HelpArticle`) are global, not tenant-scoped. |

## 3. Tenant isolation: PostgreSQL Row-Level Security

### 3.1 The policies

Migration `20261221200000_enforce_rls_tenant_isolation` runs `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` and installs a `tenant_isolation` policy on every tenant table (38 tables in that migration; models added later — e.g. `medication_administrations`, `odontogram_entries`, `odontogram_history` — get the same treatment in their own migrations). Policy shape:

```sql
USING (
  current_setting('app.bypass_rls', true) = 'true'
  OR tenant_id = current_setting('app.current_tenant_id', true)
)
```

- **Fail-closed:** if neither setting is present, `tenant_id = ''` matches nothing — an unset context sees zero rows, not all rows.
- `app.current_tenant_id` is set **transaction-locally** (`set_config(..., true)`), never from browser input.
- `app.bypass_rls = 'true'` is the single maintenance escape hatch (see 3.2).

### 3.2 Application conventions (`backend/src/prisma/prisma.service.ts`)

- **`runWithTenant(tenantId, fn)`** — opens a transaction, sets `app.current_tenant_id`, runs `fn` with the transactional client. This is the normal path for tenant data.
- **`runWithoutRls(fn)`** — sets `app.bypass_rls = 'true'`. Reserved for legitimate cross-tenant operations: login email lookup, registration, password reset, email verification, Google OAuth, platform-admin operations, and background maintenance. **Never for clinical data access.**
- **`prisma.client`** — the request-scoped tenant client used by controllers/services; in production it **throws** if no tenant context is active (dev falls back with a warning).
- **`TenantInterceptor`** (`backend/src/common/interceptors/tenant.interceptor.ts`) wraps each authenticated request in `runWithTenant(user.tenant_id)` and publishes the tenant context (AsyncLocalStorage) for the duration of the request.

### 3.3 Child tables: tenant-match triggers

`prescription_items`, `invoice_items`, `payment_plan_installments`, and `user_sessions` carry a simple `tenant_id → tenants(id)` FK plus a `BEFORE INSERT/UPDATE` trigger **`enforce_child_tenant_match`** (migration `20261221600000_composite_tenant_fks`) that rejects (SQLSTATE `42501`) any child row whose parent belongs to a different tenant. These are *not* composite FKs: Prisma cannot represent composite FKs and they caused permanent `migrate diff` drift, so the DB-level guarantee is implemented with a trigger instead (decision D-04 in `docs/DECISIONS.md`).

### 3.4 Production status — gated

The RLS SQL is applied by the migration chain, but RLS only *binds* the application when it connects as a **non-superuser** role (superusers and `BYPASSRLS` roles ignore RLS even with `FORCE`). The dedicated role is created by `prisma/rls_app_role.sql` (`kartela_app`, `NOSUPERUSER NOBYPASSRLS`, DML-only grants). Migrations must still run as the owner role (DDL needs ownership).

**The staged production activation has not been executed** — it requires production access and is gated behind credential rotation. Runbook: `docs/RLS_ROLLOUT.md` (+ `scripts/rls-rollout.sh`). Until cutover, tenant isolation is enforced at the application layer (tenant-scoped queries + the child-table triggers above).

### 3.5 Verification

- `tests/rls/01_seed_isolation_data.sql` + `02_isolation_assertions.sql` — **12/12** live isolation assertions on PostgreSQL 16 as `kartela_app`; CI job `rls-isolation`.
- `tests/rls/03_immutability_triggers.sql` — **7/7** immutability assertions; run via `scripts/test-rls.sh`.

## 4. Signed-record immutability (DB triggers)

Signed medical records cannot be silently altered. Both triggers honour the same `app.bypass_rls = 'true'` maintenance escape hatch and are covered by the 7/7 immutability suite.

| Record | Trigger | Migration | Behaviour |
|--------|---------|-----------|-----------|
| SOAP notes | `prevent_signed_soap_note_modification` | `20261221300000_soap_note_lifecycle` (refined by `20261221800000_soap_amendment_metadata`) | Blocks UPDATE/DELETE while `status = 'SIGNED'` (signing itself passes: OLD row is still DRAFT). Refined to allow **metadata-only** updates (`amendment_reason`, `superseded_by`, `updated_at`) while clinical content, status, and signature columns stay immutable. |
| Prescriptions | `freeze_finalized_prescriptions` | `20261221400000_freeze_finalized_prescriptions` | Blocks UPDATE/DELETE of any row already `FINALIZED` (covers item edits, re-signing, status reversions, cancel flips, hard deletes). DRAFT → FINALIZED still works. |

**Corrections never overwrite:** a signed SOAP note is corrected by appending a `SOAPNoteAmendment` row (changed diagnoses are inserted as NEW diagnosis rows; history is never destroyed), and a finalized prescription is corrected by creating a new prescription version. Audit actions `SIGN_SOAP_NOTE` / `AMEND_SOAP_NOTE` are emitted authoritatively by the service.

Related append-only history: `OdontogramHistory` (one row appended per tooth-chart upsert, in the same transaction), `PrescriptionAudit`, `AppointmentStatusHistory`, `InventoryMovement`.

## 5. Audit logs (append-only)

`audit_logs` is append-only **at the database level**: the RLS migration grants `audit_logs_select` + `audit_logs_insert` policies and installs **no UPDATE policy** (UPDATE denied for everyone); DELETE is allowed only under `app.bypass_rls` (retention purge). Writes go through `AuditService` (`backend/src/modules/audit/audit.service.ts`), which logs via `runWithoutRls` (auth flows may lack tenant context) and logs failures loudly (SEC-11) instead of swallowing them. Retention purge is triggered by `POST /cron/audit-purge` (fail-closed `CRON_SECRET`). Audited-action coverage and PHI/sensitive-field redaction are documented in `docs/SECURITY.md`.

## 6. What is production-gated

- **RLS cutover** (non-superuser role switch) — runbook ready, execution pending production access: `docs/RLS_ROLLOUT.md`.
- **Restore drill against a real production backup** — tooling ready (`scripts/restore-drill.sh`), run gated: `docs/PHASE1_LAUNCH_READINESS.md` §3.
- Everything else in this guide (migrations, triggers, append-only audit) is code-complete and CI-verified.
