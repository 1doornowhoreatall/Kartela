import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { PrescriptionService } from './prescription.service.js';
import { BrandingHelperService, TenantBranding, PDF_COLORS } from '../pdf-branding/branding-helper.service.js';
import { PdfFormatHelperService } from '../pdf-branding/pdf-format-helper.service.js';
import { PDF_FONTS, registerUnicodeFonts } from '../../common/pdf/unicode-fonts.js';

interface PrescriptionPdfUser {
  role: string;
  patient_id?: string | null;
}

interface PrescriptionPdfData {
  id: string;
  created_at?: Date | string;
  signed_at?: Date | string | null;
  is_cancelled?: boolean;
  digital_signature?: string | null;
  patient?: {
    full_name?: string;
    national_id?: string | null;
    date_of_birth?: Date | string | null;
    gender?: string | null;
    phone?: string | null;
  } | null;
  doctor?: {
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
  } | null;
  items?: Array<{
    medication_name: string;
    active_ingredient?: string | null;
    dosage: string;
    frequency: string;
    duration_days: number;
    instructions?: string | null;
  }>;
}

const TABLE_WIDTH = 497;
const TABLE_X = 48;

@Injectable()
export class PrescriptionPdfService {
  constructor(
    private readonly prescriptionService: PrescriptionService,
    private readonly brandingHelper: BrandingHelperService,
    private readonly pdfFormatHelper: PdfFormatHelperService,
  ) {}

