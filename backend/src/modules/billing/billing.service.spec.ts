import { Test, TestingModule } from '@nestjs/testing';
import { BillingService } from './billing.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { InvoiceStatus, PaymentMethod } from '@prisma/client';
import { FISCALIZATION_PROVIDER, FiscalizationProvider } from './providers/fiscalization.provider.js';
import { NotificationService } from '../notification/notification.service.js';
import { EmailService } from '../email/email.service.js';

describe('BillingService', () => {
  let service: BillingService;
  let mockPrismaClient: any;
  let mockPrisma: any;
  let mockFiscalizationProvider: jest.Mocked<FiscalizationProvider>;

  const tenantId = 'tenant-uuid-1';
  const userId = 'user-uuid-1';

  const mockPatient = {
    id: 'patient-uuid-1',
    full_name: 'John Doe',
    national_id: 'I12345678A',
  };

  const mockInvoice = {
    id: 'invoice-uuid-1',
    tenant_id: tenantId,
    patient_id: 'patient-uuid-1',
    appointment_id: null,
    status: InvoiceStatus.DRAFT,
    total_amount: 5000,
    vat_amount: 0,
    grand_total: 5000,
    payment_due_date: new Date(),
    created_by: userId,
    created_at: new Date(),
    updated_at: new Date(),
    items: [
      {
        id: 'item-uuid-1',
        invoice_id: 'invoice-uuid-1',
        service_name: 'Consultation',
        quantity: 1,
        unit_price: 5000,
        vat_rate: 0,
        total: 5000,
      },
    ],
    patient: mockPatient,
    tenant: { id: tenantId, fiscal_code: 'F12345678A' },
    payments: [],
  };

  const mockFiscalizationResult = {
    provider: 'DPT_FISCALIZATION',
    mode: 'stub' as const,
    invoiceNumber: 'STUB-2026-1234ABCD',
    nslf: 'test-nslf-uuid',
    nivf: 'test-nivf-hash-value',
    verificationUrl: 'https://ext-tatime.gov.al/verify?test=1',
  };

  beforeEach(async () => {
    mockFiscalizationProvider = {
      fiscalize: jest.fn().mockResolvedValue(mockFiscalizationResult),
    };

    mockPrismaClient = {
      patient: {
        findFirst: jest.fn().mockResolvedValue(mockPatient),
        findUnique: jest.fn().mockResolvedValue({ ...mockPatient, email: 'john@example.com' }),
      },
      appointment: {
        findFirst: jest.fn().mockResolvedValue({ id: 'apt-uuid-1' }),
      },
      tenant: {
        findUnique: jest.fn().mockResolvedValue({ name: 'Klinika Test' }),
      },
      invoice: {
        create: jest.fn().mockResolvedValue(mockInvoice),
        findFirst: jest.fn().mockResolvedValue(mockInvoice),
        findMany: jest.fn().mockResolvedValue([mockInvoice]),
        count: jest.fn().mockResolvedValue(1),
        update: jest.fn().mockResolvedValue({
          ...mockInvoice,
          status: InvoiceStatus.PAID,
          fiscal_code: mockFiscalizationResult.nslf,
          fiscal_url: mockFiscalizationResult.verificationUrl,
          invoice_number: mockFiscalizationResult.invoiceNumber,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        delete: jest.fn().mockResolvedValue(mockInvoice),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      invoiceItem: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      payment: {
        create: jest.fn().mockResolvedValue({ id: 'payment-uuid-1' }),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      // Transactions receive an array of already-built query promises; run them.
      $transaction: jest.fn(async (ops: any) => (Array.isArray(ops) ? Promise.all(ops) : ops(mockPrismaClient))),
    };

    mockPrisma = {
      client: mockPrismaClient,
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: FISCALIZATION_PROVIDER, useValue: mockFiscalizationProvider },
        { provide: NotificationService, useValue: { create: jest.fn().mockResolvedValue(undefined) } },
        { provide: EmailService, useValue: { sendInvoiceEmail: jest.fn().mockResolvedValue(undefined) } },
      ],
    }).compile();

    service = module.get<BillingService>(BillingService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createInvoice', () => {
    it('should create an invoice with items for a valid patient', async () => {
      const dto = {
        patient_id: 'patient-uuid-1',
        items: [
          { service_name: 'Consultation', quantity: 1, unit_price: 5000 },
          { service_name: 'Blood Test', quantity: 2, unit_price: 1500 },
        ],
        payment_method: PaymentMethod.CASH,
      };

      const result = await service.createInvoice(tenantId, dto as any, userId);

      expect(mockPrismaClient.patient.findFirst).toHaveBeenCalledWith({
        where: { id: 'patient-uuid-1', tenant_id: tenantId },
        select: { id: true },
      });
      expect(mockPrismaClient.invoice.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            patient_id: 'patient-uuid-1',
            status: InvoiceStatus.DRAFT,
            created_by: userId,
            items: {
              create: expect.arrayContaining([
                expect.objectContaining({ service_name: 'Consultation', total: 5000, tenant_id: tenantId }),
                expect.objectContaining({ service_name: 'Blood Test', quantity: 2, unit_price: 1500, total: 3000, tenant_id: tenantId }),
              ]),
            },
          }),
        }),
      );
      expect(result).toEqual(mockInvoice);
    });

    it('should throw NotFoundException if patient does not belong to tenant', async () => {
      mockPrismaClient.patient.findFirst.mockResolvedValue(null);

      const dto = {
        patient_id: 'wrong-patient',
        items: [{ service_name: 'Consultation', quantity: 1, unit_price: 5000 }],
        payment_method: PaymentMethod.CASH,
      };

      await expect(service.createInvoice(tenantId, dto as any, userId)).rejects.toThrow(NotFoundException);
    });

    it('should validate appointment belongs to patient when appointment_id is provided', async () => {
      mockPrismaClient.appointment.findFirst.mockResolvedValue(null);

      const dto = {
        patient_id: 'patient-uuid-1',
        appointment_id: 'wrong-appointment',
        items: [{ service_name: 'Consultation', quantity: 1, unit_price: 5000 }],
        payment_method: PaymentMethod.CASH,
      };

      await expect(service.createInvoice(tenantId, dto as any, userId)).rejects.toThrow(BadRequestException);
    });
  });

  describe('updateInvoice (composite tenant FK)', () => {
    it('replaces items with rows stamped with the invoice tenant_id', async () => {
      mockPrismaClient.invoice.findFirst.mockResolvedValue({
        ...mockInvoice,
        status: InvoiceStatus.DRAFT,
      });

      await service.updateInvoice(tenantId, 'invoice-uuid-1', {
        items: [{ service_name: 'Consultation', quantity: 2, unit_price: 2500 }],
      } as any);

      expect(mockPrismaClient.invoiceItem.deleteMany).toHaveBeenCalledWith({
        where: { invoice_id: 'invoice-uuid-1', invoice: { tenant_id: tenantId } },
      });
      expect(mockPrismaClient.invoiceItem.createMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({
              invoice_id: 'invoice-uuid-1',
              tenant_id: tenantId,
              service_name: 'Consultation',
              total: 5000,
            }),
          ]),
        }),
      );
    });
  });

  describe('voidInvoice (composite tenant FK)', () => {
    it('creates correction items stamped with the tenant_id', async () => {
      mockPrismaClient.invoice.findFirst.mockResolvedValue({
        ...mockInvoice,
        status: InvoiceStatus.PAID,
        fiscal_code: mockFiscalizationResult.nslf,
        invoice_number: mockFiscalizationResult.invoiceNumber,
      });

      await service.voidInvoice(tenantId, 'invoice-uuid-1', userId);

      expect(mockPrismaClient.invoice.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            items: {
              create: expect.arrayContaining([
                expect.objectContaining({
                  tenant_id: tenantId,
                  service_name: '[Correction] Consultation',
                  quantity: -1,
                }),
              ]),
            },
          }),
        }),
      );
      // Fiscalization success path ran: correction invoice got real fiscal fields.
      expect(mockPrismaClient.invoice.updateMany).toHaveBeenCalled();
    });
  });

  describe('findTenantInvoices', () => {
    it('should return paginated invoices for a tenant', async () => {
      const result = await service.findTenantInvoices(tenantId, { page: 1, limit: 20 });

      expect(result.data).toEqual([mockInvoice]);
      expect(result.meta).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
      expect(mockPrismaClient.invoice.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId },
          skip: 0,
          take: 20,
        }),
      );
      expect(mockPrismaClient.invoice.count).toHaveBeenCalledWith({ where: { tenant_id: tenantId } });
    });
  });

  describe('findInvoice', () => {
    it('should return an invoice with items and related data', async () => {
      const result = await service.findInvoice(tenantId, 'invoice-uuid-1');

      expect(result).toEqual(mockInvoice);
      expect(mockPrismaClient.invoice.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'invoice-uuid-1', tenant_id: tenantId },
        }),
      );
    });

    it('should throw NotFoundException if invoice is not found', async () => {
      mockPrismaClient.invoice.findFirst.mockResolvedValue(null);

      await expect(service.findInvoice(tenantId, 'nonexistent-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('fiscalizeInvoice', () => {
    it('should fiscalize an invoice and record payment', async () => {
      // First findFirst = fiscalizeInvoice's scoped lookup (DRAFT);
      // second = findInvoice reload after the PAID write.
      mockPrismaClient.invoice.findFirst
        .mockResolvedValueOnce({ ...mockInvoice, status: InvoiceStatus.DRAFT })
        .mockResolvedValueOnce({
          ...mockInvoice,
          status: InvoiceStatus.PAID,
          fiscal_code: mockFiscalizationResult.nslf,
          fiscal_url: mockFiscalizationResult.verificationUrl,
          invoice_number: mockFiscalizationResult.invoiceNumber,
        });

      const result = await service.fiscalizeInvoice(
        tenantId,
        'invoice-uuid-1',
        PaymentMethod.CASH,
        userId,
      );

      expect(mockFiscalizationProvider.fiscalize).toHaveBeenCalledWith(
        expect.objectContaining({
          invoiceId: 'invoice-uuid-1',
          tenantFiscalCode: 'F12345678A',
          amount: mockInvoice.grand_total,
          paymentMethod: PaymentMethod.CASH,
        }),
      );
      // Service finalizes via updateMany with the tenant predicate.
      expect(mockPrismaClient.invoice.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'invoice-uuid-1', tenant_id: tenantId },
          data: expect.objectContaining({
            status: InvoiceStatus.PAID,
            fiscal_code: mockFiscalizationResult.nslf,
            fiscal_url: mockFiscalizationResult.verificationUrl,
            invoice_number: mockFiscalizationResult.invoiceNumber,
            updated_by: userId,
          }),
        }),
      );
      expect(mockPrismaClient.payment.create).toHaveBeenCalled();
      expect(result.status).toBe(InvoiceStatus.PAID);
    });

    it('should throw NotFoundException if invoice is not found', async () => {
      mockPrismaClient.invoice.findFirst.mockResolvedValue(null);

      await expect(
        service.fiscalizeInvoice(tenantId, 'nonexistent-id', PaymentMethod.CASH, userId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if invoice is already paid', async () => {
      mockPrismaClient.invoice.findFirst.mockResolvedValue({
        ...mockInvoice,
        status: InvoiceStatus.PAID,
      });

      await expect(
        service.fiscalizeInvoice(tenantId, 'invoice-uuid-1', PaymentMethod.CASH, userId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('deleteInvoice', () => {
    it('should delete a draft invoice', async () => {
      mockPrismaClient.invoice.findFirst.mockResolvedValue({
        ...mockInvoice,
        status: InvoiceStatus.DRAFT,
      });

      const result = await service.deleteInvoice(tenantId, 'invoice-uuid-1');

      // Service deletes payments, items and the invoice inside one transaction,
      // each write carrying the tenant predicate.
      expect(mockPrismaClient.$transaction).toHaveBeenCalled();
      expect(mockPrismaClient.payment.deleteMany).toHaveBeenCalledWith({
        where: { invoice_id: 'invoice-uuid-1', tenant_id: tenantId },
      });
      expect(mockPrismaClient.invoiceItem.deleteMany).toHaveBeenCalledWith({
        where: { invoice_id: 'invoice-uuid-1', invoice: { tenant_id: tenantId } },
      });
      expect(mockPrismaClient.invoice.deleteMany).toHaveBeenCalledWith({
        where: { id: 'invoice-uuid-1', tenant_id: tenantId },
      });
      expect(result).toEqual({ success: true });
    });

    it('should throw BadRequestException when trying to delete a paid invoice', async () => {
      mockPrismaClient.invoice.findFirst.mockResolvedValue({
        ...mockInvoice,
        status: InvoiceStatus.PAID,
      });

      await expect(service.deleteInvoice(tenantId, 'invoice-uuid-1')).rejects.toThrow(BadRequestException);
    });
  });

  // ── processOfflineInvoices — Phase 0 RLS wrapping ─────────────────────────
  // The fiscalization retry job scans OFFLINE_ invoices across ALL tenants,
  // so the scan must run under runWithoutRls, while per-invoice work must run
  // inside a tenant-scoped transaction (runWithTenant) once RLS is enforced.
  describe('processOfflineInvoices', () => {
    const offlineInvoice = {
      id: 'invoice-offline-1',
      tenant_id: tenantId,
      grand_total: '5000',
      status: 'PAID',
      tenant_fiscal_code: 'F12345678A',
    };
    const itemRow = { service_name: 'Consultation', quantity: 1, unitPrice: 5000, totalPrice: 5000 };
    const paymentRow = { payment_method: 'CASH', paid_at: new Date() };

    /** Wire runWithoutRls/runWithTenant mocks so both hand the same mock tx to callbacks. */
    function wireRlsMocks(queryRawResults: any[]) {
      const tx = {
        $queryRaw: jest.fn(),
        $executeRaw: jest.fn().mockResolvedValue(1),
      };
      queryRawResults.forEach((r) => (tx.$queryRaw as jest.Mock).mockResolvedValueOnce(r));
      mockPrisma.runWithoutRls = jest.fn(async (fn: any) => fn(tx));
      mockPrisma.runWithTenant = jest.fn(async (_tenantId: string, fn: any) => fn(tx));
      return tx;
    }

    it('should scan cross-tenant under runWithoutRls and process each invoice under runWithTenant', async () => {
      const tx = wireRlsMocks([
        [offlineInvoice], // cross-tenant scan (runWithoutRls)
        [itemRow],        // invoice items read (read phase)
        [paymentRow],     // payments read (read phase)
      ]);

      await service.processOfflineInvoices();

      // The inherently cross-tenant scan bypasses RLS exactly once...
      expect(mockPrisma.runWithoutRls).toHaveBeenCalledTimes(1);
      // ...while per-invoice work runs in tenant-scoped transactions:
      // one read phase + one write phase per invoice.
      expect(mockPrisma.runWithTenant).toHaveBeenCalledTimes(2);
      expect(mockPrisma.runWithTenant).toHaveBeenCalledWith(tenantId, expect.any(Function));
      expect(mockFiscalizationProvider.fiscalize).toHaveBeenCalledWith(
        expect.objectContaining({
          invoiceId: 'invoice-offline-1',
          tenantFiscalCode: 'F12345678A',
        }),
      );
      // Both writes (invoice + payment) executed inside the tenant transaction.
      expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
    });

    it('should do nothing when no offline invoices are found', async () => {
      wireRlsMocks([[]]);

      await service.processOfflineInvoices();

      expect(mockPrisma.runWithoutRls).toHaveBeenCalledTimes(1);
      expect(mockPrisma.runWithTenant).not.toHaveBeenCalled();
      expect(mockFiscalizationProvider.fiscalize).not.toHaveBeenCalled();
    });

    it('should skip an invoice that has no payment record', async () => {
      const tx = wireRlsMocks([
        [offlineInvoice],
        [itemRow],
        [], // no payments found
      ]);

      await service.processOfflineInvoices();

      expect(mockFiscalizationProvider.fiscalize).not.toHaveBeenCalled();
      expect(tx.$executeRaw).not.toHaveBeenCalled();
    });
  });
});
