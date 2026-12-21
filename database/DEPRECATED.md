# ⚠️ DEPRECATED — legacy SQL tree REMOVED (cycle 5)

**Status (2026-12-21, cycle 5):** this directory's legacy SQL files have been **deleted**.
The single source of truth for the database is `prisma/schema.prisma` + `prisma/migrations/`.

## What was removed

- `database/schema.sql` — hand-written parallel DDL (25 tables, UUID ids, RLS policies,
  triggers, partitioned `audit_logs`). Never executed by any deploy pipeline.
- `database/migrations/001_auth_rls_and_password_reset.sql`,
  `002_subscription_rls_fix.sql`, `003_security_audit_fixes.sql`,
  `004_schema_align_and_hardening.sql` — incremental fixes against the `schema.sql` world
  (004 was even syntactically invalid). Never executed; no version tracking.
- `database/seed.sql` — psql-based demo seed. Replaced by the Prisma/TypeScript seeder
  `backend/scripts/seed-demo-accounts.ts` (root scripts: `npm run seed`, `npm run db:seed`).
  Note: the TS seeder covers the demo tenant + 8 demo user accounts only; the clinical demo
  rows that `seed.sql` also inserted (plans, subscriptions, patients, appointments, invoices,
  labs, prescriptions, SOAP notes, diagnoses, payments, audit logs) were NOT ported.

## Why

The legacy tree diverged from the Prisma schema (TEXT vs UUID ids, different constraints and
delete rules) and was never run by `deploy.sh`, docker-compose, CI, or the k8s migration
CronJob — all of those run `npx prisma migrate deploy` only. The authoritative RLS
implementation is Prisma migration `20261221200000_enforce_rls_tenant_isolation`.
See `audit-reports/phase0-2026-12/02-database.md` (DB-101/102/103/108) for the full evidence.

## Recovery

The deleted files remain **recoverable from git history** (e.g.
`git log --diff-filter=D -- database/` and `git show <commit>^:database/schema.sql`).
Do not restore them into the working tree — `npx prisma migrate deploy` against
`prisma/migrations/` is the single, reproducible path to a correct database.
