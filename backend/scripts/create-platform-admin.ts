/**
 * Create (or reset the password of) a platform admin.
 *
 * Prisma 7 requires the driver adapter (PrismaPg + pg Pool); a bare
 * `new PrismaClient()` throws "needs to be constructed with a non-empty, valid
 * PrismaClientOptions". Credentials are REQUIRED from the environment — there is
 * no default password.
 *
 * Usage (as the DB owner, so RLS does not apply to platform_admins):
 *   ADMIN_EMAIL=admin@kartela.al ADMIN_PASSWORD='<strong>' \
 *     npx ts-node --project tsconfig.seed.json scripts/create-platform-admin.ts
 */
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';
import * as path from 'node:path';
import * as fs from 'node:fs';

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

  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const firstName = process.env.ADMIN_FIRST_NAME || 'Platform';
  const lastName = process.env.ADMIN_LAST_NAME || 'Admin';

  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required (no default password).');
  }
  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters.');
  }
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set.');
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter } as any);

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const existing = await prisma.platformAdmin.findUnique({ where: { email } });

    if (existing) {
      await prisma.platformAdmin.update({
        where: { id: existing.id },
        data: {
          password_hash: passwordHash,
          first_name: firstName,
          last_name: lastName,
          is_active: true,
          failed_login_attempts: 0,
          lockout_until: null,
        },
      });
      console.log(`Updated platform admin: ${email} (${existing.id})`);
    } else {
      const admin = await prisma.platformAdmin.create({
        data: {
          email,
          password_hash: passwordHash,
          first_name: firstName,
          last_name: lastName,
          is_active: true,
        },
      });
      console.log(`Created platform admin: ${admin.email} (${admin.id})`);
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((e) => {
  console.error('Platform-admin provisioning failed:', e instanceof Error ? e.message : e);
  process.exit(1);
});
