import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreatePatientDto } from './dto/create-patient.dto.js';
import { UpdateMedicalInfoDto } from './dto/medical-info.dto.js';
import { CreateVitalSignDto } from './dto/vital-signs.dto.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { assertPlanLimit } from '../../common/utils/plan-limits.js';

@Injectable()
export class PatientService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, dto: CreatePatientDto, userId: string) {
    const patientCount = await this.prisma.client.patient.count({
      where: { tenant_id: tenantId },
    });
    await assertPlanLimit(this.prisma, tenantId, 'max_patients', patientCount);

    return this.prisma.client.patient.create({
      data: {
        tenant_id: tenantId,
        full_name: dto.full_name,
        date_of_birth: new Date(dto.date_of_birth),
        gender: dto.gender,
        national_id: dto.national_id,
        passport_number: dto.passport_number,
        phone: dto.phone,
        email: dto.email,
        address: dto.address,
        insurance_provider: dto.insurance_provider,
        insurance_policy_number: dto.insurance_policy_number,
        emergency_name: dto.emergency_name,
        emergency_phone: dto.emergency_phone,
        emergency_relation: dto.emergency_relation,
        created_by: userId,
        // Automatically initialize empty medical info record
        medical_info: {
          create: {
            tenant_id: tenantId,
            allergies: [],
            chronic_diseases: [],
            surgeries: [],
            vaccinations: [],
            medications: [],
          },
        },
      },
    });
  }

  async findAll(tenantId: string, search?: string, pagination?: PaginationDto, user?: any): Promise<PaginatedResponse<any>> {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const skip = (page - 1) * limit;

    // PATIENT role can only see their own record
    const patientFilter = (user?.role === 'PATIENT' && user?.patient_id)
      ? { id: user.patient_id }
      : {};

    const where = {
      tenant_id: tenantId,
      ...patientFilter,
      ...(search
        ? {
            OR: [
              { full_name: { contains: search, mode: 'insensitive' as const } },
              { national_id: { contains: search, mode: 'insensitive' as const } },
              { phone: { contains: search } },
            ],
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.client.patient.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.client.patient.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(tenantId: string, id: string, user?: any) {
    // PATIENT role can only access their own record
    if (user?.role === 'PATIENT' && user?.patient_id && user.patient_id !== id) {
      throw new NotFoundException('The requested record was not found');
    }

    const patient = await this.prisma.client.patient.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        medical_info: true,
        appointments: {
          orderBy: { scheduled_at: 'desc' },
          take: 10,
        },
        vital_signs: {
          orderBy: { recorded_at: 'desc' },
          take: 10,
        },
        soap_notes: {
          orderBy: { created_at: 'desc' },
          take: 10,
          include: {
            doctor: {
              select: { first_name: true, last_name: true },
            },
          },
        },
        prescriptions: {
          orderBy: { created_at: 'desc' },
          take: 10,
        },
        invoices: {
          orderBy: { created_at: 'desc' },
          take: 10,
        },
      },
    });

    if (!patient) {
      throw new NotFoundException('The requested record was not found');
    }

    return patient;
  }

  async timeline(tenantId: string, id: string, user?: any) {
    await this.findOne(tenantId, id, user);

    const [appointments, soapNotes, prescriptions, invoices, documents] = await Promise.all([
      this.prisma.client.appointment.findMany({
        where: { tenant_id: tenantId, patient_id: id },
        orderBy: { scheduled_at: 'desc' },
        take: 20,
        select: {
          id: true,
          scheduled_at: true,
          status: true,
          reason: true,
          doctor: { select: { first_name: true, last_name: true } },
        },
      }),
      this.prisma.client.sOAPNote.findMany({
        where: { tenant_id: tenantId, patient_id: id },
        orderBy: { created_at: 'desc' },
        take: 20,
        select: {
          id: true,
          created_at: true,
          assessment: true,
          plan: true,
          doctor: { select: { first_name: true, last_name: true } },
          diagnoses: { select: { icd10_code: true, description: true, status: true } },
        },
      }),
      this.prisma.client.prescription.findMany({
        where: { tenant_id: tenantId, patient_id: id },
        orderBy: { created_at: 'desc' },
        take: 20,
        select: {
          id: true,
          created_at: true,
          is_cancelled: true,
          doctor: { select: { first_name: true, last_name: true } },
          items: { select: { medication_name: true, dosage: true, frequency: true, duration_days: true } },
        },
      }),
      this.prisma.client.invoice.findMany({
        where: { tenant_id: tenantId, patient_id: id },
        orderBy: { created_at: 'desc' },
        take: 20,
        select: {
          id: true,
          created_at: true,
          status: true,
          invoice_number: true,
          grand_total: true,
        },
      }),
      this.prisma.client.document.findMany({
        where: { tenant_id: tenantId, patient_id: id },
        orderBy: { created_at: 'desc' },
        take: 20,
        select: {
          id: true,
          created_at: true,
          file_name: true,
          category: true,
          size_bytes: true,
        },
      }),
    ]);

    const doctorName = (doctor?: { first_name: string; last_name: string } | null) =>
      doctor ? `Dr. ${doctor.first_name} ${doctor.last_name}` : undefined;

    const items = [
      ...appointments.map((appointment) => ({
        id: `appointment-${appointment.id}`,
        record_id: appointment.id,
        type: 'appointment',
        title: appointment.reason || 'Appointment',
        description: `${appointment.status}${doctorName(appointment.doctor) ? ` with ${doctorName(appointment.doctor)}` : ''}`,
        occurred_at: appointment.scheduled_at,
        href: '/dashboard/calendar',
        meta: { status: appointment.status },
      })),
      ...soapNotes.map((note) => ({
        id: `soap-${note.id}`,
        record_id: note.id,
        type: 'soap_note',
        title: note.assessment || 'Clinical note',
        description: note.diagnoses.length > 0
          ? note.diagnoses.map((diagnosis) => `${diagnosis.icd10_code} ${diagnosis.description}`).join(', ')
          : note.plan || 'SOAP note recorded',
        occurred_at: note.created_at,
        href: `/dashboard/patients/${id}/soap`,
        meta: { doctor: doctorName(note.doctor), diagnoses: note.diagnoses },
      })),
      ...prescriptions.map((prescription) => ({
        id: `prescription-${prescription.id}`,
        record_id: prescription.id,
        type: 'prescription',
        title: prescription.is_cancelled ? 'Cancelled prescription' : 'Prescription issued',
        description: prescription.items.length > 0
          ? prescription.items.map((item) => `${item.medication_name} ${item.dosage}`).join(', ')
          : 'No medication items recorded',
        occurred_at: prescription.created_at,
        href: '/dashboard/prescriptions',
        meta: { doctor: doctorName(prescription.doctor), is_cancelled: prescription.is_cancelled },
      })),
      ...invoices.map((invoice) => ({
        id: `invoice-${invoice.id}`,
        record_id: invoice.id,
        type: 'invoice',
        title: invoice.invoice_number ? `Invoice ${invoice.invoice_number}` : 'Invoice created',
        description: `${invoice.status} - ${Number(invoice.grand_total).toLocaleString('sq-AL')} ALL`,
        occurred_at: invoice.created_at,
        href: '/dashboard/billing',
        meta: { status: invoice.status, amount: invoice.grand_total },
      })),
      ...documents.map((document) => ({
        id: `document-${document.id}`,
        record_id: document.id,
        type: 'document',
        title: document.file_name,
        description: `${document.category} document uploaded`,
        occurred_at: document.created_at,
        href: `/dashboard/patients/${id}`,
        meta: { category: document.category, size_bytes: document.size_bytes },
      })),
    ];

    return items
      .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime())
      .slice(0, 50);
  }

  async update(tenantId: string, id: string, dto: Partial<CreatePatientDto>, userId: string) {
    // Check patient exists
    await this.findOne(tenantId, id);

    await this.prisma.client.patient.updateMany({
      where: { id, tenant_id: tenantId },
      data: {
        ...dto,
        date_of_birth: dto.date_of_birth ? new Date(dto.date_of_birth) : undefined,
        updated_by: userId,
      },
    });

    return this.findOne(tenantId, id);
  }

  async updateMedicalInfo(tenantId: string, patientId: string, dto: UpdateMedicalInfoDto, userId: string) {
    // Verify patient exists
    await this.findOne(tenantId, patientId);

    await this.prisma.client.medicalInfo.updateMany({
      where: { patient_id: patientId, tenant_id: tenantId },
      data: {
        ...dto,
        updated_by: userId,
      },
    });

    return this.prisma.client.medicalInfo.findFirst({
      where: { patient_id: patientId, tenant_id: tenantId },
    });
  }

  async addVitalSigns(tenantId: string, patientId: string, dto: CreateVitalSignDto, userId: string) {
    await this.findOne(tenantId, patientId);

    return this.prisma.client.vitalSign.create({
      data: {
        tenant_id: tenantId,
        patient_id: patientId,
        weight_kg: dto.weight_kg,
        height_cm: dto.height_cm,
        systolic_bp: dto.systolic_bp,
        diastolic_bp: dto.diastolic_bp,
        heart_rate: dto.heart_rate,
        body_temp_c: dto.body_temp_c,
        oxygen_saturation: dto.oxygen_saturation,
        created_by: userId,
      },
    });
  }
}
