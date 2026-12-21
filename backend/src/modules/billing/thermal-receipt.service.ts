import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { PDF_FONTS, registerUnicodeFonts } from '../../common/pdf/unicode-fonts.js';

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
  private readonly logger = new Logger(ThermalReceiptService.name);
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

    // Pre-generate QR code if fiscal URL exists — larger for better scanning
    let qrDataUrl: string | null = null;
    if (invoice.fiscal_url) {
      try {
        qrDataUrl = await QRCode.toDataURL(invoice.fiscal_url, {
          width: 200,
          margin: 1,
          color: { dark: '#000000', light: '#ffffff' },
        });
      } catch { this.logger.debug("QR generation failed, continuing without"); }
    }

    // Use a two-pass approach:
    // 1) Render to a tall page first to measure total content height
    // 2) Then render the real receipt with a tight page height
    // To keep it simple and reliable, we use a dynamic height calculation.

    return new Promise<Buffer>((resolve, reject) => {
      // Start with a generous page; we'll track the final content y
      // and then the PDFKit output will only contain the drawn content.
      // For 80mm thermal: height = content extent + small padding + cut line.
      const doc = new PDFDocument({
        size: [PAGE_WIDTH, 1000],
        margin: MARGIN,
        bufferPages: true,
      });
      registerUnicodeFonts(doc);
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Set PDF metadata
      try {
        doc.info = {
          ...doc.info,
          Title: `Receipt ${invoice.invoice_number || invoice.id.slice(0, 8)}`,
          Author: invoice.tenant?.name || 'Kartela.al',
          Subject: 'Thermal Receipt 80mm',
          Creator: 'Kartela.al EMR',
        };
      } catch { /* best-effort */ }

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
        } catch { this.logger.debug("Logo unavailable, continuing without"); }
      }

      doc.font(PDF_FONTS.bold).fontSize(9).fillColor(primaryColor).text(tenant.name || 'Kartela.al', MARGIN, y, {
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

      // === INVOICE HEADER block — prominent invoice number ===
      if (this.wouldOverflow(y + 14, doc)) doc.addPage();

      doc.font(PDF_FONTS.bold).fontSize(8).fillColor('#000000').text('FATURE / RECEIPT', MARGIN, y, {
        width: CONTENT_WIDTH,
        align: 'center',
      });
      y += 12;

      const labelX = MARGIN;
      const valueX = MARGIN + 28;
      const labelW = 27;

      doc.font(PDF_FONTS.bold).fontSize(7).fillColor('#000000').text('Nr:', labelX, y);
      doc.font(PDF_FONTS.bold).fontSize(8).fillColor('#000000').text(invoiceNo, valueX, y);
      y += 9;

      doc.font(PDF_FONTS.bold).fontSize(7).fillColor('#000000').text('Data:', labelX, y);
      doc.font(PDF_FONTS.regular).fontSize(7).fillColor('#000000').text(dateStr, valueX, y);
      y += 6;

      doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 2;

      // === PATIENT ===
      if (this.wouldOverflow(y + 12, doc)) doc.addPage();

      doc.font(PDF_FONTS.bold).fontSize(7).fillColor('#000000').text('PACIENTI:', labelX, y);
      doc.font(PDF_FONTS.regular).fontSize(7).fillColor('#000000').text(patient.full_name || '-', labelX + 42, y);
      y += 6;

      doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 2;

      // === TABLE HEADER ===
      const priceColX = PAGE_WIDTH - MARGIN - 50; // fixed right column for prices
      doc.font(PDF_FONTS.bold).fontSize(7).fillColor('#000000').text('Sherbimi', MARGIN, y);
      doc.font(PDF_FONTS.bold).fontSize(7).fillColor('#000000').text('Cmimi', priceColX, y, {
        width: PAGE_WIDTH - MARGIN - priceColX, align: 'right',
      });
      y += 9;

      doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 2;

      // === LINE ITEMS ===
      const items = invoice.items || [];
      if (items.length === 0) {
        doc.font(PDF_FONTS.regular).fontSize(7).fillColor('#666666').text('-', MARGIN, y);
        y += 9;
      } else {
        for (const item of items) {
          if (this.wouldOverflow(y + 12, doc)) doc.addPage();

          const name = item.service_name || '-';
          const price = this.money(item.total);

          // Service name in left column
          doc.font(PDF_FONTS.regular).fontSize(7).fillColor('#000000').text(name, MARGIN, y, {
            width: priceColX - MARGIN - 6,
          });
          const afterName = doc.y;
          // Price in right column (right-aligned within column)
          doc.font(PDF_FONTS.regular).fontSize(7).fillColor('#000000').text(price, priceColX, y, {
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

      doc.font(PDF_FONTS.regular).fontSize(7).fillColor('#666666').text('NENTOTALI:', labelX, y);
      doc.font(PDF_FONTS.regular).fontSize(7).fillColor('#000000').text(this.money(invoice.total_amount), priceColX, y, {
        width: PAGE_WIDTH - MARGIN - priceColX, align: 'right',
      });
      y += 9;

      doc.font(PDF_FONTS.regular).fontSize(7).fillColor('#666666').text('TVSH:', labelX, y);
      doc.font(PDF_FONTS.regular).fontSize(7).fillColor('#000000').text(this.money(invoice.vat_amount), priceColX, y, {
        width: PAGE_WIDTH - MARGIN - priceColX, align: 'right',
      });
      y += 3;

      doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 2;

      doc.font(PDF_FONTS.bold).fontSize(9).fillColor('#000000').text('TOTALI:', labelX, y);
      doc.font(PDF_FONTS.bold).fontSize(9).fillColor('#000000').text(this.money(invoice.grand_total), priceColX, y, {
        width: PAGE_WIDTH - MARGIN - priceColX, align: 'right',
      });
      y += 7;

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

        doc.font(PDF_FONTS.bold).fontSize(7).fillColor('#000000').text(
          `Pagesa: ${methodLabel}`,
          MARGIN,
          y,
          { width: CONTENT_WIDTH, align: 'center' },
        );
        y += 4;

        doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
        y += 4;
      }

      // === FISCALIZATION BLOCK — larger QR, better positioned ===
      if (invoice.fiscal_code || invoice.fiscal_url) {
        const qrSize = 55; // Larger QR for better scanning
        const fiscalBlockHeight = qrDataUrl ? Math.max(70, qrSize + 20) : 50;
        if (this.wouldOverflow(y + fiscalBlockHeight, doc)) doc.addPage();

        doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
        y += 4;

        const live = (process.env.FISCALIZATION_PROVIDER || 'stub') !== 'stub';
        if (!live) {
          doc.font(PDF_FONTS.bold).fontSize(6).fillColor('#92400e').text('INTERNAL REFERENCE — NOT A FISCAL RECEIPT', MARGIN, y, { width: CONTENT_WIDTH });
          y += 8;
          if (invoice.fiscal_code) {
            doc.font(PDF_FONTS.regular).fontSize(6).fillColor('#000000').text(`Ref: ${invoice.fiscal_code}`, MARGIN, y, { width: CONTENT_WIDTH });
            y += 8;
          }
          doc.font(PDF_FONTS.regular).fontSize(5).fillColor('#92400e').text('DPT fiscalization is not connected. Not valid for tax purposes.', MARGIN, y, { width: CONTENT_WIDTH });
          y += 8;
        } else {
          const tenantFiscal = tenant.fiscal_code || '';
          if (tenantFiscal) {
            doc.font(PDF_FONTS.bold).fontSize(6).fillColor('#000000').text(`NSLF: ${tenantFiscal}`, MARGIN, y);
            y += 8;
          }

          if (invoice.fiscal_code) {
            doc.font(PDF_FONTS.regular).fontSize(6).fillColor('#000000').text(`NIVF: ${invoice.fiscal_code}`, MARGIN, y);
            y += 8;
          }

          if (invoice.fiscal_url) {
            doc.font(PDF_FONTS.regular).fontSize(6).fillColor('#2563eb').text(`Verifikimi: ${invoice.fiscal_url}`, MARGIN, y, {
              width: CONTENT_WIDTH,
            });
            y += 8;

            if (qrDataUrl) {
              const qrX = (PAGE_WIDTH - qrSize) / 2;
              doc.image(qrDataUrl, qrX, y, { fit: [qrSize, qrSize] });
              y += qrSize + 6;
            }
          }
        }

        doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
        y += 4;
      }

      // === FOOTER ===
      if (this.wouldOverflow(y + 24, doc)) doc.addPage();

      doc.font(PDF_FONTS.bold).fontSize(7).fillColor('#000000').text('Faleminderit! / Thank you!', MARGIN, y, {
        width: CONTENT_WIDTH,
        align: 'center',
      });
      y += 10;

      doc.font(PDF_FONTS.regular).fontSize(6).fillColor('#888888').text('Generated by Kartela.al', MARGIN, y, {
        width: CONTENT_WIDTH,
        align: 'center',
      });
      y += 8;

      doc.fontSize(6).fillColor('#aaaaaa').text(datetimeStr, MARGIN, y, {
        width: CONTENT_WIDTH,
        align: 'center',
      });
      y += 8;

      // === DASHED CUT LINE for thermal printers ===
      y += 2;
      this.drawDashedLine(doc, MARGIN, y, PAGE_WIDTH - MARGIN, y);
      y += 8;

      // Scissors icon + cut text
      doc.font(PDF_FONTS.regular).fontSize(6).fillColor('#999999').text('✂ --- CUT HERE --- ✂', MARGIN, y, {
        width: CONTENT_WIDTH,
        align: 'center',
      });
      y += 6;

      this.drawDashedLine(doc, MARGIN, y, PAGE_WIDTH - MARGIN, y);

      doc.end();
    });
  }

  /**
   * Draw a dashed line (used for thermal printer cut line).
   */
  private drawDashedLine(doc: PDFKit.PDFDocument, x1: number, y1: number, x2: number, y2: number) {
    const dashLength = 3;
    const gapLength = 2;
    doc.moveTo(x1, y1).lineTo(x2, y2)
      .dash(dashLength, { space: gapLength })
      .lineWidth(0.5)
      .strokeColor('#666666')
      .stroke()
      .undash();
  }

  /**
   * Right-align text at position x (x is the right edge)
   */
  private textRight(doc: PDFKit.PDFDocument, text: string, x: number, y: number, size: number) {
    const estimatedWidth = text.length * (size * 0.55);
    const startX = Math.max(MARGIN, x - estimatedWidth);
    doc.font(PDF_FONTS.regular).fontSize(size).fillColor('#000000').text(text, startX, y, {
      width: x - startX,
      align: 'right',
    });
  }

  private wrapText(doc: PDFKit.PDFDocument, text: string, x: number, y: number, maxWidth: number, fontSize: number) {
    doc.font(PDF_FONTS.regular).fontSize(fontSize).fillColor('#000000').text(text, x, y, { width: maxWidth });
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
