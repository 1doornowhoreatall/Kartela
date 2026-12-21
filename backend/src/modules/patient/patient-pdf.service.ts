import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { PatientService } from './patient.service.js';
import { BrandingHelperService, TenantBranding, PDF_COLORS } from '../pdf-branding/branding-helper.service.js';
import { PdfFormatHelperService } from '../pdf-branding/pdf-format-helper.service.js';
import { PDF_FONTS, registerUnicodeFonts } from '../../common/pdf/unicode-fonts.js';

interface PatientPdfUser {
  role: string;
  patient_id?: string | null;
}

interface PatientPdfData {
  id: string;
  full_name: string;
  national_id?: string | null;
  passport_number?: string | null;
  date_of_birth?: Date | string | null;
  gender?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  insurance_provider?: string | null;
  insurance_policy_number?: string | null;
  emergency_name?: string | null;
  emergency_phone?: string | null;
  emergency_relation?: string | null;
  medical_info?: {
    allergies?: string[] | null;
    chronic_diseases?: string[] | null;
    medications?: string[] | null;
    surgeries?: string[] | null;
    vaccinations?: string[] | null;
    family_history?: string | null;
  } | null;
  vital_signs?: Array<{
    recorded_at?: Date | string | null;
    weight_kg?: number | null;
    height_cm?: number | null;
    systolic_bp?: number | null;
    diastolic_bp?: number | null;
    heart_rate?: number | null;
    body_temp_c?: number | null;
    oxygen_saturation?: number | null;
  }>;
  soap_notes?: Array<{
    id?: string;
    created_at?: Date | string | null;
    assessment?: string | null;
    plan?: string | null;
    doctor?: { first_name?: string | null; last_name?: string | null } | null;
  }>;
  prescriptions?: Array<{
    id?: string;
    created_at?: Date | string | null;
    is_cancelled?: boolean;
    doctor?: { first_name?: string | null; last_name?: string | null } | null;
    items?: Array<{ medication_name: string; dosage: string }>;
  }>;
  appointments?: Array<{
    scheduled_at?: Date | string | null;
    status?: string;
    reason?: string | null;
    doctor?: { first_name?: string | null; last_name?: string | null } | null;
  }>;
  invoices?: Array<{
    status?: string;
    grand_total?: unknown;
  }>;
}

const TABLE_X = 48;
const TABLE_W = 497;
const COL5 = [140, 90, 100, 90, 77]; // 5-column widths
const THERMAL_PAGE_WIDTH = 189;
const THERMAL_MARGIN = 8;
const THERMAL_CONTENT_WIDTH = THERMAL_PAGE_WIDTH - THERMAL_MARGIN * 2;

@Injectable()
export class PatientPdfService {
  constructor(
    private readonly patientService: PatientService,
    private readonly brandingHelper: BrandingHelperService,
    private readonly pdfFormatHelper: PdfFormatHelperService,
  ) {}

