import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { getPermissionsForRole, type Permission } from './permissions.js';

export interface AccessContext {
  permissions: Permission[];
  features: string[];
  plan: string | null;
  subscription_status: string | null;
}

/**
 * Resolve the two independent access dimensions for a tenant user:
 *  - permissions: static role → permission map;
 *  - features: ACTIVE/TRIAL subscription plan feature flags.
 *
 * A cancelled/expired subscription yields an empty feature list even if the
 * tenant row still names a paid plan, so the UI hides paid modules immediately.
 */
export async function loadAccessContext(
  prisma: PrismaService,
  tenantId: string,
  role: UserRole | string,
): Promise<AccessContext> {
  const permissions = getPermissionsForRole(role);
  try {
    const { planName, features, subscriptionStatus } = await prisma.runWithoutRls(async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: { subscription_plan: true },
      });
      const latest = await tx.subscription.findFirst({
        where: { tenant_id: tenantId },
        orderBy: { created_at: 'desc' },
        select: { status: true },
      });
      const planName = tenant?.subscription_plan ?? null;
      const active = Boolean(latest && ['ACTIVE', 'TRIAL'].includes(latest.status));
      let featureList: string[] = [];
      if (active && planName) {
        const plan = await tx.plan.findUnique({
          where: { name: planName },
          select: { features: true },
        });
        const raw = (plan?.features as Record<string, boolean> | null) ?? {};
        featureList = Object.entries(raw)
          .filter(([, enabled]) => enabled === true)
          .map(([key]) => key);
      }
      return { planName, features: featureList, subscriptionStatus: latest?.status ?? null };
    });
    return {
      permissions,
      features,
      plan: planName,
      subscription_status: subscriptionStatus,
    };
  } catch {
    return { permissions, features: [], plan: null, subscription_status: null };
  }
}
