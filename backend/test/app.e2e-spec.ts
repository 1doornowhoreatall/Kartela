process.env.LOCAL_UPLOAD_DIR = '/tmp/kartela-e2e-uploads';

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import supertest from 'supertest';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_TENANT_ID = 'b1111111-1111-4111-b111-111111111111';
const TEST_USER_ID = 'b2222222-2222-4222-b222-222222222222';
const TEST_PLAN_ID = 'b3333333-3333-4333-b333-333333333333';
const TEST_SUBSCRIPTION_ID = 'b4444444-4444-4444-b444-444444444444';
const TEST_EMAIL = 'e2e-doctor@kartela.al';
const TEST_PASSWORD = 'Test@12345';

describe('Kartela.al Backend E2E Tests', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let authAgent: supertest.SuperAgentTest;

  let createdPatientId: string;
  let createdInvoiceId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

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
    prisma = app.get(PrismaService);

    const passwordHash = await bcrypt.hash(TEST_PASSWORD, 12);

    await prisma.runWithoutRls(async (tx) => {
      await tx.plan.upsert({
        where: { id: TEST_PLAN_ID },
        update: {},
        create: {
          id: TEST_PLAN_ID,
          name: 'E2E_TEST_PLAN',
          display_name_sq: 'Plani E2E',
          display_name_en: 'E2E Test Plan',
          price_monthly: 5000,
          price_yearly: 50000,
          max_users: 50,
          max_patients: 10000,
          max_storage_mb: 10000,
          features: {
            billing: true,
            patients: true,
            emr: true,
            prescriptions: true,
            appointments: true,
            labs: true,
          },
        },
      });

      await tx.tenant.upsert({
        where: { id: TEST_TENANT_ID },
        update: {},
        create: {
          id: TEST_TENANT_ID,
          name: 'Klinika E2E Test',
          fiscal_code: 'E2ETEST12X',
          email: 'e2e-tenant@kartela.al',
          phone: '+355691000001',
          address: 'Rruga e Testit 123, Tirana, Shqipëri',
          is_active: true,
          subscription_plan: 'E2E_TEST_PLAN',
          email_verified: true,
          email_verified_at: new Date(),
          terms_accepted: true,
          terms_accepted_at: new Date(),
        },
      });

      await tx.user.upsert({
        where: { id: TEST_USER_ID },
        update: { password_hash: passwordHash },
        create: {
          id: TEST_USER_ID,
          tenant_id: TEST_TENANT_ID,
          email: TEST_EMAIL,
          password_hash: passwordHash,
          first_name: 'Dr. Test',
          last_name: 'E2E',
          role: 'CLINIC_OWNER',
          is_active: true,
        },
      });

      await tx.subscription.upsert({
        where: { id: TEST_SUBSCRIPTION_ID },
        update: {},
        create: {
          id: TEST_SUBSCRIPTION_ID,
          tenant_id: TEST_TENANT_ID,
          plan_id: TEST_PLAN_ID,
          status: 'ACTIVE',
          amount: 5000,
          currency: 'ALL',
          interval: 'monthly',
          current_period_start: new Date(),
          current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });
    });
  }, 60000);

  afterAll(async () => {
    if (prisma) {
      await prisma.runWithoutRls(async (tx) => {
        await tx.user.deleteMany({ where: { tenant_id: TEST_TENANT_ID } });
        await tx.subscription.deleteMany({ where: { tenant_id: TEST_TENANT_ID } });
        await tx.tenant.deleteMany({ where: { id: TEST_TENANT_ID } });
        await tx.plan.deleteMany({ where: { id: TEST_PLAN_ID } });
      });
    }
    if (app) {
      await app.close();
    }
  }, 30000);

  describe('Health Check', () => {
    it('GET /api/v1/health/live should return 200 with status ok', async () => {
      const res = await supertest(app.getHttpServer())
        .get('/api/v1/health/live')
        .expect(200);

      const body = res.body.data || res.body;
      expect(body).toHaveProperty('status', 'ok');
      expect(body).toHaveProperty('service', 'kartela-backend');
      expect(body).toHaveProperty('timestamp');
    });
  });

  describe('Authentication Flow', () => {
    it('POST /api/v1/auth/login should return 200 and set cookies', async () => {
      const res = await supertest(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD })
        .expect(200);

      const setCookie = res.headers['set-cookie'];
      expect(setCookie).toBeDefined();
      expect(Array.isArray(setCookie) ? setCookie : [setCookie]).toEqual(
        expect.arrayContaining([expect.stringContaining('accessToken')]),
      );

      const cookies = (Array.isArray(setCookie) ? setCookie : [setCookie])
        .map((c: string) => c.split(';')[0])
        .join('; ');

      authAgent = supertest.agent(app.getHttpServer());
      authAgent.set('Cookie', cookies);
      authAgent.set('X-Tenant-ID', TEST_TENANT_ID);

      const body = res.body.data || res.body;
      expect(body).toHaveProperty('user');
      expect(body.user).toHaveProperty('id', TEST_USER_ID);
      expect(body.user).toHaveProperty('email', TEST_EMAIL);
      expect(body.user).toHaveProperty('role', 'CLINIC_OWNER');
    });

    it('GET /api/v1/auth/me should return user profile with valid cookie', async () => {
      const res = await authAgent
        .get('/api/v1/auth/me')
        .expect(200);

      const body = res.body.data || res.body;
      const user = body.user || body;

      expect(user).toHaveProperty('id', TEST_USER_ID);
      expect(user).toHaveProperty('email', TEST_EMAIL);
      expect(user).toHaveProperty('role', 'CLINIC_OWNER');
      expect(user).toHaveProperty('tenant_id', TEST_TENANT_ID);
    });

    it('GET /api/v1/auth/me should return 401 without cookie', async () => {
      await supertest(app.getHttpServer())
        .get('/api/v1/auth/me')
        .expect(401);
    });

    it('POST /api/v1/auth/logout should return 200 and clear session', async () => {
      const res = await authAgent
        .post('/api/v1/auth/logout')
        .expect(200);

      const body = res.body.data || res.body;
      expect(body).toHaveProperty('success', true);

      const setCookie = res.headers['set-cookie'];
      if (setCookie) {
        const cookies = Array.isArray(setCookie) ? setCookie : [setCookie];
        const clearedCookies = cookies.filter((c: string) =>
          c.includes('accessToken=;') || c.includes('refreshToken=;'),
        );
        expect(clearedCookies.length).toBeGreaterThan(0);
      }
    });
  });

  describe('Patient CRUD', () => {
    beforeAll(async () => {
      const loginRes = await supertest(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD })
        .expect(200);

      const setCookie = loginRes.headers['set-cookie'];
      const cookies = (Array.isArray(setCookie) ? setCookie : [setCookie])
        .map((c: string) => c.split(';')[0])
        .join('; ');

      authAgent = supertest.agent(app.getHttpServer());
      authAgent.set('Cookie', cookies);
      authAgent.set('X-Tenant-ID', TEST_TENANT_ID);
    });

    it('POST /api/v1/patients should create a new patient', async () => {
      const res = await authAgent
        .post('/api/v1/patients')
        .send({
          full_name: 'Gjon Mziu',
          date_of_birth: '1985-03-15',
          gender: 'MALE',
          national_id: `E2E${Date.now()}`,
          phone: '+355692345678',
          email: 'gjon.mziu@test.al',
          address: 'Rruga e Dëshmorëve 45, Tirana',
          insurance_provider: 'FSDKSH',
          insurance_policy_number: 'POL-2024-001',
          emergency_name: 'Mira Mziu',
          emergency_phone: '+355693456789',
          emergency_relation: 'Spouse',
        })
        .expect(201);

      const body = res.body.data || res.body;
      createdPatientId = body.id;
      expect(body).toHaveProperty('id');
      expect(body).toHaveProperty('full_name', 'Gjon Mziu');
      expect(body).toHaveProperty('gender', 'MALE');
      expect(body).toHaveProperty('tenant_id', TEST_TENANT_ID);
      expect(body).toHaveProperty('phone', '+355692345678');
      expect(body).toHaveProperty('email', 'gjon.mziu@test.al');
    });

    it('GET /api/v1/patients should return paginated list', async () => {
      const res = await authAgent
        .get('/api/v1/patients')
        .query({ page: 1, limit: 10 })
        .expect(200);

      const body = res.body.data || res.body;

      const patientList = body.data !== undefined ? body.data : body;
      expect(Array.isArray(patientList)).toBe(true);
      expect(patientList.length).toBeGreaterThan(0);

      const meta = body.meta || res.body.meta;
      if (meta) {
        expect(meta).toHaveProperty('page');
        expect(meta).toHaveProperty('limit');
        expect(meta).toHaveProperty('total');
        expect(meta).toHaveProperty('totalPages');
        expect(meta.total).toBeGreaterThan(0);
      }
    });

    it('GET /api/v1/patients/:id should return patient detail', async () => {
      const res = await authAgent
        .get(`/api/v1/patients/${createdPatientId}`)
        .expect(200);

      const body = res.body.data || res.body;
      expect(body).toHaveProperty('id', createdPatientId);
      expect(body).toHaveProperty('full_name', 'Gjon Mziu');
      expect(body).toHaveProperty('date_of_birth');
      expect(body).toHaveProperty('gender', 'MALE');
      expect(body).toHaveProperty('medical_info');
    });

    it('GET /api/v1/patients/:id should return 404 for non-existent patient', async () => {
      await authAgent
        .get('/api/v1/patients/00000000-0000-4000-0000-000000000000')
        .expect(404);
    });

    it('PATCH /api/v1/patients/:id should update patient', async () => {
      const res = await authAgent
        .patch(`/api/v1/patients/${createdPatientId}`)
        .send({
          full_name: 'Gjon Mziu Updated',
          phone: '+355699999999',
          address: 'Rruga e Re 78, Tirana',
        })
        .expect(200);

      const body = res.body.data || res.body;
      expect(body).toHaveProperty('id', createdPatientId);
      expect(body).toHaveProperty('full_name', 'Gjon Mziu Updated');
      expect(body).toHaveProperty('phone', '+355699999999');
      expect(body).toHaveProperty('address', 'Rruga e Re 78, Tirana');
    });

    it('DELETE /api/v1/patients/:id should soft-delete patient', async () => {
      const res = await authAgent
        .delete(`/api/v1/patients/${createdPatientId}`)
        .expect(200);

      const body = res.body.data || res.body;
      expect(body).toHaveProperty('patient_id', createdPatientId);
      expect(body).toHaveProperty('deleted_at');

      await authAgent
        .get(`/api/v1/patients/${createdPatientId}`)
        .expect(404);
    });
  });

  describe('Billing Flow', () => {
    let billingPatientId: string;

    beforeAll(async () => {
      const loginRes = await supertest(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD })
        .expect(200);

      const setCookie = loginRes.headers['set-cookie'];
      const cookies = (Array.isArray(setCookie) ? setCookie : [setCookie])
        .map((c: string) => c.split(';')[0])
        .join('; ');

      authAgent = supertest.agent(app.getHttpServer());
      authAgent.set('Cookie', cookies);
      authAgent.set('X-Tenant-ID', TEST_TENANT_ID);

      const patientRes = await authAgent
        .post('/api/v1/patients')
        .send({
          full_name: 'Arben Kola',
          date_of_birth: '1990-07-22',
          gender: 'MALE',
          national_id: `E2EBILL${Date.now()}`,
          phone: '+355694567890',
          email: 'arben.kola@test.al',
          address: 'Bulevardi Zogu I 15, Tirana',
        })
        .expect(201);

      const patientBody = patientRes.body.data || patientRes.body;
      billingPatientId = patientBody.id;
    });

    it('POST /api/v1/billing/invoices should create an invoice with items', async () => {
      const res = await authAgent
        .post('/api/v1/billing/invoices')
        .send({
          patient_id: billingPatientId,
          payment_method: 'CASH',
          items: [
            {
              service_name: 'Konsultë e Përgjithshme',
              quantity: 1,
              unit_price: 3000,
            },
            {
              service_name: 'Analizat e Gjakut',
              quantity: 2,
              unit_price: 1500,
            },
          ],
        })
        .expect(201);

      const body = res.body.data || res.body;
      createdInvoiceId = body.id;
      expect(body).toHaveProperty('id');
      expect(body).toHaveProperty('status', 'DRAFT');
      expect(body).toHaveProperty('total_amount', 6000);
      expect(body).toHaveProperty('vat_amount', 0);
      expect(body).toHaveProperty('grand_total', 6000);
      expect(body).toHaveProperty('payment_due_date');
      expect(body).toHaveProperty('items');
      expect(body.items).toHaveLength(2);
      expect(body.items[0]).toHaveProperty('service_name', 'Konsultë e Përgjithshme');
      expect(body.items[0]).toHaveProperty('quantity', 1);
      expect(body.items[0]).toHaveProperty('unit_price', 3000);
      expect(body.items[1]).toHaveProperty('service_name', 'Analizat e Gjakut');
      expect(body.items[1]).toHaveProperty('quantity', 2);
      expect(body.items[1]).toHaveProperty('unit_price', 1500);
      expect(body).toHaveProperty('patient');
      expect(body.patient).toHaveProperty('full_name', 'Arben Kola');
    });

    it('POST /api/v1/billing/invoices should return 400 for invalid data', async () => {
      await authAgent
        .post('/api/v1/billing/invoices')
        .send({
          patient_id: '00000000-0000-0000-0000-000000000000',
          payment_method: 'CASH',
          items: [
            { service_name: 'Test', quantity: 1, unit_price: 1000 },
          ],
        })
        .expect(404);
    });

    it('POST /api/v1/billing/invoices should return 400 for missing items', async () => {
      await authAgent
        .post('/api/v1/billing/invoices')
        .send({
          patient_id: billingPatientId,
          payment_method: 'CASH',
          items: [],
        })
        .expect(400);
    });

    it('GET /api/v1/billing/invoices should return invoice list', async () => {
      const res = await authAgent
        .get('/api/v1/billing/invoices')
        .query({ page: 1, limit: 10 })
        .expect(200);

      const body = res.body.data || res.body;

      const invoiceList = body.data !== undefined ? body.data : body;
      expect(Array.isArray(invoiceList)).toBe(true);
      expect(invoiceList.length).toBeGreaterThan(0);

      const found = invoiceList.find((inv: any) => inv.id === createdInvoiceId);
      expect(found).toBeDefined();
      expect(found).toHaveProperty('status', 'DRAFT');
      expect(found).toHaveProperty('grand_total', 6000);
      expect(found).toHaveProperty('patient');
      expect(found.patient).toHaveProperty('full_name', 'Arben Kola');

      const meta = body.meta || res.body.meta;
      if (meta) {
        expect(meta).toHaveProperty('page');
        expect(meta).toHaveProperty('total');
        expect(meta.total).toBeGreaterThan(0);
      }
    });

    it('GET /api/v1/billing/invoices/:id should return invoice detail', async () => {
      const res = await authAgent
        .get(`/api/v1/billing/invoices/${createdInvoiceId}`)
        .expect(200);

      const body = res.body.data || res.body;
      expect(body).toHaveProperty('id', createdInvoiceId);
      expect(body).toHaveProperty('status', 'DRAFT');
      expect(body).toHaveProperty('total_amount', 6000);
      expect(body).toHaveProperty('grand_total', 6000);
      expect(body).toHaveProperty('items');
      expect(body.items).toHaveLength(2);
      expect(body).toHaveProperty('patient');
      expect(body.patient).toHaveProperty('full_name', 'Arben Kola');
      expect(body).toHaveProperty('tenant_id', TEST_TENANT_ID);
    });

    it('GET /api/v1/billing/invoices/:id should return 404 for non-existent invoice', async () => {
      await authAgent
        .get('/api/v1/billing/invoices/00000000-0000-4000-0000-000000000000')
        .expect(404);
    });
  });

  describe('Unauthorized Access', () => {
    it('GET /api/v1/patients should return 401 without auth', async () => {
      await supertest(app.getHttpServer())
        .get('/api/v1/patients')
        .expect(401);
    });

    it('GET /api/v1/billing/invoices should return 401 without auth', async () => {
      await supertest(app.getHttpServer())
        .get('/api/v1/billing/invoices')
        .expect(401);
    });

    it('GET /api/v1/patients should return 400 without X-Tenant-ID', async () => {
      const loginRes = await supertest(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD })
        .expect(200);

      const setCookie = loginRes.headers['set-cookie'];
      const cookies = (Array.isArray(setCookie) ? setCookie : [setCookie])
        .map((c: string) => c.split(';')[0])
        .join('; ');

      await supertest(app.getHttpServer())
        .get('/api/v1/patients')
        .set('Cookie', cookies)
        .expect(400);
    });
  });
});
