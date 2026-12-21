/**
 * Booking cancellation-token (SEC-09) + Lab result validation workflow E2E tests.
 *
 * Cycle 3 shipped two security workflows with ONLY unit-level coverage:
 *  1. Booking cancellation ownership token: POST /booking returns a stateless
 *     HMAC cancellation_token; POST /booking/:id/cancel requires it in the body
 *     (401 on tampered/cross-tenant tokens, 400 via DTO validation when absent).
 *  2. Lab result validation: POST /labs/results/:id/validate locks a result
 *     (validated_at/validated_by stamped + VALIDATE_LAB_RESULT audit); editing a
 *     validated result returns 409; POST /labs/results/:id/reopen (reason
 *     required) unlocks it and writes a REOPEN_LAB_RESULT audit entry.
 *
 * DB-FREE: same boot pattern as guard-chain.e2e-spec.ts - the real AppModule is
 * booted with PrismaService replaced by an in-memory mock, so no PostgreSQL is
 * required. The real guard pipeline (JwtAuthGuard / RolesGuard /
 * TenantHeaderGuard / SubscriptionGuard), validation pipe, interceptors and
 * services are the production code paths; supertest hits real HTTP routes.
 *
 * Run with: npm run test:e2e -- --testPathPattern 'booking-lab'   (from backend/)
 */

// Environment must be in place before the module graph is compiled. These values
// are test-only; || preserves anything already provided by the developer shell.
process.env.NODE_ENV = 'test';
process.env.LOCAL_UPLOAD_DIR = process.env.LOCAL_UPLOAD_DIR || `${process.env.TEMP || '/tmp'}/kartela-booking-lab-e2e-uploads`;
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://booking_lab_e2e:booking_lab_e2e@127.0.0.1:5432/booking_lab_e2e_unused';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'booking-lab-e2e-access-secret-0123456789';
process.env.REFRESH_JWT_SECRET = process.env.REFRESH_JWT_SECRET || 'booking-lab-e2e-refresh-secret-0123456789';
process.env.ADMIN_JWT_SECRET = process.env.ADMIN_JWT_SECRET || 'booking-lab-e2e-admin-secret-0123456789';
process.env.PRESCRIPTION_SIGNING_KEY = process.env.PRESCRIPTION_SIGNING_KEY || 'booking-lab-e2e-signing-key';
process.env.MFA_ENCRYPTION_KEY = process.env.MFA_ENCRYPTION_KEY || 'booking-lab-e2e-mfa-key';
// Dedicated cancellation-token secret (SEC-09). Known to this test file so it can
// forge a token bound to a DIFFERENT tenant with a valid signature and assert the
// service rejects it on the tenant-binding check (not merely the HMAC check).
process.env.CANCELLATION_TOKEN_SECRET = process.env.CANCELLATION_TOKEN_SECRET || 'booking-lab-e2e-cancellation-secret-0123456789';

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import supertest from 'supertest';
import * as crypto from 'node:crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { BillingService } from '../src/modules/billing/billing.service';
import { AuditService } from '../src/modules/audit/audit.service';

const JWT_SECRET = process.env.JWT_SECRET as string;
const CANCELLATION_SECRET = process.env.CANCELLATION_TOKEN_SECRET as string;

const TENANT_ID = 'c1111111-1111-4111-b111-111111111111';
const OTHER_TENANT_ID = 'c9999999-9999-4999-9999-999999999999';
const DOCTOR_ID = 'c2222222-2222-4222-b222-222222222222';
const LAB_USER_ID = 'c5555555-5555-4555-b555-555555555555';
const PATIENT_ID = 'c8888888-8888-4888-b888-888888888888';
const APPOINTMENT_ID = 'ca111111-1111-4111-b111-111111111111';
const LAB_ORDER_ID = 'c6666666-6666-4666-b666-666666666666';
const LAB_RESULT_ID = 'c7777777-7777-4777-b777-777777777777';

const DOCTOR_ROW = {
  id: DOCTOR_ID,
  email: 'booking-lab-e2e-doctor@kartela.al',
  first_name: 'Arben',
  last_name: 'Berisha',
  role: 'DOCTOR',
  tenant_id: TENANT_ID,
  is_active: true,
  patient_id: null,
};

