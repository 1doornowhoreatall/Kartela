# Phase 0 Audit — Database Layer (Kartela.al EMR)

**Audit date:** 2026-12-21  •  **Auditor:** db-agent (Phase 0 mission 2)  •  **Mode:** read-only static analysis
**Stack assumed:** PostgreSQL 16, Prisma 7 (`@prisma/adapter-pg`), NestJS backend

---

## 1. Executive summary

The Kartela.al database layer has a **good application-level design but a broken deployment story**. The Prisma schema (47 models) is reasonably normalized, every tenant-owned root table carries `tenant_id`, and the service layer consistently filters by tenant. However:

1. **Row-Level Security is effectively OFF in production.** The only deployment path (`deploy.sh` → `prisma migrate deploy`) never executes the RLS SQL that exists in `database/schema.sql` and `database/migrations/001–004`. The two Prisma migrations that do enable RLS (`allergies`, `notification_preferences`) lack `FORCE`, and the app connects as the `kartela` superuser created by the postgres container — superusers bypass RLS unconditionally. Tenant isolation today is **100% application-level**.
2. **There are three competing schema definitions** (Prisma schema, `database/schema.sql`, `database/migrations/*.sql`) with incompatible column types (TEXT vs UUID PKs), divergent constraints, and contradictory delete rules. The raw-SQL RLS migrations cast to `::UUID` and would **fail** against the TEXT-typed Prisma database.
3. **12 of 47 Prisma models have no CREATE TABLE statement in any migration** (`platform_admins`, `sms_logs`, `notifications`, `appointment_status_history`, `recurring_appointments`, `patient_intake_forms`, `invoice_payment_plans`, `payment_plan_installments`, `prescription_audits`, `consent_signatures`, `billing_items`, `invoice_share_logs`). A fresh `prisma migrate deploy` yields an incomplete database; several features (platform-admin login, invoices payment plans, consent capture, billing catalog, SMS logs, notifications) would crash at runtime. **The schema is not reproducible from the repository.**
4. **Clinical-record integrity is app-level only.** Finalized prescriptions can be edited (re-signed, logged as `EDITED_AFTER_FINAL`); SOAP notes have no signature/amendment mechanism; audit logs are deletable (RLS `FOR ALL` policies would permit UPDATE/DELETE; retention job hard-deletes after 365 days with no archive step).
5. **Seed/demo material ships well-known credentials** (`Password123!` for 8 demo accounts incl. SUPER_ADMIN, documented in `seed.sql`, `seed-demo-accounts.ts`, and echoed by `deploy.sh`), and `reset-passwords.js` resets *every* user and platform admin to that same password.

**Verdict:** Domain coverage is ~75% of a required EMR schema. Multi-tenant isolation is real only inside the Node process. The two biggest structural risks are the **dual source of truth** and the **missing DDL for 12 models**; the biggest security gap is that **RLS provides no defense-in-depth in any deployed environment**.

---

## 2. Schema inventory

- `prisma/schema.prisma` — 1,268 lines, **47 models**, single datasource (postgresql), client generated into `backend/node_modules/.prisma/client`. All IDs are `String @default(uuid())` → **TEXT columns** (only `SmsLog` declares `@db.Uuid`).
- `backend/src/prisma/` contains **no second schema** — only `prisma.module.ts` and `prisma.service.ts`. ✅ No schema duplication there.
- `database/schema.sql` (752 lines) — hand-written DDL for 25 tables, UUID PKs, RLS enable+force+policies, `updated_at` triggers, CHECK constraints, partitioned `audit_logs`, `platform_admins`.
- `database/migrations/001–004*.sql` — incremental fixes against the `schema.sql` world (UUID casts).
- `prisma/migrations/` — 10 timestamped migrations (2024-06-16 → 2026-06-28). This is what production actually runs.

### Models by domain (47)

