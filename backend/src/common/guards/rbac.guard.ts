import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { PLATFORM_ADMIN_ROUTE_KEY } from '../decorators/platform-admin-route.decorator.js';
import { getPermissionsForRole } from '../permissions/permissions.js';

/**
 * Global authorization guard. Deny-by-default.
 *
 * - @Public() routes skip auth.
 * - @PlatformAdminRoute() routes are authorized by PlatformAdminGuard.
 * - @Permissions(...) routes require the user to hold ANY listed permission.
 *   The permission set is baked into the JWT user by JwtStrategy (and into
 *   login/register/MFA responses), so the guard does not need a DB query.
 * - Legacy @Roles(...) remains as a fallback for anything not yet migrated,
 *   but no tenant controller should rely on it; `@Roles` is being removed.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const isPlatformAdminRoute = this.reflector.getAllAndOverride<boolean>(
      PLATFORM_ADMIN_ROUTE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isPlatformAdminRoute) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) return false;

    // Platform admins are authorized by PlatformAdminGuard, not tenant RBAC.
    if (user.is_platform_admin) return true;

    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requiredPermissions && requiredPermissions.length > 0) {
      const granted: string[] = Array.isArray(user.permissions)
        ? user.permissions
        : getPermissionsForRole(user.role);
      return requiredPermissions.some((p) => granted.includes(p));
    }

    // Legacy fallback. Kept only so an un-migrated handler fails to the old
    // role list instead of breaking during rollout; it is not used by any
    // controller after the RBAC migration (tested in permissions.spec.ts).
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return false;
    if (user.role === UserRole.SUPER_ADMIN) return true;
    return requiredRoles.includes(user.role);
  }
}
