/**
 * Seed default Albanian medical billing items for a tenant.
 *
 * Usage:
 *   npx ts-node prisma/seed-billing-items.ts <tenant_id>
 *
 * Or import and call programmatically from a main seeder.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_BILLING_ITEMS = [
  { name: 'Konsulta e Parë', code: 'KP-001', unit_price: 2000 },
  { name: 'Konsulta Kontrolli', code: 'KK-001', unit_price: 1500 },
  { name: 'Ekograf Abdominal', code: 'EKO-ABD', unit_price: 3000 },
  { name: 'Analizë Gjaku', code: 'AJ-001', unit_price: 500 },
  { name: 'Rontgen', code: 'RX-001', unit_price: 2500 },
];

async function seedBillingItems(tenantId: string) {
  console.log(`Seeding billing items for tenant ${tenantId}...`);

  for (const item of DEFAULT_BILLING_ITEMS) {
    try {
      await prisma.billingItem.upsert({
        where: {
          tenant_id_name: { tenant_id: tenantId, name: item.name },
        },
        update: {
          code: item.code,
          unit_price: item.unit_price,
        },
        create: {
          tenant_id: tenantId,
          name: item.name,
          code: item.code,
          unit_price: item.unit_price,
        },
      });
      console.log(`  ✓ ${item.name} (${item.unit_price} ALL)`);
    } catch (err: any) {
      console.error(`  ✗ Failed to seed ${item.name}: ${err.message}`);
    }
  }

  console.log('Done.');
}

// CLI entry point
const tenantId = process.argv[2];
if (!tenantId) {
  console.error('Usage: npx ts-node prisma/seed-billing-items.ts <tenant_id>');
  process.exit(1);
}

seedBillingItems(tenantId)
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