| Domain | Models |
|---|---|
| SaaS / tenancy | Tenant, Plan, Subscription, SubscriptionPayment |
| Identity & auth | PlatformAdmin, User, UserSession |
| Patients | Patient, MedicalInfo, Allergy, PatientIntakeForm |
| Practitioners & scheduling | User (DOCTOR role), DoctorAvailability, DoctorTimeOff, DoctorBreak, Appointment, AppointmentStatusHistory, RecurringAppointment |
| Clinical | SOAPNote, Diagnosis, VitalSign |
| Medication | Prescription, PrescriptionItem, PrescriptionAudit |
| Lab / imaging | LabOrder, LabResult, ImagingOrder |
| Documents & consent | Document, ConsentSignature |
| Telemedicine | TelemedicineSession, TelemedicineMessage |
| Finance | Invoice, InvoiceItem, Payment, InvoicePaymentPlan, PaymentPlanInstallment, BillingItem, InvoiceShareLog |
| Inventory | InventoryCategory, InventoryItem, InventoryMovement |
| Security / audit | AuditLog, RecallLog |
| Notifications / comms | Notification, NotificationPreference, SmsLog |
| Content (non-tenant) | BlogPost, HelpArticle |

---

## 3. Domain coverage vs. required EMR concepts

| Required concept | Status | Models / evidence |
|---|---|---|
| Patients | ✅ Present | `Patient`, `MedicalInfo`, `PatientIntakeForm` (national_id, insurance, emergency contact) |
| Encounters | ⚠️ Partial | No unified Encounter; `Appointment` + `SOAPNote` act as proxies; `AppointmentStatusHistory` gives status trail |
| Diagnoses | ✅ Present | `Diagnosis` with `icd10_code`, severity, ACTIVE/RESOLVED/CHRONIC |
| Allergies | ✅ Present | `Allergy` (structured, severity/reaction) + free-text `MedicalInfo.allergies[]` (duplicated source of truth) |
| Observations (generic) | ⚠️ Partial | Only structured `VitalSign`; no generic observation/FHIR-Observation resource |
| Vital signs | ✅ Present | `VitalSign` (BP, HR, temp, SpO2, weight, height) |
| Procedures | ❌ Missing | No procedure/order entity; only free-text `BillingItem.name` |
| Care plans | ❌ Missing | No care-plan, problem-list, or goal-tracking model |
| Medication requests | ⚠️ Partial | `Prescription`/`PrescriptionItem` exist; no request→dispense workflow, no drug catalog, no e-prescription standard format; allergy/interaction safety check exists in app code (`safetyService.checkPrescriptionSafety`) |
| Lab orders | ✅ Present | `LabOrder` with status enum ORDERED→…→COMPLETED |
| Lab specimens | ❌ Missing | No specimen/collection entity (only `LabOrder.sample_collected_at`) |
| Lab results | ✅ Present | `LabResult` (value, unit, reference range, `vleresim` interpretation) |
| Imaging | ⚠️ Partial | `ImagingOrder` only — no imaging study/result/report entity; `pacs_study_uid`/`pacs_url` are placeholders |
| Documents | ✅ Present | `Document` (category incl. CONSENT_FORM, file_url, size) |
| Document versions | ❌ Missing | No versioning/revision model; file_url replaced in place |
| Invoices | ✅ Present | `Invoice` (fiscal fields for Albanian Fiskalizimi), `InvoiceItem`, `BillingItem`, `InvoicePaymentPlan`+`PaymentPlanInstallment`, `InvoiceShareLog` |
| Payments | ✅ Present | `Payment` (method, transaction_ref); **refunds ❌ Missing** — `PaymentStatus.REFUNDED` enum value exists but no refund entity/flow |
| Consents | ⚠️ Partial | `ConsentSignature` (base64 PNG, consent_type, IP) + `DocumentCategory.CONSENT_FORM`; no consent lifecycle, revocation, or expiry |
| Audit events | ✅ Present (structure) / ❌ not append-only | `AuditLog` (old/new JSONB, IP, UA) + `PrescriptionAudit` + `AppointmentStatusHistory`; see §5 — deletable, no DB-level immutability |
| Notifications | ✅ Present | `Notification`, `NotificationPreference`, `SmsLog` — **but `sms_logs`/`notifications` have no CREATE TABLE anywhere** (§6) |

