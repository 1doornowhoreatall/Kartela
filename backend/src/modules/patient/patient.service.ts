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
