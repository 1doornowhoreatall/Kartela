import { Test, TestingModule } from '@nestjs/testing';
import { PaymentPlanController } from './payment-plan.controller.js';
import { PaymentPlanService } from './payment-plan.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';

const mockPrisma = { client: {} };

describe('PaymentPlanController', () => {
  let controller: PaymentPlanController;
  let paymentPlanService: Record<string, jest.Mock>;

  beforeEach(async () => {
    paymentPlanService = {
      create: jest.fn(),
      findOne: jest.fn(),
      findByInvoice: jest.fn(),
      findOverdue: jest.fn(),
      recordPayment: jest.fn(),
      cancel: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaymentPlanController],
      providers: [
        { provide: PaymentPlanService, useValue: paymentPlanService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .overrideInterceptor(AuditInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<PaymentPlanController>(PaymentPlanController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('POST /payment-plans', () => {
    it('should create a payment plan', async () => {
      const body = { invoice_id: 'inv-1', installments: 3 };
      const mockResult = { id: 'pp-1', ...body, status: 'ACTIVE' };
      paymentPlanService.create.mockResolvedValue(mockResult);

      const result = await controller.create('tenant-1', body as any, { id: 'user-1' });

      expect(paymentPlanService.create).toHaveBeenCalledWith('tenant-1', body, 'user-1');
      expect(result.id).toBe('pp-1');
    });
  });

  describe('GET /payment-plans/:id', () => {
    it('should return a payment plan', async () => {
      const mockPlan = { id: 'pp-1', total_amount: 300, payments: [] };
      paymentPlanService.findOne.mockResolvedValue(mockPlan);

      const result = await controller.findOne('tenant-1', 'pp-1');

      expect(paymentPlanService.findOne).toHaveBeenCalledWith('tenant-1', 'pp-1');
      expect(result.id).toBe('pp-1');
    });
  });

  describe('GET /payment-plans/invoice/:invoiceId', () => {
    it('should return payment plan by invoice', async () => {
      const mockPlan = { id: 'pp-1', invoice_id: 'inv-1' };
      paymentPlanService.findByInvoice.mockResolvedValue(mockPlan);

      const result = await controller.findByInvoice('tenant-1', 'inv-1');

      expect(paymentPlanService.findByInvoice).toHaveBeenCalledWith('tenant-1', 'inv-1');
      expect((result as any).invoice_id).toBe('inv-1');
    });
  });

  describe('GET /payment-plans/overdue/list', () => {
    it('should return overdue installments', async () => {
      const mockOverdue = [
        { id: 'inst-1', status: 'OVERDUE', amount: 100, payment_plan: { invoice: { patient: {} } } },
      ];
      paymentPlanService.findOverdue.mockResolvedValue(mockOverdue);

      const result = await controller.findOverdue('tenant-1');

      expect(paymentPlanService.findOverdue).toHaveBeenCalledWith('tenant-1');
      expect(result).toHaveLength(1);
    });
  });

  describe('POST /payment-plans/:id/pay/:installmentId', () => {
    it('should record a payment for an installment', async () => {
      const mockResult = { id: 'pp-1', paid_installments: 1, status: 'ACTIVE' };
      paymentPlanService.recordPayment.mockResolvedValue(mockResult);

      const result = await controller.recordPayment('tenant-1', 'pp-1', 'inst-1');

      expect(paymentPlanService.recordPayment).toHaveBeenCalledWith('tenant-1', 'pp-1', 'inst-1');
      expect(result.paid_installments).toBe(1);
    });
  });

  describe('POST /payment-plans/:id/cancel', () => {
    it('should cancel a payment plan', async () => {
      paymentPlanService.cancel.mockResolvedValue({ id: 'pp-1', status: 'CANCELLED' });

      const result = await controller.cancel('tenant-1', 'pp-1');

      expect(paymentPlanService.cancel).toHaveBeenCalledWith('tenant-1', 'pp-1');
      expect(result.status).toBe('CANCELLED');
    });
  });
});