const LAB_USER_ROW = {
  id: LAB_USER_ID,
  email: 'booking-lab-e2e-labstaff@kartela.al',
  role: 'LABORATORY_STAFF',
  tenant_id: TENANT_ID,
  is_active: true,
  patient_id: null,
};

/**
 * Sign an HS256 JWT without depending on the jsonwebtoken package directly.
 * Payload matches what the production JwtStrategy expects to verify
 * (sub + tenant_id; the strategy re-reads the user row via runWithTenant).
 */
function signHs256(payload: Record<string, unknown>, secret: string, expiresInSeconds = 900): string {
  const base64url = (value: string): string => Buffer.from(value, 'utf8').toString('base64url');
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const issuedAt = Math.floor(Date.now() / 1000);
  const body = base64url(JSON.stringify({ ...payload, iat: issuedAt, exp: issuedAt + expiresInSeconds }));
  const signature = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

const labToken = (): string =>
  signHs256({ sub: LAB_USER_ID, email: LAB_USER_ROW.email, role: 'LABORATORY_STAFF', tenant_id: TENANT_ID }, JWT_SECRET);

/**
 * Forge a cancellation token in the EXACT format BookingService.issueCancelToken
 * produces, using the app's own secret. Used to mint a token bound to another
 * tenant with a cryptographically valid signature - the tenant-binding check
 * (payload.tn !== tenantId) must reject it with 401.
 */
function issueTokenLikeService(payload: Record<string, unknown>): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto.createHmac('sha256', CANCELLATION_SECRET).update(body).digest('base64url');
  return `${body}.${signature}`;
}

interface MockState {
  appointments: Map<string, Record<string, unknown>>;
  labOrders: Map<string, Record<string, unknown>>;
  labResults: Map<string, Record<string, unknown>>;
  appointmentUpdates: { where: any; data: any }[];
  labResultUpdates: { where: any; data: any }[];
  labResultUpdateManys: { where: any; data: any }[];
}

/**
 * In-memory stand-in for PrismaService, implementing exactly the surfaces the
 * flows under test touch:
 *  - BookingService.createBooking -> runWithTenant: tx.user.findFirst (doctor),
 *    tx.appointment.findFirst (conflict check), tx.patient.findFirst/create,
 *    tx.appointment.create
 *  - BookingService.cancelBooking -> runWithTenant: tx.appointment.findFirst/update
 *  - JwtStrategy.validate        -> runWithTenant: tx.user.findUnique
 *  - SubscriptionGuard           -> runWithoutRls: tx.tenant.findUnique + tx.plan.findUnique
 *  - TenantInterceptor           -> runWithTenant (wraps the lab handler)
 *  - LabService                  -> prisma.client.labResult/labOrder CRUD
 *  - AuditService.log            -> runWithoutRls: tx.auditLog.create
 * Any other model call resolves to empty/null results instead of hitting a DB.
 */
