-- Add prescription_number column for sequential per-tenant prescription numbering
ALTER TABLE "prescriptions" ADD COLUMN IF NOT EXISTS "prescription_number" TEXT;

-- Unique constraint: one prescription_number per tenant
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'prescriptions_tenant_id_prescription_number_key'
    ) THEN
        ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_tenant_id_prescription_number_key" UNIQUE ("tenant_id", "prescription_number");
    END IF;
END $$;
