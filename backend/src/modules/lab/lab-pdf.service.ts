import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { LabService } from './lab.service.js';
import { BrandingHelperService, TenantBranding, PDF_COLORS } from '../pdf-branding/branding-helper.service.js';
import { PdfFormatHelperService } from '../pdf-branding/pdf-format-helper.service.js';
import { PDF_FONTS, registerUnicodeFonts } from '../../common/pdf/unicode-fonts.js';

interface LabPdfUser {
  role: string;
  patient_id?: string | null;
}

interface LabPdfOrder {
  id: string;
  status?: string;
  notes?: string | null;
  created_at?: Date | string;
  sample_collected_at?: Date | string | null;
  completed_at?: Date | string | null;
  patient?: {
    id?: string;
    full_name?: string;
    national_id?: string | null;
    date_of_birth?: Date | string | null;
    address?: string | null;
    gender?: string | null;
  } | null;
  ordered_by?: {
    first_name?: string | null;
    last_name?: string | null;
  } | null;
  results?: Array<{
    test_name: string;
    value: string;
    unit?: string | null;
    reference_range?: string | null;
    vleresim?: string | null;
    created_at?: Date | string;
    updated_at?: Date | string;
  }>;
}

const TABLE_WIDTH = 497;
const TABLE_X = 48;

@Injectable()
export class LabPdfService {
  constructor(
    private readonly labService: LabService,
    private readonly brandingHelper: BrandingHelperService,
    private readonly pdfFormatHelper: PdfFormatHelperService,
  ) {}

