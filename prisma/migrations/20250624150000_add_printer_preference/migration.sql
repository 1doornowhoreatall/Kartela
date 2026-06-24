-- Add preferred_paper to tenants table
ALTER TABLE "tenants" ADD COLUMN "preferred_paper" TEXT NOT NULL DEFAULT 'A4';

-- Add comment for documentation
COMMENT ON COLUMN "tenants"."preferred_paper" IS '"A4" | "A5" | "THERMAL_80MM" — per-clinic print preference';