**Missing concepts summary:** care plans, procedures, generic observations, lab specimens, imaging results/reports, document versions, refunds, medication-request workflow, consent lifecycle.

---

## 4. Tenant isolation & RLS assessment

### 4.1 Design in the Prisma schema (what ships)

- Every tenant-owned **root** table carries `tenant_id UUID/TEXT NOT NULL` with an FK to `tenants(id)` and an index (verified across all 38 tenant models).
- Child tables `PrescriptionItem`, `InvoiceItem`, `PaymentPlanInstallment` have **no `tenant_id`** — isolation depends entirely on the parent row; there are **no composite (tenant_id, id) foreign keys**, so nothing at the DB level prevents attaching a child row to a parent from another tenant.
- Tenant-scoped uniqueness is used correctly in key places: `@@unique([tenant_id, national_id])` (patients), `@@unique([tenant_id, prescription_number])`, `@@unique([tenant_id, invoice_number])`, `@@unique([tenant_id, username])`, `@@unique([tenant_id, name])` (billing items, inventory categories).
- PKs: UUIDv4 everywhere (good — no enumerable IDs), but stored as **TEXT** in the Prisma-deployed schema (only `SmsLog` uses `@db.Uuid`). `schema.sql` uses native UUID. Inconsistent.
- Timestamps: consistent `created_at`/`updated_at` (`@updatedAt`) on almost all tables; timezone-aware (`TIMESTAMP(3)`/`timestamptz`); a few append-only tables (audit_logs, sms_logs, recall_logs, telemedicine_messages) correctly omit `updated_at`.
- Soft vs hard delete: **no soft-delete anywhere**; hard `DELETE ... ON DELETE CASCADE` dominates. Notably `Patient → tenants` is `onDelete: Restrict` in Prisma but `CASCADE` in `schema.sql`, and `Appointment.doctor`/`SOAPNote.doctor` are `SetNull` in Prisma vs `RESTRICT` in `schema.sql` — contradictory rules across the two sources.

### 4.2 What RLS actually exists — and whether it runs

RLS SQL exists **only** in the non-deployed `database/` folder:

- `database/schema.sql:512-555` — `ENABLE` + `FORCE ROW LEVEL SECURITY` on 21 tenant tables; `:563-664` — `tenant_isolation_policy` per table with `USING` **and** `WITH CHECK`;
- `database/migrations/001,002` — recreate users/subscriptions policies with a bypass clause;
- `database/migrations/003` — enables RLS on `tenants`, forces it on 19 more tables, adds `WITH CHECK` to 18 policies, adds the tenants policy.

Sample of the intended policy (`database/schema.sql:594-596`):

```sql
CREATE POLICY tenant_isolation_policy ON patients FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID);
```

**Why it does not protect production:**

1. **Never executed.** `deploy.sh` step 8 runs only `npx prisma migrate deploy`. The postgres service is a fresh `postgres:16-alpine` volume with no `docker-entrypoint-initdb.d` mount; nothing applies `database/schema.sql` or `database/migrations/*`. There is no tracking table for those 4 files — they are manual, unversioned artifacts.
2. **Superuser bypass.** `docker-compose.prod.yml` creates the DB as `POSTGRES_USER=kartela`, which the official image provisions as a **superuser**. Superusers and `BYPASSRLS` roles ignore RLS even with `FORCE`. No least-privilege app role is defined anywhere.
3. **Only 2 tables have RLS in the shipped migrations** — `20260627200000_add_allergy_and_notification_preference/migration.sql:47-55`: `ENABLE ROW LEVEL SECURITY` on `allergies` and `notification_preferences` (no `FORCE`, so still bypassed by the owner/superuser). Policies there also lack the `bypass_rls` clause and `WITH CHECK` distinction:

