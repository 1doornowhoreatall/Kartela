import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateSoapDto } from './dto/create-soap.dto.js';
import { UpdateSoapDto } from './dto/update-soap.dto.js';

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
  constructor(private readonly prisma: PrismaService) {}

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

    await this.prisma.client.sOAPNote.updateMany({
      where: { id: note.id, tenant_id: tenantId },
      data,
    });

    return this.findSoapNote(tenantId, note.id);
  }

  async deleteSoap(tenantId: string, id: string) {
    await this.findSoapNote(tenantId, id);
    await this.prisma.client.$transaction([
      this.prisma.client.diagnosis.deleteMany({ where: { soap_note_id: id, tenant_id: tenantId } }),
      this.prisma.client.sOAPNote.deleteMany({ where: { id, tenant_id: tenantId } }),
    ]);

    return { success: true };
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
}
