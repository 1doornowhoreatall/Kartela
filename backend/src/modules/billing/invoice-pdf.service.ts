import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import PDFDocument from 'pdfkit';
import { BrandingHelperService, TenantBranding, PDF_COLORS } from '../pdf-branding/branding-helper.service.js';
import { PdfFormatHelperService } from '../pdf-branding/pdf-format-helper.service.js';
import { PDF_FONTS, registerUnicodeFonts } from '../../common/pdf/unicode-fonts.js';

interface InvoicePdfData {
  id: string;
  invoice_number?: string | null;
  status?: string;
  total_amount?: unknown;
  discount_percent?: unknown;
  discount_amount?: unknown;
  vat_amount?: unknown;
  grand_total?: unknown;
  payment_due_date?: Date | string;
  created_at?: Date | string;
  fiscal_code?: string | null;
  fiscal_url?: string | null;
  tenant?: {
    name?: string;
    fiscal_code?: string | null;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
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
    vat_rate?: unknown;
    total: unknown;
  }>;
  payments?: Array<{
    amount?: unknown;
    method?: string | null;
    paid_at?: Date | string | null;
  }>;
}

const TABLE_WIDTH = 497;
const TABLE_X = 48;

@Injectable()
export class InvoicePdfService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly brandingHelper: BrandingHelperService,
    private readonly pdfFormatHelper: PdfFormatHelperService,
  ) {}

  async generateInvoicePdf(
    invoiceId: string,
    tenantId: string,
    user?: { role: string; patient_id?: string | null },
  ): Promise<Buffer> {
    const where: any = { id: invoiceId, tenant_id: tenantId };
    if (user?.role === 'PATIENT') {
      // Fail closed: an unlinked PATIENT must not fetch any invoice.
      where.patient_id = user.patient_id ?? '__no_patient__';
    }
    const invoice = await this.prisma.client.invoice.findFirst({
      where,
      include: {
        items: true,
        patient: true,
        tenant: true,
        payments: true,
      },
    }) as InvoicePdfData | null;

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${invoiceId} not found`);
    }

    const branding = await this.brandingHelper.getBranding(tenantId);

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
      registerUnicodeFonts(doc);
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const tenant = invoice.tenant || {};
      const patient = invoice.patient || {};
      const generatedAt = new Date();
      const invoiceNo = invoice.invoice_number || invoice.id.slice(0, 8).toUpperCase();
      const clinicName = tenant.name || 'Kartela.al Clinic';
      const watermarkText = clinicName.toUpperCase().includes('KARTELA') ? 'KARTELA.AL' : clinicName.toUpperCase();

      // Set PDF document metadata
      this.pdfFormatHelper.setMetadata(doc, {
        title: `Fature ${invoiceNo} - ${patient.full_name || 'Pacienti'}`,
        author: clinicName,
        subject: 'Faturimi - Invoice PDF',
        keywords: `invoice, ${invoiceNo}, ${patient.full_name || ''}, Kartela.al, EMR`,
      });

      this.drawHeader(doc, clinicName, invoiceNo, invoice.status || 'DRAFT', branding);
      this.drawParties(doc, tenant, patient, invoice);
      this.drawItems(doc, invoice.items || []);
      this.drawTotals(doc, invoice);
      this.drawFiscalization(doc, invoice);
      this.drawPaymentSummary(doc, invoice.payments || []);
      this.drawFooter(doc, clinicName, generatedAt, branding);

      // Apply page numbers and watermark to all buffered pages
      this.pdfFormatHelper.finalizeBufferedPages(doc, watermarkText);

      doc.end();
    });
  }

  private drawHeader(doc: PDFKit.PDFDocument, tenantName: string, invoiceNo: string, status: string, branding: TenantBranding) {
    const primaryColor = branding.primary_color || PDF_COLORS.headerPrimary;
    const headerTitle = branding.pdf_header_text || tenantName;

    doc.rect(0, 0, doc.page.width, 116).fill(primaryColor);

    // Try to show logo
    if (branding.logo_url) {
      try {
        (doc.image as any)(branding.logo_url, 48, 24, { fit: [90, 70] });
      } catch {
        // logo unavailable
      }
    }
    doc.fillColor('#ffffff').font(PDF_FONTS.bold).fontSize(22).text(headerTitle, 48, 32, { width: 280 });
    doc.font(PDF_FONTS.regular).fontSize(9).fillColor('#cbd5e1').text('Fature profesionale per sherbime shendetesore', 48, 62);

    doc.font(PDF_FONTS.bold).fontSize(18).fillColor('#ffffff').text('FATURE / INVOICE', 315, 32, {
      width: 230,
      align: 'right',
    });
    doc.font(PDF_FONTS.regular).fontSize(9).fillColor('#cbd5e1').text(`Nr. ${invoiceNo}`, 315, 58, {
      width: 230,
      align: 'right',
    });

    doc.roundedRect(412, 78, 133, 22, 11).fill(this.statusColor(status));
    doc.font(PDF_FONTS.bold).fontSize(8).fillColor('#ffffff').text(status.replace(/_/g, ' '), 422, 85, {
      width: 113,
      align: 'center',
    });

    doc.fillColor(PDF_COLORS.textPrimary);
  }

  private drawParties(
    doc: PDFKit.PDFDocument,
    tenant: NonNullable<InvoicePdfData['tenant']>,
    patient: NonNullable<InvoicePdfData['patient']>,
    invoice: InvoicePdfData,
  ) {
    const y = 146;
    this.drawCard(doc, 48, y, 240, 144, 'KLINIKA');
    this.keyValue(doc, 'Emri', tenant.name || '-', 66, y + 34);
    this.keyValue(doc, 'NIPT', tenant.fiscal_code || '-', 66, y + 54);
    this.keyValue(doc, 'Adresa', tenant.address || '-', 66, y + 74);
    this.keyValue(doc, 'Telefon', tenant.phone || '-', 66, y + 94);
    this.keyValue(doc, 'Email', tenant.email || '-', 66, y + 114);

    this.drawCard(doc, 306, y, 239, 144, 'PACIENTI / FATURA');
    this.keyValue(doc, 'Pacienti', patient.full_name || '-', 324, y + 34);
    this.keyValue(doc, 'ID Kombetar', patient.national_id || '-', 324, y + 54);
    this.keyValue(doc, 'Telefon', patient.phone || '-', 324, y + 74);
    this.keyValue(doc, 'Data', this.formatDate(invoice.created_at || new Date()), 324, y + 94);
    this.keyValue(doc, 'Afati', this.formatDate(invoice.payment_due_date || new Date()), 324, y + 114);

    doc.y = y + 174;
  }

  private drawItems(doc: PDFKit.PDFDocument, items: NonNullable<InvoicePdfData['items']>) {
    doc.font(PDF_FONTS.bold).fontSize(12).fillColor(PDF_COLORS.textPrimary).text('Sherbimet', 48, doc.y);
    doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textMuted).text('Detajet e sherbimeve te faturuara.', 48, doc.y + 17);

    const tableTop = doc.y + 42;

    // Table header row with border
    const headerHeight = 28;
    doc.rect(TABLE_X, tableTop, TABLE_WIDTH, headerHeight).fill(PDF_COLORS.tableHeaderBg);
    doc.rect(TABLE_X, tableTop, TABLE_WIDTH, headerHeight).lineWidth(0.5).stroke(PDF_COLORS.tableHeaderBorder);

    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textSecondary);
    doc.text('Sherbimi', 62, tableTop + 10, { width: 190 });
    doc.text('Sasia', 260, tableTop + 10, { width: 48, align: 'right' });
    doc.text('Cmimi', 318, tableTop + 10, { width: 78, align: 'right' });
    doc.text('TVSH', 404, tableTop + 10, { width: 48, align: 'right' });
    doc.text('Totali', 462, tableTop + 10, { width: 66, align: 'right' });

    let y = tableTop + headerHeight + 14;
    if (items.length === 0) {
      doc.font(PDF_FONTS.regular).fontSize(9).fillColor(PDF_COLORS.textMuted).text('Nuk ka sherbime te regjistruara.', 62, y);
      doc.y = y + 28;
      // Draw bottom border for empty table
      doc.moveTo(TABLE_X, doc.y).lineTo(TABLE_X + TABLE_WIDTH, doc.y).lineWidth(0.5).stroke(PDF_COLORS.tableBorder);
      return;
    }

    const rowStartY = y - 14;
    items.forEach((item, index) => {
      if (y > 700) {
        // Close current table section with bottom border before page break
        doc.moveTo(TABLE_X, y - 8).lineTo(TABLE_X + TABLE_WIDTH, y - 8).lineWidth(0.5).stroke(PDF_COLORS.tableBorder);
        doc.addPage();
        y = 64;
      }

      const rowHeight = Math.max(doc.heightOfString(item.service_name, { width: 190 }), 28) + 10;

      // Alternating row fill
      if (index % 2 === 0) {
        doc.rect(TABLE_X, y - 8, TABLE_WIDTH, rowHeight).fill(PDF_COLORS.tableRowAltBg);
      }

      // Row border
      doc.rect(TABLE_X, y - 8, TABLE_WIDTH, rowHeight).lineWidth(0.5).stroke(PDF_COLORS.tableBorder);

      doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(item.service_name, 62, y, { width: 190 });
      doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textSecondary);
      doc.text(String(item.quantity), 260, y, { width: 48, align: 'right' });
      doc.text(this.money(item.unit_price), 318, y, { width: 78, align: 'right' });
      doc.text(`${Number(item.vat_rate || 0)}%`, 404, y, { width: 48, align: 'right' });
      doc.font(PDF_FONTS.bold).text(this.money(item.total), 462, y, { width: 66, align: 'right' });
      y += rowHeight;
    });

    // Final bottom border of table
    doc.moveTo(TABLE_X, y - 8).lineTo(TABLE_X + TABLE_WIDTH, y - 8).lineWidth(0.5).stroke(PDF_COLORS.tableBorder);

    doc.y = y + 18;
  }

  private drawTotals(doc: PDFKit.PDFDocument, invoice: InvoicePdfData) {
    if (doc.y > 660) doc.addPage();

    const hasDiscount = Number(invoice.discount_percent || 0) > 0;
    const x = 330;
    const y = doc.y;
    const boxHeight = hasDiscount ? 132 : 108;
    doc.roundedRect(x, y, 215, boxHeight, 12).fill('#f8fafc').stroke(PDF_COLORS.cardBorder);
    this.totalLine(doc, 'Nëntotali', this.money(invoice.total_amount), x + 16, y + 18, false);
    if (hasDiscount) {
      this.totalLine(doc, `Zbritje (${this.num(invoice.discount_percent)}%)`, `-${this.money(invoice.discount_amount)}`, x + 16, y + 42, false);
      this.totalLine(doc, 'TVSH', this.money(invoice.vat_amount), x + 16, y + 66, false);
      doc.moveTo(x + 16, y + 91).lineTo(x + 199, y + 91).stroke('#cbd5e1');
      this.totalLine(doc, 'TOTALI', this.money(invoice.grand_total), x + 16, y + 100, true);
    } else {
      this.totalLine(doc, 'TVSH', this.money(invoice.vat_amount), x + 16, y + 42, false);
      doc.moveTo(x + 16, y + 67).lineTo(x + 199, y + 67).stroke('#cbd5e1');
      this.totalLine(doc, 'TOTALI', this.money(invoice.grand_total), x + 16, y + 76, true);
    }
    doc.y = y + boxHeight + 22;
  }

  private drawFiscalization(doc: PDFKit.PDFDocument, invoice: InvoicePdfData) {
    if (!invoice.fiscal_code && !invoice.fiscal_url) return;
    if (doc.y > 705) doc.addPage();

    const y = doc.y;
    const live = (process.env.FISCALIZATION_PROVIDER || 'stub') !== 'stub';
    if (!live) {
      doc.roundedRect(48, y, 497, 62, 10).fill('#fffbeb').stroke('#fde68a');
      doc.font(PDF_FONTS.bold).fontSize(9).fillColor('#92400e').text('INTERNAL REFERENCE — NOT A FISCAL INVOICE', 66, y + 14);
      doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(`Reference: ${invoice.fiscal_code || '-'}`, 66, y + 31, { width: 460 });
      doc.fillColor('#92400e').text('DPT fiscalization is not connected. This document is not valid for tax purposes.', 66, y + 45, { width: 460 });
      doc.y = y + 80;
      return;
    }
    doc.roundedRect(48, y, 497, 62, 10).fill('#ecfdf5').stroke('#bbf7d0');
    doc.font(PDF_FONTS.bold).fontSize(9).fillColor('#047857').text('Fiskalizimi', 66, y + 14);
    doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(`Kodi fiskal: ${invoice.fiscal_code || '-'}`, 66, y + 31, { width: 460 });
    if (invoice.fiscal_url) {
      doc.fillColor('#2563eb').text(`Verifikimi: ${invoice.fiscal_url}`, 66, y + 45, {
        width: 460,
        link: invoice.fiscal_url,
      });
    }
    doc.y = y + 80;
  }

  private drawPaymentSummary(doc: PDFKit.PDFDocument, payments: NonNullable<InvoicePdfData['payments']>) {
    if (payments.length === 0) return;
    if (doc.y > 705) doc.addPage();

    const paid = payments.reduce((sum, payment) => sum + this.num(payment.amount), 0);
    const y = doc.y;
    doc.roundedRect(48, y, 497, 44, 10).fill('#eff6ff').stroke('#bfdbfe');
    doc.font(PDF_FONTS.bold).fontSize(9).fillColor('#1d4ed8').text('Pagesat', 66, y + 14);
    doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(`Paguar: ${this.money(paid)} | Pagesa: ${payments.length}`, 150, y + 14);
    doc.y = y + 62;
  }

  private drawFooter(doc: PDFKit.PDFDocument, tenantName: string, generatedAt: Date, branding: TenantBranding) {
    const footerY = 778;
    const footerLine = branding.pdf_footer_text
      ? `${branding.pdf_footer_text} — Kartela.al, ${this.formatDateTime(generatedAt)}`
      : `Gjeneruar automatikisht nga ${tenantName} ne Kartela.al me ${this.formatDateTime(generatedAt)}.`;
    doc.moveTo(48, footerY).lineTo(545, footerY).stroke(PDF_COLORS.cardBorder);
    doc.font(PDF_FONTS.regular).fontSize(7).fillColor(PDF_COLORS.textFaint).text(
      footerLine,
      48,
      footerY + 10,
      { width: 497, align: 'center' },
    );

    // Show clinic stamp if available
    if (branding.clinic_stamp_url) {
      try {
        (doc.image as any)(branding.clinic_stamp_url, 48, footerY - 80, { fit: [120, 80] });
      } catch {
        // stamp unavailable
      }
    }
  }

  private drawCard(doc: PDFKit.PDFDocument, x: number, y: number, width: number, height: number, title: string) {
    doc.roundedRect(x, y, width, height, 12).fill(PDF_COLORS.cardBg).stroke(PDF_COLORS.cardBorder);
    doc.roundedRect(x, y, width, 26, 12).fill(PDF_COLORS.cardHeaderBg);
    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(title, x + 18, y + 10);
  }

  private keyValue(doc: PDFKit.PDFDocument, key: string, value: string, x: number, y: number) {
    doc.font(PDF_FONTS.regular).fontSize(7).fillColor(PDF_COLORS.textMuted).text(`${key}:`, x, y, { width: 72 });
    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(value, x + 76, y, { width: 145 });
  }

  private totalLine(doc: PDFKit.PDFDocument, label: string, value: string, x: number, y: number, strong: boolean) {
    doc.font(strong ? PDF_FONTS.bold : PDF_FONTS.regular).fontSize(strong ? 11 : 8).fillColor(strong ? PDF_COLORS.accentGreen : PDF_COLORS.textMuted).text(label, x, y, { width: 78 });
    doc.font(PDF_FONTS.bold).fontSize(strong ? 11 : 8).fillColor(strong ? PDF_COLORS.accentGreen : PDF_COLORS.textPrimary).text(value, x + 84, y, { width: 100, align: 'right' });
  }

  private statusColor(status: string) {
    if (status === 'PAID') return PDF_COLORS.statusPaid;
    if (status === 'OVERDUE') return PDF_COLORS.statusOverdue;
    if (status === 'SENT') return PDF_COLORS.statusSent;
    if (status === 'CANCELLED') return PDF_COLORS.statusCancelled;
    return PDF_COLORS.statusDraft;
  }

  private money(value: unknown) {
    return `${this.num(value).toLocaleString('sq-AL')} Lek`;
  }

  private num(value: unknown) {
    const normalized = Number(value || 0);
    return Number.isFinite(normalized) ? normalized : 0;
  }

  private formatDate(value: Date | string) {
    return new Date(value).toLocaleDateString('sq-AL');
  }

  private formatDateTime(value: Date | string) {
    return new Date(value).toLocaleString('sq-AL', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }
}
