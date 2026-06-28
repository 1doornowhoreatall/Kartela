import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { AppointmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface QueueItem {
  id: string;
  patient_name: string;
  patient_phone?: string | null;
  doctor_name: string;
  scheduled_at: Date;
  status: AppointmentStatus;
  reason?: string | null;
  duration_minutes: number;
  queue_position: number;
  wait_time_minutes: number;
  checked_in_at?: Date;
}

export interface QueueStats {
  total_appointments: number;
  waiting: number;
  in_consultation: number;
  completed: number;
  no_shows: number;
  cancelled: number;
  avg_wait_minutes: number;
  next_available?: string;
}

@Injectable()
export class QueueService {
  private readonly logger = new Logger(QueueService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get the current waiting room queue for today.
   * Returns all appointments ordered by status priority then scheduled time.
   */
  async getQueue(tenantId: string, dateStr?: string, doctorId?: string): Promise<QueueItem[]> {
    const date = dateStr ? new Date(dateStr) : new Date();
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const appointments = await this.prisma.appointment.findMany({
      where: {
        tenant_id: tenantId,
        scheduled_at: { gte: startOfDay, lte: endOfDay },
        ...(doctorId ? { doctor_id: doctorId } : {}),
        status: { in: ['BOOKED', 'CHECKED_IN', 'IN_CONSULTATION', 'COMPLETED', 'NO_SHOW'] },
      },
      include: {
        patient: { select: { full_name: true, phone: true } },
        doctor: { select: { first_name: true, last_name: true } },
      },
      orderBy: [{ scheduled_at: 'asc' }],
    });

    const now = new Date();
    let queuePosition = 0;

    return appointments.map((apt) => {
      // Calculate wait time for patients who are waiting
      const waitTime = apt.status === 'CHECKED_IN'
        ? Math.max(0, Math.round((now.getTime() - apt.scheduled_at.getTime()) / 60000))
        : 0;

      // Assign queue position for waiting/checked-in patients
      if (['BOOKED', 'CHECKED_IN'].includes(apt.status)) {
        queuePosition++;
      }

      return {
        id: apt.id,
        patient_name: apt.patient.full_name,
        patient_phone: apt.patient.phone ?? undefined,
        doctor_name: `${apt.doctor.first_name} ${apt.doctor.last_name}`,
        scheduled_at: apt.scheduled_at,
        status: apt.status,
        reason: apt.reason,
        duration_minutes: apt.duration_minutes,
        queue_position: ['BOOKED', 'CHECKED_IN'].includes(apt.status) ? queuePosition : 0,
        wait_time_minutes: waitTime,
        checked_in_at: apt.status !== 'BOOKED' ? apt.updated_at : undefined,
      };
    });
  }

  /**
   * Get queue statistics for the dashboard.
   */
  async getQueueStats(tenantId: string, dateStr?: string): Promise<QueueStats> {
    const date = dateStr ? new Date(dateStr) : new Date();
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const appointments = await this.prisma.appointment.findMany({
      where: {
        tenant_id: tenantId,
        scheduled_at: { gte: startOfDay, lte: endOfDay },
      },
      select: { status: true, scheduled_at: true, updated_at: true },
    });

    const waiting = appointments.filter((a) => a.status === 'CHECKED_IN').length;
    const inConsultation = appointments.filter((a) => a.status === 'IN_CONSULTATION').length;
    const completed = appointments.filter((a) => a.status === 'COMPLETED').length;
    const noShows = appointments.filter((a) => a.status === 'NO_SHOW').length;
    const cancelled = appointments.filter((a) => a.status === 'CANCELLED').length;

    // Calculate average wait time for completed appointments
    const completedAppts = appointments.filter((a) => a.status === 'COMPLETED');
    const avgWait = completedAppts.length > 0
      ? Math.round(
          completedAppts.reduce((sum, a) => {
            return sum + (a.updated_at.getTime() - a.scheduled_at.getTime()) / 60000;
          }, 0) / completedAppts.length,
        )
      : 0;

    // Find next available slot
    const now = new Date();
    const nextApt = await this.prisma.appointment.findFirst({
      where: {
        tenant_id: tenantId,
        scheduled_at: { gte: now },
        status: 'BOOKED',
      },
      orderBy: { scheduled_at: 'asc' },
      select: { scheduled_at: true },
    });

    return {
      total_appointments: appointments.length,
      waiting,
      in_consultation: inConsultation,
      completed,
      no_shows: noShows,
      cancelled,
      avg_wait_minutes: avgWait,
      next_available: nextApt?.scheduled_at?.toISOString(),
    };
  }

  /**
   * Update appointment status with validation.
   */
  async updateStatus(
    tenantId: string,
    appointmentId: string,
    status: 'BOOKED' | 'CHECKED_IN' | 'IN_CONSULTATION' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW',
    notes?: string,
  ): Promise<any> {
    const appointment = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, tenant_id: tenantId },
      include: {
        patient: { select: { full_name: true, phone: true } },
        doctor: { select: { first_name: true, last_name: true } },
      },
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    // Validate status transitions
    const validTransitions: Record<string, string[]> = {
      BOOKED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
      CHECKED_IN: ['IN_CONSULTATION', 'CANCELLED', 'NO_SHOW'],
      IN_CONSULTATION: ['COMPLETED'],
      COMPLETED: [],
      CANCELLED: [],
      NO_SHOW: [],
    };

    if (appointment.status !== status && !validTransitions[appointment.status]?.includes(status)) {
      throw new BadRequestException(
        `Cannot transition from ${appointment.status} to ${status}. Valid: ${validTransitions[appointment.status]?.join(', ') || 'none'}`,
      );
    }

    const updated = await this.prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status,
        notes: notes ? `${appointment.notes || ''}\n[${new Date().toISOString()}] ${notes}`.trim() : undefined,
        updated_at: new Date(),
      },
    });

    this.logger.log(`Queue: Appointment ${appointmentId} → ${status}`);

    return {
      success: true,
      appointment_id: updated.id,
      status: updated.status,
      patient_name: appointment.patient.full_name,
      doctor_name: `${appointment.doctor.first_name} ${appointment.doctor.last_name}`,
    };
  }
}