  async generateLabOrderPdf(tenantId: string, orderId: string, user?: LabPdfUser): Promise<Buffer> {
    const order = await this.labService.findOrder(tenantId, orderId, user) as LabPdfOrder;
    const branding = await this.brandingHelper.getBranding(tenantId);

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
      registerUnicodeFonts(doc);
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const generatedAt = new Date();
      const orderedAt = order.created_at ? new Date(order.created_at) : generatedAt;
      const doctorName = this.joinName(order.ordered_by?.first_name, order.ordered_by?.last_name) || 'Mjeku';
      const patientName = order.patient?.full_name || 'Pacienti';
      const shortId = order.id.slice(0, 8).toUpperCase();
      const clinicName = branding.name || 'KARTELA.AL';
      const watermarkText = clinicName.toUpperCase().includes('KARTELA') ? 'KARTELA.AL' : clinicName.toUpperCase();

      // Calculate age from DOB
      const patientDob = order.patient?.date_of_birth;
      const patientAge = patientDob ? this.calculateAge(new Date(patientDob)) : null;

      // Set PDF document metadata
      this.pdfFormatHelper.setMetadata(doc, {
        title: `Raport Laboratori ${shortId} - ${patientName}`,
        author: clinicName,
        subject: 'Raport Laboratorik - EMR',
        keywords: `lab, ${shortId}, ${patientName}, Kartela.al, EMR`,
      });

      this.drawHeader(doc, shortId, order.status || 'ORDERED', branding);
      this.drawOrderContext(doc, {
        patientName,
        patientNationalId: order.patient?.national_id,
        patientBirthDate: patientDob,
        patientAge,
        patientAddress: order.patient?.address || null,
        patientGender: order.patient?.gender,
        doctorName,
        orderedAt,
        sampleCollectedAt: order.sample_collected_at || null,
        completedAt: order.completed_at || null,
        status: order.status || 'ORDERED',
      });
      this.drawResultsTable(doc, order.results || []);
      this.drawNotes(doc, order.notes);
      this.drawFooter(doc, generatedAt, branding);

      // Apply page numbers and watermark to all buffered pages
      this.pdfFormatHelper.finalizeBufferedPages(doc, watermarkText);

      doc.end();
    });
  }

  private drawHeader(doc: PDFKit.PDFDocument, shortId: string, status: string, branding: TenantBranding) {
    const primaryColor = branding.primary_color || '#2563eb';
    const headerTitle = branding.pdf_header_text || branding.name || 'KARTELA.AL';

    doc.rect(0, 0, doc.page.width, 116).fill(primaryColor);

    // Try to show logo
    if (branding.logo_url) {
      try {
        (doc.image as any)(branding.logo_url, 48, 24, { fit: [90, 70] });
      } catch {
        // logo unavailable
      }
    }

    doc.fillColor('#ffffff').font(PDF_FONTS.bold).fontSize(22).text(headerTitle, 48, 34);
    doc.font(PDF_FONTS.regular).fontSize(9).fillColor('#dbeafe').text('Raport laboratorik profesional per dosjen klinike', 48, 61);

    doc.font(PDF_FONTS.bold).fontSize(16).fillColor('#ffffff').text('RAPORT LABORATORI', 315, 34, {
      width: 230,
      align: 'right',
    });
    doc.font(PDF_FONTS.regular).fontSize(9).fillColor('#dbeafe').text(`Nr. ${shortId}`, 315, 58, {
      width: 230,
      align: 'right',
    });
    doc.roundedRect(407, 78, 138, 22, 11).fill(this.statusColor(status));
    doc.font(PDF_FONTS.bold).fontSize(8).fillColor('#ffffff').text(status.replace(/_/g, ' '), 417, 85, {
      width: 118,
      align: 'center',
    });
    doc.fillColor(PDF_COLORS.textPrimary);
  }

  private drawOrderContext(
    doc: PDFKit.PDFDocument,
    details: {
      patientName: string;
      patientNationalId?: string | null;
      patientBirthDate?: Date | string | null;
      patientAge?: number | null;
      patientAddress?: string | null;
      patientGender?: string | null;
      doctorName: string;
      orderedAt: Date;
      sampleCollectedAt?: Date | string | null;
      completedAt?: Date | string | null;
      status: string;
    },
  ) {
    const y = 146;
    this.drawCard(doc, 48, y, 240, 168, 'PACIENTI');
    this.keyValue(doc, 'Emri', details.patientName, 66, y + 34);
    this.keyValue(doc, 'ID Kombetar', details.patientNationalId || '-', 66, y + 54);
    this.keyValue(doc, 'Datelindja', this.formatDate(details.patientBirthDate), 66, y + 74);
    this.keyValue(doc, 'Mosha', details.patientAge != null ? `${details.patientAge} vjeç` : '-', 66, y + 94);
    this.keyValue(doc, 'Adresa', details.patientAddress || '-', 66, y + 114);
    this.keyValue(doc, 'Gjinia', details.patientGender || '-', 66, y + 134);

    this.drawCard(doc, 306, y, 239, 168, 'URDHERI LABORATORIK');
    this.keyValue(doc, 'Mjeku', details.doctorName || '-', 324, y + 34);
    this.keyValue(doc, 'Data', this.formatDateTime(details.orderedAt) || '-', 324, y + 54);
    this.keyValue(doc, 'Marrja e mostres', this.formatDateTime(details.sampleCollectedAt) || '-', 324, y + 74);
    this.keyValue(doc, 'Perfundimi', this.formatDateTime(details.completedAt) || '-', 324, y + 94);
    this.keyValue(doc, 'Statusi', (details.status || 'UNKNOWN').replace(/_/g, ' '), 324, y + 114);
  }

  private drawResultsTable(doc: PDFKit.PDFDocument, results: NonNullable<LabPdfOrder['results']>) {
    const top = 346;
    const abnormalCount = results.filter((result) => result.vleresim && result.vleresim !== 'Normal' && result.value !== 'PENDING').length;
    doc.font(PDF_FONTS.bold).fontSize(12).fillColor(PDF_COLORS.textPrimary).text('Rezultatet', 48, top);
    doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textMuted).text(
      `${results.length} analiza te regjistruara${abnormalCount > 0 ? `, ${abnormalCount} jashte references` : ''}.`,
      48,
      top + 17,
    );

    const tableTop = top + 42;
    const headerHeight = 28;

    // Table header row with border(TABLE_X, tableTop, TABLE_WIDTH, headerHeight).fill(PDF_COLORS.tableHeaderBg);
    doc.rect(TABLE_X, tableTop, TABLE_WIDTH, headerHeight).lineWidth(0.5).stroke(PDF_COLORS.tableHeaderBorder);

    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textSecondary);
    doc.text('Analiza', 62, tableTop + 10, { width: 142 });
    doc.text('Rezultati', 210, tableTop + 10, { width: 92 });
    doc.text('Njesia', 306, tableTop + 10, { width: 70 });
    doc.text('Referenca', 382, tableTop + 10, { width: 82 });
    doc.text('Vlerësimi', 466, tableTop + 10, { width: 62 });

    let y = tableTop + headerHeight + 14;
    if (results.length === 0) {
      doc.font(PDF_FONTS.regular).fontSize(9).fillColor(PDF_COLORS.textMuted).text('Nuk ka rezultate laboratorike te regjistruara.', 62, y);
      doc.moveTo(TABLE_X, y - 8).lineTo(TABLE_X + TABLE_WIDTH, y - 8).lineWidth(0.5).stroke(PDF_COLORS.tableBorder);
      return;
    }

    results.forEach((result, index) => {
      if (y > 710) {
        doc.moveTo(TABLE_X, y - 8).lineTo(TABLE_X + TABLE_WIDTH, y - 8).lineWidth(0.5).stroke(PDF_COLORS.tableBorder);
        doc.addPage();
        y = 64;
      }

      const pending = result.value === 'PENDING';
      const vleresim = result.vleresim;
      const abnormal = Boolean(vleresim && vleresim !== 'Normal' && !pending);
      const rowHeight = Math.max(
        doc.heightOfString(result.test_name, { width: 142 }),
        doc.heightOfString(result.reference_range || '-', { width: 82 }),
        28,
      ) + 12;

      if (abnormal) {
        doc.rect(TABLE_X, y - 8, TABLE_WIDTH, rowHeight).fill('#fef2f2');
      } else if (index % 2 === 0) {
        doc.rect(TABLE_X, y - 8, TABLE_WIDTH, rowHeight).fill(PDF_COLORS.tableRowAltBg);
      }

      // Row border
      doc.rect(TABLE_X, y - 8, TABLE_WIDTH, rowHeight).lineWidth(0.5).stroke(PDF_COLORS.tableBorder);

      doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(result.test_name, 62, y, { width: 142 });
      doc.font(PDF_FONTS.bold).fontSize(8).fillColor(abnormal ? '#dc2626' : pending ? '#94a3b8' : PDF_COLORS.textPrimary).text(result.value, 210, y, { width: 92 });
      doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textSecondary).text(result.unit || '-', 306, y, { width: 70 });
      doc.text(result.reference_range || '-', 382, y, { width: 82 });
      doc.font(PDF_FONTS.bold).fontSize(7).fillColor(abnormal ? '#dc2626' : pending ? PDF_COLORS.textMuted : PDF_COLORS.accentGreen).text(
        pending ? 'NE PRITJE' : (vleresim || 'Normal'),
        466,
        y,
        { width: 62 },
      );

      y += rowHeight;
    });

    // Final bottom border
    doc.moveTo(TABLE_X, y - 8).lineTo(TABLE_X + TABLE_WIDTH, y - 8).lineWidth(0.5).stroke(PDF_COLORS.tableBorder);

    doc.y = y + 16;
  }

  private drawNotes(doc: PDFKit.PDFDocument, notes?: string | null) {
    if (!notes) return;
    if (doc.y > 690) doc.addPage();
    doc.roundedRect(48, doc.y, 497, 64, 10).fill('#f8fafc').stroke(PDF_COLORS.cardBorder);
    doc.font(PDF_FONTS.bold).fontSize(9).fillColor(PDF_COLORS.textPrimary).text('Shenime klinike', 66, doc.y + 14);
    doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textSecondary).text(notes, 66, doc.y + 30, { width: 460 });
  }

  private drawFooter(doc: PDFKit.PDFDocument, generatedAt: Date, branding: TenantBranding) {
    const footerY = 778;
    const footerLine = branding.pdf_footer_text
      ? `${branding.pdf_footer_text} — Kartela.al, ${this.formatDateTime(generatedAt)}`
      : `Gjeneruar automatikisht nga Kartela.al me ${this.formatDateTime(generatedAt)}. Raporti eshte pjese e dosjes klinike elektronike.`;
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
    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.accentBlue).text(title, x + 18, y + 10);
  }

  private keyValue(doc: PDFKit.PDFDocument, key: string, value: string, x: number, y: number) {
    doc.font(PDF_FONTS.regular).fontSize(7).fillColor(PDF_COLORS.textMuted).text(`${key}:`, x, y, { width: 70 });
    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(value, x + 74, y, { width: 145 });
  }

  private statusColor(status: string) {
    if (status === 'COMPLETED') return PDF_COLORS.statusPaid;
    if (status === 'CANCELLED') return PDF_COLORS.statusOverdue;
    if (status === 'PROCESSING') return '#ea580c';
    if (status === 'SAMPLE_COLLECTED') return PDF_COLORS.statusDraft;
    return '#0284c7';
  }

  private joinName(first?: string | null, last?: string | null) {
    return [first, last].filter(Boolean).join(' ').trim();
  }

  private calculateAge(dob: Date): number {
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age;
  }

  private formatDate(value?: Date | string | null) {
    if (!value) return '-';
    return new Date(value).toLocaleDateString('sq-AL');
  }

  private formatDateTime(value?: Date | string | null) {
    if (!value) return null;
    return new Date(value).toLocaleString('sq-AL', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }
}
