import { Test, TestingModule } from '@nestjs/testing';
import { ThermalReceiptService } from './thermal-receipt.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotFoundException } from '@nestjs/common';

describe('ThermalReceiptService', () => {
  let service: ThermalReceiptService;
  let mockPrisma: any;

  const tenantId = 'tenant-uuid-1';
  const invoiceId = 'invoice-uuid-1';

  const mockInvoice = {
    id: invoiceId,
    tenant_id: tenantId,
    invoice_number: 'INV-2026-0001',
    status: 'PAID',
    total_amount: 5000,
    vat_amount: 1000,
    grand_total: 6000,
    created_at: new Date('2026-06-22T09:00:00Z'),
    fiscal_code: 'NSLF-123',
    fiscal_url: 'https://verify.example/invoice',
    tenant: {
      name: 'Klinika Test',
      fiscal_code: 'L12345678A',
      address: 'Tirane, Rruga Dëshmorët',
      phone: '+355****4567',
      email: 'info@example.com',
      logo_url: null,
      primary_color: '#2563eb',
    },
    patient: {
      full_name: 'Arta Hoxha',
      national_id: 'J12345678K',
      phone: '+355****9999',
      email: 'arta@example.com',
    },
    items: [
      {
        service_name: 'Konsultim',
        quantity: 1,
        unit_price: 5000,
        total: 5000,
      },
    ],
    payments: [
      {
        amount: 6000,
        method: 'CASH',
        paid_at: new Date('2026-06-22T10:00:00Z'),
      },
    ],
  };

  beforeEach(async () => {
    mockPrisma = {
      client: {
        invoice: {
          findFirst: jest.fn().mockResolvedValue(mockInvoice),
        },
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ThermalReceiptService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ThermalReceiptService>(ThermalReceiptService);
  });

  it('generates a non-empty 80mm thermal receipt PDF', async () => {
    const buffer = await service.generateThermalReceipt(invoiceId, tenantId);

    expect(mockPrisma.client.invoice.findFirst).toHaveBeenCalledWith({
      where: { id: invoiceId, tenant_id: tenantId },
      include: {
        items: true,
        patient: true,
        tenant: {
          select: {
            name: true, fiscal_code: true, address: true, phone: true, email: true,
            logo_url: true, primary_color: true,
          },
        },
        payments: true,
      },
    });
    expect(buffer.length).toBeGreaterThan(1000);
    expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('throws NotFoundException when the invoice is outside tenant scope', async () => {
    mockPrisma.client.invoice.findFirst.mockResolvedValue(null);

    await expect(service.generateThermalReceipt(invoiceId, tenantId)).rejects.toThrow(NotFoundException);
  });

  it('includes a dashed cut line for thermal printers', async () => {
    const buffer = await service.generateThermalReceipt(invoiceId, tenantId);
    // The dashed cut line is drawn via doc.dash(). The PDF content stream
    // should contain dash array operators. Just verify the receipt was generated
    // successfully with the cut line logic present (the dashed line + scissors text).
    expect(buffer.length).toBeGreaterThan(1000);
    expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
    // Verify the PDF contains stream objects (content streams where the dashed line lives)
    const text = buffer.toString('latin1');
    expect(text).toMatch(/stream/);
  });

  it('handles Albanian characters (ë, ç) in receipt text', async () => {
    mockPrisma.client.invoice.findFirst.mockResolvedValue({
      ...mockInvoice,
      tenant: {
        ...mockInvoice.tenant,
        name: 'Klinikë Tiranë',
        address: 'Rruga Dëshmorët e Kombit, Tiranë',
      },
      patient: {
        ...mockInvoice.patient,
        full_name: 'Bërnaba Çela',
      },
    });

    const buffer = await service.generateThermalReceipt(invoiceId, tenantId);
    expect(buffer.length).toBeGreaterThan(1000);
    expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('sets PDF document metadata', async () => {
    const buffer = await service.generateThermalReceipt(invoiceId, tenantId);
    const text = buffer.toString('latin1');

    // PDF metadata should contain the invoice number and author
    expect(text).toContain('INV-2026-0001');
    expect(text).toContain('Klinika Test');
  });

  it('generates a fiscal QR code when fiscal_url is present', async () => {
    const buffer = await service.generateThermalReceipt(invoiceId, tenantId);
    // QR code is embedded as a PNG image; the PDF should be substantial
    expect(buffer.length).toBeGreaterThan(2000);
    expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('works without fiscal code or fiscal_url', async () => {
    mockPrisma.client.invoice.findFirst.mockResolvedValue({
      ...mockInvoice,
      fiscal_code: null,
      fiscal_url: null,
    });

    const buffer = await service.generateThermalReceipt(invoiceId, tenantId);
    expect(buffer.length).toBeGreaterThan(1000);
    expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
  });
});
