import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CreateSoapDto } from './dto/create-soap.dto.js';
import { UpdateSoapDto } from './dto/update-soap.dto.js';
import { AmendSoapDto } from './dto/amend-soap.dto.js';

export interface Icd10Item {
  code: string;
  description: string;
}

const ICD10_CACHE: Icd10Item[] = [
  { code: 'I10', description: 'Essential (primary) hypertension' },
  { code: 'R51', description: 'Headache' },
  { code: 'E11', description: 'Type 2 diabetes mellitus' },
  { code: 'J06', description: 'Acute upper respiratory infections of multiple and unspecified sites' },
  { code: 'M54', description: 'Dorsalgia / Back pain' },
  { code: 'K21', description: 'Gastro-esophageal reflux disease' },
  { code: 'F41', description: 'Other anxiety disorders' },
  { code: 'G43', description: 'Migraine' },
];

@Injectable()
export class EmrService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async createSoap(
    tenantId: string,
    doctorId: string,
    dto: CreateSoapDto & { diagnoses?: { icd10_code: string; description: string; severity?: string }[] },
  ) {
    await this.ensurePatientBelongsToTenant(tenantId, dto.patient_id);

    const aiSuggestions = this.generateSuggestions(dto.subjective + ' ' + dto.assessment);

    let appointmentId = dto.appointment_id;
    if (appointmentId) {
      await this.ensureAppointmentBelongsToPatient(tenantId, appointmentId, dto.patient_id);
    }
    if (!appointmentId) {
      const appt = await this.prisma.client.appointment.create({
        data: {
          tenant_id: tenantId,
          patient_id: dto.patient_id,
          doctor_id: doctorId,
          scheduled_at: new Date(),
          status: 'COMPLETED',
          reason: 'Direct Clinical Consultation',
        },
      });
      appointmentId = appt.id;
    }

    // Clinical template linkage (optional): validate the template reference and
    // normalize the version snapshot before writing the note.
    const templateLinkage = await this.resolveTemplateLinkage(tenantId, dto);

    // Save SOAP note in DB
    const note = await this.prisma.client.sOAPNote.create({
      data: {
        tenant_id: tenantId,
        patient_id: dto.patient_id,
        appointment_id: appointmentId,
        doctor_id: doctorId,
        subjective: dto.subjective,
        objective: dto.objective,
        assessment: dto.assessment,
        plan: dto.plan,
        follow_up_date: dto.follow_up_date ? new Date(dto.follow_up_date) : null,
        template_id: templateLinkage.template_id,
        template_version: templateLinkage.template_version,
        template_data: templateLinkage.template_data as any,
        diagnoses: {
          create: (dto.diagnoses || aiSuggestions.icd10.slice(0, 1).map(item => ({
            tenant_id: tenantId,
            icd10_code: item.code,
            description: item.description,
            status: 'ACTIVE',
          }))) as any,
        },
      },
      include: {
        diagnoses: true,
      },
    });

    return {
      ...note,
      ai_suggestions: aiSuggestions,
    };
  }

  async findPatientSoapNotes(tenantId: string, patientId: string, user?: any) {
    // PATIENT role can only access their own SOAP notes
    if (user?.role === 'PATIENT' && user?.patient_id && user.patient_id !== patientId) {
      throw new NotFoundException('The requested record was not found');
    }
    return this.prisma.client.sOAPNote.findMany({
      where: { tenant_id: tenantId, patient_id: patientId },
      include: {
        diagnoses: true,
        doctor: {
          select: { first_name: true, last_name: true },
        },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async findSoapNote(tenantId: string, id: string, user?: any) {
    const note = await this.prisma.client.sOAPNote.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        diagnoses: true,
        doctor: {
          select: { first_name: true, last_name: true },
        },
        patient: {
          select: { id: true, full_name: true, date_of_birth: true, gender: true },
        },
      },
    });

    if (!note) {
      throw new NotFoundException(`SOAP Note with ID ${id} not found`);
    }

    // PATIENT role can only access their own SOAP notes
    if (user?.role === 'PATIENT' && user?.patient_id && user.patient_id !== note.patient.id) {
      throw new NotFoundException(`SOAP Note with ID ${id} not found`);
    }

    return note;
  }

  generateSuggestions(text: string) {
    const normalized = text.toLowerCase();
    const suggestedIcd: Icd10Item[] = [];
    const suggestedPrescriptions: any[] = [];

    if (normalized.includes('tension') || normalized.includes('hypertension') || normalized.includes('hipertension')) {
      suggestedIcd.push(ICD10_CACHE[0]); // I10
      suggestedPrescriptions.push({
        medication: 'Lisinopril 10mg',
        dosage: '1 tabletë',
        frequency: 'Në mëngjes',
        instructions: 'Pa ushqim, kontrolloni presionin e gjakut rregullisht',
      });
    }

    if (normalized.includes('headache') || normalized.includes('dhimbje koke') || normalized.includes('cephalea')) {
      suggestedIcd.push(ICD10_CACHE[1]); // R51
      suggestedPrescriptions.push({
        medication: 'Paracetamol 500mg',
        dosage: '1 tabletë',
        frequency: 'Sipas nevojës, max 3x në ditë',
        instructions: 'Pas ushqimit, jo më shumë se 3 g në ditë',
      });
    }

    if (normalized.includes('diabet') || normalized.includes('insulin') || normalized.includes('sugar')) {
      suggestedIcd.push(ICD10_CACHE[2]); // E11
      suggestedPrescriptions.push({
        medication: 'Metformin 850mg',
        dosage: '1 tabletë',
        frequency: '2 herë në ditë',
        instructions: 'Gjatë ose pas ngrënies',
      });
    }

    if (normalized.includes('kollë') || normalized.includes('frikë') || normalized.includes('fyt') || normalized.includes('cough') || normalized.includes('cold') || normalized.includes('grip')) {
      suggestedIcd.push(ICD10_CACHE[3]); // J06
      suggestedPrescriptions.push({
        medication: 'Ibuprofen 400mg',
        dosage: '1 tabletë',
        frequency: 'Çdo 8 orë',
        instructions: 'Pas buke sipas nevojës',
      });
    }

    if (normalized.includes('shpinë') || normalized.includes('dhimbje shpine') || normalized.includes('back pain')) {
      suggestedIcd.push(ICD10_CACHE[4]); // M54
    }

    // Default suggestions if nothing matched
    if (suggestedIcd.length === 0) {
      suggestedIcd.push(ICD10_CACHE[1]); // R51 Headache
      suggestedPrescriptions.push({
        medication: 'Paracetamol 500mg',
        dosage: '1 tabletë',
        frequency: 'Sipas nevojës',
        instructions: 'Pas buke',
      });
    }

    return {
      icd10: suggestedIcd,
      prescriptions: suggestedPrescriptions,
    };
  }

  async updateSoap(tenantId: string, id: string, dto: UpdateSoapDto) {
    const note = await this.findSoapNote(tenantId, id);

    // SIGNED notes are immutable: corrections must go through the amendment
    // flow (POST /emr/soap/:id/amendments) so clinical history is preserved.
    if (note.status === 'SIGNED') {
      throw new ConflictException(
        `SOAP Note with ID ${id} is signed and cannot be modified. File an amendment via POST /emr/soap/${id}/amendments instead.`,
      );
    }

    const data: any = {};
    if (dto.subjective !== undefined) data.subjective = dto.subjective;
    if (dto.objective !== undefined) data.objective = dto.objective;
    if (dto.assessment !== undefined) data.assessment = dto.assessment;
    if (dto.plan !== undefined) data.plan = dto.plan;
    if (dto.follow_up_date !== undefined) data.follow_up_date = dto.follow_up_date ? new Date(dto.follow_up_date) : null;

    if (dto.diagnoses) {
      await this.prisma.client.diagnosis.deleteMany({ where: { soap_note_id: note.id, tenant_id: tenantId } });
      data.diagnoses = {
        create: dto.diagnoses.map((diag) => ({
          tenant_id: tenantId,
          icd10_code: diag.icd10_code,
          description: diag.description,
          severity: diag.severity,
          status: 'ACTIVE',
        })),
      };
    }

    // Clinical template linkage (cycle 16): DRAFT notes may re-point or extend
    // their template linkage. Only fields actually provided are written (absent
    // fields stay untouched). template_id is validated against the tenant (404
    // otherwise); template_version is stored as given, or snapshotted from the
    // template's current version when template_id is provided without one.
    if (
      dto.template_id !== undefined ||
      dto.template_version !== undefined ||
      dto.template_data !== undefined
    ) {
      const linkage = await this.resolveTemplateLinkage(tenantId, dto);
      if (dto.template_id !== undefined) {
        data.template_id = linkage.template_id;
        if (dto.template_version === undefined) {
          data.template_version = linkage.template_version;
        }
      }
      if (dto.template_version !== undefined) {
        data.template_version = linkage.template_version;
      }
      if (dto.template_data !== undefined) {
        data.template_data = linkage.template_data;
      }
    }

    await this.prisma.client.sOAPNote.updateMany({
      where: { id: note.id, tenant_id: tenantId },
      data,
    });

    return this.findSoapNote(tenantId, note.id);
  }

  /**
   * Sign (finalize) a DRAFT SOAP note — mirrors PrescriptionService.finalizePrescription:
   * validates the lifecycle state, stamps status/signed_by/signed_at, writes an audit
   * entry. The DB trigger prevent_signed_soap_note_modification then enforces
   * immutability of the signed row at the storage layer.
   */
  async signSoap(tenantId: string, id: string, userId: string) {
    const note = await this.findSoapNote(tenantId, id);

    if (note.status === 'SIGNED') {
      throw new BadRequestException('SOAP note is already signed');
    }

    const signedAt = new Date();

    // Guard on status = 'DRAFT' in the WHERE clause so a concurrent signer wins
    // and this call fails cleanly instead of double-signing.
    const result = await this.prisma.client.sOAPNote.updateMany({
      where: { id: note.id, tenant_id: tenantId, status: 'DRAFT' },
      data: {
        status: 'SIGNED',
        signed_by: userId,
        signed_at: signedAt,
      },
    });

    if (result.count === 0) {
      throw new BadRequestException('SOAP note is already signed');
    }

    await this.audit.log({
      tenantId,
      userId,
      action: 'SIGN_SOAP_NOTE',
      targetTable: 'soap_notes',
      targetId: note.id,
      oldValue: { status: 'DRAFT' },
      newValue: {
        status: 'SIGNED',
        signed_by: userId,
        signed_at: signedAt.toISOString(),
      },
    });

    return this.findSoapNote(tenantId, note.id);
  }

  /**
   * File an amendment against a SOAP note (typically a SIGNED, immutable one).
   * Append-only: creates a SOAPNoteAmendment record and, for changed diagnoses,
   * NEW diagnosis rows. Existing diagnosis rows are never deleted or mutated.
   * Also stamps the original note's amendment_reason + superseded_by metadata
   * (metadata-only update, permitted by the immutability trigger on SIGNED rows).
   */
  async amendSoap(tenantId: string, id: string, userId: string, dto: AmendSoapDto) {
    const note = await this.findSoapNote(tenantId, id);

    const oldDiagnoses = (note.diagnoses || []).map((d: any) => ({
      id: d.id,
      icd10_code: d.icd10_code,
      description: d.description,
      severity: d.severity ?? null,
      status: d.status,
    }));

    const changes: Record<string, any> = dto.changes ?? {};

    const amendment = await this.prisma.client.sOAPNoteAmendment.create({
      data: {
        tenant_id: tenantId,
        soap_note_id: note.id,
        amended_by: userId,
        amendment_reason: dto.reason,
        changes,
      },
    });

    // Stamp the amendment metadata onto the original note. This is a
    // metadata-only update (amendment_reason + superseded_by; updated_at is
    // bumped automatically), so the prevent_signed_soap_note_modification
    // trigger permits it even on SIGNED notes — no clinical column or status
    // is touched, hence no app.bypass_rls is needed within the tenant
    // transaction.
    await this.prisma.client.sOAPNote.updateMany({
      where: { id: note.id, tenant_id: tenantId },
      data: {
        amendment_reason: dto.reason,
        superseded_by: amendment.id,
      },
    });

    // Changed diagnoses are appended as NEW rows — history is preserved.
    const incomingDiagnoses = Array.isArray(changes.diagnoses) ? changes.diagnoses : [];
    for (const diag of incomingDiagnoses) {
      await this.prisma.client.diagnosis.create({
        data: {
          tenant_id: tenantId,
          soap_note_id: note.id,
          icd10_code: diag.icd10_code,
          description: diag.description,
          severity: diag.severity ?? null,
          status: diag.status || 'ACTIVE',
          created_by: userId,
        },
      });
    }

    await this.audit.log({
      tenantId,
      userId,
      action: 'AMEND_SOAP_NOTE',
      targetTable: 'soap_notes',
      targetId: note.id,
      oldValue: { diagnoses: oldDiagnoses },
      newValue: {
        amendment_reason: dto.reason,
        superseded_by: amendment.id,
        diagnoses: incomingDiagnoses,
        changes,
      },
    });

    return {
      amendment,
      note: await this.findSoapNote(tenantId, note.id),
    };
  }

  async findSoapAmendments(tenantId: string, id: string, user?: any) {
    // findSoapNote enforces existence + PATIENT ownership rules.
    const note = await this.findSoapNote(tenantId, id, user);

    return this.prisma.client.sOAPNoteAmendment.findMany({
      where: { soap_note_id: note.id, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
    });
  }

  async deleteSoap(tenantId: string, id: string) {
    // SAFETY: Clinical SOAP notes must never be hard-deleted.
    const note = await this.findSoapNote(tenantId, id);
    if (note.status === 'SIGNED') {
      // Defense in depth: the prevent_signed_soap_note_modification trigger also
      // rejects DELETE on signed rows at the database level.
      throw new BadRequestException(
        'Signed SOAP notes cannot be deleted for patient safety. File an amendment instead.',
      );
    }
    throw new BadRequestException(
      'Clinical SOAP notes cannot be deleted for patient safety. Create a new note to correct.'
    );
  }

  async findAppointments(tenantId: string) {

    return this.prisma.client.appointment.findMany({
      where: { tenant_id: tenantId },
      include: {
        patient: {
          select: { full_name: true },
        },
      },
      orderBy: { scheduled_at: 'desc' },
      take: 20,
    });
  }

  private async ensurePatientBelongsToTenant(tenantId: string, patientId: string) {
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException(`Patient with ID ${patientId} not found`);
    }
  }

  private async ensureAppointmentBelongsToPatient(tenantId: string, appointmentId: string, patientId: string) {
    const appointment = await this.prisma.client.appointment.findFirst({
      where: { id: appointmentId, tenant_id: tenantId, patient_id: patientId },
      select: { id: true },
    });
    if (!appointment) {
      throw new BadRequestException('Appointment does not belong to the selected patient');
    }
  }

  /**
   * Validates + normalizes the OPTIONAL clinical-template linkage fields shared
   * by createSoap/updateSoap (cycle 16).
   *
   *  - template_data: must be a plain JSON object — { [sectionKey]: string |
   *    number | boolean } — otherwise 400. `undefined`/`null` mean "not provided"
   *    and are stored as null; arrays and primitives are rejected.
   *  - template_version: stored AS GIVEN when provided (must be an integer,
   *    else 400). When template_id is provided WITHOUT a version, the
   *    template's CURRENT version is snapshotted, so the note stays resolvable
   *    after later version bumps / soft-deactivation.
   *  - template_id: when provided, must reference an existing ClinicalTemplate
   *    in the tenant (404 otherwise — a foreign-tenant id 404s rather than
   *    leaking existence, same convention as every other tenant lookup here).
   *
   * Plain nullable columns, no DB FK (see schema.prisma comment): templates are
   * only ever soft-deactivated, and this write-time check is the integrity gate.
   */
  private async resolveTemplateLinkage(
    tenantId: string,
    fields: { template_id?: string; template_version?: number; template_data?: unknown },
  ): Promise<{ template_id: string | null; template_version: number | null; template_data: unknown }> {
    if (fields.template_data !== undefined && fields.template_data !== null) {
      if (!this.isPlainObject(fields.template_data)) {
        throw new BadRequestException(
          'template_data must be a JSON object mapping template section keys to values ({ sectionKey: string | number | boolean })',
        );
      }
    }

    const versionGiven = fields.template_version !== undefined && fields.template_version !== null;
    if (versionGiven && !Number.isInteger(fields.template_version as number)) {
      throw new BadRequestException('template_version must be an integer');
    }

    let resolvedVersion: number | null = versionGiven ? (fields.template_version as number) : null;

    if (fields.template_id !== undefined && fields.template_id !== null) {
      const template = await this.prisma.client.clinicalTemplate.findFirst({
        where: { id: fields.template_id, tenant_id: tenantId },
        select: { id: true, version: true },
      });
      if (!template) {
        throw new NotFoundException(`Clinical template with ID ${fields.template_id} not found`);
      }
      if (!versionGiven) {
        resolvedVersion = template.version;
      }
    }

    return {
      template_id: fields.template_id ?? null,
      template_version: resolvedVersion,
      template_data: fields.template_data ?? null,
    };
  }

  private isPlainObject(value: unknown): boolean {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}