function createMockPrismaService(): { mock: PrismaService; state: MockState } {
  const state: MockState = {
    appointments: new Map(),
    labOrders: new Map(),
    labResults: new Map(),
    appointmentUpdates: [],
    labResultUpdates: [],
    labResultUpdateManys: [],
  };

  // Seed the lab fixtures: one order and one UNvalidated result.
  state.labOrders.set(LAB_ORDER_ID, {
    id: LAB_ORDER_ID,
    tenant_id: TENANT_ID,
    patient_id: PATIENT_ID,
    ordered_by_id: DOCTOR_ID,
    status: 'PROCESSING',
  });
  state.labResults.set(LAB_RESULT_ID, {
    id: LAB_RESULT_ID,
    tenant_id: TENANT_ID,
    lab_order_id: LAB_ORDER_ID,
    test_name: 'CBC',
    value: '12.5',
    unit: 'g/dL',
    reference_range: '12.0-16.0',
    vleresim: 'Normal',
    pdf_url: null,
    validated_at: null,
    validated_by: null,
  });

  // Generic model delegate: unknown Prisma models resolve to empty results.
  const genericDelegate = (): Record<string, unknown> =>
    new Proxy({}, {
      get: (_target, prop: string) => {
        if (prop === 'findUnique' || prop === 'findFirst' || prop === 'findFirstOrThrow') return async () => null;
        if (prop === 'findMany' || prop === 'groupBy' || prop === 'aggregate') return async () => [];
        if (prop === 'count') return async () => 0;
        return async () => ({});
      },
    });

  const userDelegate = {
    // BookingService.createBooking doctor lookup: { id, tenant_id, is_active }.
    findFirst: async (args: any) => {
      const w = args?.where ?? {};
      if (w.id === DOCTOR_ID && w.tenant_id === TENANT_ID && w.is_active === true) {
        return { ...DOCTOR_ROW };
      }
      return null;
    },
    // JwtStrategy.validate user lookup.
    findUnique: async (args: any) => {
      const w = args?.where ?? {};
      if (w.id === LAB_USER_ID) return { ...LAB_USER_ROW };
      if (w.id === DOCTOR_ID) return { ...DOCTOR_ROW };
      return null;
    },
  };

  const appointmentDelegate = {
    findFirst: async (args: any) => {
      const w = args?.where ?? {};
      if (w.id) {
        const row = state.appointments.get(w.id as string);
        if (row && (!w.tenant_id || row.tenant_id === w.tenant_id)) return { ...row };
        return null;
      }
      // Slot-conflict check (no id in where): no pre-existing appointments.
      return null;
    },
    create: async (args: any) => {
      const row: Record<string, unknown> = {
        id: APPOINTMENT_ID,
        ...(args?.data ?? {}),
        created_at: new Date(),
      };
      state.appointments.set(APPOINTMENT_ID, row);
      return { ...row };
    },
    update: async (args: any) => {
      state.appointmentUpdates.push(args ?? {});
      const row = state.appointments.get(args?.where?.id as string);
      if (row) Object.assign(row, args?.data ?? {});
      return row ? { ...row } : {};
    },
  };

  const patientDelegate = {
    // No patient matches the booking payload => service creates a new patient.
    findFirst: async () => null,
    create: async (args: any) => ({ id: PATIENT_ID, ...(args?.data ?? {}) }),
  };

  const labResultDelegate = {
    findFirst: async (args: any) => {
      const w = args?.where ?? {};
      if (w.id) {
        const row = state.labResults.get(w.id as string);
        if (row && (!w.tenant_id || row.tenant_id === w.tenant_id)) return { ...row };
        return null;
      }
      return null;
    },
    findFirstOrThrow: async (args: any) => {
      const row = await labResultDelegate.findFirst(args);
      if (!row) throw new Error(`Row not found (mock): ${JSON.stringify(args?.where)}`);
      return row;
    },
    update: async (args: any) => {
      state.labResultUpdates.push(args ?? {});
      const row = state.labResults.get(args?.where?.id as string);
      if (row) Object.assign(row, args?.data ?? {});
      return row ? { ...row } : {};
    },
    updateMany: async (args: any) => {
      state.labResultUpdateManys.push(args ?? {});
      const row = state.labResults.get(args?.where?.id as string);
      if (row) Object.assign(row, args?.data ?? {});
      return { count: row ? 1 : 0 };
    },
    count: async () => 0,
  };

  const labOrderDelegate = {
    findFirst: async (args: any) => {
      const w = args?.where ?? {};
      if (w.id) {
        const row = state.labOrders.get(w.id as string);
        if (row && (!w.tenant_id || row.tenant_id === w.tenant_id)) return { ...row };
        return null;
      }
      return null;
    },
    updateMany: async () => ({ count: 1 }),
  };

  // SubscriptionGuard reads tenant plan features via runWithoutRls; the lab
  // feature must be enabled or the guard 403s before the controller runs.
  const tenantDelegate = {
    findUnique: async (args: any) => {
      const w = args?.where ?? {};
      if (w.id === TENANT_ID) {
        // is_active:true satisfies BookingService.assertActiveTenant (SEC-09 tenant validation).
        return { id: TENANT_ID, name: 'E2E Clinic', subscription_plan: 'PRO', is_active: true };
      }
      return null;
    },
  };
  const planDelegate = {
    findUnique: async () => ({ name: 'PRO', features: { lab: true, emr: true, billing: true } }),
  };

  const makeTx = (): Record<string, unknown> =>
    new Proxy({}, {
      get: (_target, prop: string) => {
        if (prop === 'user') return userDelegate;
        if (prop === 'appointment') return appointmentDelegate;
        if (prop === 'patient') return patientDelegate;
        if (prop === 'labResult') return labResultDelegate;
        if (prop === 'labOrder') return labOrderDelegate;
        if (prop === 'tenant') return tenantDelegate;
        if (prop === 'plan') return planDelegate;
        if (typeof prop === 'string' && prop.startsWith('$')) return async () => 0;
        return genericDelegate();
      },
    });

  const impl: Record<string, unknown> = {
    $connect: async () => undefined,
    $disconnect: async () => undefined,
    $transaction: async (arg: unknown) =>
      typeof arg === 'function' ? (arg as (tx: unknown) => Promise<unknown>)(makeTx()) : arg,
    $executeRaw: async () => 0,
    $queryRaw: async () => [],
    runWithTenant: async (_tenantId: string, fn: (tx: unknown) => Promise<unknown>) => fn(makeTx()),
    runWithoutRls: async (fn: (tx: unknown) => Promise<unknown>) => fn(makeTx()),
  };

  // `client` getter mirrors the real PrismaService dev-mode fallback: lab
  // services call prisma.client.<model>; the mock resolves it to the same
  // in-memory surface.
  Object.defineProperty(impl, 'client', { get: () => proxy });

  const proxy: Record<string, unknown> = new Proxy(impl, {
    get: (target, prop) => {
      if (prop in target) return (target as Record<string, unknown>)[prop as string];
      if (typeof prop === 'string') return (makeTx() as Record<string, unknown>)[prop];
      return undefined;
    },
  });

  return { mock: proxy as unknown as PrismaService, state };
}