  async generatePrescriptionPdf(tenantId: string, prescriptionId: string, user?: PrescriptionPdfUser): Promise<Buffer> {
    const prescription = await this.prescriptionService.findOnePrescription(
      tenantId,
      prescriptionId,
      user,
    ) as PrescriptionPdfData;

    const branding = await this.brandingHelper.getBranding(tenantId);

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
      registerUnicodeFonts(doc);
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const generatedAt = new Date();
      const signedAt = prescription.signed_at ? new Date(prescription.signed_at) : generatedAt;
      const issuedAt = prescription.created_at ? new Date(prescription.created_at) : signedAt;
      const doctorName = this.joinName(prescription.doctor?.first_name, prescription.doctor?.last_name) || 'Mjeku';
      const patientName = prescription.patient?.full_name || 'Pacienti';
      const shortId = prescription.id.slice(0, 8).toUpperCase();
      const clinicName = branding.name || 'KARTELA.AL';
      const watermarkText = clinicName.toUpperCase().includes('KARTELA') ? 'KARTELA.AL' : clinicName.toUpperCase();

      // Set PDF document metadata
      this.pdfFormatHelper.setMetadata(doc, {
        title: `Recete ${shortId} - ${patientName}`,
        author: clinicName,
        subject: 'Recete Mjekesore - EMR',
        keywords: `prescription, ${shortId}, ${patientName}, Kartela.al, EMR`,
      });

      this.drawHeader(doc, shortId, prescription.is_cancelled === true, branding);
      this.drawPatientAndDoctorBlock(doc, {
        patientName,
        patientNationalId: prescription.patient?.national_id,
        patientBirthDate: prescription.patient?.date_of_birth,
        patientGender: prescription.patient?.gender,
        patientPhone: prescription.patient?.phone,
        doctorName,
        doctorEmail: prescription.doctor?.email,
        issuedAt,
        signedAt,
      });
      this.drawMedicationTable(doc, prescription.items || []);
      this.drawSignatureBlock(doc, doctorName, prescription.digital_signature, signedAt);
      this.drawFooter(doc, generatedAt, branding);

      // Apply page numbers and watermark to all buffered pages
      this.pdfFormatHelper.finalizeBufferedPages(doc, watermarkText);

      doc.end();
    });
  }

  private drawHeader(doc: PDFKit.PDFDocument, shortId: string, isCancelled: boolean, branding: TenantBranding) {
    const primaryColor = branding.primary_color || '#2563eb';
    const headerTitle = branding.pdf_header_text || branding.name || 'KARTELA.AL';

    doc.rect(0, 0, doc.page.width, 116).fill(primaryColor);

    // Try to show logo
    if (branding.logo_url) {
      try {
        (doc.image as any)(branding.logo_url, 48, 24, { fit: [90, 70] });
      } catch {
        // logo unavailable — fall through to text
      }
    }

    doc.fillColor('#ffffff').font(PDF_FONTS.bold).fontSize(22).text(headerTitle, 48, 34);
    doc.font(PDF_FONTS.regular).fontSize(9).fillColor('#ccfbf1').text('Platforme profesionale EMR per klinika dhe mjeke', 48, 61);

    doc.font(PDF_FONTS.bold).fontSize(16).fillColor('#ffffff').text('RECETE MJEKESORE', 330, 34, {
      width: 215,
      align: 'right',
    });
    doc.font(PDF_FONTS.regular).fontSize(9).fillColor('#ccfbf1').text(`Nr. ${shortId}`, 330, 58, {
      width: 215,
      align: 'right',
    });

    if (isCancelled) {
      doc.roundedRect(392, 78, 153, 22, 11).fill('#dc2626');
      doc.font(PDF_FONTS.bold).fontSize(9).fillColor('#ffffff').text('E ANULUAR / CANCELLED', 405, 85);
    }

    doc.fillColor(PDF_COLORS.textPrimary);
  }

  private drawPatientAndDoctorBlock(
    doc: PDFKit.PDFDocument,
    details: {
      patientName: string;
      patientNationalId?: string | null;
      patientBirthDate?: Date | string | null;
      patientGender?: string | null;
      patientPhone?: string | null;
      doctorName: string;
      doctorEmail?: string | null;
      issuedAt: Date;
      signedAt: Date;
    },
  ) {
    const y = 146;
    this.drawCard(doc, 48, y, 240, 132, 'PACIENTI');
    this.keyValue(doc, 'Emri', details.patientName, 66, y + 34);
    this.keyValue(doc, 'ID Kombetar', details.patientNationalId || '-', 66, y + 53);
    this.keyValue(doc, 'Datelindja', this.formatDate(details.patientBirthDate), 66, y + 72);
    this.keyValue(doc, 'Gjinia', details.patientGender || '-', 66, y + 91);
    this.keyValue(doc, 'Telefoni', details.patientPhone || '-', 66, y + 110);

    this.drawCard(doc, 306, y, 239, 132, 'MJEKU / DOKUMENTI');
    this.keyValue(doc, 'Mjeku', details.doctorName, 324, y + 34);
    this.keyValue(doc, 'Email', details.doctorEmail || '-', 324, y + 53);
    this.keyValue(doc, 'Data', this.formatDate(details.issuedAt), 324, y + 72);
    this.keyValue(doc, 'Nenshkruar', this.formatDateTime(details.signedAt), 324, y + 91);
    this.keyValue(doc, 'Lloji', 'Recete mjekesore digjitale', 324, y + 110);
  }

  private drawMedicationTable(doc: PDFKit.PDFDocument, items: PrescriptionPdfData['items']) {
    const top = 312;
    doc.font(PDF_FONTS.bold).fontSize(12).fillColor(PDF_COLORS.textPrimary).text('Medikamentet', 48, top);
    doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textMuted).text('Lista e barnave, doza, frekuenca dhe udhezimet per pacientin.', 48, top + 17);

    const tableTop = top + 42;
    const headerHeight = 28;

    // Table header row with border
    doc.rect(TABLE_X, tableTop, TABLE_WIDTH, headerHeight).fill(PDF_COLORS.tableHeaderBg);
    doc.rect(TABLE_X, tableTop, TABLE_WIDTH, headerHeight).lineWidth(0.5).stroke(PDF_COLORS.tableHeaderBorder);

    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textSecondary);
    doc.text('Medikamenti', 62, tableTop + 10, { width: 130 });
    doc.text('Doza', 196, tableTop + 10, { width: 70 });
    doc.text('Frekuenca', 274, tableTop + 10, { width: 75 });
    doc.text('Dite', 358, tableTop + 10, { width: 35, align: 'right' });
    doc.text('Udhezime', 408, tableTop + 10, { width: 120 });

    let y = tableTop + headerHeight + 14;
    const rows = items && items.length > 0 ? items : [];

    if (rows.length === 0) {
      doc.font(PDF_FONTS.regular).fontSize(9).fillColor(PDF_COLORS.textMuted).text('Nuk ka medikamente te regjistruara.', 62, y);
      doc.moveTo(TABLE_X, y - 8).lineTo(TABLE_X + TABLE_WIDTH, y - 8).lineWidth(0.5).stroke(PDF_COLORS.tableBorder);
      return;
    }

    rows.forEach((item, index) => {
      if (y > 690) {
        doc.moveTo(TABLE_X, y - 8).lineTo(TABLE_X + TABLE_WIDTH, y - 8).lineWidth(0.5).stroke(PDF_COLORS.tableBorder);
        doc.addPage();
        y = 64;
      }

      const rowHeight = Math.max(
        doc.heightOfString(this.medicationName(item), { width: 130 }),
        doc.heightOfString(item.instructions || '-', { width: 120 }),
        32,
      ) + 12;

      if (index % 2 === 0) {
        doc.rect(TABLE_X, y - 8, TABLE_WIDTH, rowHeight).fill(PDF_COLORS.tableRowAltBg);
      }

      // Row border
      doc.rect(TABLE_X, y - 8, TABLE_WIDTH, rowHeight).lineWidth(0.5).stroke(PDF_COLORS.tableBorder);

      doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(this.medicationName(item), 62, y, { width: 130 });
      doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textSecondary);
      doc.text(item.dosage, 196, y, { width: 70 });
      doc.text(item.frequency, 274, y, { width: 75 });
      doc.text(String(item.duration_days), 358, y, { width: 35, align: 'right' });
      doc.text(item.instructions || '-', 408, y, { width: 120 });

      y += rowHeight;
    });

    // Final bottom border
    doc.moveTo(TABLE_X, y - 8).lineTo(TABLE_X + TABLE_WIDTH, y - 8).lineWidth(0.5).stroke(PDF_COLORS.tableBorder);

    doc.y = y + 18;
  }

  private drawSignatureBlock(doc: PDFKit.PDFDocument, doctorName: string, signature?: string | null, signedAt?: Date) {
    const y = Math.max(doc.y + 18, 650);
    if (y > 705) {
      doc.addPage();
    }

    const blockY = doc.y > 650 ? doc.y : 650;
    doc.moveTo(48, blockY).lineTo(545, blockY).stroke('#cbd5e1');
    doc.font(PDF_FONTS.bold).fontSize(10).fillColor(PDF_COLORS.textPrimary).text('Nenshkrimi digjital', 48, blockY + 18);
    doc.font(PDF_FONTS.regular).fontSize(8).fillColor('#475569').text(
      'Ky dokument eshte gjeneruar nga Kartela.al dhe permban gjurme digjitale per verifikim klinik.',
      48,
      blockY + 35,
      { width: 310 },
    );

    doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textMuted).text('Mjeku:', 390, blockY + 18);
    doc.font(PDF_FONTS.bold).fontSize(9).fillColor(PDF_COLORS.textPrimary).text(doctorName, 390, blockY + 32, { width: 155 });
    doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textMuted).text(`Data: ${this.formatDateTime(signedAt || new Date())}`, 390, blockY + 49, { width: 155 });

    const signatureText = signature ? `${signature.slice(0, 24)}...${signature.slice(-8)}` : '-';
    doc.font(PDF_FONTS.regular).fontSize(7).fillColor(PDF_COLORS.textMuted).text(`Hash: ${signatureText}`, 48, blockY + 67, { width: 497 });
  }

  private drawFooter(doc: PDFKit.PDFDocument, generatedAt: Date, branding: TenantBranding) {
    const footerY = 778;
    const footerLine = branding.pdf_footer_text
      ? `${branding.pdf_footer_text} — Kartela.al, ${this.formatDateTime(generatedAt)}`
      : `Gjeneruar automatikisht nga Kartela.al me ${this.formatDateTime(generatedAt)}. Per perdorim klinik nga personeli i autorizuar.`;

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
    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.accentTeal).text(title, x + 18, y + 10);
  }

  private keyValue(doc: PDFKit.PDFDocument, key: string, value: string, x: number, y: number) {
    doc.font(PDF_FONTS.regular).fontSize(7).fillColor(PDF_COLORS.textMuted).text(`${key}:`, x, y, { width: 70 });
    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(value, x + 74, y, { width: 145 });
  }

  private medicationName(item: NonNullable<PrescriptionPdfData['items']>[number]) {
    return item.active_ingredient ? `${item.medication_name} (${item.active_ingredient})` : item.medication_name;
  }

  private joinName(first?: string | null, last?: string | null) {
    return [first, last].filter(Boolean).join(' ').trim();
  }

  private formatDate(value?: Date | string | null) {
    if (!value) return '-';
    return new Date(value).toLocaleDateString('sq-AL');
  }

  private formatDateTime(value: Date | string) {
    return new Date(value).toLocaleString('sq-AL', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }
}