```sql
CREATE POLICY "allergies_tenant_isolation" ON "allergies"
    USING (tenant_id = current_setting('app.current_tenant_id', true));
```

4. **Type incompatibility.** All `database/migrations` policies cast to `::UUID`; the Prisma-deployed columns are TEXT (`tenants.id TEXT`, `patients.tenant_id TEXT`). Running those migrations against the production database raises `operator does not exist: text = uuid` — proof the two worlds were never reconciled.
5. **Bypass escape hatch.** Policies on `tenants`, `users`, `user_sessions`, `subscriptions`, `subscription_payments` include `OR NULLIF(current_setting('app.bypass_rls', true), '') = 'true'`. The app exposes `PrismaService.runWithoutRls()` (`backend/src/prisma/prisma.service.ts:66`) which sets that flag, and it is called from ~100 sites — including clinical-adjacent services (`recall.service.ts` queries `patients` cross-tenant, `appointment-reminder.service.ts`, `audit.service.ts`, `sms.service.ts`, `notification.service.ts`). If RLS is ever genuinely enabled, every one of these call sites (and any SQL-injection vector) becomes a full cross-tenant read/write path.

### 4.3 What actually provides isolation today

- `PrismaService.client` getter (`prisma.service.ts:14-26`) **throws in production** when no tenant context exists (fail-closed) and otherwise returns the per-request transaction created by `TenantInterceptor` → `runWithTenant()` → `set_config('app.current_tenant_id', …, true)`. Since RLS is off, this transaction-scoped setting is inert; isolation reduces to **every query manually filtering `tenant_id`**.
- Spot checks confirm the pattern is followed in the main services (e.g. `patient.service.ts` uses `where: { id, tenant_id }` / `findFirst` with tenant filter; `prescription.service.ts` likewise). But it is a convention, not an enforcement: one missed filter anywhere is a cross-tenant leak, and there is no DB-level backstop.
- `audit.service.ts` and `audit-retention.service.ts` intentionally write/delete via `runWithoutRls` (bypassing whatever tenant scoping exists).

**RLS completeness verdict: NOT COMPLETE — and not effective.** ~21 of 38 tenant tables have policies, but only in files that never run in production; the 2 tables with shipped policies are bypassed by the superuser connection; 17 tenant tables (`prescription_audits`, `consent_signatures`, `billing_items`, `invoice_share_logs`, `invoice_payment_plans`, `payment_plan_installments`, `patient_intake_forms`, `appointment_status_history`, `recurring_appointments`, `recall_logs`, `sms_logs`, `notifications`, `inventory_categories/items/movements`, `doctor_availabilities/time_off/breaks`, `blog_posts`, `help_articles`) have no policy in any file; child tables have no tenant column at all.

---

## 5. Clinical record integrity & audit assessment

