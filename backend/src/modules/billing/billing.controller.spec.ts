import { Test, TestingModule } from '@nestjs/testing';
import { BillingController } from './billing.controller.js';
import { BillingService } from './billing.service.js';
import { InvoicePdfService } from './invoice-pdf.service.js';
import { ThermalReceiptService } from './thermal-receipt.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { PaymentMethod } from '@prisma/client';

const mockPrisma = { client: {} };

describe('BillingController', () => {
  let controller: BillingController;
  let billingService: Record<string, jest.Mock>;
  let invoicePdfService: Record<string, jest.Mock>;
  let thermalReceiptService: Record<string, jest.Mock>;

  beforeEach(async () => {
    billingService = {
      createInvoice: jest.fn(),
      fiscalizeInvoice: jest.fn(),
      findTenantInvoices: jest.fn(),
      updateInvoice: jest.fn(),
      deleteInvoice: jest.fn(),
      voidInvoice: jest.fn(),
      findInvoice: jest.fn(),
    };

    invoicePdfService = {
      generateInvoicePdf: jest.fn(),
    };

    thermalReceiptService = {
      generateThermalReceipt: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [BillingController],
      providers: [
        { provide: BillingService, useValue: billingService },
        { provide: InvoicePdfService, useValue: invoicePdfService },
        { provide: ThermalReceiptService, useValue: thermalReceiptService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .overrideInterceptor(AuditInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<BillingController>(BillingController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('POST /billing/invoices', () => {
    it('should create an invoice', async () => {
      const dto = { patient_id: 'p1', items: [{ description: 'Consultation', quantity: 1, unit_price: 5000 }] };
      const mockResult = { id: 'inv-1', ...dto };
      billingService.createInvoice.mockResolvedValue(mockResult);

      const result = await controller.createInvoice('tenant-1', 'user-1', dto as any);

      expect(billingService.createInvoice).toHaveBeenCalledWith('tenant-1', dto, 'user-1');
      expect(result.id).toBe('inv-1');
    });
  });

  describe('POST /billing/invoices/:id/fiscalize', () => {
    it('should fiscalize an invoice with payment method', async () => {
      const mockResult = { id: 'inv-1', status: 'FISCALIZED', fiscalization: { mode: 'production', nslf: 'NSLF123' } };
      billingService.fiscalizeInvoice.mockResolvedValue(mockResult);

      const result = await controller.fiscalizeInvoice('tenant-1', 'user-1', { role: 'CLINIC_OWNER' }, 'inv-1', PaymentMethod.CASH);

      expect(billingService.fiscalizeInvoice).toHaveBeenCalledWith('tenant-1', 'inv-1', PaymentMethod.CASH, 'user-1', { role: 'CLINIC_OWNER' });
      expect(result.status).toBe('FISCALIZED');
    });

    it('should default to CASH when payment method is missing', async () => {
      billingService.fiscalizeInvoice.mockResolvedValue({ id: 'inv-1' });

      await controller.fiscalizeInvoice('tenant-1', 'user-1', { role: 'CLINIC_OWNER' }, 'inv-1', undefined as any);

      expect(billingService.fiscalizeInvoice).toHaveBeenCalledWith('tenant-1', 'inv-1', PaymentMethod.CASH, 'user-1', { role: 'CLINIC_OWNER' });
    });
  });

  describe('GET /billing/invoices', () => {
    it('should return paginated invoices', async () => {
      const mockResult = { data: [{ id: 'inv-1' }], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } };
      billingService.findTenantInvoices.mockResolvedValue(mockResult);

      const result = await controller.findTenantInvoices('tenant-1', { role: 'CLINIC_OWNER' }, 'ISSUED', '1', '20');

      expect(billingService.findTenantInvoices).toHaveBeenCalledWith(
        'tenant-1',
        { page: 1, limit: 20 },
        { role: 'CLINIC_OWNER' },
        'ISSUED',
      );
      expect(result.data).toHaveLength(1);
    });
  });

  describe('GET /billing/invoices/:id', () => {
    it('should return a single invoice', async () => {
      billingService.findInvoice.mockResolvedValue({ id: 'inv-1', total: 5000 });

      const result = await controller.findInvoice('tenant-1', { role: 'CLINIC_OWNER' }, 'inv-1');

      expect(billingService.findInvoice).toHaveBeenCalledWith('tenant-1', 'inv-1', { role: 'CLINIC_OWNER' });
      expect(result.id).toBe('inv-1');
    });
  });

  describe('PATCH /billing/invoices/:id', () => {
    it('should update an invoice', async () => {
      const dto = { status: 'PAID' };
      billingService.updateInvoice.mockResolvedValue({ id: 'inv-1', ...dto });

      const result = await controller.updateInvoice('tenant-1', 'inv-1', dto as any);

      expect(billingService.updateInvoice).toHaveBeenCalledWith('tenant-1', 'inv-1', dto);
    });
  });

  describe('DELETE /billing/invoices/:id', () => {
    it('should delete an invoice', async () => {
      billingService.deleteInvoice.mockResolvedValue(undefined);

      await controller.deleteInvoice('tenant-1', 'inv-1');

      expect(billingService.deleteInvoice).toHaveBeenCalledWith('tenant-1', 'inv-1');
    });
  });

  describe('POST /billing/invoices/:id/void', () => {
    it('should void an invoice', async () => {
      billingService.voidInvoice.mockResolvedValue({ id: 'inv-1', status: 'VOID' });

      const result = await controller.voidInvoice('tenant-1', 'user-1', 'inv-1');

      expect(billingService.voidInvoice).toHaveBeenCalledWith('tenant-1', 'inv-1', 'user-1');
      expect(result.status).toBe('VOID');
    });
  });

  describe('GET /billing/invoices/:id/pdf', () => {
    it('should download invoice PDF', async () => {
      const mockBuffer = Buffer.from('%PDF-1.4 test');
      invoicePdfService.generateInvoicePdf.mockResolvedValue(mockBuffer);

      const mockRes = { set: jest.fn(), end: jest.fn() };

      await controller.downloadInvoicePdf('tenant-1', { role: 'CLINIC_OWNER' }, 'inv-1', mockRes as any);

      expect(invoicePdfService.generateInvoicePdf).toHaveBeenCalledWith('inv-1', 'tenant-1', { role: 'CLINIC_OWNER' });
      expect(mockRes.set).toHaveBeenCalledWith(expect.objectContaining({ 'Content-Type': 'application/pdf' }));
      expect(mockRes.end).toHaveBeenCalledWith(mockBuffer);
    });
  });

  describe('GET /billing/invoices/:id/receipt', () => {
    it('should download thermal receipt when format=thermal', async () => {
      const mockBuffer = Buffer.from('%PDF-1.4 thermal');
      thermalReceiptService.generateThermalReceipt.mockResolvedValue(mockBuffer);

      const mockRes = { set: jest.fn(), end: jest.fn() };

      await controller.downloadThermalReceipt('tenant-1', 'inv-1', 'thermal', mockRes as any);

      expect(thermalReceiptService.generateThermalReceipt).toHaveBeenCalledWith('inv-1', 'tenant-1');
      expect(mockRes.end).toHaveBeenCalledWith(mockBuffer);
    });

    it('should download A4 PDF when format is not thermal', async () => {
      const mockBuffer = Buffer.from('%PDF-1.4 a4');
      invoicePdfService.generateInvoicePdf.mockResolvedValue(mockBuffer);

      const mockRes = { set: jest.fn(), end: jest.fn() };

      await controller.downloadThermalReceipt('tenant-1', 'inv-1', 'a4', mockRes as any);

      expect(invoicePdfService.generateInvoicePdf).toHaveBeenCalledWith('inv-1', 'tenant-1');
      expect(mockRes.end).toHaveBeenCalledWith(mockBuffer);
    });
  });
});
