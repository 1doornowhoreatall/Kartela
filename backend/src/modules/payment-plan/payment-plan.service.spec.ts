import { Test, TestingModule } from '@nestjs/testing';
import { PaymentPlanService } from './payment-plan.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('PaymentPlanService', () => {
  let service: PaymentPlanService;
  let mockPrisma: any;

  const tenantId = 'tenant-1';

  const mockInvoice = {
    id: 'inv-1',
    tenant_id: tenantId,
    status: 'ISSUED',
    grand_total: 300.0,
    payment_due_date: new Date('2026-08-01'),
  };

  const mockPlan = {
    id: 'pp-1',
    tenant_id: tenantId,
    invoice_id: 'inv-1',
    total_amount: 300,
    installments: 3,
    installment_amount: 100,
    paid_installments: 0,
    status: 'ACTIVE',
    next_due_date: new Date('2026-08-01'),
    created_by: 'user-1',
  };

  beforeEach(async () => {
    mockPrisma = {
      client: {
        invoice: {
          findUnique: jest.fn().mockResolvedValue(mockInvoice),
        },
        invoicePaymentPlan: {
          create: jest.fn().mockResolvedValue(mockPlan),
          findUnique: jest.fn(),
          findFirst: jest.fn(),
          update: jest.fn(),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        paymentPlanInstallment: {
          createMany: jest.fn().mockResolvedValue({ count: 3 }),
          findUnique: jest.fn(),
          findFirst: jest.fn(),
          update: jest.fn(),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findMany: jest.fn(),
        },
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentPlanService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<PaymentPlanService>(PaymentPlanService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a payment plan with installments', async () => {
      mockPrisma.client.invoicePaymentPlan.findUnique.mockResolvedValue({
        ...mockPlan,
        invoice: { patient: { full_name: 'John' } },
        payments: [
          { installment_number: 1, amount: 100, status: 'PENDING' },
          { installment_number: 2, amount: 100, status: 'PENDING' },
          { installment_number: 3, amount: 100, status: 'PENDING' },
        ],
      });

      const data = { invoice_id: 'inv-1', installments: 3 };
      const result = await service.create(tenantId, data, 'user-1');

      expect(mockPrisma.client.invoicePaymentPlan.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            invoice_id: 'inv-1',
            total_amount: 300,
            installments: 3,
            installment_amount: 100,
            created_by: 'user-1',
          }),
        }),
      );
      expect(mockPrisma.client.paymentPlanInstallment.createMany).toHaveBeenCalled();
      // Composite tenant FK (migration 20261221600000): every installment row
      // carries the parent plan's tenant_id.
      const createManyCall = mockPrisma.client.paymentPlanInstallment.createMany.mock.calls[0][0];
      expect(createManyCall.data.length).toBe(3);
      expect(
        createManyCall.data.every((i: any) => i.tenant_id === tenantId && i.payment_plan_id === 'pp-1'),
      ).toBe(true);
    });

    it('should throw NotFoundException if invoice not found', async () => {
      mockPrisma.client.invoice.findUnique.mockResolvedValue(null);

      await expect(
        service.create(tenantId, { invoice_id: 'nonexistent', installments: 3 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if invoice belongs to different tenant', async () => {
      mockPrisma.client.invoice.findUnique.mockResolvedValue({
        ...mockInvoice,
        tenant_id: 'other-tenant',
      });

      await expect(
        service.create(tenantId, { invoice_id: 'inv-1', installments: 3 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if invoice is not ISSUED', async () => {
      mockPrisma.client.invoice.findUnique.mockResolvedValue({
        ...mockInvoice,
        status: 'DRAFT',
      });

      await expect(
        service.create(tenantId, { invoice_id: 'inv-1', installments: 3 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should calculate correct installment amounts with rounding', async () => {
      mockPrisma.client.invoice.findUnique.mockResolvedValue({
        ...mockInvoice,
        grand_total: 100.01,
      });
      mockPrisma.client.invoicePaymentPlan.findUnique.mockResolvedValue(mockPlan);

      const data = { invoice_id: 'inv-1', installments: 3 };
      await service.create(tenantId, data, 'user-1');

      // 100.01 / 3 = 33.3366... → ceil to 33.34
      expect(mockPrisma.client.invoicePaymentPlan.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            installment_amount: 33.34,
          }),
        }),
      );
    });

    it('should create correct number of installments', async () => {
      mockPrisma.client.invoicePaymentPlan.findUnique.mockResolvedValue(mockPlan);

      const data = { invoice_id: 'inv-1', installments: 4 };
      await service.create(tenantId, data, 'user-1');

      const createManyCall = mockPrisma.client.paymentPlanInstallment.createMany.mock.calls[0][0];
      expect(createManyCall.data).toHaveLength(4);
    });

    it('should set last installment to absorb remainder', async () => {
      mockPrisma.client.invoice.findUnique.mockResolvedValue({
        ...mockInvoice,
        grand_total: 100,
      });
      mockPrisma.client.invoicePaymentPlan.findUnique.mockResolvedValue(mockPlan);

      const data = { invoice_id: 'inv-1', installments: 3 };
      await service.create(tenantId, data, 'user-1');

      const createManyCall = mockPrisma.client.paymentPlanInstallment.createMany.mock.calls[0][0];
      const installments = createManyCall.data;
      // 100 / 3 = 33.333... → ceil(33.333... * 100) / 100 = 33.34
      // Last = 100 - 33.34 * 2 = 33.32
      expect(installments[0].amount).toBeCloseTo(33.34, 2);
      expect(installments[1].amount).toBeCloseTo(33.34, 2);
      expect(installments[2].amount).toBeCloseTo(33.32, 2);
    });
  });

  describe('recordPayment', () => {
    it('should mark installment as PAID and update plan status', async () => {
      const mockInstallment = { id: 'inst-1', payment_plan_id: 'pp-1' };
      const mockPlanWithPayments = {
        ...mockPlan,
        installments: 3,
        payments: [
          { id: 'inst-1', status: 'PAID' },
          { id: 'inst-2', status: 'PENDING', due_date: new Date('2026-09-01') },
        ],
      };

      mockPrisma.client.paymentPlanInstallment.findFirst.mockResolvedValue(mockInstallment);
      mockPrisma.client.invoicePaymentPlan.findFirst.mockResolvedValue(mockPlanWithPayments);
      mockPrisma.client.invoicePaymentPlan.findUnique.mockResolvedValue({
        ...mockPlanWithPayments,
        invoice: { patient: {} },
        payments: [{ installment_number: 1, status: 'PAID' }],
      });

      const result = await service.recordPayment(tenantId, 'pp-1', 'inst-1');

      // Tenant-scoped lookup: the installment must belong to this plan AND tenant.
      expect(mockPrisma.client.paymentPlanInstallment.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'inst-1',
            payment_plan_id: 'pp-1',
            payment_plan: { tenant_id: tenantId },
          },
        }),
      );
      expect(mockPrisma.client.paymentPlanInstallment.updateMany).toHaveBeenCalledWith({
        where: { id: 'inst-1', tenant_id: tenantId },
        data: { status: 'PAID', paid_at: expect.any(Date) },
      });
      expect(mockPrisma.client.invoicePaymentPlan.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'pp-1', tenant_id: tenantId },
        }),
      );
    });

    it('should set plan to COMPLETED when all installments paid', async () => {
      const mockInstallment = { id: 'inst-3', payment_plan_id: 'pp-1' };
      const mockPlanWithPayments = {
        ...mockPlan,
        installments: 3,
        payments: [
          { id: 'inst-1', status: 'PAID' },
          { id: 'inst-2', status: 'PAID' },
          { id: 'inst-3', status: 'PAID' },
        ],
      };

      mockPrisma.client.paymentPlanInstallment.findFirst.mockResolvedValue(mockInstallment);
      mockPrisma.client.invoicePaymentPlan.findFirst.mockResolvedValue(mockPlanWithPayments);
      mockPrisma.client.invoicePaymentPlan.findUnique.mockResolvedValue(mockPlanWithPayments);

      await service.recordPayment(tenantId, 'pp-1', 'inst-3');

      expect(mockPrisma.client.invoicePaymentPlan.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'pp-1', tenant_id: tenantId },
          data: expect.objectContaining({
            status: 'COMPLETED',
          }),
        }),
      );
    });

    it('should throw NotFoundException if installment not found', async () => {
      mockPrisma.client.paymentPlanInstallment.findFirst.mockResolvedValue(null);

      await expect(
        service.recordPayment(tenantId, 'pp-1', 'nonexistent'),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects an installment belonging to another tenant or plan', async () => {
      // The tenant-scoped lookup finds nothing for a foreign installment id,
      // so no write is attempted at all.
      mockPrisma.client.paymentPlanInstallment.findFirst.mockResolvedValue(null);

      await expect(
        service.recordPayment(tenantId, 'pp-1', 'inst-of-other-tenant'),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.paymentPlanInstallment.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return payment plan with invoice and payments', async () => {
      const mockFullPlan = {
        ...mockPlan,
        invoice: { patient: { full_name: 'John' } },
        payments: [{ installment_number: 1, amount: 100, status: 'PENDING' }],
      };
      mockPrisma.client.invoicePaymentPlan.findUnique.mockResolvedValue(mockFullPlan);

      const result = await service.findOne(tenantId, 'pp-1');

      expect(mockPrisma.client.invoicePaymentPlan.findUnique).toHaveBeenCalledWith({
        where: { id: 'pp-1' },
        include: {
          invoice: { include: { patient: true } },
          payments: { orderBy: { installment_number: 'asc' } },
        },
      });
      expect(result.payments).toHaveLength(1);
    });

    it('should throw NotFoundException if plan not found', async () => {
      mockPrisma.client.invoicePaymentPlan.findUnique.mockResolvedValue(null);

      await expect(service.findOne(tenantId, 'nonexistent')).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if plan belongs to different tenant', async () => {
      mockPrisma.client.invoicePaymentPlan.findUnique.mockResolvedValue({
        ...mockPlan,
        tenant_id: 'other-tenant',
      });

      await expect(service.findOne(tenantId, 'pp-1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByInvoice', () => {
    it('should return payment plan for a specific invoice', async () => {
      mockPrisma.client.invoicePaymentPlan.findFirst.mockResolvedValue(mockPlan);

      const result = await service.findByInvoice(tenantId, 'inv-1');

      expect(mockPrisma.client.invoicePaymentPlan.findFirst).toHaveBeenCalledWith({
        where: { invoice_id: 'inv-1', tenant_id: tenantId },
        include: { payments: { orderBy: { installment_number: 'asc' } } },
      });
      expect(result?.invoice_id).toBe('inv-1');
    });
  });

  describe('findOverdue', () => {
    it('should return and mark overdue installments', async () => {
      const mockOverdue = [
        {
          id: 'inst-1',
          status: 'PENDING',
          due_date: new Date('2026-01-01'),
          amount: 100,
          payment_plan: {
            invoice: { patient: { full_name: 'John' } },
          },
        },
      ];
      mockPrisma.client.paymentPlanInstallment.findMany.mockResolvedValue(mockOverdue);
      mockPrisma.client.paymentPlanInstallment.update.mockResolvedValue({
        ...mockOverdue[0],
        status: 'OVERDUE',
      });

      const result = await service.findOverdue(tenantId);

      expect(mockPrisma.client.paymentPlanInstallment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: 'PENDING',
            due_date: { lt: expect.any(Date) },
            payment_plan: { tenant_id: tenantId },
          },
        }),
      );
      expect(mockPrisma.client.paymentPlanInstallment.update).toHaveBeenCalledWith({
        where: { id: 'inst-1' },
        data: { status: 'OVERDUE' },
      });
      expect(result).toHaveLength(1);
    });
  });

  describe('cancel', () => {
    it('should set plan status to CANCELLED', async () => {
      mockPrisma.client.invoicePaymentPlan.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.client.invoicePaymentPlan.findUnique.mockResolvedValue({
        ...mockPlan,
        status: 'CANCELLED',
      });

      const result = await service.cancel(tenantId, 'pp-1');

      expect(mockPrisma.client.invoicePaymentPlan.updateMany).toHaveBeenCalledWith({
        where: { id: 'pp-1', tenant_id: tenantId },
        data: { status: 'CANCELLED' },
      });
      expect(result.status).toBe('CANCELLED');
    });

    it('throws NotFoundException when the plan is not in the tenant', async () => {
      mockPrisma.client.invoicePaymentPlan.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.cancel(tenantId, 'pp-of-other-tenant')).rejects.toThrow(NotFoundException);
    });
  });
});