| Mechanism | Required | Actual |
|---|---|---|
| Signed-encounter immutability | DB trigger or equivalent | ❌ **App-level only.** `prescription.service.ts:261` allows `updatePrescription` on `FINALIZED` prescriptions: it deletes and recreates items, re-signs, and logs `EDITED_AFTER_FINAL` (`prescription.service.ts:167-243`). No `BEFORE UPDATE/DELETE` trigger exists anywhere in the repo (only `update_updated_at_column` triggers in the non-deployed `schema.sql`). |
| Digital signature | Verifiable, keyed | ⚠️ `SignatureProvider` with `SIGNATURE_PROVIDER=local` = **HMAC-SHA256** over the meds string using `PRESCRIPTION_SIGNING_KEY` (`providers/signature.provider.ts:44`). No public-key verification endpoint, no certificate; signature covers only the medication string, not patient/doctor/context; `signed_at` set at creation time even before `finalize`. |
| Amendments table | Versioned amendments | ⚠️ `PrescriptionAudit` exists (action, JSONB old/new diff, performed_by/at) — but it is an append-only *log*, not a versioned amendment chain; original items are destructively replaced (`deleteMany` + `createMany`). SOAP notes, diagnoses, vitals have **no amendment mechanism at all** — they are plain mutable rows. |
| Audit logs append-only | No UPDATE/DELETE path | ❌ `AuditLog` is a normal mutable table. The (non-deployed) RLS policy is `FOR ALL`, which would permit UPDATE and DELETE for the matching tenant. `AuditRetentionService.purgeOldLogs()` **hard-deletes** all logs older than 365 days via `runWithoutRls`, with no archive-before-purge step. `AuditService.log()` swallows write errors (`catch → console.error`), so audit gaps are silent. |
| Audit coverage | All PHI access logged | ⚠️ `AuditInterceptor` logs mutating HTTP requests; `audit.service.findTenantAuditLogs` implements role-scoped reads (doctor sees own actions + treated patients). Reasonable design, but nothing prevents an unlogged code path. |

**Conclusion:** there is no database-enforced immutability for any clinical record. A compromised or buggy app instance (or direct DB access) can silently rewrite or delete signed prescriptions and audit history.

---

## 6. Migration management assessment

### 6.1 Two uncoordinated migration systems

| | `prisma/migrations/` | `database/migrations/` |
|---|---|---|
| Count | 10 (2024-06-16 → 2026-06-28) | 4 (001–004, undated) |
| Runner | `prisma migrate deploy` (production, via deploy.sh) | **None** — manual psql; no tracking table |
| Content | DDL only; RLS on 2 tables | RLS, indexes, CHECK constraints, FK fixes |
| Reversibility | None (Prisma is forward-only) | None; 004 drops columns (`sms_logs.sent_at/updated_at`, `notifications.link/updated_at`) |

### 6.2 Critical gaps

1. **12 models have no DDL in any migration** (§1.3). Confirmed by enumerating every `CREATE TABLE` across `prisma/migrations/` (35 tables) and `database/schema.sql` (25 tables): `platform_admins` exists only in the non-deployed `schema.sql`; `sms_logs`/`notifications` are only *altered* by `004` (which assumes they exist); the remaining 9 (`appointment_status_history`, `recurring_appointments`, `patient_intake_forms`, `invoice_payment_plans`, `payment_plan_installments`, `prescription_audits`, `consent_signatures`, `billing_items`, `invoice_share_logs`) exist in **no SQL file at all**. `prisma migrate deploy` on a fresh volume produces a database where `tx.platformAdmin.findUnique`, `tx.auditLog`-adjacent features, billing catalog, consent capture, SMS logs, and notifications all fail with "table does not exist".
2. **`database/migrations/004` is syntactically invalid.** Lines 10-13 and 64-76 contain `DO 154598 BEGIN … END 154598;` — not valid PL/pgSQL (a `DO` statement requires a string/dollar-quoted body). The file cannot execute as written; further evidence this folder is unmaintained.
3. **Type-world collision.** `001–003` cast to `::UUID` and assume `schema.sql`'s UUID schema; production is TEXT (Prisma). Running them would error; running `schema.sql` against a Prisma DB would collide on existing tables/enums.
4. **Idempotency is inconsistent.** Some migrations use `IF NOT EXISTS`/`DO` guards; others (e.g. `20260627200000` CREATE TABLE, `004` RENAME COLUMN) are not re-runnable.
5. **Destructive operations without safeguards:** `004` column drops; `20260627200000` drops/re-adds the `audit_logs` tenant FK (CASCADE→RESTRICT — good intent: audit survives tenant deletion, but then tenant deletion *fails* while audit rows exist, with no documented procedure); `20250625000002_single_plan_pro` mutates all tenants' plan (`UPDATE tenants SET subscription_plan='PRO'`) and deactivates 3 plans — a business-logic migration mixed with DDL.
6. **No `migration_lock.toml`** and no CI step that runs `prisma migrate deploy` against a scratch DB to prove reproducibility.

