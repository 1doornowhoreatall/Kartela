import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { EmrService } from './emr.service.js';
import { BrandingHelperService, TenantBranding, PDF_COLORS } from '../pdf-branding/branding-helper.service.js';
import { PdfFormatHelperService } from '../pdf-branding/pdf-format-helper.service.js';
import { PDF_FONTS, registerUnicodeFonts } from '../../common/pdf/unicode-fonts.js';

interface SoapPdfUser {
  role: string;
  patient_id?: string | null;
}

interface SoapPdfNote {
  id: string;
  subjective?: string | null;
  objective?: string | null;
  assessment?: string | null;
  plan?: string | null;
  follow_up_date?: Date | string | null;
  created_at?: Date | string;
  patient?: {
    id?: string;
    full_name?: string;
    national_id?: string | null;
    date_of_birth?: Date | string | null;
    gender?: string | null;
  } | null;
  doctor?: {
    first_name?: string | null;
    last_name?: string | null;
  } | null;
  diagnoses?: Array<{
    icd10_code?: string | null;
    description?: string | null;
    severity?: string | null;
    status?: string | null;
  }>;
}

@Injectable()
export class EmrPdfService {
  constructor(
    private readonly emrService: EmrService,
    private readonly brandingHelper: BrandingHelperService,
    private readonly pdfFormatHelper: PdfFormatHelperService,
  ) {}

