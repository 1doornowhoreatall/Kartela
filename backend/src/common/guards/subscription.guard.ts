import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service.js';
import { REQUIRE_FEATURE_KEY } from '../decorators/require-feature.decorator.js';

@Injectable()
export class SubscriptionGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredFeature = this.reflector.getAllAndOverride<string>(REQUIRE_FEATURE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredFeature) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const tenantId = request.user?.tenant_id;

    if (!tenantId) {
      if (request.user?.is_platform_admin) {
        return true;
      }
      throw new ForbiddenException('Tenant context required');
    }

    // Use runWithoutRls since this guard runs before TenantInterceptor
    // and needs to read global tenant/plan data
    const result = await this.prisma.runWithoutRls(async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: { subscription_plan: true, is_active: true },
      });

      if (!tenant) {
        throw new ForbiddenException('Tenant not found');
      }
      if (tenant.is_active === false) {
        throw new ForbiddenException('This clinic account is deactivated.');
      }

      const plan = await tx.plan.findUnique({
        where: { name: tenant.subscription_plan },
        select: { features: true },
      });

      if (!plan) {
        throw new ForbiddenException('Subscription plan not found');
      }

      const features = (plan.features as Record<string, boolean>) || {};
      if (!features[requiredFeature]) {
        // "Please upgrade" is a lie when no active plan offers the feature
        // (e.g. telemedicine/AI are switched off for all plans). Tell the truth.
        const activePlans = await tx.plan.findMany({
          where: { is_active: true },
          select: { features: true },
        });
        const offeredAnywhere = activePlans.some(
          (p) => ((p.features as Record<string, boolean>) || {})[requiredFeature],
        );
        if (!offeredAnywhere) {
          throw new ForbiddenException(
            `The ${requiredFeature} feature is not available yet. It is not included in any current plan.`,
          );
        }
        throw new ForbiddenException(`Your plan does not include the ${requiredFeature} feature. Please upgrade.`);
      }

      // Feature flags alone are not entitlement: a cancelled/expired
      // subscription must actually lose gated features even if an admin forgot
      // to downgrade tenant.subscription_plan (or a stale plan remains).
      const subscription = await tx.subscription.findFirst({
        where: { tenant_id: tenantId },
        orderBy: { created_at: 'desc' },
        select: { status: true },
      });
      if (!subscription || !['ACTIVE', 'TRIAL'].includes(subscription.status)) {
        throw new ForbiddenException(
          'Your subscription is not active. Contact Kartela to reactivate this feature.',
        );
      }

      return true;
    });

    return result;
  }
}
