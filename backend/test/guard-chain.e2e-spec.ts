/**
 * Guard-chain E2E tests — Phase 0 security finding SEC-02 (Dec 2026).
 *
 * A guard-chain regression locked the entire platform-admin API out: the global
 * JwtAuthGuard / RolesGuard / TenantHeaderGuard ran BEFORE the controller-level
 * PlatformAdminGuard and denied admin routes (RolesGuard deny-by-default 403 for
 * routes without @Roles, TenantHeaderGuard demanding X-Tenant-ID). The fix is the
 * @PlatformAdminRoute() marker, which the global guards honour by deferring to
 * PlatformAdminGuard. Unit tests (common/guards/platform-admin-route.spec.ts) call
 * guards directly and cannot catch guard-WIRING regressions; these e2e tests boot
 * the real Nest application with the real global guard pipeline and hit real HTTP
 * routes via supertest.
 *
 * DB-FREE: the real AppModule is booted with PrismaService replaced by an in-memory
 * mock, so no PostgreSQL instance is required. Everything else (global guards,
 * controller guards, interceptors, middleware, validation pipe, response
 * transform) is the production code path.
 *
 * Run with: npm run test:e2e -- --testPathPattern guard-chain   (from backend/)
 */

// Environment must be in place before the module graph is compiled. These values
// are test-only; ??= preserves anything already provided by the developer shell.
process.env.NODE_ENV = 'test';
process.env.LOCAL_UPLOAD_DIR = process.env.LOCAL_UPLOAD_DIR || `${process.env.TEMP || '/tmp'}/kartela-guard-e2e-uploads`;
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://guard_e2e:guard_e2e@127.0.0.1:5432/guard_e2e_unused';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'guard-chain-e2e-access-secret-0123456789';
process.env.REFRESH_JWT_SECRET = process.env.REFRESH_JWT_SECRET || 'guard-chain-e2e-refresh-secret-0123456789';
process.env.ADMIN_JWT_SECRET = process.env.ADMIN_JWT_SECRET || 'guard-chain-e2e-admin-secret-0123456789';
process.env.PRESCRIPTION_SIGNING_KEY = process.env.PRESCRIPTION_SIGNING_KEY || 'guard-chain-e2e-signing-key';
process.env.MFA_ENCRYPTION_KEY = process.env.MFA_ENCRYPTION_KEY || 'guard-chain-e2e-mfa-key';

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import supertest from 'supertest';
import * as crypto from 'node:crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { BillingService } from '../src/modules/billing/billing.service';

const JWT_SECRET = process.env.JWT_SECRET as string;
const ADMIN_JWT_SECRET = process.env.ADMIN_JWT_SECRET as string;

const TENANT_ID = 'c1111111-1111-4111-b111-111111111111';
const OTHER_TENANT_ID = 'c9999999-9999-4999-9999-999999999999';
const DOCTOR_ID = 'c2222222-2222-4222-b222-222222222222';
const TENANTLESS_USER_ID = 'c3333333-3333-4333-b333-333333333333';
const ADMIN_ID = 'c4444444-4444-4444-b444-444444444444';

const DOCTOR_USER = {
  id: DOCTOR_ID,
  email: 'guard-e2e-doctor@kartela.al',
  role: 'DOCTOR',
  tenant_id: TENANT_ID,
  is_active: true,
  patient_id: null,
};

// A user row without a tenant association — used to exercise the
// TenantHeaderGuard 'X-Tenant-ID header is required' branch (400).
const TENANTLESS_USER = {
  id: TENANTLESS_USER_ID,
  email: 'guard-e2e-tenantless@kartela.al',
  role: 'DOCTOR',
  tenant_id: null,
  is_active: true,
  patient_id: null,
};

const ADMIN_ROW = {
  id: ADMIN_ID,
  email: 'guard-e2e-admin@kartela.al',
  first_name: 'Guard',
  last_name: 'E2E',
  is_active: true,
};

