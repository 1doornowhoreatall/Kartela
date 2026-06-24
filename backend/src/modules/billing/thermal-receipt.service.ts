import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';

interface ThermalReceiptData {
  id: string;
  invoice_number?: string | null;
  status?: string;
  total_amount?: unknown;
  vat_amount?: unknown;
  grand_total?: unknown;
  created_at?: Date | string;
  fiscal_code?: string | null;
  fiscal_url?: string | null;
  tenant?: {
    name?: string;
    fiscal_code?: string | null;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    logo_url?: string | null;
    primary_color?: string | null;
  } | null;
  patient?: {
    full_name?: string;
    national_id?: string | null;
    phone?: string | null;
    email?: string | null;
  } | null;
  items?: Array<{
    service_name: string;
    quantity: unknown;
    unit_price: unknown;
    total: unknown;
  }>;
  payments?: Array<{
    amount?: unknown;
    method?: string | null;
    paid_at?: Date | string | null;
  }>;
}

const PAGE_WIDTH = 189; // 80mm at 203 DPI ≈ 189 points
const MARGIN = 5;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2; // 179

@Injectable()
export class ThermalReceiptService {
  constructor(private readonly prisma: PrismaService) {}

  async generateThermalReceipt(invoiceId: string, tenantId: string): Promise<Buffer> {
    const invoice = await this.prisma.client.invoice.findFirst({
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
    }) as ThermalReceiptData | null;

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${invoiceId} not found`);
    }

    // Pre-generate QR code if fiscal URL exists
    let qrDataUrl: string | null = null;
    if (invoice.fiscal_url) {
      try {
        qrDataUrl = await QRCode.toDataURL(invoice.fiscal_url, {
          width: 120,
          margin: 1,
          color: { dark: '#000000', light: '#ffffff' },
        });
      } catch { /* QR generation failed, continue without */ }
    }

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: [PAGE_WIDTH, 1000], margin: MARGIN });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const tenant = invoice.tenant || {};
      const patient = invoice.patient || {};
      const generatedAt = new Date();
      const invoiceNo = invoice.invoice_number || invoice.id.slice(0, 8).toUpperCase();
      const dateStr = this.formatDate(invoice.created_at || generatedAt);
      const datetimeStr = this.formatDateTime(generatedAt);

      let y = MARGIN;

      // === HEADER: logo + clinic name ===
      const primaryColor = tenant.primary_color || '#2563eb';

      // Draw logo if available
      if (tenant.logo_url) {
        try {
          doc.image(tenant.logo_url, MARGIN + 55, y, { fit: [70, 30], align: 'center' });
          y += 35;
        } catch { /* logo unavailable */ }
      }

      doc.font('Helvetica-Bold').fontSize(9).fillColor(primaryColor).text(tenant.name || 'Kartela.al', MARGIN, y, {
        width: CONTENT_WIDTH,
        align: 'center',
      });
      y += 12;

      if (this.wouldOverflow(y + 10, doc)) doc.addPage();

      const addressLine = tenant.address || '';
      const contactLine = [tenant.phone, tenant.email].filter(Boolean).join(' | ') || '';
      if (addressLine) {
        this.wrapText(doc, addressLine, MARGIN, y, CONTENT_WIDTH, 7);
        y = doc.y + 4;
      }
      if (contactLine) {
        this.wrapText(doc, contactLine, MARGIN, y, CONTENT_WIDTH, 7);
        y = doc.y + 4;
      }

      y += 2;
      doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 2;
      doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 4;

      // === INVOICE HEADER block ===
      if (this.wouldOverflow(y + 10, doc)) doc.addPage();

      doc.font('Helvetica-Bold').fontSize(8).fillColor('#000000').text('FATURE / RECEIPT', MARGIN, y, {
        width: CONTENT_WIDTH,
        align: 'center',
      });
      y += 10;

      const labelX = MARGIN;
      const valueX = MARGIN + 28;
      const labelW = 27;

      doc.font('Helvetica-Bold').fontSize(7).fillColor('#000000').text('Nr:', labelX, y);
      doc.font('Helvetica').fontSize(7).fillColor('#000000').text(invoiceNo, valueX, y);
      y += 9;

      doc.font('Helvetica-Bold').fontSize(7).fillColor('#000000').text('Data:', labelX, y);
      doc.font('Helvetica').fontSize(7).fillColor('#000000').text(dateStr, valueX, y);
      y += 6;

      doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 2;

      // === PATIENT ===
      if (this.wouldOverflow(y + 12, doc)) doc.addPage();

      doc.font('Helvetica-Bold').fontSize(7).fillColor('#000000').text('PACIENTI:', labelX, y);
      doc.font('Helvetica').fontSize(7).fillColor('#000000').text(patient.full_name || '-', labelX + 42, y);
      y += 6;

      doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 2;

      // === TABLE HEADER ===
      const priceColX = PAGE_WIDTH - MARGIN - 50; // fixed right column for prices
      doc.font('Helvetica-Bold').fontSize(7).fillColor('#000000').text('Sherbimi', MARGIN, y);
      doc.font('Helvetica-Bold').fontSize(7).fillColor('#000000').text('Cmimi', priceColX, y, {
        width: PAGE_WIDTH - MARGIN - priceColX, align: 'right',
      });
      y += 9;

      doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 2;

      // === LINE ITEMS ===
      const items = invoice.items || [];
      if (items.length === 0) {
        doc.font('Helvetica').fontSize(7).fillColor('#666666').text('-', MARGIN, y);
        y += 9;
      } else {
        for (const item of items) {
          if (this.wouldOverflow(y + 12, doc)) doc.addPage();

          const name = item.service_name || '-';
          const price = this.money(item.total);

          // Service name in left column
          doc.font('Helvetica').fontSize(7).fillColor('#000000').text(name, MARGIN, y, {
            width: priceColX - MARGIN - 6,
          });
          const afterName = doc.y;
          // Price in right column (right-aligned within column)
          doc.font('Helvetica').fontSize(7).fillColor('#000000').text(price, priceColX, y, {
            width: PAGE_WIDTH - MARGIN - priceColX,
            align: 'right',
          });
          y = Math.max(afterName, y + 9) + 1;
        }
      }

      y += 2;
      doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 3;

      // === TOTALS ===
      if (this.wouldOverflow(y + 30, doc)) doc.addPage();

      doc.font('Helvetica').fontSize(7).fillColor('#666666').text('NENTOTALI:', labelX, y);
      doc.font('Helvetica').fontSize(7).fillColor('#000000').text(this.money(invoice.total_amount), priceColX, y, {
        width: PAGE_WIDTH - MARGIN - priceColX, align: 'right',
      });
      y += 9;

      doc.font('Helvetica').fontSize(7).fillColor('#666666').text('TVSH:', labelX, y);
      doc.font('Helvetica').fontSize(7).fillColor('#000000').text(this.money(invoice.vat_amount), priceColX, y, {
        width: PAGE_WIDTH - MARGIN - priceColX, align: 'right',
      });
      y += 3;

      doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 2;

      doc.font('Helvetica-Bold').fontSize(8).fillColor('#000000').text('TOTALI:', labelX, y);
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#000000').text(this.money(invoice.grand_total), priceColX, y, {
        width: PAGE_WIDTH - MARGIN - priceColX, align: 'right',
      });
      y += 5;

      doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 4;

      // === PAYMENT METHOD ===
      const payments = invoice.payments || [];
      if (payments.length > 0) {
        const method = payments[0].method || 'CASH';
        const methodLabel = method === 'CASH' ? 'PARA' : method === 'CARD' ? 'KARTEL' : 'BANK';

        if (this.wouldOverflow(y + 12, doc)) doc.addPage();

        doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
        y += 2;

        doc.font('Helvetica-Bold').fontSize(7).fillColor('#000000').text(
          `Pagesa: ${methodLabel}`,
          MARGIN,
          y,
          { width: CONTENT_WIDTH, align: 'center' },
        );
        y += 4;

        doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
        y += 4;
      }

      // === FISCALIZATION BLOCK ===
      if (invoice.fiscal_code || invoice.fiscal_url) {
        if (this.wouldOverflow(y + 60, doc)) doc.addPage();

        doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
        y += 2;

        const tenantFiscal = tenant.fiscal_code || '';
        if (tenantFiscal) {
          doc.font('Helvetica-Bold').fontSize(6).fillColor('#000000').text(`NSLF: ${tenantFiscal}`, MARGIN, y);
          y += 8;
        }

        if (invoice.fiscal_code) {
          doc.font('Helvetica').fontSize(6).fillColor('#000000').text(`NIVF: ${invoice.fiscal_code}`, MARGIN, y);
          y += 8;
        }

        // Embed pre-generated QR code for fiscal verification URL
        if (invoice.fiscal_url) {
          doc.font('Helvetica').fontSize(6).fillColor('#2563eb').text(`Verifikimi: ${invoice.fiscal_url}`, MARGIN, y, {
            width: qrDataUrl ? CONTENT_WIDTH - 45 : CONTENT_WIDTH,
          });
          if (qrDataUrl) {
            doc.image(qrDataUrl, PAGE_WIDTH - MARGIN - 40, y - 2, { fit: [40, 40] });
            y += 42;
          } else {
            y += 8;
          }
        }

        doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
        y += 4;
      }

      // === FOOTER ===
      if (this.wouldOverflow(y + 20, doc)) doc.addPage();

      doc.font('Helvetica-Bold').fontSize(7).fillColor('#000000').text('Faleminderit! / Thank you!', MARGIN, y, {
        width: CONTENT_WIDTH,
        align: 'center',
      });
      y += 10;

      doc.font('Helvetica').fontSize(6).fillColor('#888888').text('Generated by Kartela.al', MARGIN, y, {
        width: CONTENT_WIDTH,
        align: 'center',
      });
      y += 8;

      doc.fontSize(6).fillColor('#aaaaaa').text(datetimeStr, MARGIN, y, {
        width: CONTENT_WIDTH,
        align: 'center',
      });
      y += 4;

      doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();

      doc.end();
    });
  }

  /**
   * Right-align text at position x (x is the right edge)
   */
  private textRight(doc: PDFKit.PDFDocument, text: string, x: number, y: number, size: number) {
    const estimatedWidth = text.length * (size * 0.55);
    const startX = Math.max(MARGIN, x - estimatedWidth);
    doc.font('Helvetica').fontSize(size).fillColor('#000000').text(text, startX, y, {
      width: x - startX,
      align: 'right',
    });
  }

  private wrapText(doc: PDFKit.PDFDocument, text: string, x: number, y: number, maxWidth: number, fontSize: number) {
    doc.font('Helvetica').fontSize(fontSize).fillColor('#000000').text(text, x, y, { width: maxWidth });
  }

  private wouldOverflow(y: number, doc: PDFKit.PDFDocument): boolean {
    return y > doc.page.height - MARGIN - 20;
  }

  private money(value: unknown): string {
    return `${this.num(value).toLocaleString('sq-AL')} Lek`;
  }

  private num(value: unknown): number {
    const normalized = Number(value || 0);
    return Number.isFinite(normalized) ? normalized : 0;
  }

  private formatDate(value: Date | string): string {
    return new Date(value).toLocaleDateString('sq-AL');
  }

  private formatDateTime(value: Date | string): string {
    return new Date(value).toLocaleString('sq-AL', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }
}