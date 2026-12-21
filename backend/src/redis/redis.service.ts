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

export interface LoginReservation extends LoginRateLimitStatus {
  /** Changes on every successful login; stale failures from older attempts are ignored. */
  epoch: number;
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
        .get(this.loginKey('reservation', normalized))
        .get(this.loginKey('account', normalized))
        .ttl(this.loginKey('reservation', normalized))
        .ttl(this.loginKey('account', normalized))
        .exec();
      if (!results) throw new Error('Redis transaction returned no result');

      const reservations = Number(results[0]?.[1] || 0);
      const failures = Number(results[1]?.[1] || 0);
      const ttl = Math.max(Number(results[2]?.[1] || 0), Number(results[3]?.[1] || 0));
      const allowed = reservations < LOGIN_ACCOUNT_MAX_FAILURES && failures < LOGIN_ACCOUNT_MAX_FAILURES;
      return {
        allowed,
        retryAfter: allowed ? 0 : this.retryAfter(ttl, LOGIN_ACCOUNT_WINDOW_SECONDS),
      };
    } catch (error) {
      this.warnLoginThrottleUnavailable('check an account', error);
      return { allowed: true, retryAfter: 0 };
    }
  }

  /**
   * Atomically reserve one login attempt before credential verification.
   *
   * The reservation counter and the failure counter are separate so legacy
   * record-only callers (and older tests) still fail closed. The epoch is
   * returned to the caller and checked again when a failure is recorded.
   */
  async reserveLoginAttempt(identifier: string): Promise<LoginReservation> {
    const normalized = normalizeLoginIdentifier(identifier);
    if (!normalized) return { allowed: true, retryAfter: 0, epoch: 0 };

    const client = this.getClient();
    if (!client) {
      this.warnLoginThrottleUnavailable('reserve a login attempt');
      return { allowed: true, retryAfter: 0, epoch: 0 };
    }

    try {
      const result = await client.eval(
        `-- LOGIN_RESERVE
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
local ttl = redis.call('TTL', KEYS[1])
local epoch = redis.call('GET', KEYS[2]) or '0'
local failures = tonumber(redis.call('GET', KEYS[3]) or '0')
if failures >= tonumber(ARGV[2]) or count > tonumber(ARGV[2]) then
  return {0, ttl, epoch}
end
return {1, ttl, epoch}`,
        3,
        this.loginKey('reservation', normalized),
        this.loginKey('epoch', normalized),
        this.loginKey('account', normalized),
        LOGIN_ACCOUNT_WINDOW_SECONDS,
        LOGIN_ACCOUNT_MAX_FAILURES,
      ) as [number, number, string | number];

      const allowed = Number(result[0]) === 1;
      return {
        allowed,
        retryAfter: allowed ? 0 : this.retryAfter(Number(result[1]), LOGIN_ACCOUNT_WINDOW_SECONDS),
        epoch: Number(result[2] || 0),
      };
    } catch (error) {
      this.warnLoginThrottleUnavailable('reserve a login attempt', error);
      return { allowed: true, retryAfter: 0, epoch: 0 };
    }
  }

  /** Atomically increment and expire the normalized account failure counter. */
  async recordLoginFailure(identifier: string, epoch?: number): Promise<LoginRateLimitStatus> {
    const normalized = normalizeLoginIdentifier(identifier);
    if (!normalized) return { allowed: true, retryAfter: 0 };

    const client = this.getClient();
    if (!client) {
      this.warnLoginThrottleUnavailable('record an account failure');
      return { allowed: true, retryAfter: 0 };
    }

    try {
      const result = await client.eval(
        `-- LOGIN_RECORD
local expected = ARGV[1]
if expected ~= '' then
  local current = redis.call('GET', KEYS[2]) or '0'
  if current ~= expected then return {0, 0} end
end
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[2]) end
local ttl = redis.call('TTL', KEYS[1])
return {count, ttl}`,
        2,
        this.loginKey('account', normalized),
        this.loginKey('epoch', normalized),
        epoch === undefined ? '' : String(epoch),
        LOGIN_ACCOUNT_WINDOW_SECONDS,
      ) as [number, number];

      const count = Number(result[0]);
      const ttl = Number(result[1]);
      // count=0 means the reservation epoch was stale (a newer successful
      // login already cleared it). This is not a new failure and must not
      // re-lock the account.
      if (count === 0) return { allowed: true, retryAfter: 0 };
      const allowed = count > 0 && count < LOGIN_ACCOUNT_MAX_FAILURES;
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
      await client.eval(
        `-- LOGIN_CLEAR
local nextEpoch = redis.call('INCR', KEYS[1])
redis.call('DEL', KEYS[2], KEYS[3])
return nextEpoch`,
        3,
        this.loginKey('epoch', normalized),
        this.loginKey('reservation', normalized),
        this.loginKey('account', normalized),
      );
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

  private loginKey(dimension: 'ip' | 'account' | 'reservation' | 'epoch', value: string): string {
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
