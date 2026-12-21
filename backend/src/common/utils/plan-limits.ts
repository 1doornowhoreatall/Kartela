import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export async function assertPlanLimit(
  prisma: PrismaService,
  tenantId: string,
  limitField: 'max_users' | 'max_patients' | 'max_storage_mb',
  currentCount: number,
  additionalAmount = 0,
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
  // Count-based callers (additionalAmount = 0) keep the original semantics:
  // reject when the tenant is already at or above the limit, i.e. cannot add
  // even one more. Additive callers (e.g. document storage, which passes the
  // incoming file's size in the same unit as the limit) are rejected only
  // when the projected total would exceed the limit.
  const exceeded =
    additionalAmount > 0
      ? currentCount + additionalAmount > limit
      : currentCount >= limit;
  if (exceeded) {
    const label = limitField === 'max_users' ? 'users' : limitField === 'max_patients' ? 'patients' : 'storage';
    throw new ForbiddenException(`Plan limit reached: you cannot create more ${label} on your current plan. Please upgrade.`);
  }
}
