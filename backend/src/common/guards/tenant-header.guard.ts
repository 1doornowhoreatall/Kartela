import { Injectable, CanActivate, ExecutionContext, BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { PLATFORM_ADMIN_ROUTE_KEY } from '../decorators/platform-admin-route.decorator.js';

@Injectable()
export class TenantHeaderGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    // Platform-admin routes are cross-tenant by design and are authorized by
    // PlatformAdminGuard; they carry no tenant and need no X-Tenant-ID header.
    // Phase 0 fix Dec 2026.
    const isPlatformAdminRoute = this.reflector.getAllAndOverride<boolean>(
      PLATFORM_ADMIN_ROUTE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isPlatformAdminRoute) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (user && user.is_platform_admin) {
      return true;
    }

    // Use X-Tenant-ID header if provided, otherwise fallback to JWT tenant_id
    const headerTenantId = request.headers['x-tenant-id'];
    const tenantId = headerTenantId || user?.tenant_id;

    if (!tenantId) {
      throw new BadRequestException('X-Tenant-ID header is required');
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(tenantId)) {
      throw new BadRequestException('X-Tenant-ID must be a valid UUID');
    }

    if (user && !user.tenant_id && !user.is_platform_admin) {
      throw new BadRequestException('User has no associated tenant');
    }

    // If header is provided, verify it matches the JWT tenant
    if (headerTenantId && user && user.tenant_id && user.tenant_id !== headerTenantId) {
      throw new BadRequestException('X-Tenant-ID header does not match authenticated tenant');
    }

    return true;
  }
}
