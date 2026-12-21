-- Migration: configurable, versioned, specialty-specific clinical templates
-- (master-spec section 8, Phase-4 foundation — shared encounter architecture).
--
-- ClinicalTemplate rows are tenant-scoped, reusable clinical template definitions.
-- content is a JSONB array of sections ({ key, label, type, required, options,
-- defaultValue }); the API validates the structure and BUMPS "version" on every
-- content change. Deletion is SOFT (is_active = false) — templates are never
-- hard-deleted. created_by (users) SET NULL: deleting a user must NOT erase the
-- template. tenant CASCADE, like every other tenant table.
--
-- All ids are TEXT. IDEMPOTENT (CREATE TABLE IF NOT EXISTS / pg_constraint-guarded
-- DO blocks / CREATE INDEX IF NOT EXISTS / DROP POLICY IF EXISTS). Safe to re-run.

CREATE TABLE IF NOT EXISTS "clinical_templates" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "specialty" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "content" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clinical_templates_pkey" PRIMARY KEY ("id")
);

-- Foreign keys (pg_constraint-guarded, idempotent) ------------------------------------
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'clinical_templates_tenant_id_fkey') THEN
  ALTER TABLE "clinical_templates" ADD CONSTRAINT "clinical_templates_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'clinical_templates_created_by_fkey') THEN
  ALTER TABLE "clinical_templates" ADD CONSTRAINT "clinical_templates_created_by_fkey"
  FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE; END IF; END $$;

-- Indexes ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS "clinical_templates_tenant_id_idx" ON "clinical_templates"("tenant_id");
CREATE INDEX IF NOT EXISTS "clinical_templates_tenant_id_specialty_idx" ON "clinical_templates"("tenant_id", "specialty");

-- RLS (same shape as every other tenant table) -----------------------------------------
ALTER TABLE "clinical_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "clinical_templates" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "clinical_templates";
CREATE POLICY tenant_isolation ON "clinical_templates"
  FOR ALL
  USING (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'true'
    OR tenant_id = current_setting('app.current_tenant_id', true)
  );
