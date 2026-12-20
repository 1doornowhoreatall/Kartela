import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './rbac.guard';
import { TenantHeaderGuard } from './tenant-header.guard';
import { PlatformAdminRoute } from '../decorators/platform-admin-route.decorator';

/**
 * Phase 0 regression tests (Dec 2026): the global guard chain used to lock the
 * entire platform-admin API out — RolesGuard denied by default (admin routes carry
 * no @Roles) and TenantHeaderGuard demanded an X-Tenant-ID header, both running
 * BEFORE the controller-level PlatformAdminGuard could authenticate the request.
 *
 * Fix: @PlatformAdminRoute() marker; global guards defer to PlatformAdminGuard.
 * These tests assert (a) marked routes defer, (b) default-deny still holds for
 * unmarked routes without @Roles.
 */

class MarkedAdminController {
  @PlatformAdminRoute()
  handler() {}
}

class PlainController {
  handler() {}
}

function makeContext(controller: object, handlerName = 'handler'): ExecutionContext {
  const handler = (controller as Record<string, unknown>)[handlerName] as (...args: unknown[]) => unknown;
  return {
    getHandler: () => handler,
    getClass: () => controller.constructor,
    switchToHttp: () => ({ getRequest: () => ({ headers: {}, cookies: {} }) }),
  } as unknown as ExecutionContext;
}

describe('Platform admin route guard deferral', () => {
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
  });

  describe('RolesGuard', () => {
    it('defers platform-admin routes even without @Roles (no user required yet)', () => {
      const guard = new RolesGuard(reflector);
      expect(guard.canActivate(makeContext(new MarkedAdminController()))).toBe(true);
    });

    it('still denies unmarked routes that carry no @Roles (default-deny preserved)', () => {
      const guard = new RolesGuard(reflector);
      expect(guard.canActivate(makeContext(new PlainController()))).toBe(false);
    });
  });

  describe('TenantHeaderGuard', () => {
    it('defers platform-admin routes (no X-Tenant-ID required)', () => {
      const guard = new TenantHeaderGuard(reflector);
      expect(guard.canActivate(makeContext(new MarkedAdminController()))).toBe(true);
    });

    it('still rejects unmarked requests without a tenant header', () => {
      const guard = new TenantHeaderGuard(reflector);
      expect(() => guard.canActivate(makeContext(new PlainController()))).toThrow();
    });
  });
});
