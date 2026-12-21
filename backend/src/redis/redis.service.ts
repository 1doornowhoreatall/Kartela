import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis, { RedisOptions } from 'ioredis';
import { createHash } from 'node:crypto';

export const LOGIN_IP_WINDOW_SECONDS = 15 * 60;
export const LOGIN_IP_MAX_ATTEMPTS = 100;
export const LOGIN_ACCOUNT_WINDOW_SECONDS = 15 * 60;
export const LOGIN_ACCOUNT_MAX_FAILURES = 5;

export interface LoginRateLimitStatus {
  allowed: boolean;
  retryAfter: number;
}

export function normalizeLoginIdentifier(identifier: unknown): string {
  return typeof identifier === 'string'
    ? identifier.normalize('NFKC').trim().toLowerCase()
    : '';
}

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Redis');
  private client: Redis | null = null;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const redisUrl = this.configService.get<string>('redis.url', '');
    const redisHost = this.configService.get<string>('redis.host', '');
    const redisPassword = this.configService.get<string>('redis.password', '');
    const redisPort = this.configService.get<number>('redis.port', 6379);

    const options: RedisOptions = {
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      retryStrategy: (times) => {
        if (times > 3) return null;
        return Math.min(times * 200, 2000);
      },
    };

    try {
      if (redisHost) {
        this.client = new Redis({
          ...options,
          host: redisHost,
          port: redisPort,
          password: redisPassword || undefined,
        });
      } else if (redisUrl) {
        this.client = new Redis(redisUrl, options);
      } else {
        this.logger.warn('Redis is not configured - caching disabled');
        return;
      }

      this.client.on('connect', () => this.logger.log('Connected to Redis'));
      this.client.on('error', (err) => this.logger.warn(`Redis connection error: ${err.message}`));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'unknown error';
      this.logger.warn(`Redis is unavailable - caching disabled: ${message}`);
    }
  }

  onModuleDestroy() {
    if (this.client) {
      this.client.disconnect();
    }
  }

  async isHealthy(): Promise<boolean> {
    if (!this.client) return false;
    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }

  getClient(): Redis | null {
    return this.client;
  }

  /** Count every login/MFA attempt for an IP, including successful attempts. */
  async consumeLoginIpAttempt(ip: string): Promise<LoginRateLimitStatus> {
    const key = this.loginKey('ip', ip.trim().toLowerCase() || 'unknown');
    const client = this.getClient();
    if (!client) {
      this.warnLoginThrottleUnavailable('count an IP attempt');
      return { allowed: true, retryAfter: 0 };
    }

    try {
      const { count, ttl } = await this.incrementWithExpiry(
        client,
        key,
        LOGIN_IP_WINDOW_SECONDS,
      );
      const allowed = count <= LOGIN_IP_MAX_ATTEMPTS;
      return { allowed, retryAfter: allowed ? 0 : this.retryAfter(ttl, LOGIN_IP_WINDOW_SECONDS) };
    } catch (error) {
      this.warnLoginThrottleUnavailable('count an IP attempt', error);
      return { allowed: true, retryAfter: 0 };
    }
  }

  /** Check only the failed-attempt bucket; successful logins do not increment it. */
  async getLoginAccountStatus(identifier: string): Promise<LoginRateLimitStatus> {
    const normalized = normalizeLoginIdentifier(identifier);
    if (!normalized) return { allowed: true, retryAfter: 0 };

    const client = this.getClient();
    if (!client) {
      this.warnLoginThrottleUnavailable('check an account');
      return { allowed: true, retryAfter: 0 };
    }

    try {
      const results = await client
        .multi()
        .get(this.loginKey('account', normalized))
        .ttl(this.loginKey('account', normalized))
        .exec();
      if (!results) throw new Error('Redis transaction returned no result');

      const failures = Number(results[0]?.[1] || 0);
      const ttl = Number(results[1]?.[1] || 0);
      const allowed = failures < LOGIN_ACCOUNT_MAX_FAILURES;
      return {
        allowed,
        retryAfter: allowed ? 0 : this.retryAfter(ttl, LOGIN_ACCOUNT_WINDOW_SECONDS),
      };
    } catch (error) {
      this.warnLoginThrottleUnavailable('check an account', error);
      return { allowed: true, retryAfter: 0 };
    }
  }

  /** Atomically increment and expire the normalized account failure counter. */
  async recordLoginFailure(identifier: string): Promise<LoginRateLimitStatus> {
    const normalized = normalizeLoginIdentifier(identifier);
    if (!normalized) return { allowed: true, retryAfter: 0 };

    const client = this.getClient();
    if (!client) {
      this.warnLoginThrottleUnavailable('record an account failure');
      return { allowed: true, retryAfter: 0 };
    }

    try {
      const { count, ttl } = await this.incrementWithExpiry(
        client,
        this.loginKey('account', normalized),
        LOGIN_ACCOUNT_WINDOW_SECONDS,
      );
      const allowed = count < LOGIN_ACCOUNT_MAX_FAILURES;
      return {
        allowed,
        retryAfter: allowed ? 0 : this.retryAfter(ttl, LOGIN_ACCOUNT_WINDOW_SECONDS),
      };
    } catch (error) {
      this.warnLoginThrottleUnavailable('record an account failure', error);
      return { allowed: true, retryAfter: 0 };
    }
  }

  /** Clear account failures after full authentication; retain the IP attempt count. */
  async clearLoginFailures(identifier: string): Promise<void> {
    const normalized = normalizeLoginIdentifier(identifier);
    if (!normalized) return;

    const client = this.getClient();
    if (!client) {
      this.warnLoginThrottleUnavailable('clear account failures');
      return;
    }

    try {
      await client.del(this.loginKey('account', normalized));
    } catch (error) {
      this.warnLoginThrottleUnavailable('clear account failures', error);
    }
  }

  private async incrementWithExpiry(
    client: Redis,
    key: string,
    windowSeconds: number,
  ): Promise<{ count: number; ttl: number }> {
    const results = await client
      .multi()
      .incr(key)
      .expire(key, windowSeconds)
      .ttl(key)
      .exec();
    if (!results) throw new Error('Redis transaction returned no result');

    const count = Number(results[0]?.[1]);
    if (!Number.isFinite(count)) throw new Error('Redis returned an invalid login counter');
    return { count, ttl: Number(results[2]?.[1] || 0) };
  }

  private loginKey(dimension: 'ip' | 'account', value: string): string {
    const digest = createHash('sha256').update(value).digest('hex');
    return `login:${dimension}:${digest}`;
  }

  private retryAfter(ttl: number, fallback: number): number {
    return Math.max(1, ttl > 0 ? Math.ceil(ttl) : fallback);
  }

  private warnLoginThrottleUnavailable(operation: string, error?: unknown): void {
    const detail = error instanceof Error ? `: ${error.message}` : '';
    this.logger.warn(`Redis unavailable for login throttling; unable to ${operation}. Allowing request${detail}`);
  }
}
