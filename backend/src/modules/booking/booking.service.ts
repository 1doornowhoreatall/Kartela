import { Injectable, Logger, NotFoundException, ConflictException, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ConfigService } from '@nestjs/config';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import * as crypto from 'node:crypto';

export interface TimeSlot {
  time: string;
  available: boolean;
}

@Injectable()
export class BookingService {
  private readonly logger = new Logger(BookingService.name);

  /**
   * SEC-09 (Phase 0): generic rejection message for the public booking portal.
   * Used for BOTH nonexistent and inactive tenants so that probing the portal
   * cannot distinguish the two cases (no existence leak).
   */
  private static readonly INVALID_TENANT_MESSAGE = 'Invalid or inactive clinic';

  /** HMAC secret used to sign/verify public booking cancellation tokens (SEC-09). */
  private readonly cancelTokenSecret: string;
  /** Cancellation token TTL in seconds; 0 means tokens do not expire. */
  private readonly cancelTokenTtlSeconds: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.cancelTokenSecret = this.resolveCancelTokenSecret();
    this.cancelTokenTtlSeconds = this.resolveCancelTokenTtlSeconds();
  }

  /**
   * Resolve the cancellation-token HMAC secret:
   *   1. CANCELLATION_TOKEN_SECRET (dedicated secret - preferred)
   *   2. PRESCRIPTION_SIGNING_KEY (shared fallback, with a startup warning)
   *   3. Ephemeral per-process random secret (with a startup warning) so the
   *      service still boots safely in misconfigured environments; tokens are
   *      invalidated on restart in that case.
   */
  private resolveCancelTokenSecret(): string {
    const dedicated =
      this.config.get<string>('cancellation.tokenSecret') ??
      this.config.get<string>('CANCELLATION_TOKEN_SECRET') ??
      process.env.CANCELLATION_TOKEN_SECRET;
    if (dedicated) {
      return dedicated;
    }

    const shared =
      this.config.get<string>('signature.signingKey') ??
      process.env.PRESCRIPTION_SIGNING_KEY;
    if (shared) {
      this.logger.warn(
        'CANCELLATION_TOKEN_SECRET is not set; falling back to PRESCRIPTION_SIGNING_KEY for booking cancellation tokens. Set a dedicated CANCELLATION_TOKEN_SECRET in production.',
      );
      return shared;
    }

    this.logger.warn(
      'Neither CANCELLATION_TOKEN_SECRET nor PRESCRIPTION_SIGNING_KEY is set; generating an ephemeral cancellation-token secret. Cancellation tokens will be invalidated on restart. Set CANCELLATION_TOKEN_SECRET.',
    );
    return crypto.randomBytes(32).toString('base64url');
  }

  /**
   * Optional cancellation-token TTL (minutes), default 0 = no expiry.
   * Configured via CANCELLATION_TOKEN_TTL_MINUTES.
   */
  private resolveCancelTokenTtlSeconds(): number {
    const raw =
      this.config.get<string>('cancellation.tokenTtlMinutes') ??
      this.config.get<string>('CANCELLATION_TOKEN_TTL_MINUTES') ??
      process.env.CANCELLATION_TOKEN_TTL_MINUTES;
    if (raw === undefined || raw === null || raw === '') {
      return 0;
    }
    const minutes = Number(raw);
    if (!Number.isFinite(minutes) || minutes <= 0) {
      return 0;
    }
    return Math.floor(minutes) * 60;
  }

  /**
   * Issue a stateless, schema-free ownership token bound to an appointment:
   *   token = base64url(JSON payload) + '.' + base64url(HMAC-SHA256(payload segment))
   * Payload: { ap: appointmentId, tn: tenantId, iat: unixSeconds, exp?: unixSeconds }
   */
  private issueCancelToken(appointmentId: string, tenantId: string): string {
    const iat = Math.floor(Date.now() / 1000);
    const payload: Record<string, unknown> = { ap: appointmentId, tn: tenantId, iat };
    if (this.cancelTokenTtlSeconds > 0) {
      payload.exp = iat + this.cancelTokenTtlSeconds;
    }
    const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signature = crypto
      .createHmac('sha256', this.cancelTokenSecret)
      .update(body)
      .digest('base64url');
    return body + '.' + signature;
  }

  /**
   * Verify a cancellation token (SEC-09). Rejects with UnauthorizedException on:
   * missing/malformed token, signature mismatch (timing-safe compare),
   * appointment/tenant binding mismatch, or expiry.
   */
  private verifyCancelToken(token: string | undefined, appointmentId: string, tenantId: string): void {
    if (!token || typeof token !== 'string') {
      throw new UnauthorizedException(
        'A cancellation token is required to cancel this appointment. Use the cancellation_token returned when the booking was created.',
      );
    }

    const parts = token.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new UnauthorizedException('Invalid cancellation token');
    }
    const [body, providedSignature] = parts;

    const expectedSignature = crypto
      .createHmac('sha256', this.cancelTokenSecret)
      .update(body)
      .digest('base64url');

    const expectedBuf = Buffer.from(expectedSignature, 'base64url');
    const providedBuf = Buffer.from(providedSignature, 'base64url');
    // Timing-safe comparison; guard length mismatch first (timingSafeEqual throws otherwise).
    if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
      throw new UnauthorizedException('Invalid cancellation token');
    }

    let payload: { ap?: unknown; tn?: unknown; iat?: unknown; exp?: unknown };
    try {
      payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    } catch {
      throw new UnauthorizedException('Invalid cancellation token');
    }

    if (!payload || payload.ap !== appointmentId || payload.tn !== tenantId) {
      throw new UnauthorizedException('Cancellation token does not match this appointment');
    }

    if (typeof payload.exp === 'number' && payload.exp < Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException('Cancellation token has expired');
    }
  }

  /**
   * SEC-09 (Phase 0): reject a missing/empty tenant_id before any DB work.
   * Shares the generic message with assertActiveTenant so the rejection is
   * indistinguishable from the other invalid-tenant cases.
   */
  private requireTenantId(tenantId: string): void {
    if (!tenantId || typeof tenantId !== 'string' || tenantId.trim() === '') {
      throw new NotFoundException(BookingService.INVALID_TENANT_MESSAGE);
    }
  }

  /**
   * SEC-09 (Phase 0): validate the tenant_id supplied by a public booking
   * request: the tenant must exist and be active. Both failures reject with
   * the SAME generic 404 message (no existence leak). Runs inside the
   * caller's tenant-pinned transaction, consistent with the module's RLS-safe
   * access pattern. The `tenants` table carries no tenant_isolation RLS
   * policy, so this lookup is safe under runWithTenant.
   */
  private async assertActiveTenant(tx: any, tenantId: string): Promise<void> {
    const tenant = await tx.tenant.findUnique({
      where: { id: tenantId },
      select: { is_active: true },
    });
    if (!tenant || !tenant.is_active) {
      throw new NotFoundException(BookingService.INVALID_TENANT_MESSAGE);
    }
  }

  /**
   * Get available 30-minute slots for a doctor on a given date.
   * Considers: doctor availability, existing appointments, breaks, time-offs.
   */
  async getAvailableSlots(tenantId: string, doctorId: string, dateStr: string): Promise<TimeSlot[]> {
    this.requireTenantId(tenantId);
    // RLS-safe: run inside a tenant-pinned transaction (sets app.current_tenant_id).
    return this.prisma.runWithTenant(tenantId, async (tx) => {
    await this.assertActiveTenant(tx, tenantId);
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
    this.requireTenantId(tenantId);
    // RLS-safe: run inside a tenant-pinned transaction (sets app.current_tenant_id).
    return this.prisma.runWithTenant(tenantId, async (tx) => {
    await this.assertActiveTenant(tx, tenantId);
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
    this.requireTenantId(tenantId);
    // RLS-safe: run inside a tenant-pinned transaction (sets app.current_tenant_id).
    return this.prisma.runWithTenant(tenantId, async (tx) => {
    await this.assertActiveTenant(tx, tenantId);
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

    // SEC-09: hand the creator an HMAC ownership token bound to this
    // appointment + tenant. It is required to cancel the booking later.
    const cancellationToken = this.issueCancelToken(appointment.id, tenantId);

    return {
      success: true,
      appointment_id: appointment.id,
      scheduled_at: appointment.scheduled_at,
      doctor_name: `${doctor.first_name} ${doctor.last_name}`,
      patient_name: patient.full_name,
      cancellation_token: cancellationToken,
      cancellation_note:
        'Save this cancellation_token safely: it is REQUIRED to cancel this appointment later via POST /booking/{appointment_id}/cancel?tenant_id={tenant_id} with body {"cancel_token": "<token>"}. It is not stored server-side; if lost, contact the clinic.',
      message: 'Appointment booked successfully. You will receive an SMS confirmation.',
    };
    });
  }

  /**
   * Cancel a booking.
   * SEC-09: requires a valid HMAC cancellation_token bound to this appointment
   * and tenant (issued by createBooking), in addition to tenant scoping.
   */
  async cancelBooking(
    tenantId: string,
    appointmentId: string,
    cancel?: { cancel_token?: string; reason?: string },
  ): Promise<any> {
    // Verify ownership token first - pure crypto, no DB access needed.
    this.verifyCancelToken(cancel?.cancel_token, appointmentId, tenantId);
    const reason = cancel?.reason;

    this.requireTenantId(tenantId);
    // RLS-safe: run inside a tenant-pinned transaction (sets app.current_tenant_id).
    return this.prisma.runWithTenant(tenantId, async (tx) => {
    await this.assertActiveTenant(tx, tenantId);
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
