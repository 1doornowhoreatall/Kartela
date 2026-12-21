import { Injectable, CanActivate, ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { RedisService, normalizeLoginIdentifier } from '../../redis/redis.service.js';

@Injectable()
export class LoginRateLimitGuard implements CanActivate {
  constructor(private readonly redisService: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const ip = request.ip || request.socket?.remoteAddress || 'unknown';
    const ipStatus = await this.redisService.consumeLoginIpAttempt(ip);
    if (!ipStatus.allowed) {
      this.reject(context, ipStatus.retryAfter);
    }

    // MFA requests identify the account inside AuthService after validating the
    // temporary token. Never use a shared "unknown" account bucket.
    const identifier = normalizeLoginIdentifier(
      request.body?.identifier || request.body?.email,
    );
    if (identifier) {
      const accountStatus = await this.redisService.getLoginAccountStatus(identifier);
      if (!accountStatus.allowed) {
        this.reject(context, accountStatus.retryAfter);
      }
    }

    return true;
  }

  async recordFailedAttempt(_ip: string, identifier: string): Promise<void> {
    // IP attempts are consumed once by canActivate. Counting one here too would
    // double-charge failures and successful authentication must not reset the IP cap.
    await this.redisService.recordLoginFailure(identifier);
  }

  async clearAttempts(_ip: string, identifier: string): Promise<void> {
    await this.redisService.clearLoginFailures(identifier);
  }

  private reject(context: ExecutionContext, retryAfter: number): never {
    const response = context.switchToHttp().getResponse();
    if (typeof response?.setHeader === 'function') {
      response.setHeader('Retry-After', String(retryAfter));
    }
    throw new HttpException(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        error: 'Too Many Requests',
        message: `Too many login attempts. Please try again in ${retryAfter} seconds.`,
        retry_after: retryAfter,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
