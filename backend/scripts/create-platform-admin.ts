import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL || 'admin@kartela.al';
  const password = process.env.ADMIN_PASSWORD || 'AdminPass123!';

  const existing = await prisma.platformAdmin.findUnique({ where: { email } });
  if (existing) {
    console.log(`Platform admin already exists: ${email}`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.platformAdmin.create({
    data: {
      email,
      password_hash: passwordHash,
      first_name: 'Platform',
      last_name: 'Admin',
    },
  });

  console.log(`Created platform admin: ${admin.email}`);
  console.log(`ID: ${admin.id}`);
  console.log('Log in at /admin/login');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