/**
 * Sign an HS256 JWT without depending on the jsonwebtoken package directly
 * (it is only a transitive dependency of @nestjs/jwt). Payloads match what the
 * production JwtStrategy (user tokens) and PlatformAdminGuard (admin tokens)
 * expect to verify.
 */
function signHs256(payload: Record<string, unknown>, secret: string, expiresInSeconds = 900): string {
  const base64url = (value: string): string => Buffer.from(value, 'utf8').toString('base64url');
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const issuedAt = Math.floor(Date.now() / 1000);
  const body = base64url(JSON.stringify({ ...payload, iat: issuedAt, exp: issuedAt + expiresInSeconds }));
  const signature = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

const userToken = (id: string, tenantId: string | null): string =>
  signHs256({ sub: id, email: 'guard-e2e@kartela.al', role: 'DOCTOR', tenant_id: tenantId }, JWT_SECRET);

const adminToken = (): string =>
  signHs256({ sub: ADMIN_ID, email: ADMIN_ROW.email, is_platform_admin: true }, ADMIN_JWT_SECRET);

/**
 * In-memory stand-in for PrismaService. Implements exactly the surfaces the
 * guard/interceptor/service code paths under test touch:
 *  - JwtStrategy.validate  -> runWithTenant(id, tx => tx.user.findUnique(...))
 *  - PlatformAdminGuard    -> prisma.platformAdmin.findUnique(...)
 *  - AdminService          -> runWithoutRls(tx => tx.tenant.findMany(...))
 *  - PatientService        -> prisma.client.<model>.findMany/count
 *  - TenantInterceptor     -> runWithTenant(id, fn)
 * Any other model call resolves to empty/null results instead of hitting a DB.
 */
function createMockPrismaService(): PrismaService {
  const platformAdminDelegate = {
    findUnique: async ({ where }: { where?: { id?: string } }) =>
      where?.id === ADMIN_ID ? { ...ADMIN_ROW } : null,
  };

  const userDelegate = {
    findUnique: async ({ where }: { where?: { id?: string } }) => {
      if (where?.id === TENANTLESS_USER_ID) return { ...TENANTLESS_USER };
      if (where?.id === DOCTOR_ID) return { ...DOCTOR_USER };
      return null;
    },
  };

  // Generic model delegate: any Prisma model property on a transaction/client.
  const modelDelegate = (): Record<string, unknown> =>
    new Proxy({}, {
      get: (_target, prop: string) => {
        if (prop === 'findUnique' || prop === 'findFirst') return async () => null;
        if (prop === 'findMany' || prop === 'groupBy' || prop === 'aggregate') return async () => [];
        if (prop === 'count') return async () => 0;
        if (prop === 'create' || prop === 'update' || prop === 'updateMany' || prop === 'upsert') return async () => ({});
        if (prop === 'delete' || prop === 'deleteMany') return async () => ({ count: 0 });
        return async () => ({});
      },
    });

  // Specialised delegates (user / platformAdmin) keep their bespoke findUnique
  // behaviour but fall back to the generic model methods (count, groupBy, ...) so
  // aggregate queries like getDashboardStats() also work against the mock.
  const mergeDelegate = (overrides: Record<string, unknown>): Record<string, unknown> => {
    const generic = modelDelegate();
    return new Proxy(overrides, {
      get: (target, prop) => {
        if (prop in target) return (target as Record<string, unknown>)[prop as string];
        return (generic as Record<string, unknown>)[prop as string];
      },
    });
  };

  const makeTx = (): Record<string, unknown> =>
    new Proxy({}, {
      get: (_target, prop: string) => {
        if (prop === 'user') return mergeDelegate(userDelegate);
        if (prop === 'platformAdmin') return mergeDelegate(platformAdminDelegate);
        if (typeof prop === 'string' && prop.startsWith('$')) return async () => 0;
        return modelDelegate();
      },
    });

  const impl: Record<string, unknown> = {
    $connect: async () => undefined,
    $disconnect: async () => undefined,
    $transaction: async (arg: unknown) => (typeof arg === 'function' ? (arg as (tx: unknown) => Promise<unknown>)(makeTx()) : arg),
    $executeRaw: async () => 0,
    $queryRaw: async () => [],
    runWithTenant: async (_tenantId: string, fn: (tx: unknown) => Promise<unknown>) => fn(makeTx()),
    runWithoutRls: async (fn: (tx: unknown) => Promise<unknown>) => fn(makeTx()),
    platformAdmin: mergeDelegate(platformAdminDelegate),
    user: mergeDelegate(userDelegate),
  };

  // `client` getter mirrors the real PrismaService: outside a tenant transaction
  // it falls back to the client itself (dev/test convenience).
  Object.defineProperty(impl, 'client', { get: () => proxy });

  const proxy: Record<string, unknown> = new Proxy(impl, {
    get: (target, prop) => {
      if (prop in target) return (target as Record<string, unknown>)[prop as string];
      if (typeof prop === 'string') return modelDelegate();
      return undefined;
    },
  });

  return proxy as unknown as PrismaService;
}

describe('Guard chain E2E (SEC-02: real HTTP guard pipeline, DB-free)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      // No live database: every provider that would talk to PostgreSQL receives
      // this in-memory mock instead of the real PrismaClient.
      .overrideProvider(PrismaService)
      .useValue(createMockPrismaService())
      // BillingService schedules a delayed timer (10s) plus a 5-minute interval on
      // module init for offline invoice processing. It is unrelated to the guard
      // chain; stubbing it keeps this e2e run free of stray background timers.
      .overrideProvider(BillingService)
      .useValue({})
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
      prefix: 'api/v',
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
    server = app.getHttpServer() as ReturnType<INestApplication['getHttpServer']>;
  }, 120000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  }, 30000);

  describe('Platform-admin API — global guards must defer (SEC-02 regression)', () => {
    it('GET /api/v1/admin/tenants returns 401 without an admin token, denied by PlatformAdminGuard (not by the global deny-by-default chain)', async () => {
      // Regression signature: before the fix the request died in the global chain
      // (RolesGuard deny-by-default -> 403, or generic JwtAuthGuard 401 before
      // PlatformAdminGuard ever ran). Now the global guards defer via the
      // @PlatformAdminRoute marker, so the 401 must come from PlatformAdminGuard.
      const res = await supertest(server).get('/api/v1/admin/tenants').expect(401);
      expect(res.body).toHaveProperty('statusCode', 401);
      expect(res.body.message).toContain('No admin token provided');
    }, 20000);

    it('GET /api/v1/admin/tenants with a valid platform-admin cookie passes the global guards and returns 200 (NOT the regression 403)', async () => {
      const res = await supertest(server)
        .get('/api/v1/admin/tenants')
        .set('Cookie', `adminAccessToken=${adminToken()}`)
        .expect(200);

      // ResponseTransformInterceptor wraps handler output; mocked tenant list is empty.
      expect(res.body).toHaveProperty('success', true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data).toHaveLength(0);
    }, 20000);

    it('GET /api/v1/admin/dashboard with a valid platform-admin cookie returns 200 past the global guards (not the regression 403)', async () => {
      // Second marked route: proves the deferral is not specific to one handler.
      const res = await supertest(server)
        .get('/api/v1/admin/dashboard')
        .set('Cookie', `adminAccessToken=${adminToken()}`)
        .expect(200);
      expect(res.body).toHaveProperty('success', true);
    }, 20000);

    it('GET /api/v1/admin/tenants with a tampered admin token returns 401 (admin secret is enforced)', async () => {
      const forged = signHs256(
        { sub: ADMIN_ID, email: ADMIN_ROW.email, is_platform_admin: true },
        'attacker-controlled-secret',
      );
      const res = await supertest(server)
        .get('/api/v1/admin/tenants')
        .set('Cookie', `adminAccessToken=${forged}`)
        .expect(401);
      expect(res.body.message).toContain('Invalid or expired admin token');
    }, 20000);

    it('GET /api/v1/admin/tenants with a regular user cookie but no admin cookie returns 401, not 403', async () => {
      // A tenant user must not reach admin data; rejection must come from
      // PlatformAdminGuard (missing adminAccessToken), not from an accidental 403.
      const res = await supertest(server)
        .get('/api/v1/admin/tenants')
        .set('Cookie', `accessToken=${userToken(DOCTOR_ID, TENANT_ID)}`)
        .expect(401);
      expect(res.body.message).toContain('No admin token provided');
    }, 20000);
  });

  describe('Tenant-scoped API — standard guard chain', () => {
    it('GET /api/v1/patients without auth returns 401', async () => {
      await supertest(server).get('/api/v1/patients').expect(401);
    }, 20000);

    it('GET /api/v1/patients authenticated but without X-Tenant-ID (user without tenant) returns 400 from TenantHeaderGuard', async () => {
      const res = await supertest(server)
        .get('/api/v1/patients')
        .set('Cookie', `accessToken=${userToken(TENANTLESS_USER_ID, TENANT_ID)}`)
        .expect(400);
      expect(res.body.message).toContain('X-Tenant-ID header is required');
    }, 20000);

    it('GET /api/v1/patients with a malformed X-Tenant-ID returns 400 from TenantHeaderGuard', async () => {
      const res = await supertest(server)
        .get('/api/v1/patients')
        .set('Cookie', `accessToken=${userToken(DOCTOR_ID, TENANT_ID)}`)
        .set('X-Tenant-ID', 'not-a-valid-uuid')
        .expect(400);
      expect(res.body.message).toContain('must be a valid UUID');
    }, 20000);

    it('GET /api/v1/patients with an X-Tenant-ID of another tenant returns 400 (cross-tenant header rejected)', async () => {
      const res = await supertest(server)
        .get('/api/v1/patients')
        .set('Cookie', `accessToken=${userToken(DOCTOR_ID, TENANT_ID)}`)
        .set('X-Tenant-ID', OTHER_TENANT_ID)
        .expect(400);
      expect(res.body.message).toContain('does not match authenticated tenant');
    }, 20000);

    it('GET /api/v1/patients authenticated with a matching X-Tenant-ID returns 200 (chain does not over-block)', async () => {
      const res = await supertest(server)
        .get('/api/v1/patients')
        .set('Cookie', `accessToken=${userToken(DOCTOR_ID, TENANT_ID)}`)
        .set('X-Tenant-ID', TENANT_ID)
        .query({ page: 1, limit: 10 })
        .expect(200);
      // Mocked patient store is empty; the point is the guard chain lets it through.
      expect(res.body).toHaveProperty('success', true);
      expect(Array.isArray(res.body.data.data)).toBe(true);
    }, 20000);
  });

  describe('Default-deny — routes without @Roles and without @PlatformAdminRoute', () => {
    // POST /api/v1/intake/:id/submit carries no @Roles decorator and is not marked
    // @PlatformAdminRoute. RolesGuard must deny it by default even for an
    // authenticated tenant user — this is the behaviour the SEC-02 fix must NOT
    // weaken while deferring platform-admin routes.
    it('POST /api/v1/intake/:id/submit is denied with 403 for an authenticated non-admin user', async () => {
      const res = await supertest(server)
        .post(`/api/v1/intake/${DOCTOR_ID}/submit`)
        .set('Cookie', `accessToken=${userToken(DOCTOR_ID, TENANT_ID)}`)
        .set('X-Tenant-ID', TENANT_ID)
        .send({ form_data: { note: 'guard-e2e' } })
        .expect(403);
      expect(res.body).toHaveProperty('statusCode', 403);
    }, 20000);

    it('GET /api/v1/intake (has @Roles) is NOT denied for the same user — contrast proves the 403 above is RBAC, not a broken chain', async () => {
      const res = await supertest(server)
        .get('/api/v1/intake')
        .set('Cookie', `accessToken=${userToken(DOCTOR_ID, TENANT_ID)}`)
        .set('X-Tenant-ID', TENANT_ID)
        .expect(200);
      expect(res.body).toHaveProperty('success', true);
      expect(Array.isArray(res.body.data)).toBe(true);
    }, 20000);
  });
});