  async generateClinicalSummaryPdf(tenantId: string, patientId: string, user?: PatientPdfUser): Promise<Buffer> {
    const patient = await this.patientService.findOne(tenantId, patientId, user) as PatientPdfData;
    const branding = await this.brandingHelper.getBranding(tenantId);

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
      registerUnicodeFonts(doc);
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const generatedAt = new Date();
      const shortId = patient.id.slice(0, 8).toUpperCase();
      const medicalInfo = patient.medical_info || {};
      const vitals = patient.vital_signs || [];
      const latestVitals = vitals[0];
      const clinicName = branding.name || 'KARTELA.AL';
      const watermarkText = clinicName.toUpperCase().includes('KARTELA') ? 'KARTELA.AL' : clinicName.toUpperCase();

      this.pdfFormatHelper.setMetadata(doc, {
        title: `Permbledhje Klinike ${shortId} - ${patient.full_name}`,
        author: clinicName,
        subject: 'Permbledhje Klinike e Pacientit - EMR',
        keywords: `patient, ${shortId}, ${patient.full_name}, Kartela.al, EMR`,
      });

      this.drawHeader(doc, shortId, branding);
      this.drawIdentity(doc, patient);
      this.drawRiskStrip(doc, medicalInfo, latestVitals);
      this.drawMedicalSummary(doc, medicalInfo);
      this.drawVitalsSection(doc, vitals);
      this.drawAppointmentsTable(doc, patient.appointments || []);
      this.drawPrescriptionsTable(doc, patient.prescriptions || []);
      this.drawSoapNotesTable(doc, patient.soap_notes || []);
      this.drawFooter(doc, generatedAt, branding);

      this.pdfFormatHelper.finalizeBufferedPages(doc, watermarkText);
      doc.end();
    });
  }

  async generateClinicalSummaryThermalPdf(tenantId: string, patientId: string, user?: PatientPdfUser): Promise<Buffer> {
    const patient = await this.patientService.findOne(tenantId, patientId, user) as PatientPdfData;
    const branding = await this.brandingHelper.getBranding(tenantId);

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: [THERMAL_PAGE_WIDTH, 1200], margin: THERMAL_MARGIN, bufferPages: true });
      registerUnicodeFonts(doc);
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const generatedAt = new Date();
      const shortId = patient.id.slice(0, 8).toUpperCase();
      const medicalInfo = patient.medical_info || {};
      const latestVitals = (patient.vital_signs || [])[0];
      const latestSoap = (patient.soap_notes || [])[0];
      const clinicName = branding.name || 'KARTELA.AL';

      this.pdfFormatHelper.setMetadata(doc, {
        title: `Kartela ${shortId} 80mm - ${patient.full_name}`,
        author: clinicName,
        subject: 'Permbledhje Klinike e Pacientit - 80mm',
        keywords: `patient, ${shortId}, thermal, 80mm`,
      });

      let y = THERMAL_MARGIN;
      const divider = () => {
        doc.moveTo(THERMAL_MARGIN, y).lineTo(THERMAL_PAGE_WIDTH - THERMAL_MARGIN, y).stroke('#cbd5e1');
        y += 6;
      };
      const sectionTitle = (title: string) => {
        doc.font(PDF_FONTS.bold).fontSize(8).fillColor('#0f172a').text(title, THERMAL_MARGIN, y, {
          width: THERMAL_CONTENT_WIDTH,
          align: 'center',
        });
        y = doc.y + 4;
      };
      const line = (label: string, value: string) => {
        doc.font(PDF_FONTS.bold).fontSize(7).fillColor('#334155').text(`${label}:`, THERMAL_MARGIN, y, { width: 54 });
        doc.font(PDF_FONTS.regular).fontSize(7).fillColor('#0f172a').text(value || '-', THERMAL_MARGIN + 56, y, {
          width: THERMAL_CONTENT_WIDTH - 56,
        });
        y = Math.max(doc.y, y + 9);
      };
      const wrapBlock = (label: string, value: string) => {
        doc.font(PDF_FONTS.bold).fontSize(7).fillColor('#334155').text(label, THERMAL_MARGIN, y, {
          width: THERMAL_CONTENT_WIDTH,
        });
        y = doc.y + 2;
        doc.font(PDF_FONTS.regular).fontSize(7).fillColor('#0f172a').text(value || '-', THERMAL_MARGIN, y, {
          width: THERMAL_CONTENT_WIDTH,
        });
        y = doc.y + 5;
      };

      doc.font(PDF_FONTS.bold).fontSize(10).fillColor(branding.primary_color || '#2563eb').text(clinicName, THERMAL_MARGIN, y, {
        width: THERMAL_CONTENT_WIDTH,
        align: 'center',
      });
      y = doc.y + 2;
      doc.font(PDF_FONTS.bold).fontSize(9).fillColor('#0f172a').text('KARTELA E PACIENTIT', THERMAL_MARGIN, y, {
        width: THERMAL_CONTENT_WIDTH,
        align: 'center',
      });
      y = doc.y + 2;
      doc.font(PDF_FONTS.regular).fontSize(7).fillColor('#475569').text(`Nr. ${shortId} • ${this.formatDateTime(generatedAt)}`, THERMAL_MARGIN, y, {
        width: THERMAL_CONTENT_WIDTH,
        align: 'center',
      });
      y = doc.y + 6;
      divider();

      sectionTitle('IDENTITETI');
      line('Emri', patient.full_name);
      line('Datelindja', this.formatDate(patient.date_of_birth));
      line('Gjinia', patient.gender || '-');
      line('ID', patient.national_id || patient.passport_number || '-');
      line('Tel', patient.phone || '-');
      line('Sigurimi', patient.insurance_provider || 'FSDKSH');
      divider();

      sectionTitle('KONTAKTI');
      line('Email', patient.email || '-');
      wrapBlock('Adresa', patient.address || '-');
      line('Emergjenca', patient.emergency_name || '-');
      line('Kontakt', [patient.emergency_phone, patient.emergency_relation].filter(Boolean).join(' — ') || '-');
      divider();

      sectionTitle('PERMBLEDHJE KLINIKE');
      wrapBlock('Alergji', this.list(medicalInfo.allergies));
      wrapBlock('Semundje kronike', this.list(medicalInfo.chronic_diseases));
      wrapBlock('Medikamente', this.list(medicalInfo.medications));
      wrapBlock('Kirurgji', this.list(medicalInfo.surgeries));
      wrapBlock('Vaksinime', this.list(medicalInfo.vaccinations));
      wrapBlock('Histori familjare', medicalInfo.family_history || '-');
      divider();

      sectionTitle('SHENJAT VITALE');
      line('Data', latestVitals ? this.formatDateTime(latestVitals.recorded_at || generatedAt) : '-');
      line('TA', latestVitals ? this.bp(latestVitals) : '-');
      line('Pulsi', latestVitals?.heart_rate ? `${latestVitals.heart_rate} bpm` : '-');
      line('Temp', latestVitals?.body_temp_c ? `${latestVitals.body_temp_c} C` : '-');
      line('SpO2', latestVitals?.oxygen_saturation ? `${latestVitals.oxygen_saturation}%` : '-');
      line('Pesha/Lartesia', [latestVitals?.weight_kg ? `${latestVitals.weight_kg} kg` : null, latestVitals?.height_cm ? `${latestVitals.height_cm} cm` : null].filter(Boolean).join(' / ') || '-');
      divider();

      if (latestSoap) {
        sectionTitle('SOAP I FUNDIT');
        line('Data', this.formatDate(latestSoap.created_at));
        line('Mjeku', latestSoap.doctor ? `Dr. ${latestSoap.doctor.first_name || ''} ${latestSoap.doctor.last_name || ''}`.trim() : '-');
        wrapBlock('Vleresimi', latestSoap.assessment || '-');
        wrapBlock('Plani', latestSoap.plan || '-');
        divider();
      }

      doc.dash(3, { space: 2 });
      doc.moveTo(THERMAL_MARGIN, y).lineTo(THERMAL_PAGE_WIDTH - THERMAL_MARGIN, y).stroke('#64748b');
      doc.undash();
      y += 6;
      doc.font(PDF_FONTS.regular).fontSize(6).fillColor('#64748b').text('Format 80mm per printim dhe shperndarje si PDF.', THERMAL_MARGIN, y, {
        width: THERMAL_CONTENT_WIDTH,
        align: 'center',
      });

      doc.end();
    });
  }

  private drawHeader(doc: PDFKit.PDFDocument, shortId: string, branding: TenantBranding) {
    const primaryColor = branding.primary_color || '#2563eb';
    const headerTitle = branding.pdf_header_text || branding.name || 'KARTELA.AL';

    doc.rect(0, 0, doc.page.width, 116).fill(primaryColor);

    if (branding.logo_url) {
      try {
        (doc.image as any)(branding.logo_url, 48, 24, { fit: [90, 70] });
      } catch { /* logo unavailable */ }
    }

    doc.fillColor('#ffffff').font(PDF_FONTS.bold).fontSize(22).text(headerTitle, 48, 34);
    doc.font(PDF_FONTS.regular).fontSize(9).fillColor('#ccfbf1').text('Permbledhje klinike e pacientit per kujdes, referim dhe dokumentim', 48, 61);

    doc.font(PDF_FONTS.bold).fontSize(16).fillColor('#ffffff').text('PERMBLEDHJE KLINIKE', 302, 34, {
      width: 243,
      align: 'right',
    });
    doc.font(PDF_FONTS.regular).fontSize(9).fillColor('#ccfbf1').text(`Kartela Nr. ${shortId}`, 302, 58, {
      width: 243,
      align: 'right',
    });
    doc.fillColor(PDF_COLORS.textPrimary);
  }

  private drawIdentity(doc: PDFKit.PDFDocument, patient: PatientPdfData) {
    const y = 146;
    // Left card: personal
    this.drawCard(doc, TABLE_X, y, 240, 162, 'IDENTITETI');
    this.keyValue(doc, 'Emri', patient.full_name, 66, y + 34, 155);
    this.keyValue(doc, 'ID Kombetar', patient.national_id || '-', 66, y + 54, 155);
    this.keyValue(doc, 'Pasaporta', patient.passport_number || '-', 66, y + 74, 155);
    this.keyValue(doc, 'Datelindja', this.formatDate(patient.date_of_birth), 66, y + 94, 155);
    this.keyValue(doc, 'Gjinia', patient.gender || '-', 66, y + 114, 155);
    this.keyValue(doc, 'Telefoni', patient.phone || '-', 66, y + 134, 155);

    // Right card: contact + insurance + emergency
    this.drawCard(doc, 306, y, 239, 162, 'KONTAKTI & SIGURIMI');
    this.keyValue(doc, 'Email', patient.email || '-', 324, y + 34, 155);
    this.keyValue(doc, 'Adresa', patient.address || '-', 324, y + 54, 155);
    this.keyValue(doc, 'Sigurimi', patient.insurance_provider || 'FSDKSH', 324, y + 74, 155);
    this.keyValue(doc, 'Polica', patient.insurance_policy_number || '-', 324, y + 94, 155);
    this.keyValue(doc, 'Emergjenca', patient.emergency_name || '-', 324, y + 114, 155);
    const emergContact = [patient.emergency_phone, patient.emergency_relation].filter(Boolean).join(' — ') || '-';
    this.keyValue(doc, 'Tel Emergj.', emergContact, 324, y + 134, 155);

    doc.y = y + 190;
  }

  private drawRiskStrip(doc: PDFKit.PDFDocument, medicalInfo: NonNullable<PatientPdfData['medical_info']>, latestVitals?: NonNullable<NonNullable<PatientPdfData['vital_signs']>>[number]) {
    const allergies = medicalInfo.allergies || [];
    const chronic = medicalInfo.chronic_diseases || [];
    const highBp = latestVitals?.systolic_bp && latestVitals.systolic_bp > 140;
    const lowSpo2 = latestVitals?.oxygen_saturation && latestVitals.oxygen_saturation < 94;
    const risks = [
      allergies.length > 0 ? `${allergies.length} alergji` : 'Pa alergji',
      chronic.length > 0 ? `${chronic.length} kronike` : 'Pa kronike',
      highBp ? 'TA e larte' : 'TA normal',
      lowSpo2 ? 'SpO2 e ulet' : 'SpO2 OK',
    ];

    doc.roundedRect(TABLE_X, doc.y, TABLE_W, 42, 12).fill('#ecfeff').stroke('#bae6fd');
    doc.font(PDF_FONTS.bold).fontSize(9).fillColor('#0369a1').text('Sinjale klinike', 66, doc.y + 14);
    doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(risks.join('  |  '), 158, doc.y + 14, { width: 365 });
    doc.y += 60;
  }

  private drawMedicalSummary(doc: PDFKit.PDFDocument, medicalInfo: NonNullable<PatientPdfData['medical_info']>) {
    this.drawSection(doc, 'Permbledhje Mjekesore', [
      ['Alergji', this.list(medicalInfo.allergies)],
      ['Semundje kronike', this.list(medicalInfo.chronic_diseases)],
      ['Medikamente aktuale', this.list(medicalInfo.medications)],
      ['Kirurgji', this.list(medicalInfo.surgeries)],
      ['Vaksinime', this.list(medicalInfo.vaccinations)],
      ['Histori familjare', medicalInfo.family_history || '-'],
    ]);
  }

  private drawVitalsSection(doc: PDFKit.PDFDocument, vitals: NonNullable<PatientPdfData['vital_signs']>) {
    if (vitals.length === 0) {
      this.drawSection(doc, 'Shenjat Vitale', [['Statusi', 'Nuk ka shenja vitale te regjistruara']]);
      return;
    }

    const latest = vitals[0];
    const bmi = this.calcBmi(latest?.weight_kg, latest?.height_cm);

    // Latest vitals summary
    this.drawSection(doc, 'Shenjat Vitale te Fundit', [
      ['Data', this.formatDateTime(latest.recorded_at || new Date())],
      ['Tensioni', this.bp(latest)],
      ['Pulsi', latest.heart_rate ? `${latest.heart_rate} bpm` : '-'],
      ['Temperatura', latest.body_temp_c ? `${latest.body_temp_c} C` : '-'],
      ['SpO2', latest.oxygen_saturation ? `${latest.oxygen_saturation}%` : '-'],
      ['Pesha / Lartesia', [latest.weight_kg ? `${latest.weight_kg} kg` : null, latest.height_cm ? `${latest.height_cm} cm` : null].filter(Boolean).join(' / ') || '-'],
      ['BMI', bmi ? `${bmi.value} (${bmi.label})` : '-'],
    ]);

    // Vitals history table (up to 5)
    if (vitals.length > 0) {
      this.drawTable(doc, 'Historiku i Shenjave Vitale',
        ['Data', 'TA', 'Pulsi', 'Temp', 'SpO2'],
        vitals.slice(0, 5).map((v) => [
          this.formatDate(v.recorded_at),
          this.bp(v),
          v.heart_rate ? String(v.heart_rate) : '-',
          v.body_temp_c ? `${v.body_temp_c}C` : '-',
          v.oxygen_saturation ? `${v.oxygen_saturation}%` : '-',
        ]),
      );
    }
  }

  private drawAppointmentsTable(doc: PDFKit.PDFDocument, appointments: NonNullable<PatientPdfData['appointments']>) {
    if (appointments.length === 0) return;
    this.drawTable(doc, 'Historiku i Takimeve (5 te fundit)',
      ['Data', 'Mjeku', 'Arsyeja', 'Statusi'],
      appointments.slice(0, 5).map((a) => [
        this.formatDate(a.scheduled_at),
        a.doctor ? `Dr. ${a.doctor.first_name || ''} ${a.doctor.last_name || ''}` : '-',
        (a.reason || '-').slice(0, 30),
        (a.status || '-').replace(/_/g, ' '),
      ]),
    );
  }

  private drawPrescriptionsTable(doc: PDFKit.PDFDocument, prescriptions: NonNullable<PatientPdfData['prescriptions']>) {
    if (prescriptions.length === 0) return;
    this.drawTable(doc, 'Recetat e Fundit (5)',
      ['Data', 'Medikamentet', 'Mjeku', 'Statusi'],
      prescriptions.slice(0, 5).map((p) => [
        this.formatDate(p.created_at),
        p.items && p.items.length > 0 ? p.items.map((i) => i.medication_name).join(', ').slice(0, 40) : '-',
        p.doctor ? `Dr. ${p.doctor.first_name || ''} ${p.doctor.last_name || ''}` : '-',
        p.is_cancelled ? 'Anuluar' : 'Aktiv',
      ]),
    );
  }

  private drawSoapNotesTable(doc: PDFKit.PDFDocument, notes: NonNullable<PatientPdfData['soap_notes']>) {
    if (notes.length === 0) return;
    this.drawTable(doc, 'Shenimet Klinike SOAP (3 te fundit)',
      ['Data', 'Mjeku', 'Vleresimi'],
      notes.slice(0, 3).map((n) => [
        this.formatDate(n.created_at),
        n.doctor ? `Dr. ${n.doctor.first_name || ''} ${n.doctor.last_name || ''}` : '-',
        (n.assessment || '-').slice(0, 60),
      ]),
    );
  }

  // ─── Shared drawing helpers ──────────────────────────────────────────────

  private drawTable(doc: PDFKit.PDFDocument, title: string, headers: string[], rows: string[][]) {
    if (doc.y > 680) doc.addPage();

    doc.font(PDF_FONTS.bold).fontSize(10).fillColor(PDF_COLORS.textPrimary).text(title, TABLE_X, doc.y);
    doc.y += 18;

    const tableTop = doc.y;
    const colWidths = TABLE_W / headers.length;

    // Header row
    doc.rect(TABLE_X, tableTop, TABLE_W, 24).fill(PDF_COLORS.tableHeaderBg);
    doc.rect(TABLE_X, tableTop, TABLE_W, 24).lineWidth(0.5).stroke(PDF_COLORS.tableHeaderBorder);
    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textSecondary);
    headers.forEach((h, i) => {
      doc.text(h, TABLE_X + 6 + colWidths * i, tableTop + 8, { width: colWidths - 12 });
    });
    doc.fillColor(PDF_COLORS.textPrimary);

    // Data rows
    let y = tableTop + 24;
    rows.forEach((row, ri) => {
      if (y > 740) { doc.addPage(); y = 64; }
      const rowH = 22;
      if (ri % 2 === 0) {
        doc.rect(TABLE_X, y, TABLE_W, rowH).fill(PDF_COLORS.tableRowAltBg);
      }
      doc.rect(TABLE_X, y, TABLE_W, rowH).lineWidth(0.5).stroke(PDF_COLORS.tableBorder);
      doc.font(PDF_FONTS.regular).fontSize(8).fillColor(PDF_COLORS.textSecondary);
      row.forEach((cell, i) => {
        doc.text(cell, TABLE_X + 6 + colWidths * i, y + 7, { width: colWidths - 12 });
      });
      doc.fillColor(PDF_COLORS.textPrimary);
      y += rowH;
    });

    doc.y = y + 16;
  }

  private drawSection(doc: PDFKit.PDFDocument, title: string, rows: Array<[string, string]>) {
    if (doc.y > 680) doc.addPage();
    const startY = doc.y;
    const rowHeight = 20;
    const height = rows.length * rowHeight + 42;
    doc.roundedRect(TABLE_X, startY, TABLE_W, height, 10).fill(PDF_COLORS.cardBg).stroke(PDF_COLORS.cardBorder);
    doc.font(PDF_FONTS.bold).fontSize(10).fillColor(PDF_COLORS.accentTeal).text(title, 66, startY + 14);

    let y = startY + 38;
    rows.forEach(([key, value]) => {
      doc.font(PDF_FONTS.regular).fontSize(7).fillColor(PDF_COLORS.textMuted).text(`${key}:`, 66, y, { width: 108 });
      doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(value, 178, y, { width: 345 });
      y += rowHeight;
    });

    doc.y = startY + height + 12;
  }

  private drawFooter(doc: PDFKit.PDFDocument, generatedAt: Date, branding: TenantBranding) {
    const footerY = 778;
    const footerLine = branding.pdf_footer_text
      ? `${branding.pdf_footer_text} — Kartela.al, ${this.formatDateTime(generatedAt)}`
      : `Gjeneruar automatikisht nga Kartela.al me ${this.formatDateTime(generatedAt)}. Perdoreni si permbledhje klinike, jo si zevendesim te dosjes se plote.`;
    doc.moveTo(48, footerY).lineTo(545, footerY).stroke(PDF_COLORS.cardBorder);
    doc.font(PDF_FONTS.regular).fontSize(7).fillColor(PDF_COLORS.textFaint).text(
      footerLine, 48, footerY + 10, { width: 497, align: 'center' },
    );

    if (branding.clinic_stamp_url) {
      try {
        (doc.image as any)(branding.clinic_stamp_url, 48, footerY - 80, { fit: [120, 80] });
      } catch { /* stamp unavailable */ }
    }
  }

  private drawCard(doc: PDFKit.PDFDocument, x: number, y: number, width: number, height: number, title: string) {
    doc.roundedRect(x, y, width, height, 12).fill(PDF_COLORS.cardBg).stroke(PDF_COLORS.cardBorder);
    doc.roundedRect(x, y, width, 26, 12).fill(PDF_COLORS.cardHeaderBg);
    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.accentTeal).text(title, x + 18, y + 10);
  }

  private keyValue(doc: PDFKit.PDFDocument, key: string, value: string, x: number, y: number, width: number) {
    doc.font(PDF_FONTS.regular).fontSize(7).fillColor(PDF_COLORS.textMuted).text(`${key}:`, x, y, { width: 74 });
    doc.font(PDF_FONTS.bold).fontSize(8).fillColor(PDF_COLORS.textPrimary).text(value, x + 78, y, { width });
  }

  private calcBmi(weight?: number | null, height?: number | null): { value: number; label: string } | null {
    if (!weight || !height) return null;
    const bmi = weight / Math.pow(height / 100, 2);
    const label = bmi < 18.5 ? 'nen peshe' : bmi < 25 ? 'normal' : bmi < 30 ? 'mbipeshe' : 'obezitet';
    return { value: Number(bmi.toFixed(1)), label };
  }

  private list(value?: string[] | null) {
    return value && value.length > 0 ? value.join(', ') : '-';
  }

  private bp(vitals: any): string {
    return vitals?.systolic_bp && vitals?.diastolic_bp ? `${vitals.systolic_bp}/${vitals.diastolic_bp}` : '-';
  }

  private formatDate(value?: Date | string | null): string {
    if (!value) return '-';
    return new Date(value).toLocaleDateString('sq-AL');
  }

  private formatDateTime(value: Date | string): string {
    return new Date(value).toLocaleString('sq-AL', { dateStyle: 'medium', timeStyle: 'short' });
  }
}
