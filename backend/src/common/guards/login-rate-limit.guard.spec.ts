import { ExecutionContext, HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoginRateLimitGuard } from './login-rate-limit.guard.js';
import {
  LOGIN_ACCOUNT_MAX_FAILURES,
  LOGIN_IP_MAX_ATTEMPTS,
  RedisService,
} from '../../redis/redis.service.js';

type Counter = { value: number; expiresAt?: number };

class FakeRedis {
  readonly counters = new Map<string, Counter>();
  readonly commands: string[] = [];

  multi() {
    const operations: Array<() => unknown> = [];
    const chain = {
      incr: (key: string) => {
        this.commands.push('INCR');
        operations.push(() => {
          const counter = this.counters.get(key) || { value: 0 };
          counter.value += 1;
          this.counters.set(key, counter);
          return counter.value;
        });
        return chain;
      },
      expire: (key: string, seconds: number) => {
        this.commands.push('EXPIRE');
        operations.push(() => {
          const counter = this.counters.get(key);
          if (counter) counter.expiresAt = Date.now() + seconds * 1000;
          return counter ? 1 : 0;
        });
        return chain;
      },
      ttl: (key: string) => {
        operations.push(() => {
          const counter = this.counters.get(key);
          if (!counter) return -2;
          if (!counter.expiresAt) return -1;
          return Math.max(0, Math.ceil((counter.expiresAt - Date.now()) / 1000));
        });
        return chain;
      },
      get: (key: string) => {
        operations.push(() => {
          const counter = this.counters.get(key);
          return counter ? String(counter.value) : null;
        });
        return chain;
      },
      exec: async () => operations.map((operation) => [null, operation()]),
    };
    return chain;
  }

  async eval(script: string, numKeys: number, ...args: any[]): Promise<any> {
    this.commands.push('EVAL');
    const keys = args.slice(0, numKeys);
    const argv = args.slice(numKeys);
    const increment = (key: string, seconds: number) => {
      const counter = this.counters.get(key) || { value: 0 };
      counter.value += 1;
      if (seconds > 0 && !counter.expiresAt) counter.expiresAt = Date.now() + seconds * 1000;
      this.counters.set(key, counter);
      this.commands.push('INCR', 'EXPIRE');
      return counter.value;
    };
    const ttl = (key: string) => {
      const counter = this.counters.get(key);
      if (!counter) return -2;
      if (!counter.expiresAt) return -1;
      return Math.max(0, Math.ceil((counter.expiresAt - Date.now()) / 1000));
    };

    if (script.includes('LOGIN_RESERVE')) {
      const [reservationKey, epochKey, failureKey] = keys;
      const count = increment(reservationKey, argv[0]);
      const epoch = this.counters.get(epochKey)?.value || 0;
      const failures = this.counters.get(failureKey)?.value || 0;
      const limited = failures >= argv[1] || count > argv[1];
      return [limited ? 0 : 1, ttl(reservationKey), epoch];
    }

    if (script.includes('LOGIN_RECORD')) {
      const [failureKey, epochKey] = keys;
      const expected = argv[0];
      const current = String(this.counters.get(epochKey)?.value || 0);
      if (expected !== '' && current !== expected) return [0, 0];
      const count = increment(failureKey, argv[1]);
      return [count, ttl(failureKey)];
    }

    if (script.includes('LOGIN_CLEAR')) {
      const [epochKey, reservationKey, failureKey] = keys;
      const nextEpoch = increment(epochKey, 0);
      this.counters.delete(reservationKey);
      this.counters.delete(failureKey);
      this.commands.push('DEL');
      return nextEpoch;
    }

    throw new Error('Unknown fake Redis script');
  }

  async del(...keys: string[]): Promise<number> {
    this.commands.push('DEL');
    let deleted = 0;
    for (const key of keys) {
      if (this.counters.delete(key)) deleted += 1;
    }
    return deleted;
  }
}