### 6.3 Seed data

- `database/seed.sql` (351 lines): synthetic Albanian demo clinic ("Klinika Kristal"), 10 patients with clearly fake national IDs and `@example.com` emails, plausible lab/SOAP content in Albanian. **No evidence of real patient data.** ✅
- **However:** every demo user shares the documented password `Password123!` (bcrypt hash + plaintext in comments, `seed.sql:79-83`), including `superadmin@kartela.al` (SUPER_ADMIN). `deploy.sh` prints these credentials when `SEED_DEMO_ACCOUNTS=true`. `backend/scripts/seed-demo-accounts.ts` repeats the same pattern (bcrypt cost 12).
- `reset-passwords.js` (repo root) resets **all** users and **all** platform_admins to `Password123!` — a dangerous utility committed to the repo.
- `.env.example` defaults `NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS=true`; `deploy.sh` sets it false in production (good), but the flag gates frontend exposure, not the seeded superadmin account.

---

## 7. Findings register

| ID | Severity | Finding | Evidence | Recommendation |
|---|---|---|---|---|
| DB-101 | **CRITICAL** | RLS not enforced in any deployed environment; isolation is app-level only | `deploy.sh:170-176` (only `prisma migrate deploy`); `docker-compose.prod.yml` postgres `POSTGRES_USER=kartela` (superuser); RLS SQL only in non-deployed `database/`; only `20260627200000` enables RLS (2 tables, no FORCE) | Create a non-superuser `kartela_app` role; move RLS DDL into a Prisma migration (or `postdeploy` SQL) for **all 38 tenant tables** with `FORCE`, `USING`+`WITH CHECK`; remove or scope the `bypass_rls` clause to dedicated auth tables; verify with `pg_policies`/`pg_tables` in CI |
| DB-102 | **CRITICAL** | 12 models have no CREATE TABLE in any migration; schema not reproducible | CREATE TABLE enumeration across `prisma/migrations/` (35) + `database/schema.sql` (25); missing: platform_admins, sms_logs, notifications, appointment_status_history, recurring_appointments, patient_intake_forms, invoice_payment_plans, payment_plan_installments, prescription_audits, consent_signatures, billing_items, invoice_share_logs | Author a consolidated baseline migration (`prisma migrate diff --from-empty`), verify `migrate deploy` + `migrate status` on a fresh DB in CI; treat the repo as the single source of truth |
| DB-103 | **CRITICAL** | Three competing schema definitions with incompatible types (TEXT vs UUID) and contradictory FK rules | `prisma/schema.prisma` (TEXT ids) vs `database/schema.sql` (UUID ids, partitioned audit_logs, `patients→tenants CASCADE`) vs Prisma (`Restrict`); `::UUID` casts in `database/migrations` fail on TEXT columns | Pick Prisma as the single source of truth; delete or archive `database/schema.sql` + `001–004`; re-express RLS/triggers/checks as Prisma-migration SQL; reconcile delete rules deliberately |
| DB-104 | **HIGH** | No DB-level immutability for clinical records; finalized prescriptions editable; audit logs deletable | `prescription.service.ts:167,261` (edit-after-final allowed, logged); no `CREATE TRIGGER` for immutability anywhere; `AuditRetentionService` hard-deletes >365d logs; `AuditService.log` swallows errors | Add `BEFORE UPDATE OF <key cols> / DELETE` triggers raising exceptions on `soap_notes`, `diagnoses`, `vital_signs`, finalized `prescriptions`, and `audit_logs`; archive-then-purge for retention; make audit-write failures fail the request (or use an outbox) |
| DB-105 | **HIGH** | `app.bypass_rls` escape hatch + `runWithoutRls()` used ~100× incl. clinical-adjacent services | `prisma.service.ts:66-73`; `recall.service.ts:47-288`, `audit.service.ts:35`, `sms.service.ts`, `notification.service.ts`, `appointment-reminder.service.ts` | When RLS is enabled: replace blanket bypass with per-table `FOR SELECT` auth policies (login/registration), restrict bypass to specific statements via separate DB role, and audit every `runWithoutRls` call site |
| DB-106 | **HIGH** | Demo/superadmin credentials with well-known password committed and echoed | `database/seed.sql:79+` (`Password123!` + hash for 8 users incl. SUPER_ADMIN); `backend/scripts/seed-demo-accounts.ts:16`; `deploy.sh` prints credentials; `reset-passwords.js` resets all accounts to it | Remove plaintext password from repo; require env-injected random passwords for seeded demo tenants; delete `reset-passwords.js`; ensure `SEED_DEMO_ACCOUNTS` cannot be true in production |
| DB-107 | **HIGH** | No composite tenant FKs; child tables lack `tenant_id` | `PrescriptionItem`, `InvoiceItem`, `PaymentPlanInstallment` have no `tenant_id`; FKs reference parent `id` only | Add `tenant_id` + composite FK `(tenant_id, parent_id) → parent(tenant_id, id)` (requires unique constraints on parent) so cross-tenant child inserts are impossible at the DB level |
| DB-108 | **MEDIUM** | `database/migrations/004` syntactically invalid; 001–004 have no execution tracking | `004_schema_align_and_hardening.sql:10-13,64-76` (`DO 154598 BEGIN … END 154598;`) | Delete/replace the folder once DB-103 lands; never ship unrunnable migration files |
| DB-109 | **MEDIUM** | Duplicated/divergent clinical data sources | `MedicalInfo.allergies[]` vs `Allergy` table; `prescriptions.is_cancelled` vs `prescription_status`; `lab_results.is_abnormal` (schema.sql) vs `vleresim` (Prisma); `users.username` absent from schema.sql | Consolidate to one source per concept; migrate legacy fields |
| DB-110 | **MEDIUM** | Index gaps in the deployed (Prisma-only) database | Indexes added by `database/migrations/003–004` (e.g. `idx_invoices_tenant_status`, `idx_soap_notes_appointment_id`, `idx_subscriptions_plan_id`) never run in production; `invoices.status` standalone index only via schema.sql | Move needed indexes into Prisma migrations; add composite indexes matching real query patterns (`(tenant_id, patient_id, created_at DESC)` etc.) |
| DB-111 | **MEDIUM** | UUID PKs stored as TEXT; `date_of_birth` as TIMESTAMP(3) not DATE | `prisma/schema.prisma` (no `@db.Uuid` except SmsLog); `patients.date_of_birth DateTime` | Add `@db.Uuid` / `@db.Date` in a migration (with type-cast plan) for storage/perf/index hygiene |
| DB-112 | **MEDIUM** | Audit-log partitioning exists only in non-deployed SQL | `database/schema.sql:427-443` (PARTITION BY RANGE + 6 partitions) vs plain `audit_logs` in Prisma init | If log volume warrants it, implement partitioning via a dedicated migration with an automated partition-creation job; otherwise drop the claim from docs |
| DB-113 | **LOW** | Tenant deletion semantics inconsistent/unsafe | Prisma: `patients→tenants CASCADE` (destroys all PHI) but `audit_logs→tenants RESTRICT` (20260627 migration) → tenant delete fails if any audit row exists; schema.sql says CASCADE everywhere | Define one tenant-offboarding procedure (anonymize → archive → delete) and align FK rules |
| DB-114 | **LOW** | `Prescription.signed_at` set at creation, before finalize; signature payload omits context | `prescription.service.ts:66-67` | Sign at finalize; include tenant/doctor/patient/version in the signed payload |

