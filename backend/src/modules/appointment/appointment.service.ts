import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AppointmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';
import { UpdateAppointmentDto } from './dto/update-appointment.dto.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { AvailabilityService } from '../availability/availability.service.js';
import { NotificationService } from '../notification/notification.service.js';
import { EmailService } from '../email/email.service.js';

@Injectable()
export class AppointmentService {
  private readonly logger = new Logger(AppointmentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
    private readonly notifications: NotificationService,
    private readonly email: EmailService,
  ) {}

  async create(tenantId: string, dto: CreateAppointmentDto, createdById: string) {
    await this.ensurePatientBelongsToTenant(tenantId, dto.patient_id);
    await this.ensureDoctorBelongsToTenant(tenantId, dto.doctor_id);

    const scheduledAt = new Date(dto.scheduled_at);
    const duration = dto.duration_minutes ?? 30;

    // Check schedule + time-off blocks before checking appointment overlap
    const slotCheck = await this.availability.isSlotAvailable(tenantId, dto.doctor_id, scheduledAt, duration);
    if (!slotCheck.available) {
      throw new BadRequestException(slotCheck.reason);
    }

    await this.ensureNoOverlap(tenantId, dto.doctor_id, scheduledAt, duration);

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
          select: { full_name: true },
        },
        doctor: {
          select: { first_name: true, last_name: true },
        },
      },
    });

    // Fire notifications (fire-and-forget)
    void this.notifyDoctorAndPatient(
      tenantId,
      appointment.doctor_id,
      dto.patient_id,
      'APPOINTMENT_BOOKED',
      'New Appointment',
      `Appointment booked for ${appointment.patient.full_name} on ${appointment.scheduled_at.toLocaleString()}`,
      { appointment_id: appointment.id },
    );

    // Fire email confirmation (fire-and-forget)
    void this.sendAppointmentEmails(tenantId, appointment);

    return appointment;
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
    const existing = await this.findOne(tenantId, id);
    if (dto.patient_id) {
      await this.ensurePatientBelongsToTenant(tenantId, dto.patient_id);
    }
    if (dto.doctor_id) {
      await this.ensureDoctorBelongsToTenant(tenantId, dto.doctor_id);
    }

    // Check overlap if date, time, or doctor is changing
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

    // Fire notification if appointment was cancelled
    if (dto.status === AppointmentStatus.CANCELLED && existing.status !== AppointmentStatus.CANCELLED) {
      void this.notifyDoctorAndPatient(
        tenantId,
        existing.doctor_id,
        existing.patient_id,
        'APPOINTMENT_CANCELLED',
        'Appointment Cancelled',
        `Appointment on ${new Date(existing.scheduled_at).toLocaleString()} has been cancelled`,
        { appointment_id: id },
      );
    }

    return updated;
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

  async reschedule(tenantId: string, id: string, dto: { scheduled_at: string; duration_minutes?: number; doctor_id?: string; reason?: string }, updatedById: string) {
    const appointment = await this.findOne(tenantId, id);

    const newDoctorId = dto.doctor_id ?? appointment.doctor_id;
    if (dto.doctor_id && dto.doctor_id !== appointment.doctor_id) {
      await this.ensureDoctorBelongsToTenant(tenantId, dto.doctor_id);
    }

    const newScheduledAt = new Date(dto.scheduled_at);
    const newDuration = dto.duration_minutes ?? (appointment as any).duration_minutes ?? 30;

    // Check schedule + time-off blocks before overlap check
    const slotCheck = await this.availability.isSlotAvailable(tenantId, newDoctorId, newScheduledAt, newDuration, id);
    if (!slotCheck.available) {
      throw new BadRequestException(slotCheck.reason);
    }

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

    // Fire notification for reschedule
    void this.notifyDoctorAndPatient(
      tenantId,
      newDoctorId,
      appointment.patient_id,
      'APPOINTMENT_RESCHEDULED',
      'Appointment Rescheduled',
      `Appointment rescheduled to ${updated.scheduled_at.toLocaleString()}`,
      { appointment_id: id },
    );

    return updated;
  }

  private async ensureNoOverlap(
    tenantId: string,
    doctorId: string,
    scheduledAt: Date,
    durationMinutes: number,
    excludeAppointmentId?: string,
  ) {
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
      const overlaps = slotStart < existingEnd && slotEnd > existingStart;
      if (overlaps) {
        throw new BadRequestException('This time slot overlaps with another appointment for this doctor');
      }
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

  /**
   * Fire-and-forget: notify both doctor and patient.
   * Patient notifications go to the patient's linked user account if one exists.
   */
  private async notifyDoctorAndPatient(
    tenantId: string,
    doctorId: string,
    patientId: string,
    type: string,
    title: string,
    message: string,
    metadata?: Record<string, any>,
  ) {
    try {
      // Notify doctor
      await this.notifications.create(tenantId, {
        user_id: doctorId,
        type,
        title,
        message,
        metadata,
      });

      // Find patient's linked user account (via User.patient_id) and notify them too
      const linkedUser = await this.prisma.client.user.findFirst({
        where: { patient_id: patientId, tenant_id: tenantId, is_active: true },
        select: { id: true },
      });
      if (linkedUser?.id && linkedUser.id !== doctorId) {
        await this.notifications.create(tenantId, {
          user_id: linkedUser.id,
          type,
          title,
          message,
          metadata,
        });
      }
    } catch (error) {
      this.logger.error(`Failed to send notification (type=${type})`, error);
    }
  }

  /**
   * Fire-and-forget: send appointment confirmation emails.
   */
  private async sendAppointmentEmails(tenantId: string, appointment: any) {
    try {
      const [doctor, patient, tenant] = await Promise.all([
        this.prisma.client.user.findUnique({ where: { id: appointment.doctor_id }, select: { email: true, first_name: true, last_name: true } }),
        this.prisma.client.patient.findUnique({ where: { id: appointment.patient_id }, select: { email: true, full_name: true } }),
        this.prisma.client.tenant.findUnique({ where: { id: tenantId }, select: { name: true } }),
      ]);
      const doctorName = doctor ? `Dr. ${doctor.last_name}` : 'Doktori';
      const patientName = patient?.full_name || 'Pacienti';
      const clinicName = tenant?.name || 'Klinika';
      const dateTime = new Date(appointment.scheduled_at).toLocaleString('sq-AL');
      if (doctor?.email) void this.email.sendAppointmentConfirmation(doctor.email, patientName, doctorName, dateTime, clinicName);
      if (patient?.email) void this.email.sendAppointmentConfirmation(patient.email, patientName, doctorName, dateTime, clinicName);
    } catch (error) {
      this.logger.error('Failed to send appointment emails', error);
    }
  }


  /**
   * Change appointment status with state machine validation.
   * Records history with timestamps for audit trail.
   */
  async changeStatus(
    tenantId: string,
    appointmentId: string,
    newStatus: string,
    userId: string,
    notes?: string,
    userRole?: string,
  ) {
    const appointment = await this.findOne(tenantId, appointmentId);
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    const currentStatus = appointment.status;
    this.validateStatusTransition(currentStatus, newStatus, userRole);

    // Update status
    await this.prisma.client.appointment.update({
      where: { id: appointmentId },
      data: { status: newStatus as any, updated_by: userId },
    });

    // Record in history
    await this.prisma.client.appointmentStatusHistory.create({
      data: {
        tenant_id: tenantId,
        appointment_id: appointmentId,
        from_status: currentStatus as string,
        to_status: newStatus as string,
        changed_by: userId,
        notes: notes || null,
      },
    });

    // Fire notification
    const notifMap: Record<string, { type: string; title: string; msg: string }> = {
      CHECKED_IN: { type: 'APPOINTMENT_CHECKED_IN', title: 'Patient Checked In', msg: 'ka hyre ne pritje' },
      IN_CONSULTATION: { type: 'APPOINTMENT_IN_CONSULTATION', title: 'Consultation Started', msg: 'Konsulta filloi per' },
      COMPLETED: { type: 'APPOINTMENT_COMPLETED', title: 'Appointment Completed', msg: 'Konsulta u perkujtua' },
      CANCELLED: { type: 'APPOINTMENT_CANCELLED', title: 'Appointment Cancelled', msg: 'Termini u anullua' },
      NO_SHOW: { type: 'APPOINTMENT_NO_SHOW', title: 'Patient No-Show', msg: 'Nuk u shfaq' },
    };

    const notif = notifMap[newStatus];
    if (notif) {
      const patientName = (appointment as any).patient?.full_name || 'Pacienti';
      void this.notifyDoctorAndPatient(
        tenantId,
        (appointment as any).doctor_id,
        (appointment as any).patient_id,
        notif.type,
        notif.title,
        notif.msg + ' ' + patientName,
        { appointment_id: appointmentId },
      );
    }

    return this.findOne(tenantId, appointmentId);
  }

  /** Get full status history for an appointment */
  async getStatusHistory(
    tenantId: string,
    appointmentId: string,
    user?: { role?: string; patient_id?: string | null },
  ) {
    const appointment = await this.prisma.client.appointment.findFirst({
      where: { id: appointmentId, tenant_id: tenantId },
      select: { id: true, patient_id: true },
    });
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }
    if (user?.role === 'PATIENT' && (!user.patient_id || appointment.patient_id !== user.patient_id)) {
      throw new NotFoundException('Appointment not found');
    }
    return this.prisma.client.appointmentStatusHistory.findMany({
      where: { tenant_id: tenantId, appointment_id: appointmentId },
      orderBy: { changed_at: 'asc' },
    });
  }

  /** Get status statistics for dashboard */
  async getStatusStats(tenantId: string, from?: string, to?: string) {
    const where: any = { tenant_id: tenantId };
    if (from || to) {
      where.scheduled_at = {};
      if (from) where.scheduled_at.gte = new Date(from);
      if (to) where.scheduled_at.lte = new Date(to);
    }

    const [total, booked, checkedIn, inConsultation, completed, cancelled, noShow] =
      await Promise.all([
        this.prisma.client.appointment.count({ where }),
        this.prisma.client.appointment.count({ where: { ...where, status: 'BOOKED' } }),
        this.prisma.client.appointment.count({ where: { ...where, status: 'CHECKED_IN' } }),
        this.prisma.client.appointment.count({ where: { ...where, status: 'IN_CONSULTATION' } }),
        this.prisma.client.appointment.count({ where: { ...where, status: 'COMPLETED' } }),
        this.prisma.client.appointment.count({ where: { ...where, status: 'CANCELLED' } }),
        this.prisma.client.appointment.count({ where: { ...where, status: 'NO_SHOW' } }),
      ]);

    return {
      total, booked, checkedIn, inConsultation, completed, cancelled, noShow,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      noShowRate: total > 0 ? Math.round((noShow / total) * 100) : 0,
    };
  }

  /** State machine: validate status transitions */
  private validateStatusTransition(current: string, next: string, userRole?: string): void {
    if (current === next) {
      throw new BadRequestException('Statusi eshte i njejte');
    }

    const allowed: Record<string, string[]> = {
      BOOKED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
      CHECKED_IN: ['IN_CONSULTATION', 'CANCELLED', 'NO_SHOW'],
      IN_CONSULTATION: ['COMPLETED', 'CANCELLED'],
      COMPLETED: [],
      CANCELLED: ['BOOKED'],
      NO_SHOW: ['BOOKED'],
    };

    if (!allowed[current]?.includes(next)) {
      throw new BadRequestException('Kali nga ' + current + ' ne ' + next + ' nuk lejohet');
    }

    // Only doctors can start consultation
    if (next === 'IN_CONSULTATION') {
      const canStart = ['DOCTOR', 'CLINIC_OWNER', 'SUPER_ADMIN', 'NURSE'];
      if (userRole && !canStart.includes(userRole)) {
        throw new BadRequestException('Vetem stafi medical mund te filloje konsulten');
      }
    }
  }

}
