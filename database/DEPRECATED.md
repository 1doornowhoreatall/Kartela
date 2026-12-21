# ⚠️ DEPRECATED — do not run these files

**Status (2026-12-21, Phase 0 audit):** this tree is a LEGACY parallel schema, kept for reference only.

- The single source of truth for the database is `prisma/schema.prisma` + `prisma/migrations/`.
  A fresh `npx prisma migrate deploy` produces a complete, structurally identical database
  (verified: zero schema drift, CI job `rls-isolation`).
- `schema.sql` and `migrations/00x_*.sql` here diverge from the Prisma schema (TEXT vs UUID ids,
  different constraints). Running them against a Prisma-initialized database will corrupt it.
- The RLS policies that WERE written here were never executed by the deploy pipeline; the
  authoritative RLS implementation is migration `20261221200000_enforce_rls_tenant_isolation`.

**Removal plan:** retire this directory after all production databases converge on the Prisma
migration chain (see `audit-reports/phase0-2026-12/00-CONSOLIDATED-PLAN.md`, cycle 3+ items).
