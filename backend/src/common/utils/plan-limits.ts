import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export async function assertPlanLimit(
  prisma: PrismaService,
  tenantId: string,
  limitField: 'max_users' | 'max_patients' | 'max_storage_mb',
  currentCount: number,
) {
  // Use prisma.client to respect TenantContext (runWithTenant) RLS
  const client = prisma.client;
  const tenant = await client.tenant.findUnique({
    where: { id: tenantId },
    select: { subscription_plan: true },
  });

  if (!tenant) {
    throw new ForbiddenException('Tenant not found');
  }

  const plan = await client.plan.findUnique({
    where: { name: tenant.subscription_plan },
    select: { max_users: true, max_patients: true, max_storage_mb: true },
  });

  if (!plan) {
    throw new ForbiddenException('Subscription plan not found');
  }

  const limit = plan[limitField];
  if (currentCount >= limit) {
    const label = limitField === 'max_users' ? 'users' : limitField === 'max_patients' ? 'patients' : 'storage';
    throw new ForbiddenException(`Plan limit reached: you cannot create more ${label} on your current plan. Please upgrade.`);
  }
}