---

## 8. Previous audit (audit-reports/DATABASE_AUDIT.md, 2026-06-19) — status of findings

| Previous finding | Status now |
|---|---|
| **DB-001 RLS disabled on all tables (CRITICAL)** | **Still applies — and understated.** RLS SQL was since written (`schema.sql`, migrations 001–003, 2 tables in a Prisma migration) but **none of it is deployed**; production still has effectively zero enforced RLS, and the app DB role is a superuser. The previous report's claim that audit_logs immutability was "GOOD — INSERT-only via policy" is **incorrect**: the policies are `FOR ALL` (UPDATE/DELETE allowed) and never ran. |
| **DB-002 Missing FK indexes (HIGH)** | **Mostly fixed** in the Prisma init migration (`medical_infos.patient_id` unique, `lab_results.lab_order_id`, `invoice_items.invoice_id`, `prescription_items.prescription_id` all indexed). **But** the additional indexes from `database/migrations/003–004` are absent from the deployed schema (those files never run). |
| **DB-003 No connection pooling (HIGH)** | **Partially addressed** — `pg.Pool` via `@prisma/adapter-pg` with default sizing; no PgBouncer, no pool tuning; postgres limited to 512 MB in compose. Still open at scale. |
| **DB-004 No backup schedule (MEDIUM)** | **Improved** — `scripts/backup.sh`, `verify-backup.sh`, rclone/S3 offsite support, `CRON_SECRET` wiring now exist; actual crontab/schedule not verifiable statically. |
| **DB-005 No per-tenant connection limits (MEDIUM)** | **Unchanged** — no mechanism. |
| **DB-P01 "UUID primary keys"** | **Inaccurate for the deployed schema** — Prisma emits TEXT columns; only the non-deployed `schema.sql` uses UUID. |
| **DB-P03 Constraints (enums/uniques)** | **Largely accurate** for the Prisma schema; CHECK constraints (positive amounts etc.) exist only in the non-deployed SQL. |
| **DB-P04 Soft-delete pattern** | **Partially accurate** — `is_active`/`is_cancelled` flags exist, but clinical data is hard-deleted via cascades; no retention workflow. |
| Migration analysis ("migrations minimal, most schema in schema.sql") | **Worsened** — the split grew: 10 Prisma migrations now exist, 12 models still have no DDL, and the two systems conflict (§6). |

