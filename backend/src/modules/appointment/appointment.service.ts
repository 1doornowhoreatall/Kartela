import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';
import { UpdateAppointmentDto } from './dto/update-appointment.dto.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';

@Injectable()
export class AppointmentService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, dto: CreateAppointmentDto, createdById: string) {
    await this.ensurePatientBelongsToTenant(tenantId, dto.patient_id);
    await this.ensureDoctorBelongsToTenant(tenantId, dto.doctor_id);

    return this.prisma.client.appointment.create({
      data: {
        tenant_id: tenantId,
        patient_id: dto.patient_id,
        doctor_id: dto.doctor_id,
        scheduled_at: new Date(dto.scheduled_at),
        duration_minutes: dto.duration_minutes ?? 30,
        reason: dto.reason ?? null,
        notes: dto.notes ?? null,
        created_by: createdById,
      },
      include: {
        patient: {
          select: { full_name: true },
        },
        doctor: {
          select: { first_name: true, last_name: true },
        },
      },
    });
  }

  async findAll(tenantId: string, startDate?: string, endDate?: string, doctorId?: string, pagination?: PaginationDto, user?: { role: string; patient_id?: string | null }): Promise<PaginatedResponse<any>> {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const skip = (page - 1) * limit;

    const whereClause: any = {
      tenant_id: tenantId,
    };

    // Patients can only see their own appointments
    if (user?.role === 'PATIENT' && user?.patient_id) {
      whereClause.patient_id = user.patient_id;
    }

    if (startDate || endDate) {
      whereClause.scheduled_at = {};
      if (startDate) {
        whereClause.scheduled_at.gte = new Date(startDate);
      }
      if (endDate) {
        whereClause.scheduled_at.lte = new Date(endDate);
      }
    }

    if (doctorId) {
      whereClause.doctor_id = doctorId;
    }

    const [data, total] = await Promise.all([
      this.prisma.client.appointment.findMany({
        where: whereClause,
        include: {
          patient: {
            select: { id: true, full_name: true, date_of_birth: true, gender: true, phone: true },
          },
          doctor: {
            select: { id: true, first_name: true, last_name: true, email: true },
          },
        },
        skip,
        take: limit,
        orderBy: { scheduled_at: 'asc' },
      }),
      this.prisma.client.appointment.count({ where: whereClause }),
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

  async findOne(tenantId: string, id: string, user?: { role: string; patient_id?: string | null }) {
    const appointment = await this.prisma.client.appointment.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        patient: true,
        doctor: {
          select: { id: true, first_name: true, last_name: true, email: true, phone: true },
        },
      },
    });

    if (!appointment) {
      throw new NotFoundException(`Appointment with ID ${id} not found`);
    }

    if (user?.role === 'PATIENT' && user?.patient_id && appointment.patient_id !== user.patient_id) {
      throw new NotFoundException(`Appointment with ID ${id} not found`);
    }

    return appointment;
  }

  async update(tenantId: string, id: string, dto: UpdateAppointmentDto, updatedById: string) {
    // Check if appointment exists
    await this.findOne(tenantId, id);
    if (dto.patient_id) {
      await this.ensurePatientBelongsToTenant(tenantId, dto.patient_id);
    }
    if (dto.doctor_id) {
      await this.ensureDoctorBelongsToTenant(tenantId, dto.doctor_id);
    }

    await this.prisma.client.appointment.updateMany({
      where: { id, tenant_id: tenantId },
      data: {
        patient_id: dto.patient_id,
        doctor_id: dto.doctor_id,
        scheduled_at: dto.scheduled_at ? new Date(dto.scheduled_at) : undefined,
        duration_minutes: dto.duration_minutes,
        reason: dto.reason,
        notes: dto.notes,
        status: dto.status,
        updated_by: updatedById,
      },
    });

    return this.findOne(tenantId, id);
  }

  async remove(tenantId: string, id: string) {
    // Keep tenant scope on the destructive write, not only the pre-check.
    await this.findOne(tenantId, id);

    const result = await this.prisma.client.appointment.deleteMany({
      where: { id, tenant_id: tenantId },
    });

    if (result.count === 0) {
      throw new NotFoundException(`Appointment with ID ${id} not found`);
    }

    return { success: true };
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

  private async ensureDoctorBelongsToTenant(tenantId: string, doctorId: string) {
    const doctor = await this.prisma.client.user.findFirst({
      where: {
        id: doctorId,
        tenant_id: tenantId,
        is_active: true,
        role: { in: ['DOCTOR', 'CLINIC_OWNER'] },
      },
      select: { id: true },
    });
    if (!doctor) {
      throw new BadRequestException('Selected doctor is not active in this clinic');
    }
  }
}