describe('LoginRateLimitGuard', () => {
  let guard: LoginRateLimitGuard;
  let redisService: RedisService;
  let fakeRedis: FakeRedis;
  let getClient: jest.SpyInstance;

  beforeEach(() => {
    fakeRedis = new FakeRedis();
    redisService = new RedisService({} as ConfigService);
    getClient = jest.spyOn(redisService, 'getClient').mockReturnValue(fakeRedis as any);
    jest.spyOn((redisService as any).logger, 'warn').mockImplementation(() => undefined);
    guard = new LoginRateLimitGuard(redisService);
  });

  it('limits normalized account failures across IP addresses', async () => {
    for (let attempt = 0; attempt < LOGIN_ACCOUNT_MAX_FAILURES; attempt += 1) {
      await guard.recordFailedAttempt(`198.51.100.${attempt}`, ' Person@Example.com ');
    }

    const limited = requestContext({ identifier: 'person@example.COM' }, '203.0.113.20');
    await expectRateLimited(guard.canActivate(limited.context));
    expect(limited.setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));

    await expect(guard.canActivate(requestContext({ identifier: 'other@example.com' }).context))
      .resolves.toBe(true);
  });

  it('uses a separate higher IP cap for all attempts', async () => {
    for (let attempt = 0; attempt < LOGIN_IP_MAX_ATTEMPTS; attempt += 1) {
      await expect(guard.canActivate(requestContext({ identifier: `user-${attempt}@example.com` }).context))
        .resolves.toBe(true);
    }

    await expectRateLimited(guard.canActivate(requestContext({ identifier: 'last@example.com' }).context));
    await expect(guard.canActivate(
      requestContext({ identifier: 'last@example.com' }, '203.0.113.99').context,
    )).resolves.toBe(true);
  });

  it('clears account failures after success without resetting the IP counter', async () => {
    for (let attempt = 0; attempt < LOGIN_ACCOUNT_MAX_FAILURES - 1; attempt += 1) {
      await guard.recordFailedAttempt('203.0.113.10', 'person@example.com');
    }
    await guard.clearAttempts('203.0.113.10', ' PERSON@example.com ');
    for (let attempt = 0; attempt < LOGIN_ACCOUNT_MAX_FAILURES - 1; attempt += 1) {
      await guard.recordFailedAttempt('203.0.113.10', 'person@example.com');
    }
    await expect(guard.canActivate(requestContext({ identifier: 'person@example.com' }).context))
      .resolves.toBe(true);

    const otherGuard = new LoginRateLimitGuard(redisService);
    for (let attempt = 0; attempt < LOGIN_IP_MAX_ATTEMPTS; attempt += 1) {
      await otherGuard.canActivate(requestContext({}, '198.51.100.50').context);
    }
    await otherGuard.clearAttempts('198.51.100.50', 'person@example.com');
    await expectRateLimited(otherGuard.canActivate(requestContext({}, '198.51.100.50').context));
  });

  it('records failures with atomic INCR and EXPIRE transactions', async () => {
    await guard.recordFailedAttempt('203.0.113.10', 'person@example.com');

    expect(fakeRedis.commands).toContain('INCR');
    expect(fakeRedis.commands).toContain('EXPIRE');
    expect(fakeRedis.counters.size).toBe(1);
    expect([...fakeRedis.counters.values()][0]).toMatchObject({ value: 1 });
  });

  it('fails open with a warning when Redis is unavailable', async () => {
    getClient.mockReturnValue(null);

    for (let attempt = 0; attempt <= LOGIN_IP_MAX_ATTEMPTS; attempt += 1) {
      await expect(guard.canActivate(requestContext({ identifier: 'person@example.com' }).context))
        .resolves.toBe(true);
    }
    await expect(guard.recordFailedAttempt('203.0.113.10', 'person@example.com')).resolves.toBeUndefined();
    expect((redisService as any).logger.warn).toHaveBeenCalled();
  });

  it('caps parallel reservations atomically and ignores stale failures after success', async () => {
    const reservations = await Promise.all(
      Array.from({ length: 20 }, () => redisService.reserveLoginAttempt('person@example.com')),
    );
    expect(reservations.filter((r) => r.allowed)).toHaveLength(LOGIN_ACCOUNT_MAX_FAILURES);
    expect(reservations.some((r) => !r.allowed)).toBe(true);

    const oldest = reservations.find((r) => r.allowed)!;
    await redisService.clearLoginFailures('person@example.com');
    // A late failure from the pre-success attempt must not re-lock the account.
    await redisService.recordLoginFailure('person@example.com', oldest.epoch);
    const status = await redisService.getLoginAccountStatus('person@example.com');
    expect(status.allowed).toBe(true);

    const next = await redisService.reserveLoginAttempt('person@example.com');
    expect(next.allowed).toBe(true);
    expect(next.epoch).toBeGreaterThan(oldest.epoch);
  });
});

function requestContext(body: Record<string, unknown>, ip = '203.0.113.10') {
  const setHeader = jest.fn();
  const request = { body, ip, socket: { remoteAddress: ip } };
  const context = {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({ setHeader }),
    }),
  } as ExecutionContext;
  return { context, setHeader };
}

async function expectRateLimited(promise: Promise<boolean>): Promise<void> {
  try {
    await promise;
    throw new Error('Expected request to be rate limited');
  } catch (error) {
    expect(error).toBeInstanceOf(HttpException);
    const exception = error as HttpException;
    expect(exception.getStatus()).toBe(429);
    expect(exception.getResponse()).toMatchObject({
      retry_after: expect.any(Number),
      message: expect.stringContaining('try again'),
    });
    const retryAfter = (exception.getResponse() as any).retry_after;
    expect(retryAfter).toBeGreaterThan(0);
  }
}
