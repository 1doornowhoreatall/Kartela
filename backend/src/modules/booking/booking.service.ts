import { Injectable, Logger, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ConfigService } from '@nestjs/config';
import { CreateBookingDto } from './dto/create-booking.dto.js';

export interface TimeSlot {
  time: string;
  available: boolean;
}

@Injectable()
export class BookingService {
  private readonly logger = new Logger(BookingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Get available 30-minute slots for a doctor on a given date.
   * Considers: doctor availability, existing appointments, breaks, time-offs.
   */
  async getAvailableSlots(tenantId: string, doctorId: string, dateStr: string): Promise<TimeSlot[]> {
    // RLS-safe: run inside a tenant-pinned transaction (sets app.current_tenant_id).
    return this.prisma.runWithTenant(tenantId, async (tx) => {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) {
      throw new BadRequestException('Invalid date format');
    }

    const dayOfWeek = date.getDay();

    // Get doctor's availability for this day
    const availability = await tx.doctorAvailability.findFirst({
      where: { tenant_id: tenantId, doctor_id: doctorId, day_of_week: dayOfWeek, is_active: true },
    });

    if (!availability) {
      return []; // Doctor not available on this day
    }

    // Get existing appointments for this doctor on this date
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const existingAppointments = await tx.appointment.findMany({
      where: {
        tenant_id: tenantId,
        doctor_id: doctorId,
        scheduled_at: { gte: startOfDay, lte: endOfDay },
        status: { in: ['BOOKED', 'CHECKED_IN', 'IN_CONSULTATION'] },
      },
      select: { scheduled_at: true, duration_minutes: true },
    });

    // Get doctor's breaks for this day
    const breaks = await tx.doctorBreak.findMany({
      where: { tenant_id: tenantId, doctor_id: doctorId, day_of_week: dayOfWeek },
      select: { start_time: true, end_time: true },
    });

    // Check if doctor is on time-off
    const timeOff = await tx.doctorTimeOff.findFirst({
      where: {
        tenant_id: tenantId,
        doctor_id: doctorId,
        start_date: { lte: endOfDay },
        end_date: { gte: startOfDay },
        is_approved: true,
      },
    });

    if (timeOff) {
      return []; // Doctor is off on this date
    }

    // Generate slots
    const slots: TimeSlot[] = [];
    const [startHour, startMin] = availability.start_time.split(':').map(Number);
    const [endHour, endMin] = availability.end_time.split(':').map(Number);
    const slotDuration = 30; // minutes

    let currentHour = startHour;
    let currentMin = startMin;

    while (currentHour * 60 + currentMin < endHour * 60 + endMin) {
      const slotDate = new Date(date);
      slotDate.setHours(currentHour, currentMin, 0, 0);

      // Don't show past slots
      const now = new Date();
      const isPast = slotDate < now;

      // Check if slot conflicts with existing appointment
      const isBooked = existingAppointments.some((apt) => {
        const aptStart = new Date(apt.scheduled_at);
        const aptEnd = new Date(aptStart.getTime() + apt.duration_minutes * 60000);
        const slotEnd = new Date(slotDate.getTime() + slotDuration * 60000);
        return slotDate < aptEnd && slotEnd > aptStart;
      });

      // Check if slot falls within a break
      const isBreak = breaks.some((brk) => {
        const [brkStartH, brkStartM] = brk.start_time.split(':').map(Number);
        const [brkEndH, brkEndM] = brk.end_time.split(':').map(Number);
        const brkStart = brkStartH * 60 + brkStartM;
        const brkEnd = brkEndH * 60 + brkEndM;
        const slotStart = currentHour * 60 + currentMin;
        const slotEnd = slotStart + slotDuration;
        return slotStart < brkEnd && slotEnd > brkStart;
      });

      const hours = String(currentHour).padStart(2, '0');
      const mins = String(currentMin).padStart(2, '0');

      slots.push({
        time: `${hours}:${mins}`,
        available: !isPast && !isBooked && !isBreak,
      });

      currentMin += slotDuration;
      if (currentMin >= 60) {
        currentHour += Math.floor(currentMin / 60);
        currentMin = currentMin % 60;
      }
    }

    return slots;
    });
  }

