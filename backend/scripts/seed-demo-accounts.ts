/**
 * Seeds demo accounts for every UserRole.
 * Run: npm run seed --prefix backend
 *
 * Password for all accounts: Password123!
 */
import { PrismaClient, UserRole } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';
import * as path from 'node:path';
import * as fs from 'node:fs';
import { seedClinicalData, printCounts } from './seed-demo-clinical';

const TENANT_ID = 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123';
const DEMO_PASSWORD = 'Password123!';

const DEMO_USERS: Array<{
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
}> = [
  {
    id: 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a000',
    email: 'superadmin@kartela.al',
    first_name: 'System',
    last_name: 'Admin',
    role: UserRole.SUPER_ADMIN,
  },
  {
    id: 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a005',
    email: 'clinic_owner@kartela.al',
    first_name: 'Adriatik',
    last_name: 'Hoxha',
    role: UserRole.CLINIC_OWNER,
  },
  {
    id: 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001',
    email: 'doctor@kartela.al',
    first_name: 'Ilir',
    last_name: 'Krasniqi',
    role: UserRole.DOCTOR,
  },
  {
    id: 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a003',
    email: 'nurse@kartela.al',
    first_name: 'Anila',
    last_name: 'Shehu',
    role: UserRole.NURSE,
  },
  {
    id: 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a002',
    email: 'receptionist@kartela.al',
    first_name: 'Valbona',
    last_name: 'Hoxha',
    role: UserRole.RECEPTIONIST,
  },
  {
    id: 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a006',
    email: 'lab@kartela.al',
    first_name: 'Erjon',
    last_name: 'Berisha',
    role: UserRole.LABORATORY_STAFF,
  },
  {
    id: 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a004',
    email: 'accountant@kartela.al',
    first_name: 'Besnik',
    last_name: 'Duka',
    role: UserRole.ACCOUNTANT,
  },
  {
    id: 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a007',
    email: 'patient@kartela.al',
    first_name: 'Agim',
    last_name: 'Gashi',
    role: UserRole.PATIENT,
  },
];

function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

async function main() {
  loadEnv();

  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Copy backend/.env.example to backend/.env first.');
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter } as any);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  await prisma.tenant.upsert({
    where: { id: TENANT_ID },
    update: {
      name: 'Klinika Kristal',
      fiscal_code: 'L12345678X',
      email: 'info@kristal.al',
      phone: '+355691234567',
      address: 'Rruga e Durresit, Tirana, Albania',
      is_active: true,
      subscription_plan: 'PRO',
      email_verified: true,
      email_verified_at: new Date(),
      terms_accepted: true,
      terms_accepted_at: new Date(),
    },
    create: {
      id: TENANT_ID,
      name: 'Klinika Kristal',
      fiscal_code: 'L12345678X',
      email: 'info@kristal.al',
      phone: '+355691234567',
      address: 'Rruga e Durresit, Tirana, Albania',
      is_active: true,
      subscription_plan: 'PRO',
      email_verified: true,
      email_verified_at: new Date(),
      terms_accepted: true,
      terms_accepted_at: new Date(),
    },
  });

  for (const user of DEMO_USERS) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        tenant_id: TENANT_ID,
        password_hash: passwordHash,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role,
        is_active: true,
        mfa_enabled: false,
        failed_login_attempts: 0,
        lockout_until: null,
      },
      create: {
        id: user.id,
        tenant_id: TENANT_ID,
        email: user.email,
        password_hash: passwordHash,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role,
        is_active: true,
        mfa_enabled: false,
      },
    });
    console.log(`✓ ${user.role.padEnd(18)} ${user.email}`);
  }

  console.log(`\nAll demo accounts use password: ${DEMO_PASSWORD}`);

  // Seed synthetic clinical data for the demo tenant (must run after tenant + users exist).
  const clinicalCounts = await seedClinicalData(prisma);
  printCounts(clinicalCounts);

  await prisma.$disconnect();
  await pool.end();
}

main().catch((err) => {
  const msg = err?.message || String(err);
  if (msg.includes('ECONNREFUSED') || msg.includes('connect')) {
    console.error('Seed failed: cannot reach PostgreSQL.');
    console.error('Start the database first: docker compose up -d postgres');
    console.error('Then run: npm run seed');
  } else {
    console.error('Seed failed:', msg);
  }
  process.exit(1);
});