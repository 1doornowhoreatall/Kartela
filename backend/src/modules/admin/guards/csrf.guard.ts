import { Injectable, CanActivate, ExecutionContext, UnauthorizedException, Logger } from '@nestjs/common';
import * as crypto from 'node:crypto';
import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator.js';

/**
 * CSRF Protection Guard for cookie-based admin routes.
 * Uses double-submit cookie pattern:
 * - Server sets a csrfToken cookie (httpOnly: false, readable by JS)
 * - Client sends X-CSRF-TOKEN header on state-changing requests
 * - Guard verifies header matches cookie value
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly logger = new Logger(CsrfGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();

    // Only protect state-changing methods
    const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
    if (safeMethods.includes(request.method)) {
      return true;
    }

    // Skip @Public() routes (login, logout). @Public() sets IS_PUBLIC_KEY
    // ('isPublic'), not the historical 'is_public' key.
    const isPublic =
      Reflect.getMetadata(IS_PUBLIC_KEY, context.getHandler()) ||
      Reflect.getMetadata(IS_PUBLIC_KEY, context.getClass());
    if (isPublic) {
      return true;
    }

    const csrfCookie = request.cookies?.csrfToken;
    const csrfHeader = request.headers['x-csrf-token'];

    if (!csrfCookie || !csrfHeader) {
      this.logger.warn(`CSRF validation failed: missing token (cookie=${!!csrfCookie}, header=${!!csrfHeader})`);
      throw new UnauthorizedException('CSRF token missing');
    }

    // Timing-safe comparison
    const cookieBuf = Buffer.from(csrfCookie, 'utf8');
    const headerBuf = Buffer.from(csrfHeader, 'utf8');

    if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
      this.logger.warn('CSRF validation failed: token mismatch');
      throw new UnauthorizedException('CSRF token invalid');
    }

    return true;
  }
}
