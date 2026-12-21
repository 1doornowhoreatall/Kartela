import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { DoctorAvailability, DoctorTimeOff, BlockType } from '@prisma/client';
import { SetAvailabilityDto, WeeklyScheduleDto } from './dto/set-availability.dto.js';
import { CreateTimeOffDto } from './dto/create-time-off.dto.js';
import { UpdateTimeOffDto } from './dto/update-time-off.dto.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const OCCUPYING_STATUSES = ['BOOKED', 'CHECKED_IN', 'IN_CONSULTATION'];

@Injectable()
export class AvailabilityService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Weekly Schedule ─────────────────────────────────────────────────────────

  /**
   * Replace all weekly availability for a doctor (upsert per day-of-week).
   * This is the full weekly schedule — pass all 7 days to define the week.
   */
  async setWeeklySchedule(
    tenantId: string,
    dto: SetAvailabilityDto,
    actor?: { id: string; role: string },
  ): Promise<DoctorAvailability[]> {
    const { doctor_id, schedules } = dto;
    if (actor?.role === 'DOCTOR' && actor.id !== doctor_id) {
      throw new ForbiddenException('Doctors can only manage their own availability.');
    }

    // Validate doctor belongs to tenant
    const doctor = await this.prisma.client.user.findFirst({
      where: { id: doctor_id, tenant_id: tenantId },
    });
    if (!doctor) throw new NotFoundException('Doctor not found');

    // Use TenantContext tx so RLS session vars are inherited (avoids $transaction pitfall)
    const { TenantContext } = await import('../../common/context/tenant-context.js');
    const ctx = TenantContext.getStore();
    const tx = ctx?.tx ?? this.prisma.client;

    // Upsert each day sequentially
    const results: DoctorAvailability[] = [];
    for (const day of schedules) {
      const result = await tx.doctorAvailability.upsert({
        where: { doctor_id_day_of_week: { doctor_id, day_of_week: day.day_of_week } },
        create: {
          tenant_id: tenantId,
          doctor_id,
          day_of_week: day.day_of_week,
          start_time: day.start_time,
          end_time: day.end_time,
          is_active: day.is_active ?? true,
        },
        update: {
          start_time: day.start_time,
          end_time: day.end_time,
          is_active: day.is_active ?? true,
        },
      });
      results.push(result);
    }

    return results;
  }

  /** Get all weekly schedule entries for a doctor. */
  async getWeeklySchedule(tenantId: string, doctorId: string): Promise<DoctorAvailability[]> {
    return this.prisma.client.doctorAvailability.findMany({
      where: { tenant_id: tenantId, doctor_id: doctorId },
      orderBy: { day_of_week: 'asc' },
    });
  }

  /** Get weekly schedule for all doctors in the tenant (for calendar). */
  async getAllWeeklySchedules(tenantId: string) {
    const rows = await this.prisma.client.doctorAvailability.findMany({
      where: { tenant_id: tenantId },
      orderBy: [{ doctor_id: 'asc' }, { day_of_week: 'asc' }],
    });

    // Group by doctor_id
    const grouped: Record<string, DoctorAvailability[]> = {};
    for (const row of rows) {
      if (!grouped[row.doctor_id]) grouped[row.doctor_id] = [];
      grouped[row.doctor_id].push(row);
    }
    return grouped;
  }

  // ─── Time-Off Blocks ────────────────────────────────────────────────────────

  async createTimeOff(tenantId: string, dto: CreateTimeOffDto, userId: string, actor?: { id: string; role: string }): Promise<DoctorTimeOff> {
    const { doctor_id, block_type, title, start_date, end_date, reason } = dto;
    if (actor?.role === 'DOCTOR' && actor.id !== doctor_id) {
      throw new ForbiddenException('Doctors can only manage their own time off.');
    }

    // Validate doctor
    const doctor = await this.prisma.client.user.findFirst({
      where: { id: doctor_id, tenant_id: tenantId },
    });
    if (!doctor) throw new NotFoundException('Doctor not found');

    // Date sanity check
    const start = new Date(start_date);
    const end = new Date(end_date);
    if (end < start) throw new BadRequestException('End date must be after start date');

    return this.prisma.client.doctorTimeOff.create({
      data: {
        tenant_id: tenantId,
        doctor_id,
        block_type: (block_type ?? 'VACATION') as BlockType,
        title,
        start_date: start,
        end_date: end,
        reason,
      },
    });
  }

  async getTimeOffs(tenantId: string, doctorId?: string): Promise<DoctorTimeOff[]> {
    return this.prisma.client.doctorTimeOff.findMany({
      where: {
        tenant_id: tenantId,
        ...(doctorId ? { doctor_id: doctorId } : {}),
      },
      orderBy: { start_date: 'asc' },
    });
  }

  async updateTimeOff(
    tenantId: string,
    id: string,
    dto: UpdateTimeOffDto,
    actor?: { id: string; role: string },
  ): Promise<DoctorTimeOff> {
    const existing = await this.prisma.client.doctorTimeOff.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Time-off block not found');
    if (actor?.role === 'DOCTOR' && existing.doctor_id !== actor.id) {
      throw new ForbiddenException('Doctors can only manage their own time off.');
    }

    const start = dto.start_date ? new Date(dto.start_date) : existing.start_date;
    const end = dto.end_date ? new Date(dto.end_date) : existing.end_date;
    if (end < start) throw new BadRequestException('End date must be after start date');

    return this.prisma.client.doctorTimeOff.update({
      where: { id },
      data: {
        ...(dto.block_type ? { block_type: dto.block_type as BlockType } : {}),
        ...(dto.title ? { title: dto.title } : {}),
        ...(dto.start_date ? { start_date: start } : {}),
        ...(dto.end_date ? { end_date: end } : {}),
        ...(dto.reason !== undefined ? { reason: dto.reason } : {}),
      },
    });
  }

  async deleteTimeOff(tenantId: string, id: string, actor?: { id: string; role: string }): Promise<void> {
    const existing = await this.prisma.client.doctorTimeOff.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Time-off block not found');
    if (actor?.role === 'DOCTOR' && existing.doctor_id !== actor.id) {
      throw new ForbiddenException('Doctors can only manage their own time off.');
    }

    await this.prisma.client.doctorTimeOff.delete({ where: { id } });
  }

  // ─── Available Slots ────────────────────────────────────────────────────────

  /**
   * Calculate free time slots for a doctor on a given date.
   * Returns ISO datetime strings for each free slot start.
   */
  async getAvailableSlots(
    tenantId: string,
    doctorId: string,
    date: string, // YYYY-MM-DD
    durationMinutes = 30,
  ): Promise<string[]> {
    const dateObj = new Date(`${date}T00:00:00`);
    const dayOfWeek = dateObj.getDay(); // 0=Sun, 6=Sat

    // 1. Get weekly schedule for this day
    const schedule = await this.prisma.client.doctorAvailability.findUnique({
      where: { doctor_id_day_of_week: { doctor_id: doctorId, day_of_week: dayOfWeek } },
    });

    if (!schedule || !schedule.is_active) {
      return []; // Doctor doesn't work this day
    }

    // 2. Check time-off blocks (VACATION, SICK_LEAVE, PERSONAL_LEAVE, CONFERENCE, OTHER)
    const dayStart = new Date(`${date}T00:00:00Z`);
    const dayEnd = new Date(`${date}T23:59:59Z`);
    const timeOffs = await this.prisma.client.doctorTimeOff.findMany({
      where: {
        doctor_id: doctorId,
        start_date: { lte: dayEnd },
        end_date: { gte: dayStart },
      },
    });

    // 3. Get existing occupying appointments for this date
    const appointments = await this.prisma.client.appointment.findMany({
      where: {
        doctor_id: doctorId,
        status: { in: OCCUPYING_STATUSES as any },
        scheduled_at: { gte: dayStart, lte: dayEnd },
      },
      select: { scheduled_at: true, duration_minutes: true },
    });

    // 4. Generate all possible slots for the day
    const slots = this.generateSlots(schedule.start_time, schedule.end_time, durationMinutes);

    // 5. Remove slots that overlap with time-off blocks
    const freeSlots = slots.filter((slot) => {
      const slotStart = new Date(slot).getTime();
      const slotEnd = slotStart + durationMinutes * 60 * 1000;

      for (const off of timeOffs) {
        const offStart = new Date(off.start_date).getTime();
        const offEnd = new Date(off.end_date).getTime();
        // Treat as full-day block if block covers working hours
        if (slotStart < offEnd && slotEnd > offStart) return false;
      }
      return true;
    });

    // 6. Remove slots that overlap with existing appointments
    const finalSlots = freeSlots.filter((slot) => {
      const slotStart = new Date(slot).getTime();
      const slotEnd = slotStart + durationMinutes * 60 * 1000;

      for (const appt of appointments) {
        const apptStart = new Date(appt.scheduled_at).getTime();
        const apptEnd = apptStart + (appt.duration_minutes ?? 30) * 60 * 1000;
        if (slotStart < apptEnd && slotEnd > apptStart) return false;
      }
      return true;
    });

    return finalSlots;
  }

  /**
   * Check if a proposed appointment time is blocked by schedule/time-off/appointments.
   * Used by the appointment service for pre-validation.
   */
  async isSlotAvailable(
    tenantId: string,
    doctorId: string,
    scheduledAt: Date,
    durationMinutes = 30,
    excludeAppointmentId?: string,
  ): Promise<{ available: boolean; reason?: string }> {
    const dateStr = scheduledAt.toISOString().split('T')[0];
    const dayOfWeek = scheduledAt.getDay();
    const slotStart = scheduledAt.getTime();
    const slotEnd = slotStart + durationMinutes * 60 * 1000;

    // Check schedule
    const schedule = await this.prisma.client.doctorAvailability.findUnique({
      where: { doctor_id_day_of_week: { doctor_id: doctorId, day_of_week: dayOfWeek } },
    });
    if (!schedule || !schedule.is_active) {
      return { available: false, reason: 'Doctor does not work on this day' };
    }

    // Check slot falls within working hours
    // Use Europe/Tirane timezone since schedule times are in Albanian local time
    const localTimeStr = scheduledAt.toLocaleTimeString('en-GB', {
      timeZone: 'Europe/Tirane',
      hour12: false,
    }); // "HH:MM:SS"
    const [localH, localM] = localTimeStr.split(':').map(Number);
    const slotLocalStartMin = localH * 60 + localM;
    const slotLocalEndMin = slotLocalStartMin + durationMinutes;

    const [workStartH, workStartM] = schedule.start_time.split(':').map(Number);
    const [workEndH, workEndM] = schedule.end_time.split(':').map(Number);
    const workStartMin = workStartH * 60 + workStartM;
    const workEndMin = workEndH * 60 + workEndM;

    if (slotLocalStartMin < workStartMin || slotLocalEndMin > workEndMin) {
      return { available: false, reason: 'Requested time is outside working hours' };
    }

    // Check time-off blocks
    const dayStart = new Date(`${dateStr}T00:00:00Z`);
    const dayEnd2 = new Date(`${dateStr}T23:59:59Z`);
    const timeOffs = await this.prisma.client.doctorTimeOff.findMany({
      where: {
        doctor_id: doctorId,
        start_date: { lte: dayEnd2 },
        end_date: { gte: dayStart },
      },
    });
    for (const off of timeOffs) {
      const offStart = new Date(off.start_date).getTime();
      const offEnd = new Date(off.end_date).getTime();
      if (slotStart < offEnd && slotEnd > offStart) {
        return {
          available: false,
          reason: `Doctor is on ${DAYS[off.block_type as keyof typeof DAYS] ?? 'block'} (${off.title}) during this time`,
        };
      }
    }

    // Check existing appointments
    const apptWhere: any = {
      doctor_id: doctorId,
      status: { in: OCCUPYING_STATUSES as any },
      scheduled_at: { gte: dayStart, lte: dayEnd2 },
    };
    if (excludeAppointmentId) apptWhere.id = { not: excludeAppointmentId };

    const appointments = await this.prisma.client.appointment.findMany({
      where: apptWhere,
      select: { scheduled_at: true, duration_minutes: true },
    });
    for (const appt of appointments) {
      const apptStart = new Date(appt.scheduled_at).getTime();
      const apptEnd = apptStart + (appt.duration_minutes ?? 30) * 60 * 1000;
      if (slotStart < apptEnd && slotEnd > apptStart) {
        return { available: false, reason: 'Time slot overlaps with an existing appointment' };
      }
    }

    return { available: true };
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  /** Generate slot start times from start_time to end_time in step increments. */
  private generateSlots(
    startTime: string, // "HH:MM"
    endTime: string,   // "HH:MM"
    durationMinutes: number,
  ): string[] {
    const slots: string[] = [];
    const [startH, startM] = startTime.split(':').map(Number);
    const [endH, endM] = endTime.split(':').map(Number);

    let current = startH * 60 + startM;
    const end = endH * 60 + endM;

    while (current + durationMinutes <= end) {
      const h = Math.floor(current / 60);
      const m = current % 60;
      slots.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
      current += durationMinutes;
    }

    return slots;
  }
}