  async generateSoapPdf(tenantId: string, soapId: string, user?: SoapPdfUser): Promise<Buffer> {
    const note = await this.emrService.findSoapNote(tenantId, soapId, user) as SoapPdfNote;
    const branding = await this.brandingHelper.getBranding(tenantId);

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
      registerUnicodeFonts(doc);
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const generatedAt = new Date();
      const visitDate = note.created_at ? new Date(note.created_at) : generatedAt;
      const doctorName = this.joinName(note.doctor?.first_name, note.doctor?.last_name) || 'Mjeku';
      const patientName = note.patient?.full_name || 'Pacienti';
      const shortId = note.id.slice(0, 8).toUpperCase();
      const clinicName = branding.name || 'KARTELA.AL';
      const watermarkText = clinicName.toUpperCase().includes('KARTELA') ? 'KARTELA.AL' : clinicName.toUpperCase();

      // Set PDF document metadata
      this.pdfFormatHelper.setMetadata(doc, {
        title: `SOAP ${shortId} - ${patientName}`,
        author: clinicName,
        subject: 'Shenim Klinik SOAP - EMR',
        keywords: `SOAP, ${shortId}, ${patientName}, Kartela.al, EMR`,
      });

      this.drawHeader(doc, shortId, branding);
      this.drawVisitContext(doc, {
        patientName,
        patientNationalId: note.patient?.national_id,
        patientBirthDate: note.patient?.date_of_birth,
        patientGender: note.patient?.gender,
        doctorName,
        visitDate,
        followUpDate: note.follow_up_date,
      });
      this.drawSoapSection(doc, 'S - Subjective / Ankesat', note.subjective);
      this.drawSoapSection(doc, 'O - Objective / Ekzaminimi', note.objective);
      this.drawSoapSection(doc, 'A - Assessment / Vleresimi', note.assessment);
      this.drawDiagnoses(doc, note.diagnoses || []);
      this.drawSoapSection(doc, 'P - Plan / Trajtimi', note.plan);
      this.drawFooter(doc, generatedAt, branding);

      // Apply page numbers and watermark to all buffered pages
      this.pdfFormatHelper.finalizeBufferedPages(doc, watermarkText);

      doc.end();
    });
  }

  private drawHeader(doc: PDFKit.PDFDocument, shortId: string, branding: TenantBranding) {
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
    doc.font(PDF_FONTS.regular).fontSize(9).fillColor('#e0e7ff').text('Dokumentim klinik SOAP per dosjen elektronike te pacientit', 48, 61);

    doc.font(PDF_FONTS.bold).fontSize(16).fillColor('#ffffff').text('SHENIM KLINIK SOAP', 315, 34, {
      width: 230,
      align: 'right',
    });
    doc.font(PDF_FONTS.regular).fontSize(9).fillColor('#e0e7ff').text(`Nr. ${shortId}`, 315, 58, {
      width: 230,
      align: 'right',
    });
    doc.fillColor(PDF_COLORS.textPrimary);
  }

  private drawVisitContext(
    doc: PDFKit.PDFDocument,
    details: {
      patientName: string;
      patientNationalId?: string | null;
      patientBirthDate?: Date | string | null;
      patientGender?: string | null;
      doctorName: string;
      visitDate: Date;
      followUpDate?: Date | string | null;
    },
  ) {
    const y = 146;
    this.drawCard(doc, 48, y, 240, 128, 'PACIENTI');
    this.keyValue(doc, 'Emri', details.patientName, 66, y + 34);
    this.keyValue(doc, 'ID Kombetar', details.patientNationalId || '-', 66, y + 54);
    this.keyValue(doc, 'Datelindja', this.formatDate(details.patientBirthDate), 66, y + 74);
    this.keyValue(doc, 'Gjinia', details.patientGender || '-', 66, y + 94);

    this.drawCard(doc, 306, y, 239, 128, 'VIZITA');
    this.keyValue(doc, 'Mjeku', details.doctorName, 324, y + 34);
    this.keyValue(doc, 'Data', this.formatDateTime(details.visitDate), 324, y + 54);
    this.keyValue(doc, 'Kontrolli', this.formatDate(details.followUpDate), 324, y + 74);
    this.keyValue(doc, 'Dokumenti', 'SOAP note', 324, y + 94);

    doc.y = y + 160;
  }

  private drawSoapSection(doc: PDFKit.PDFDocument, title: string, content?: string | null) {
    if (doc.y > 690) doc.addPage();
    const startY = doc.y;
    const text = content?.trim() || '-';
    const height = Math.max(64, doc.heightOfString(text, { width: 455 }) + 42);

    doc.roundedRect(48, startY, 497, height, 10).fill(PDF_COLORS.cardBg).stroke(PDF_COLORS.cardBorder);
    doc.font(PDF_FONTS.bold).fontSize(10).fillColor(PDF_COLORS.accentIndigo).text(title, 66, startY + 14);
    doc.font(PDF_FONTS.regular).fontSize(9).fillColor(PDF_COLORS.textSecondary).text(text, 66, startY + 34, { width: 455, lineGap: 2 });
    doc.y = startY + height + 12;
  }

  private drawDiagnoses(doc: PDFKit.PDFDocument, diagnoses: NonNullable<SoapPdfNote['diagnoses']>) {
    if (diagnoses.length === 0) return;
    if (doc.y > 680) doc.addPage();

    const startY = doc.y;
    const height = Math.max(58, diagnoses.length * 22 + 38);
    doc.roundedRect(48, startY, 497, height, 10).fill('#f8fafc').stroke(PDF_COLORS.cardBorder);
    doc.font(PDF_FONTS.bold).fontSize(10).fillColor(PDF_COLORS.textPrimary).text('Diagnozat ICD-10', 66, startY + 14);

    let y = startY + 36;
    diagnoses.forEach((diagnosis) => {
      const code = diagnosis.icd10_code || '-';
      const description = diagnosis.description || '-';
      doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.accentIndigo).text(code, 66, y, { width: 50 });
      doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textSecondary).text(description, 122, y, { width: 330 });
      doc.font(PDF_FONTS.regular).fontSize(7).fillColor(PDF_COLORS.textMuted).text(diagnosis.severity || diagnosis.status || '', 460, y, { width: 70 });
      y += 20;
    });

    doc.y = startY + height + 12;
  }

  private drawFooter(doc: PDFKit.PDFDocument, generatedAt: Date, branding: TenantBranding) {
    const footerY = 778;
    const footerLine = branding.pdf_footer_text
      ? `${branding.pdf_footer_text} — Kartela.al, ${this.formatDateTime(generatedAt)}`
      : `Gjeneruar automatikisht nga Kartela.al me ${this.formatDateTime(generatedAt)}. Ky dokument eshte pjese e dosjes klinike elektronike.`;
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
    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.accentIndigo).text(title, x + 18, y + 10);
  }

  private keyValue(doc: PDFKit.PDFDocument, key: string, value: string, x: number, y: number) {
    doc.font(PDF_FONTS.regular).fontSize(7).fillColor(PDF_COLORS.textMuted).text(`${key}:`, x, y, { width: 70 });
    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(value, x + 74, y, { width: 145 });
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
