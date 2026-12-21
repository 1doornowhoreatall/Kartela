import { Test, TestingModule } from '@nestjs/testing';
import { BillingService } from './billing.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { InvoiceStatus, PaymentMethod } from '@prisma/client';
import { FISCALIZATION_PROVIDER, FiscalizationProvider } from './providers/fiscalization.provider.js';
import { NotificationService } from '../notification/notification.service.js';
import { EmailService } from '../email/email.service.js';
import { AuditService } from '../audit/audit.service.js';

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
        { provide: AuditService, useValue: { log: jest.fn().mockResolvedValue(undefined) } },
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

  // ── Cycle 5: refunds, balances, aging, price list ──────────────────────

  describe('refundInvoice (full-refund MVP)', () => {
    const paidInvoice = {
      ...mockInvoice,
      status: InvoiceStatus.PAID,
      grand_total: 7500,
      payments: [{ payment_method: 'CASH', paid_at: new Date() }],
    };

    it('books a negative payment, moves the invoice to REFUNDED, and audits REFUND_INVOICE', async () => {
      mockPrisma.client.invoice.findFirst.mockResolvedValue(paidInvoice);
      const audit = (service as any).audit;

      await service.refundInvoice(tenantId, 'invoice-uuid-1', { reason: 'Patient request' }, userId);

      // Money-out booked with the most recent payment's method.
      expect(mockPrisma.client.payment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            invoice_id: 'invoice-uuid-1',
            amount: -7500,
            payment_method: 'CASH',
          }),
        }),
      );
      const ref = mockPrisma.client.payment.create.mock.calls[0][0].data.transaction_ref;
      expect(ref).toMatch(/^REFUND-invoice-/);

      // Terminal state transition (REFUNDED), tenant-predicated.
      expect(mockPrisma.client.invoice.updateMany).toHaveBeenCalledWith({
        where: { id: 'invoice-uuid-1', tenant_id: tenantId },
        data: expect.objectContaining({ status: InvoiceStatus.REFUNDED, updated_by: userId }),
      });

      // Authoritative refund audit entry.
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId,
          userId,
          action: 'REFUND_INVOICE',
          targetTable: 'invoices',
          targetId: 'invoice-uuid-1',
          oldValue: expect.objectContaining({ status: InvoiceStatus.PAID }),
          newValue: expect.objectContaining({ refunded: true, refund_amount: 7500, reason: 'Patient request' }),
        }),
      );
    });

    it('throws NotFoundException when the invoice is not in the tenant', async () => {
      mockPrisma.client.invoice.findFirst.mockResolvedValue(null);
      await expect(
        service.refundInvoice(tenantId, 'missing-invoice', {}, userId),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.payment.create).not.toHaveBeenCalled();
    });

    it('throws ConflictException for already cancelled/refunded invoices (re-refund protection)', async () => {
      // CANCELLED (administrative) and REFUNDED (cycle 8) are both terminal.
      for (const terminal of [InvoiceStatus.CANCELLED, InvoiceStatus.REFUNDED]) {
        mockPrisma.client.invoice.findFirst.mockResolvedValue({ ...paidInvoice, status: terminal });
        mockPrisma.client.payment.create.mockClear();
        await expect(
          service.refundInvoice(tenantId, 'invoice-uuid-1', {}, userId),
        ).rejects.toThrow(ConflictException);
        expect(mockPrisma.client.payment.create).not.toHaveBeenCalled();
      }
    });

    it('throws BadRequestException for unpaid invoices', async () => {
      mockPrisma.client.invoice.findFirst.mockResolvedValue({ ...paidInvoice, status: InvoiceStatus.DRAFT });
      await expect(
        service.refundInvoice(tenantId, 'invoice-uuid-1', {}, userId),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.client.payment.create).not.toHaveBeenCalled();
    });

    it('books a PARTIAL refund, keeps the invoice PAID, and audits partial:true', async () => {
      // Paid 7500; refund 2500 (partial).
      mockPrisma.client.invoice.findFirst.mockResolvedValue(paidInvoice);
      const audit = (service as any).audit;

      await service.refundInvoice(tenantId, 'invoice-uuid-1', { amount: 2500, reason: 'Unused portion' }, userId);

      expect(mockPrisma.client.payment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ amount: -2500, tenant_id: tenantId }),
        }),
      );
      // Partial refund must NOT move the invoice to a terminal state.
      expect(mockPrisma.client.invoice.updateMany).not.toHaveBeenCalled();
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'REFUND_INVOICE',
          newValue: expect.objectContaining({ partial: true, refund_amount: 2500, refundable_balance: 7500 }),
        }),
      );
    });

    it('rejects a refund amount above the refundable balance', async () => {
      mockPrisma.client.invoice.findFirst.mockResolvedValue(paidInvoice);
      await expect(
        service.refundInvoice(tenantId, 'invoice-uuid-1', { amount: 99999 }, userId),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.client.payment.create).not.toHaveBeenCalled();
    });

    it('treats a refund equal to the balance as FULL (REFUNDED terminal state)', async () => {
      mockPrisma.client.invoice.findFirst.mockResolvedValue(paidInvoice);
      await service.refundInvoice(tenantId, 'invoice-uuid-1', { amount: 7500 }, userId);
      expect(mockPrisma.client.invoice.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: InvoiceStatus.REFUNDED }) }),
      );
    });

    it('caps the refundable balance by prior partial refunds', async () => {
      // Paid 7500, already refunded 5000 (negative payment) -> balance 2500.
      mockPrisma.client.invoice.findFirst.mockResolvedValue({
        ...paidInvoice,
        payments: [
          { payment_method: 'CASH', paid_at: new Date(), amount: 7500 },
          { payment_method: 'CASH', paid_at: new Date(), amount: -5000 },
        ],
      });
      await expect(
        service.refundInvoice(tenantId, 'invoice-uuid-1', { amount: 3000 }, userId),
      ).rejects.toThrow(BadRequestException);
      // A refund within the reduced balance is allowed.
      mockPrisma.client.payment.create.mockClear();
      await service.refundInvoice(tenantId, 'invoice-uuid-1', { amount: 2500 }, userId);
      expect(mockPrisma.client.payment.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ amount: -2500 }) }),
      );
    });
  });

  describe('getPatientBalances', () => {
    it('aggregates outstanding per patient, excludes settled, sorts desc, and is tenant-scoped', async () => {
      mockPrisma.client.invoice.findMany.mockResolvedValue([
        { patient_id: 'p1', grand_total: 10000, payments: [{ amount: 4000 }] }, // outstanding 6000
        { patient_id: 'p1', grand_total: 5000, payments: [] },                   // outstanding 5000 -> p1 = 11000
        { patient_id: 'p2', grand_total: 3000, payments: [{ amount: 3000 }] },  // settled -> excluded
        { patient_id: 'p3', grand_total: 2000, payments: [{ amount: 5000 }] },  // overpaid -> floored at 0 -> excluded
      ]);
      mockPrisma.client.patient.findMany = jest.fn().mockResolvedValue([
        { id: 'p1', full_name: 'Patient One' },
        { id: 'p3', full_name: 'Patient Three' },
      ]);

      const result = await service.getPatientBalances(tenantId, { page: 1, limit: 20 });

      expect(result.data).toHaveLength(1);
      expect(result.data[0]).toMatchObject({
        patient_id: 'p1',
        patient_name: 'Patient One',
        outstanding_total: 11000,
        invoice_count: 2,
      });
      expect(result.meta.total).toBe(1);

      // Outstanding math excludes CANCELLED and REFUNDED invoices; tenant-scoped.
      expect(mockPrisma.client.invoice.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: tenantId,
            status: { notIn: [InvoiceStatus.CANCELLED, InvoiceStatus.REFUNDED] },
          }),
        }),
      );
    });
  });

  describe('getAgingReport', () => {
    it('buckets outstanding invoices by age with correct totals and counts', async () => {
      const now = Date.now();
      const day = 86_400_000;
      mockPrisma.client.invoice.findMany.mockResolvedValue([
        { id: 'i1', created_at: new Date(now), grand_total: 1000, payments: [] },
        { id: 'i2', created_at: new Date(now - 10 * day), grand_total: 2000, payments: [{ amount: 500 }] },
        { id: 'i3', created_at: new Date(now - 45 * day), grand_total: 3000, payments: [] },
        { id: 'i4', created_at: new Date(now - 75 * day), grand_total: 4000, payments: [] },
        { id: 'i5', created_at: new Date(now - 120 * day), grand_total: 5000, payments: [] },
        { id: 'i6', created_at: new Date(now - 5 * day), grand_total: 900, payments: [{ amount: 900 }] },
      ]);

      const report = await service.getAgingReport(tenantId);
      const byName = Object.fromEntries(report.buckets.map((b: any) => [b.bucket, b]));

      expect(byName.current).toMatchObject({ total: 1000, count: 1 });
      expect(byName['1_30']).toMatchObject({ total: 1500, count: 1 });
      expect(byName['31_60']).toMatchObject({ total: 3000, count: 1 });
      expect(byName['61_90']).toMatchObject({ total: 4000, count: 1 });
      expect(byName['90_plus']).toMatchObject({ total: 5000, count: 1 });
      expect(report.grand_total_outstanding).toBe(14500);
      expect(report.grand_total_count).toBe(5);
    });
  });

  describe('getServicePriceList', () => {
    beforeEach(() => {
      mockPrismaClient.billingItem = {
        findMany: jest.fn().mockResolvedValue([
          { id: 'bi-2', name: 'Z-Item', code: 'Z2', unit_price: '250.50', is_active: true },
          { id: 'bi-1', name: 'A-Item', code: 'A1', unit_price: '100', is_active: true },
        ]),
      };
    });

    it('returns active billing items with numeric prices, tenant-scoped', async () => {
      const list = await service.getServicePriceList(tenantId);

      expect(mockPrismaClient.billingItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId, is_active: true },
          orderBy: { name: 'asc' },
        }),
      );
      expect(list).toHaveLength(2);
      expect(list[0]).toMatchObject({ id: 'bi-2', name: 'Z-Item', unit_price: 250.5 });
      expect(list[1]).toMatchObject({ id: 'bi-1', unit_price: 100 });
    });
  });
});
