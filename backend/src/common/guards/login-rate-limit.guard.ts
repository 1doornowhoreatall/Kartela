import { Injectable, CanActivate, ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { RedisService } from '../../redis/redis.service.js';
import Redis from 'ioredis';

@Injectable()
export class LoginRateLimitGuard implements CanActivate {
  private redis: Redis | null;
  private readonly maxAttempts = 5;
  private readonly windowSeconds = 900;

  constructor(private readonly redisService: RedisService) {
    this.redis = this.redisService.getClient();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.redis) return true; // Redis unavailable, allow request

    const request = context.switchToHttp().getRequest();
    const ip = request.ip || request.socket?.remoteAddress || 'unknown';
    const body = request.body;
    const identifier = body?.identifier || body?.email || 'unknown';

    const key = 'login_attempts:' + ip;
    const emailKey = 'login_attempts_email:' + identifier;

    try {
      const ipAttempts = await this.redis.get(key);
      if (ipAttempts && parseInt(ipAttempts) >= this.maxAttempts) {
        throw new HttpException(
          'Too many login attempts from this IP. Try again later.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      const emailAttempts = await this.redis.get(emailKey);
      if (emailAttempts && parseInt(emailAttempts) >= this.maxAttempts) {
        throw new HttpException(
          'Account temporarily locked due to too many failed attempts.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      return true;
    } catch (err) {
      if (err instanceof HttpException) throw err;
      return true;
    }
  }

  async recordFailedAttempt(ip: string, email: string): Promise<void> {
    if (!this.redis) return;
    try {
      const key = 'login_attempts:' + ip;
      const emailKey = 'login_attempts_email:' + email;
      const multi = this.redis.multi();
      multi.incr(key);
      multi.expire(key, this.windowSeconds);
      multi.incr(emailKey);
      multi.expire(emailKey, this.windowSeconds);
      await multi.exec();
    } catch { /* Redis down */ }
  }

  async clearAttempts(ip: string, email: string): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.del('login_attempts:' + ip, 'login_attempts_email:' + email);
    } catch { /* Redis down */ }
  }
}