describe('Booking + Lab security flows E2E (SEC-09 cancellation token, lab validation lock) - DB-free', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let state: MockState;
  let auditSpy: jest.SpyInstance;

  beforeAll(async () => {
    const { mock, state: mockState } = createMockPrismaService();
    state = mockState;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      // No live database: every provider that would talk to PostgreSQL receives
      // this in-memory mock instead of the real PrismaClient.
      .overrideProvider(PrismaService)
      .useValue(mock)
      // BillingService schedules delayed timers on module init (offline invoice
      // processing); unrelated to these flows - stubbed to keep the run clean.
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

    // AuditService is @Global - the same instance LabService and the
    // AuditInterceptor use. Spy on it to assert VALIDATE/REOPEN audit entries.
    auditSpy = jest.spyOn(app.get(AuditService), 'log');
  }, 120000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  }, 30000);

  describe('Booking cancellation ownership token (SEC-09) - real HTTP flow, DB-free', () => {
    let appointmentId: string;
    let cancellationToken: string;

    it('POST /api/v1/booking creates the appointment and returns a cancellation_token', async () => {
      const res = await supertest(server)
        .post(`/api/v1/booking?tenant_id=${TENANT_ID}`)
        .send({
          doctor_id: DOCTOR_ID,
          scheduled_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          duration_minutes: 30,
          reason: 'E2E routine checkup',
          patient_full_name: 'E2E Patient',
          patient_phone: '+355690000000',
        })
        .expect(201);

      expect(res.body).toHaveProperty('success', true);
      expect(typeof res.body.data.cancellation_token).toBe('string');
      // Stateless token format: base64url(payload).base64url(HMAC).
      expect(res.body.data.cancellation_token.split('.')).toHaveLength(2);
      expect(res.body.data).toHaveProperty('appointment_id');
      appointmentId = res.body.data.appointment_id;
      cancellationToken = res.body.data.cancellation_token;
      expect(appointmentId).toBeTruthy();
      expect(state.appointments.size).toBe(1);
    }, 20000);

    it('cancel WITH the issued token succeeds and marks the appointment CANCELLED', async () => {
      const res = await supertest(server)
        .post(`/api/v1/booking/${appointmentId}/cancel?tenant_id=${TENANT_ID}`)
        .send({ cancel_token: cancellationToken, reason: 'e2e cancellation' })
        .expect(201);

      expect(res.body).toHaveProperty('success', true);
      expect(res.body.data).toHaveProperty('message', 'Appointment cancelled successfully.');
      expect(state.appointmentUpdates).toHaveLength(1);
      expect(state.appointmentUpdates[0]).toMatchObject({
        where: { id: appointmentId },
        data: { status: 'CANCELLED', notes: 'e2e cancellation' },
      });
      expect(state.appointments.get(appointmentId)?.status).toBe('CANCELLED');
    }, 20000);

    it('cancel with a TAMPERED token (flipped signature byte) returns 401', async () => {
      const [body, sig] = cancellationToken.split('.');
      const flipped = `${sig.slice(0, -1)}${sig.slice(-1) === 'A' ? 'B' : 'A'}`;
      const res = await supertest(server)
        .post(`/api/v1/booking/${appointmentId}/cancel?tenant_id=${TENANT_ID}`)
        .send({ cancel_token: `${body}.${flipped}` })
        .expect(401);
      expect(res.body).toHaveProperty('statusCode', 401);
      expect(res.body.message).toContain('Invalid cancellation token');
      // No appointment mutation may have happened for the rejected attempt.
      expect(state.appointmentUpdates).toHaveLength(1);
    }, 20000);

    it('cancel with a FOREIGN-TENANT token (valid HMAC, wrong tenant binding) returns 401', async () => {
      // Cryptographically valid signature over a payload bound to another tenant:
      // the rejection must come from the payload.tn binding check, not the HMAC.
      const foreignToken = issueTokenLikeService({
        ap: appointmentId,
        tn: OTHER_TENANT_ID,
        iat: Math.floor(Date.now() / 1000),
      });
      const res = await supertest(server)
        .post(`/api/v1/booking/${appointmentId}/cancel?tenant_id=${TENANT_ID}`)
        .send({ cancel_token: foreignToken })
        .expect(401);
      expect(res.body.message).toContain('does not match this appointment');
      expect(state.appointmentUpdates).toHaveLength(1);
    }, 20000);

    it('cancel WITHOUT a token fails DTO validation with 400', async () => {
      const res = await supertest(server)
        .post(`/api/v1/booking/${appointmentId}/cancel?tenant_id=${TENANT_ID}`)
        .send({ reason: 'no token provided' })
        .expect(400);
      expect(res.body).toHaveProperty('statusCode', 400);
      const messages = Array.isArray(res.body.message) ? res.body.message.join(' ') : String(res.body.message);
      expect(messages).toContain('cancel_token');
      expect(state.appointmentUpdates).toHaveLength(1);
    }, 20000);
  });

  describe('Lab result validation workflow - real HTTP flow, DB-free', () => {
    // Authenticated tenant-user request helper: real JWT cookie + X-Tenant-ID so
    // the global JwtAuthGuard / RolesGuard / TenantHeaderGuard / SubscriptionGuard
    // pipeline runs exactly as in production.
    const labPost = (path: string) =>
      supertest(server).post(path).set('Cookie', `accessToken=${labToken()}`).set('X-Tenant-ID', TENANT_ID);
    const labPatch = (path: string) =>
      supertest(server).patch(path).set('Cookie', `accessToken=${labToken()}`).set('X-Tenant-ID', TENANT_ID);
    const auditCallsFor = (action: string): any[] =>
      auditSpy.mock.calls.filter((call) => (call[0] as any)?.action === action);

    beforeEach(() => {
      auditSpy.mockClear();
    });

    it('validate stamps validated_at/validated_by and writes a VALIDATE_LAB_RESULT audit', async () => {
      const res = await labPost(`/api/v1/labs/results/${LAB_RESULT_ID}/validate`)
        .send({})
        .expect(201);

      expect(res.body).toHaveProperty('success', true);
      expect(res.body.data).toHaveProperty('validation_status', 'VALIDATED');
      expect(res.body.data).toHaveProperty('validated_by', LAB_USER_ID);

      // Authoritative lock: the row itself is stamped.
      expect(state.labResultUpdates.length).toBeGreaterThanOrEqual(1);
      const last = state.labResultUpdates[state.labResultUpdates.length - 1];
      expect(last.where).toMatchObject({ id: LAB_RESULT_ID, tenant_id: TENANT_ID });
      expect(last.data.validated_by).toBe(LAB_USER_ID);
      expect(last.data.validated_at).toBeInstanceOf(Date);
      const stored = state.labResults.get(LAB_RESULT_ID);
      expect(stored?.validated_at).toBeInstanceOf(Date);
      expect(stored?.validated_by).toBe(LAB_USER_ID);

      // Compliance trail.
      const auditCalls = auditCallsFor('VALIDATE_LAB_RESULT');
      expect(auditCalls).toHaveLength(1);
      expect(auditCalls[0][0]).toMatchObject({
        tenantId: TENANT_ID,
        userId: LAB_USER_ID,
        action: 'VALIDATE_LAB_RESULT',
        targetTable: 'lab_results',
        targetId: LAB_RESULT_ID,
        newValue: { validated: true, validated_by: LAB_USER_ID },
      });
      expect(typeof auditCalls[0][0].newValue.validated_at).toBe('string');
    }, 20000);

    it('validating an already-validated result returns 409', async () => {
      const res = await labPost(`/api/v1/labs/results/${LAB_RESULT_ID}/validate`)
        .send({})
        .expect(409);
      expect(res.body.message).toContain('already validated');
      expect(auditCallsFor('VALIDATE_LAB_RESULT')).toHaveLength(0);
    }, 20000);

    it('editing a VALIDATED result returns 409 and writes nothing', async () => {
      const writesBefore = state.labResultUpdateManys.length;
      const res = await labPatch(`/api/v1/labs/orders/${LAB_ORDER_ID}/results/${LAB_RESULT_ID}`)
        .send({ test_name: 'CBC', value: '99.9' })
        .expect(409);
      expect(res.body.message).toContain('validated and locked');
      expect(state.labResultUpdateManys.length).toBe(writesBefore);
      expect(state.labResults.get(LAB_RESULT_ID)?.value).toBe('12.5');
    }, 20000);

    it('reopen WITHOUT a reason returns 400 and unlocks nothing', async () => {
      await labPost(`/api/v1/labs/results/${LAB_RESULT_ID}/reopen`)
        .send({})
        .expect(400);
      await labPost(`/api/v1/labs/results/${LAB_RESULT_ID}/reopen`)
        .send({ reason: '   ' })
        .expect(400);
      // Only the validate stamp so far - no reopen write, no reopen audit.
      expect(state.labResultUpdates).toHaveLength(1);
      expect(auditCallsFor('REOPEN_LAB_RESULT')).toHaveLength(0);
      expect(state.labResults.get(LAB_RESULT_ID)?.validated_at).toBeInstanceOf(Date);
    }, 20000);

    it('reopen WITH a reason clears the lock and writes a REOPEN_LAB_RESULT audit', async () => {
      const res = await labPost(`/api/v1/labs/results/${LAB_RESULT_ID}/reopen`)
        .send({ reason: 'Wrong value entered' })
        .expect(201);

      expect(res.body).toHaveProperty('success', true);
      expect(res.body.data).toHaveProperty('validation_status', 'EDITABLE');
      expect(res.body.data).toHaveProperty('reopen_reason', 'Wrong value entered');

      // Authoritative lock cleared on the row itself.
      const last = state.labResultUpdates[state.labResultUpdates.length - 1];
      expect(last.where).toMatchObject({ id: LAB_RESULT_ID, tenant_id: TENANT_ID });
      expect(last.data).toMatchObject({ validated_at: null, validated_by: null });
      const stored = state.labResults.get(LAB_RESULT_ID);
      expect(stored?.validated_at).toBeNull();
      expect(stored?.validated_by).toBeNull();

      // Compliance trail keeps who/when/why.
      const auditCalls = auditCallsFor('REOPEN_LAB_RESULT');
      expect(auditCalls).toHaveLength(1);
      expect(auditCalls[0][0]).toMatchObject({
        tenantId: TENANT_ID,
        userId: LAB_USER_ID,
        action: 'REOPEN_LAB_RESULT',
        targetTable: 'lab_results',
        targetId: LAB_RESULT_ID,
        oldValue: { validated: true },
        newValue: { validated: false, reopened_by: LAB_USER_ID, reason: 'Wrong value entered' },
      });
      expect(typeof auditCalls[0][0].newValue.reopened_at).toBe('string');
    }, 20000);

    it('editing the result succeeds again after it was reopened', async () => {
      const res = await labPatch(`/api/v1/labs/orders/${LAB_ORDER_ID}/results/${LAB_RESULT_ID}`)
        .send({ test_name: 'CBC', value: '13.0', unit: 'g/dL' })
        .expect(200);
      expect(res.body.data).toHaveProperty('value', '13.0');
      const lastMany = state.labResultUpdateManys[state.labResultUpdateManys.length - 1];
      expect(lastMany.where).toMatchObject({
        id: LAB_RESULT_ID,
        lab_order_id: LAB_ORDER_ID,
        tenant_id: TENANT_ID,
      });
      expect(state.labResults.get(LAB_RESULT_ID)?.value).toBe('13.0');
    }, 20000);
  });
});
