-- Migration: tenant_id on child tables + DB-level cross-tenant reference rejection
-- Phase 0 database audit (audit-reports/phase0-2026-12/02-database.md section 4.1).
--
-- PROBLEM: prescription_items, invoice_items, payment_plan_installments and
-- user_sessions carried rows WITHOUT a tenant_id column, and their FKs pointed at
-- the parent row's id alone. Nothing at the DB level prevented a child row from
-- being linked to a parent row belonging to ANOTHER tenant.
--
-- IMPLEMENTATION NOTE (integrator, cycle 4): the first draft used composite FKs
-- (tenant_id, parent_id) REFERENCES parent(tenant_id, id) plus unique (tenant_id,id)
-- indexes. Prisma's data model CANNOT represent composite FKs, so those objects
-- produced permanent prisma migrate diff drift (the tooling kept trying to drop
-- them), breaking the zero-drift / reproducible-schema property. This revision is
-- fully Prisma-compatible AND keeps DB-level cross-tenant rejection:
--   * a SIMPLE tenant_id -> tenants(id) FK (exactly what the Prisma tenant relation
--     expects; name <table>_tenant_id_fkey, ON DELETE CASCADE),
--   * a plain tenant_id index (matches @@index([tenant_id])),
--   * a BEFORE INSERT/UPDATE trigger enforcing child.tenant_id = parent.tenant_id
--     (triggers are outside Prisma's model, like RLS policies, so no drift).
--
-- Per affected child table: (1) add nullable tenant_id; (2) backfill from parent;
-- (3) NOT NULL only when no orphans (orphans -> RAISE NOTICE, stay nullable);
-- (4) plain tenant_id index + simple tenant FK; (5) tenant-match trigger;
-- (6) enable + FORCE RLS with the tenant_isolation policy shape.
--
-- All ids are TEXT. IDEMPOTENT (IF NOT EXISTS / IF EXISTS / constraint+trigger guards).

CREATE OR REPLACE FUNCTION enforce_child_tenant_match() RETURNS trigger
LANGUAGE plpgsql AS $fn$
DECLARE
  parent_table  TEXT;
  parent_fk     TEXT;
  parent_tenant TEXT;
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'prescription_items'        THEN parent_table := 'prescriptions';          parent_fk := 'prescription_id';
    WHEN 'invoice_items'             THEN parent_table := 'invoices';               parent_fk := 'invoice_id';
    WHEN 'payment_plan_installments' THEN parent_table := 'invoice_payment_plans';  parent_fk := 'payment_plan_id';
    WHEN 'user_sessions'             THEN parent_table := 'users';                  parent_fk := 'user_id';
    ELSE RETURN NEW;
  END CASE;

  IF NEW.tenant_id IS NULL THEN
    RETURN NEW;
  END IF;

  EXECUTE format('SELECT tenant_id FROM %I WHERE id = $1', parent_table)
    INTO parent_tenant
    USING (to_jsonb(NEW)->>parent_fk);

  IF parent_tenant IS NULL OR parent_tenant IS DISTINCT FROM NEW.tenant_id THEN
    RAISE EXCEPTION
      'cross_tenant_rejected: %.% references a % of a different tenant (or a missing parent)',
      TG_TABLE_NAME, parent_fk, parent_table
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$fn$;

-- prescription_items -> prescriptions
ALTER TABLE "prescription_items" ADD COLUMN IF NOT EXISTS "tenant_id" TEXT;
UPDATE "prescription_items" c SET "tenant_id" = p."tenant_id"
FROM "prescriptions" p WHERE c."prescription_id" = p."id" AND c."tenant_id" IS NULL;
DO $$ DECLARE n INTEGER; BEGIN
  SELECT COUNT(*) INTO n FROM "prescription_items" WHERE "tenant_id" IS NULL;
  IF n = 0 THEN ALTER TABLE "prescription_items" ALTER COLUMN "tenant_id" SET NOT NULL;
  ELSE RAISE NOTICE 'tenant_scope: % orphan prescription_items row(s) - tenant_id left NULL', n; END IF;
END $$;
CREATE INDEX IF NOT EXISTS "prescription_items_tenant_id_idx" ON "prescription_items"("tenant_id");
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'prescription_items_tenant_id_fkey') THEN
  ALTER TABLE "prescription_items" ADD CONSTRAINT "prescription_items_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; END IF; END $$;
DROP TRIGGER IF EXISTS enforce_child_tenant_match ON "prescription_items";
CREATE TRIGGER enforce_child_tenant_match BEFORE INSERT OR UPDATE ON "prescription_items"
  FOR EACH ROW EXECUTE FUNCTION enforce_child_tenant_match();
ALTER TABLE "prescription_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prescription_items" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "prescription_items";
CREATE POLICY tenant_isolation ON "prescription_items" FOR ALL
  USING (current_setting('app.bypass_rls', true) = 'true' OR tenant_id = current_setting('app.current_tenant_id', true))
  WITH CHECK (current_setting('app.bypass_rls', true) = 'true' OR tenant_id = current_setting('app.current_tenant_id', true));

