-- Add recall feature: recall_days on tenants, recall_logs table

-- Add recall_days column to tenants table
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "recall_days" INTEGER NOT NULL DEFAULT 90;

-- Create recall_logs table
CREATE TABLE IF NOT EXISTS "recall_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "patient_id" UUID NOT NULL,
  "doctor_id" UUID,
  "last_appointment_id" UUID,
  "last_appointment_date" TIMESTAMP(3),
  "days_since_last" INTEGER NOT NULL,
  "recall_threshold" INTEGER NOT NULL,
  "channel" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'SENT',
  "error" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "recall_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "recall_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "recall_logs_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "recall_logs_tenant_id_idx" ON "recall_logs"("tenant_id");
CREATE INDEX IF NOT EXISTS "recall_logs_patient_id_idx" ON "recall_logs"("patient_id");
CREATE INDEX IF NOT EXISTS "recall_logs_created_at_idx" ON "recall_logs"("created_at");
