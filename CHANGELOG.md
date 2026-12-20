# Changelog

All notable changes to this project are documented in this file.
Format follows Keep a Changelog; versions follow the Kartela.al release cycle.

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
