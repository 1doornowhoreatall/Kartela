import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { PLATFORM_ADMIN_ROUTE_KEY } from '../decorators/platform-admin-route.decorator.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // Skip for public routes
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    // Platform-admin routes are authorized by PlatformAdminGuard (controller-level),
    // not by tenant RBAC. Defer to it instead of deny-by-default. Phase 0 fix Dec 2026.
    const isPlatformAdminRoute = this.reflector.getAllAndOverride<boolean>(
      PLATFORM_ADMIN_ROUTE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isPlatformAdminRoute) return true;

    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Deny by default: if no @Roles() decorator is present, deny access
    if (!requiredRoles || requiredRoles.length === 0) {
      return false;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) {
      return false;
    }

    // Platform admins bypass role checks
    if (user.is_platform_admin) return true;

    // A tenant SUPER_ADMIN is the clinic-wide superuser: the dashboard nav
    // already exposes every staff screen to this role, so treat it as a
    // wildcard instead of returning 403 on the subset of controllers whose
    // @Roles list omitted it. It remains scoped to its own tenant by RLS.
    if (user.role === UserRole.SUPER_ADMIN) return true;

    return requiredRoles.includes(user.role);
  }
}