---

## 9. The 5 most important database fixes (priority order)

1. **Make the schema reproducible (DB-102/103):** generate a baseline migration covering all 47 models, delete `database/schema.sql` + `database/migrations/` as competing truths, and add a CI job that runs `prisma migrate deploy` + `prisma migrate status` on a fresh PostgreSQL 16 container.
2. **Enforce RLS for real (DB-101/105):** non-superuser app role; `ENABLE + FORCE ROW LEVEL SECURITY` with `USING`/`WITH CHECK` policies on every tenant table shipped as a migration; replace the global `bypass_rls` with narrow auth-only policies; keep `runWithTenant` as the only tenant-context path.
3. **Add DB-level immutability (DB-104):** triggers blocking UPDATE/DELETE on signed/finalized prescriptions, SOAP notes, diagnoses, and audit_logs (allow insert-only; retention via archive+detach, not DELETE); make audit writes non-silent.
4. **Composite tenant keys (DB-107):** add `tenant_id` to child tables and `(tenant_id, parent_id)` composite FKs so cross-tenant references are rejected by the database even if application code has a bug.
5. **Purge known credentials (DB-106):** remove `Password123!` from seed scripts/deploy output, delete `reset-passwords.js`, and require generated secrets for any seeded demo tenant; verify `NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS=false` in production config.

---

*Report generated by db-agent (Phase 0, mission 2). Static analysis only — no databases were started, no files modified other than this report.*