import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { PLATFORM_ADMIN_ROUTE_KEY } from '../decorators/platform-admin-route.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    // Platform-admin routes authenticate via the adminAccessToken cookie with a
    // separate secret, enforced by PlatformAdminGuard (controller-level, runs
    // after global guards). Global JWT auth defers to it. Phase 0 fix Dec 2026.
    const isPlatformAdminRoute = this.reflector.getAllAndOverride<boolean>(
      PLATFORM_ADMIN_ROUTE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isPlatformAdminRoute) {
      return true;
    }
    return super.canActivate(context);
  }
}
