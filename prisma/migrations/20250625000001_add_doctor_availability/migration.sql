-- Create BlockType enum
DO $$ BEGIN
  CREATE TYPE "BlockType" AS ENUM ('VACATION', 'SICK_LEAVE', 'PERSONAL_LEAVE', 'CONFERENCE', 'OTHER', 'BREAK');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Create doctor_availabilities table
CREATE TABLE IF NOT EXISTS "doctor_availabilities" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "doctor_id" TEXT NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctor_availabilities_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "doctor_availabilities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "doctor_availabilities_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "doctor_availabilities_doctor_id_day_of_week_key" UNIQUE ("doctor_id", "day_of_week")
);

-- Create doctor_time_off table
CREATE TABLE IF NOT EXISTS "doctor_time_off" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "doctor_id" TEXT NOT NULL,
    "block_type" "BlockType" NOT NULL DEFAULT 'VACATION',
    "title" TEXT NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "is_approved" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctor_time_off_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "doctor_time_off_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "doctor_time_off_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Create doctor_breaks table
CREATE TABLE IF NOT EXISTS "doctor_breaks" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "doctor_id" TEXT NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT 'Lunch break',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctor_breaks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "doctor_breaks_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "doctor_breaks_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "doctor_breaks_doctor_id_day_of_week_start_time_key" UNIQUE ("doctor_id", "day_of_week", "start_time")
);

-- Create indices
CREATE INDEX IF NOT EXISTS "doctor_availabilities_tenant_id_idx" ON "doctor_availabilities"("tenant_id");
CREATE INDEX IF NOT EXISTS "doctor_availabilities_doctor_id_idx" ON "doctor_availabilities"("doctor_id");

CREATE INDEX IF NOT EXISTS "doctor_time_off_tenant_id_idx" ON "doctor_time_off"("tenant_id");
CREATE INDEX IF NOT EXISTS "doctor_time_off_doctor_id_idx" ON "doctor_time_off"("doctor_id");
CREATE INDEX IF NOT EXISTS "doctor_time_off_doctor_id_start_date_end_date_idx" ON "doctor_time_off"("doctor_id", "start_date", "end_date");

CREATE INDEX IF NOT EXISTS "doctor_breaks_tenant_id_idx" ON "doctor_breaks"("tenant_id");
CREATE INDEX IF NOT EXISTS "doctor_breaks_doctor_id_idx" ON "doctor_breaks"("doctor_id");