-- invoice_items -> invoices
ALTER TABLE "invoice_items" ADD COLUMN IF NOT EXISTS "tenant_id" TEXT;
UPDATE "invoice_items" c SET "tenant_id" = p."tenant_id"
FROM "invoices" p WHERE c."invoice_id" = p."id" AND c."tenant_id" IS NULL;
DO $$ DECLARE n INTEGER; BEGIN
  SELECT COUNT(*) INTO n FROM "invoice_items" WHERE "tenant_id" IS NULL;
  IF n = 0 THEN ALTER TABLE "invoice_items" ALTER COLUMN "tenant_id" SET NOT NULL;
  ELSE RAISE NOTICE 'tenant_scope: % orphan invoice_items row(s) - tenant_id left NULL', n; END IF;
END $$;
CREATE INDEX IF NOT EXISTS "invoice_items_tenant_id_idx" ON "invoice_items"("tenant_id");
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoice_items_tenant_id_fkey') THEN
  ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; END IF; END $$;
DROP TRIGGER IF EXISTS enforce_child_tenant_match ON "invoice_items";
CREATE TRIGGER enforce_child_tenant_match BEFORE INSERT OR UPDATE ON "invoice_items"
  FOR EACH ROW EXECUTE FUNCTION enforce_child_tenant_match();
ALTER TABLE "invoice_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invoice_items" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "invoice_items";
CREATE POLICY tenant_isolation ON "invoice_items" FOR ALL
  USING (current_setting('app.bypass_rls', true) = 'true' OR tenant_id = current_setting('app.current_tenant_id', true))
  WITH CHECK (current_setting('app.bypass_rls', true) = 'true' OR tenant_id = current_setting('app.current_tenant_id', true));

-- payment_plan_installments -> invoice_payment_plans
ALTER TABLE "payment_plan_installments" ADD COLUMN IF NOT EXISTS "tenant_id" TEXT;
UPDATE "payment_plan_installments" c SET "tenant_id" = p."tenant_id"
FROM "invoice_payment_plans" p WHERE c."payment_plan_id" = p."id" AND c."tenant_id" IS NULL;
DO $$ DECLARE n INTEGER; BEGIN
  SELECT COUNT(*) INTO n FROM "payment_plan_installments" WHERE "tenant_id" IS NULL;
  IF n = 0 THEN ALTER TABLE "payment_plan_installments" ALTER COLUMN "tenant_id" SET NOT NULL;
  ELSE RAISE NOTICE 'tenant_scope: % orphan payment_plan_installments row(s) - tenant_id left NULL', n; END IF;
END $$;
CREATE INDEX IF NOT EXISTS "payment_plan_installments_tenant_id_idx" ON "payment_plan_installments"("tenant_id");
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payment_plan_installments_tenant_id_fkey') THEN
  ALTER TABLE "payment_plan_installments" ADD CONSTRAINT "payment_plan_installments_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; END IF; END $$;
DROP TRIGGER IF EXISTS enforce_child_tenant_match ON "payment_plan_installments";
CREATE TRIGGER enforce_child_tenant_match BEFORE INSERT OR UPDATE ON "payment_plan_installments"
  FOR EACH ROW EXECUTE FUNCTION enforce_child_tenant_match();
ALTER TABLE "payment_plan_installments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payment_plan_installments" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "payment_plan_installments";
CREATE POLICY tenant_isolation ON "payment_plan_installments" FOR ALL
  USING (current_setting('app.bypass_rls', true) = 'true' OR tenant_id = current_setting('app.current_tenant_id', true))
  WITH CHECK (current_setting('app.bypass_rls', true) = 'true' OR tenant_id = current_setting('app.current_tenant_id', true));

-- user_sessions -> users (no app write path exists; hardened defensively)
ALTER TABLE "user_sessions" ADD COLUMN IF NOT EXISTS "tenant_id" TEXT;
UPDATE "user_sessions" c SET "tenant_id" = p."tenant_id"
FROM "users" p WHERE c."user_id" = p."id" AND c."tenant_id" IS NULL;
DO $$ DECLARE n INTEGER; BEGIN
  SELECT COUNT(*) INTO n FROM "user_sessions" WHERE "tenant_id" IS NULL;
  IF n = 0 THEN ALTER TABLE "user_sessions" ALTER COLUMN "tenant_id" SET NOT NULL;
  ELSE RAISE NOTICE 'tenant_scope: % orphan user_sessions row(s) - tenant_id left NULL', n; END IF;
END $$;
CREATE INDEX IF NOT EXISTS "user_sessions_tenant_id_idx" ON "user_sessions"("tenant_id");
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_sessions_tenant_id_fkey') THEN
  ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; END IF; END $$;
DROP TRIGGER IF EXISTS enforce_child_tenant_match ON "user_sessions";
CREATE TRIGGER enforce_child_tenant_match BEFORE INSERT OR UPDATE ON "user_sessions"
  FOR EACH ROW EXECUTE FUNCTION enforce_child_tenant_match();
ALTER TABLE "user_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_sessions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "user_sessions";
CREATE POLICY tenant_isolation ON "user_sessions" FOR ALL
  USING (current_setting('app.bypass_rls', true) = 'true' OR tenant_id = current_setting('app.current_tenant_id', true))
  WITH CHECK (current_setting('app.bypass_rls', true) = 'true' OR tenant_id = current_setting('app.current_tenant_id', true));