  /**
   * Get all doctors who have availability for a given date.
   */
  async getAvailableDoctors(tenantId: string, dateStr?: string): Promise<any[]> {
    // RLS-safe: run inside a tenant-pinned transaction (sets app.current_tenant_id).
    return this.prisma.runWithTenant(tenantId, async (tx) => {
    const date = dateStr ? new Date(dateStr) : new Date();
    const dayOfWeek = date.getDay();

    const doctors = await tx.user.findMany({
      where: {
        tenant_id: tenantId,
        role: { in: ['DOCTOR', 'NURSE'] },
        is_active: true,
      },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        role: true,
        doctor_availabilities: {
          where: { day_of_week: dayOfWeek, is_active: true },
          select: { start_time: true, end_time: true },
        },
      },
    });

    return doctors
      .filter((doc) => doc.doctor_availabilities.length > 0)
      .map((doc) => ({
        id: doc.id,
        full_name: `${doc.first_name} ${doc.last_name}`,
        role: doc.role,
        availability: doc.doctor_availabilities[0],
      }));
    });
  }

  /**
   * Create a booking from patient self-service.
   * If patient exists (by national_id or phone), link to them. Otherwise create new patient.
   */
  async createBooking(tenantId: string, dto: CreateBookingDto): Promise<any> {
    // RLS-safe: run inside a tenant-pinned transaction (sets app.current_tenant_id).
    return this.prisma.runWithTenant(tenantId, async (tx) => {
    const scheduledAt = new Date(dto.scheduled_at);
    if (isNaN(scheduledAt.getTime())) {
      throw new BadRequestException('Invalid scheduled_at date');
    }

    // Check if doctor exists and is active
    const doctor = await tx.user.findFirst({
      where: { id: dto.doctor_id, tenant_id: tenantId, is_active: true },
    });
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }

    // Check for conflicts
    const existingAppointment = await tx.appointment.findFirst({
      where: {
        tenant_id: tenantId,
        doctor_id: dto.doctor_id,
        scheduled_at: scheduledAt,
        status: { in: ['BOOKED', 'CHECKED_IN', 'IN_CONSULTATION'] },
      },
    });

    if (existingAppointment) {
      throw new ConflictException('This time slot is no longer available');
    }

    // Find or create patient
    let patient = await tx.patient.findFirst({
      where: {
        tenant_id: tenantId,
        OR: [
          { national_id: dto.patient_national_id },
          { phone: dto.patient_phone },
          { full_name: dto.patient_full_name },
        ],
      },
    });

    if (!patient) {
      patient = await tx.patient.create({
        data: {
          tenant_id: tenantId,
          full_name: dto.patient_full_name,
          phone: dto.patient_phone,
          email: dto.patient_email,
          national_id: dto.patient_national_id,
          date_of_birth: new Date('1990-01-01'), // Default, patient can update later
          gender: 'UNKNOWN',
        },
      });
    }

    // Create appointment
    const appointment = await tx.appointment.create({
      data: {
        tenant_id: tenantId,
        patient_id: patient.id,
        doctor_id: dto.doctor_id,
        scheduled_at: scheduledAt,
        duration_minutes: dto.duration_minutes || 30,
        status: 'BOOKED',
        reason: dto.reason,
        created_by: patient.id,
      },
    });

    this.logger.log(`Booking created: ${appointment.id} for patient ${patient.id} with doctor ${dto.doctor_id}`);

    return {
      success: true,
      appointment_id: appointment.id,
      scheduled_at: appointment.scheduled_at,
      doctor_name: `${doctor.first_name} ${doctor.last_name}`,
      patient_name: patient.full_name,
      message: 'Appointment booked successfully. You will receive an SMS confirmation.',
    };
    });
  }

  /**
   * Cancel a booking.
   */
  async cancelBooking(tenantId: string, appointmentId: string, reason?: string): Promise<any> {
    // RLS-safe: run inside a tenant-pinned transaction (sets app.current_tenant_id).
    return this.prisma.runWithTenant(tenantId, async (tx) => {
    const appointment = await tx.appointment.findFirst({
      where: { id: appointmentId, tenant_id: tenantId },
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    if (appointment.status === 'CANCELLED') {
      throw new BadRequestException('Appointment is already cancelled');
    }

    if (appointment.status === 'COMPLETED') {
      throw new BadRequestException('Cannot cancel a completed appointment');
    }

    await tx.appointment.update({
      where: { id: appointmentId },
      data: { status: 'CANCELLED', notes: reason },
    });

    return {
      success: true,
      message: 'Appointment cancelled successfully.',
    };
    });
  }
}
