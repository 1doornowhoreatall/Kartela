import { SetMetadata } from '@nestjs/common';

export const PLATFORM_ADMIN_ROUTE_KEY = 'platformAdminRoute';

/**
 * Marks a controller/route as platform-admin scoped.
 *
 * Platform-admin endpoints authenticate with a separate admin token
 * (adminAccessToken cookie, ADMIN_JWT_SECRET) enforced by PlatformAdminGuard,
 * which runs AFTER the global guards (JwtAuthGuard, RolesGuard,
 * TenantHeaderGuard, SubscriptionGuard). Those global guards would otherwise
 * deny-by-default every route without a @Roles() decorator — which locked the
 * entire platform-admin API out (Phase 0 audit finding, Dec 2026).
 *
 * Global guards honour this marker by deferring: authentication and
 * authorization remain enforced by PlatformAdminGuard (+ CsrfGuard) on the
 * controller. Do NOT use this marker on routes that are not protected by
 * PlatformAdminGuard.
 */
export const PlatformAdminRoute = () => SetMetadata(PLATFORM_ADMIN_ROUTE_KEY, true);
