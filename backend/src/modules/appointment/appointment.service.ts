import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AppointmentStatus, NotificationType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';
import { UpdateAppointmentDto } from './dto/update-appointment.dto.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { NotificationService } from '../notification/notification.service.js';

@Injectable()
export class AppointmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  async create(tenantId: string, dto: CreateAppointmentDto, createdById: string) {
    await this.ensurePatientBelongsToTenant(tenantId, dto.patient_id);
    await this.ensureDoctorBelongsToTenant(tenantId, dto.doctor_id);
    await this.ensureNoOverlap(tenantId, dto.doctor_id, new Date(dto.scheduled_at), dto.duration_minutes ?? 30);

    const appointment = await this.prisma.client.appointment.create({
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
          select: { full_name: true, phone: true },
        },
        doctor: {
          select: { first_name: true, last_name: true, id: true, phone: true },
        },
      },
    });

    // Fire appointment confirmed notification to doctor
    await this.notificationService.create(tenantId, {
      user_id: appointment.doctor.id,
      type: NotificationType.APPOINTMENT_CONFIRMED,
      title: 'Takim i Ri i Konfirmuar',
      message: `Pacienti ${appointment.patient.full_name} ka rezervuar takim për ${new Date(dto.scheduled_at).toLocaleDateString('sq-AL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} në orën ${new Date(dto.scheduled_at).toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' })}. Arsyeja: ${dto.reason || 'Nuk është specifikuar'}.`,
      metadata: { appointment_id: appointment.id, patient_id: dto.patient_id },
    });

    return appointment;
  }

  async findAll(tenantId: string, startDate?: string, endDate?: string, doctorId?: string, pagination?: PaginationDto, user?: { role: string; patient_id?: string | null }): Promise<PaginatedResponse<any>> {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const skip = (page - 1) * limit;

    const whereClause: any = { tenant_id: tenantId };

    if (user?.role === 'PATIENT' && user?.patient_id) {
      whereClause.patient_id = user.patient_id;
    }

    if (startDate || endDate) {
      whereClause.scheduled_at = {};
      if (startDate) whereClause.scheduled_at.gte = new Date(startDate);
      if (endDate) whereClause.scheduled_at.lte = new Date(endDate);
    }

    if (doctorId) whereClause.doctor_id = doctorId;

    const [data, total] = await Promise.all([
      this.prisma.client.appointment.findMany({
        where: whereClause,
        include: {
          patient: { select: { id: true, full_name: true, date_of_birth: true, gender: true, phone: true } },
          doctor: { select: { id: true, first_name: true, last_name: true, email: true } },
        },
        skip,
        take: limit,
        orderBy: { scheduled_at: 'asc' },
      }),
      this.prisma.client.appointment.count({ where: whereClause }),
    ]);

    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async findOne(tenantId: string, id: string, user?: { role: string; patient_id?: string | null }) {
    const appointment = await this.prisma.client.appointment.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        patient: true,
        doctor: { select: { id: true, first_name: true, last_name: true, email: true, phone: true } },
      },
    });

    if (!appointment) throw new NotFoundException(`Appointment with ID ${id} not found`);
    if (user?.role === 'PATIENT' && user?.patient_id && appointment.patient_id !== user.patient_id) {
      throw new NotFoundException(`Appointment with ID ${id} not found`);
    }

    return appointment;
  }

  async update(tenantId: string, id: string, dto: UpdateAppointmentDto, updatedById: string) {
    const existing = await this.findOne(tenantId, id);
    if (dto.patient_id) await this.ensurePatientBelongsToTenant(tenantId, dto.patient_id);
    if (dto.doctor_id) await this.ensureDoctorBelongsToTenant(tenantId, dto.doctor_id);

    if (dto.scheduled_at || dto.duration_minutes || dto.doctor_id) {
      const doctorId = dto.doctor_id ?? existing.doctor_id;
      const scheduledAt = dto.scheduled_at ? new Date(dto.scheduled_at) : new Date((existing as any).scheduled_at);
      const duration = dto.duration_minutes ?? (existing as any).duration_minutes ?? 30;
      await this.ensureNoOverlap(tenantId, doctorId, scheduledAt, duration, id);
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

    const updated = await this.findOne(tenantId, id);

    if (dto.status === 'CANCELLED') {
      await this.notificationService.create(tenantId, {
        user_id: updated.doctor.id,
        type: NotificationType.APPOINTMENT_CANCELLED,
        title: 'Takim i Anulluar',
        message: `Takimi me pacienten ${updated.patient.full_name} për datën ${new Date(updated.scheduled_at).toLocaleDateString('sq-AL')} në orën ${new Date(updated.scheduled_at).toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' })} është anulluar.`,
        metadata: { appointment_id: id },
      });
    }

    return updated;
  }

  async remove(tenantId: string, id: string) {
    await this.findOne(tenantId, id);
    const result = await this.prisma.client.appointment.deleteMany({ where: { id, tenant_id: tenantId } });
    if (result.count === 0) throw new NotFoundException(`Appointment with ID ${id} not found`);
    return { success: true };
  }

  async reschedule(tenantId: string, id: string, dto: { scheduled_at: string; duration_minutes?: number; doctor_id?: string; reason?: string }, updatedById: string) {
    const appointment = await this.findOne(tenantId, id);
    const newDoctorId = dto.doctor_id ?? appointment.doctor_id;
    if (dto.doctor_id && dto.doctor_id !== appointment.doctor_id) {
      await this.ensureDoctorBelongsToTenant(tenantId, dto.doctor_id);
    }

    const newScheduledAt = new Date(dto.scheduled_at);
    const newDuration = dto.duration_minutes ?? (appointment as any).duration_minutes ?? 30;
    await this.ensureNoOverlap(tenantId, newDoctorId, newScheduledAt, newDuration, id);

    await this.prisma.client.appointment.updateMany({
      where: { id, tenant_id: tenantId },
      data: {
        scheduled_at: new Date(dto.scheduled_at),
        duration_minutes: dto.duration_minutes ?? appointment.duration_minutes,
        doctor_id: newDoctorId,
        notes: dto.reason ?? appointment.notes,
        updated_by: updatedById,
      },
    });

    const updated = await this.findOne(tenantId, id);
    await this.notificationService.create(tenantId, {
      user_id: updated.doctor.id,
      type: NotificationType.APPOINTMENT_CONFIRMED,
      title: 'Takim i Ri-Datyruar',
      message: `Takimi me pacienten ${updated.patient.full_name} është ri-datyer për ${new Date(dto.scheduled_at).toLocaleDateString('sq-AL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} në orën ${new Date(dto.scheduled_at).toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' })}.`,
      metadata: { appointment_id: id },
    });

    return updated;
  }

  private async ensurePatientBelongsToTenant(tenantId: string, patientId: string) {
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!patient) throw new NotFoundException(`Patient with ID ${patientId} not found`);
  }

  private async ensureDoctorBelongsToTenant(tenantId: string, doctorId: string) {
    const doctor = await this.prisma.client.user.findFirst({
      where: { id: doctorId, tenant_id: tenantId, is_active: true, role: { in: ['DOCTOR', 'CLINIC_OWNER'] } },
      select: { id: true },
    });
    if (!doctor) throw new BadRequestException('Selected doctor is not active in this clinic');
  }

  private async ensureNoOverlap(tenantId: string, doctorId: string, scheduledAt: Date, durationMinutes: number, excludeAppointmentId?: string) {
    const slotStart = scheduledAt.getTime();
    const slotEnd = slotStart + durationMinutes * 60 * 1000;
    const occupyingStatuses: AppointmentStatus[] = [AppointmentStatus.BOOKED, AppointmentStatus.CHECKED_IN, AppointmentStatus.IN_CONSULTATION];
    const existingAppointments = await this.prisma.client.appointment.findMany({
      where: {
        tenant_id: tenantId,
        doctor_id: doctorId,
        status: { in: occupyingStatuses },
        ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
      },
      select: { id: true, scheduled_at: true, duration_minutes: true },
    });
    for (const existing of existingAppointments) {
      const existingStart = new Date(existing.scheduled_at).getTime();
      const existingEnd = existingStart + (existing.duration_minutes ?? 30) * 60 * 1000;
      if (slotStart < existingEnd && slotEnd > existingStart) {
        throw new BadRequestException('This time slot overlaps with another appointment for this doctor');
      }
    }
  }
}
