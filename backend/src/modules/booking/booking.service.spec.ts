import { Test, TestingModule } from '@nestjs/testing';
import { BookingService, TimeSlot } from './booking.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ConfigService } from '@nestjs/config';
import { NotFoundException, ConflictException, BadRequestException, UnauthorizedException } from '@nestjs/common';
import * as crypto from 'node:crypto';

describe('BookingService', () => {
  let service: BookingService;
  let mockPrisma: any;
  let mockConfig: any;

  const tenantId = 'tenant-1';

  const TEST_SECRET = 'unit-test-cancellation-secret';

  // Rebuild a valid cancellation token with the same algorithm the service uses.
  const makeCancelToken = (ap: string, tn: string, extra: Record<string, unknown> = {}) => {
    const payload = { ap, tn, iat: Math.floor(Date.now() / 1000), ...extra };
    const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', TEST_SECRET).update(body).digest('base64url');
    return `${body}.${sig}`;
  };

  const mockAvailability = {
    tenant_id: tenantId,
    doctor_id: 'd1',
    day_of_week: 3, // Wednesday
    start_time: '08:00',
    end_time: '16:00',
    is_active: true,
  };

  const mockDoctor = {
    id: 'd1',
    tenant_id: tenantId,
    first_name: 'Jane',
    last_name: 'Smith',
    role: 'DOCTOR',
    is_active: true,
  };

  const mockPatient = {
    id: 'p1',
    tenant_id: tenantId,
    full_name: 'John Doe',
    phone: '+355****4567',
  };

  // Slots in the past are marked unavailable by the service, so hardcoded
  // dates rot over time. Use a date guaranteed to be in the future.
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 7);
  const futureDateStr = `${futureDate.getFullYear()}-${String(futureDate.getMonth() + 1).padStart(2, '0')}-${String(futureDate.getDate()).padStart(2, '0')}`;
  // Local-time helper so slot/break comparisons are timezone-independent.
  const localAt = (hour: number, minute: number) =>
    new Date(futureDate.getFullYear(), futureDate.getMonth(), futureDate.getDate(), hour, minute, 0, 0);

  const mockAppointment = {
    id: 'apt-1',
    tenant_id: tenantId,
    patient_id: 'p1',
    doctor_id: 'd1',
    scheduled_at: new Date('2026-07-01T10:00:00Z'),
    duration_minutes: 30,
    status: 'BOOKED',
    reason: 'Checkup',
    created_by: 'p1',
  };

  beforeEach(async () => {
    mockPrisma = {
      doctorAvailability: {
        findFirst: jest.fn().mockResolvedValue(mockAvailability),
      },
      appointment: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        create: jest.fn().mockResolvedValue(mockAppointment),
        update: jest.fn(),
      },
      doctorBreak: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      doctorTimeOff: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      user: {
        findFirst: jest.fn().mockResolvedValue(mockDoctor),
        findMany: jest.fn().mockResolvedValue([]),
      },
      patient: {
        findFirst: jest.fn().mockResolvedValue(mockPatient),
        create: jest.fn().mockResolvedValue(mockPatient),
      },
      // SEC-09 (Phase 0): tenant validation looks up the tenant row inside the
      // tenant-pinned transaction. Default: an existing, active tenant.
      tenant: {
        findUnique: jest.fn().mockResolvedValue({ is_active: true }),
      },
      // The service wraps each method in prisma.runWithTenant(tenantId, (tx) => ...).
      // Resolve the callback with this same mocked client so model calls are recorded.
      runWithTenant: jest.fn((_tenantId: string, fn: (tx: any) => Promise<any>) => fn(mockPrisma)),
    };

    mockConfig = {
      get: jest.fn((key: string) =>
        key === 'cancellation.tokenSecret' || key === 'CANCELLATION_TOKEN_SECRET'
          ? TEST_SECRET
          : undefined,
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();

    service = module.get<BookingService>(BookingService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getAvailableSlots', () => {
    it('should return available 30-minute slots within working hours', async () => {
      const result = await service.getAvailableSlots(tenantId, 'd1', futureDateStr);

      // 08:00 to 16:00 = 16 slots of 30 min each
      expect(result).toHaveLength(16);
      expect(result[0].time).toBe('08:00');
      expect(result[0].available).toBe(true);
    });

    it('should return empty array when doctor has no availability for that day', async () => {
      mockPrisma.doctorAvailability.findFirst.mockResolvedValue(null);

      const result = await service.getAvailableSlots(tenantId, 'd1', '2026-07-01');

      expect(result).toEqual([]);
    });

    it('should mark booked slots as unavailable', async () => {
      mockPrisma.appointment.findMany.mockResolvedValue([
        {
          scheduled_at: localAt(9, 0),
          duration_minutes: 30,
        },
      ]);

      const result = await service.getAvailableSlots(tenantId, 'd1', futureDateStr);

      const nineAm = result.find((s) => s.time === '09:00');
      expect(nineAm?.available).toBe(false);
    });

    it('should mark break times as unavailable', async () => {
      mockPrisma.doctorBreak.findMany.mockResolvedValue([
        { start_time: '12:00', end_time: '13:00' },
      ]);

      const result = await service.getAvailableSlots(tenantId, 'd1', futureDateStr);

      const twelvePm = result.find((s) => s.time === '12:00');
      const twelveThirty = result.find((s) => s.time === '12:30');
      expect(twelvePm?.available).toBe(false);
      expect(twelveThirty?.available).toBe(false);
    });

    it('should return empty array when doctor is on time-off', async () => {
      mockPrisma.doctorTimeOff.findFirst.mockResolvedValue({
        id: 'tof-1',
        is_approved: true,
      });

      const result = await service.getAvailableSlots(tenantId, 'd1', futureDateStr);

      expect(result).toEqual([]);
    });

    it('should throw BadRequestException for invalid date', async () => {
      await expect(
        service.getAvailableSlots(tenantId, 'd1', 'invalid-date'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should handle overlapping appointments correctly', async () => {
      mockPrisma.appointment.findMany.mockResolvedValue([
        {
          scheduled_at: localAt(9, 15),
          duration_minutes: 30,
        },
      ]);

      const result = await service.getAvailableSlots(tenantId, 'd1', futureDateStr);

      // 09:00 slot overlaps with 09:15 appointment (09:00-09:30 vs 09:15-09:45)
      const nineAm = result.find((s) => s.time === '09:00');
      const nineThirty = result.find((s) => s.time === '09:30');
      expect(nineAm?.available).toBe(false);
      expect(nineThirty?.available).toBe(false);
    });
  });

  describe('getAvailableDoctors', () => {
    it('should return doctors with availability for the given date', async () => {
      const mockDoctors = [
        {
          ...mockDoctor,
          doctor_availabilities: [{ start_time: '08:00', end_time: '16:00' }],
        },
      ];
      mockPrisma.user.findMany.mockResolvedValue(mockDoctors);

      const result = await service.getAvailableDoctors(tenantId, '2026-07-01');

      expect(result).toHaveLength(1);
      expect(result[0].full_name).toBe('Jane Smith');
      expect(result[0].availability.start_time).toBe('08:00');
    });

    it('should filter out doctors without availability', async () => {
      mockPrisma.user.findMany.mockResolvedValue([
        { ...mockDoctor, doctor_availabilities: [] },
      ]);

      const result = await service.getAvailableDoctors(tenantId, '2026-07-01');

      expect(result).toHaveLength(0);
    });

    it('should use current date when date not provided', async () => {
      mockPrisma.user.findMany.mockResolvedValue([]);

      await service.getAvailableDoctors(tenantId);

      expect(mockPrisma.user.findMany).toHaveBeenCalled();
    });
  });

  describe('createBooking', () => {
    it('should create a booking for an existing patient', async () => {
      const dto = {
        doctor_id: 'd1',
        scheduled_at: '2026-07-01T10:00:00Z',
        duration_minutes: 30,
        reason: 'Checkup',
        patient_full_name: 'John Doe',
        patient_phone: '+355****4567',
        patient_email: 'john@example.com',
        patient_national_id: 'I12345678A',
      };

      const result = await service.createBooking(tenantId, dto as any);

      expect(mockPrisma.appointment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            doctor_id: 'd1',
            patient_id: 'p1',
            status: 'BOOKED',
          }),
        }),
      );
      expect(result.success).toBe(true);
      expect(result.appointment_id).toBe('apt-1');
      // SEC-09: a cancellation token is issued with the booking.
      expect(result.cancellation_token).toBeDefined();
      expect(typeof result.cancellation_token).toBe('string');
      expect(result.cancellation_token.split('.')).toHaveLength(2);
      expect(result.cancellation_note).toContain('REQUIRED');
    });

    it('should issue a cancellation token that verifies on cancel (round trip)', async () => {
      const dto = {
        doctor_id: 'd1',
        scheduled_at: '2026-07-01T10:00:00Z',
        duration_minutes: 30,
        reason: 'Checkup',
        patient_full_name: 'John Doe',
      };

      // createBooking's conflict-check findFirst must resolve to nothing here.
      const created = await service.createBooking(tenantId, dto as any);
      expect(created.cancellation_token).toBeDefined();

      // Now the appointment exists, so cancel can find it.
      mockPrisma.appointment.findFirst.mockResolvedValue(mockAppointment);
      mockPrisma.appointment.update.mockResolvedValue({ ...mockAppointment, status: 'CANCELLED' });

      const cancelled = await service.cancelBooking(tenantId, created.appointment_id, {
        cancel_token: created.cancellation_token,
      });

      expect(cancelled.success).toBe(true);
      expect(mockPrisma.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'CANCELLED' }) }),
      );
    });

    it('should create a new patient if not found', async () => {
      mockPrisma.patient.findFirst.mockResolvedValue(null);

      const dto = {
        doctor_id: 'd1',
        scheduled_at: '2026-07-01T10:00:00Z',
        duration_minutes: 30,
        reason: 'Checkup',
        patient_full_name: 'New Patient',
        patient_phone: '+355****9999',
      };

      await service.createBooking(tenantId, dto as any);

      expect(mockPrisma.patient.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            full_name: 'New Patient',
            phone: '+355****9999',
            gender: 'UNKNOWN',
          }),
        }),
      );
    });

    it('should throw NotFoundException if doctor not found', async () => {
      mockPrisma.user.findFirst.mockResolvedValue(null);

      const dto = {
        doctor_id: 'nonexistent',
        scheduled_at: '2026-07-01T10:00:00Z',
        duration_minutes: 30,
        reason: 'Checkup',
        patient_full_name: 'John Doe',
      };

      await expect(service.createBooking(tenantId, dto as any)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException if slot is already booked', async () => {
      mockPrisma.appointment.findFirst.mockResolvedValue(mockAppointment);

      const dto = {
        doctor_id: 'd1',
        scheduled_at: '2026-07-01T10:00:00Z',
        duration_minutes: 30,
        reason: 'Checkup',
        patient_full_name: 'John Doe',
      };

      await expect(service.createBooking(tenantId, dto as any)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw BadRequestException for invalid date', async () => {
      const dto = {
        doctor_id: 'd1',
        scheduled_at: 'invalid-date',
        duration_minutes: 30,
        reason: 'Checkup',
        patient_full_name: 'John Doe',
      };

      await expect(service.createBooking(tenantId, dto as any)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should use default duration of 30 minutes', async () => {
      const dto = {
        doctor_id: 'd1',
        scheduled_at: '2026-07-01T10:00:00Z',
        duration_minutes: 30,
        reason: 'Checkup',
        patient_full_name: 'John Doe',
      };

      await service.createBooking(tenantId, dto as any);

      expect(mockPrisma.appointment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            duration_minutes: 30,
          }),
        }),
      );
    });
  });

  describe('cancelBooking', () => {
    it('should cancel a booking with a valid cancellation token', async () => {
      mockPrisma.appointment.findFirst.mockResolvedValue(mockAppointment);
      mockPrisma.appointment.update.mockResolvedValue({ ...mockAppointment, status: 'CANCELLED' });

      const result = await service.cancelBooking(tenantId, 'apt-1', {
        cancel_token: makeCancelToken('apt-1', tenantId),
        reason: 'Patient request',
      });

      expect(mockPrisma.appointment.update).toHaveBeenCalledWith({
        where: { id: 'apt-1' },
        data: { status: 'CANCELLED', notes: 'Patient request' },
      });
      expect(result.success).toBe(true);
    });

    it('should reject cancellation with a missing token (SEC-09)', async () => {
      await expect(service.cancelBooking(tenantId, 'apt-1', {})).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.appointment.update).not.toHaveBeenCalled();
    });

    it('should reject cancellation with no body at all', async () => {
      await expect(service.cancelBooking(tenantId, 'apt-1')).rejects.toThrow(UnauthorizedException);
    });

    it('should reject a tampered token (payload swapped, old signature kept)', async () => {
      const token = makeCancelToken('apt-1', tenantId);
      const [, sig] = token.split('.');
      const tamperedBody = Buffer.from(
        JSON.stringify({ ap: 'apt-2', tn: tenantId, iat: Math.floor(Date.now() / 1000) }),
        'utf8',
      ).toString('base64url');

      await expect(
        service.cancelBooking(tenantId, 'apt-1', { cancel_token: `${tamperedBody}.${sig}` }),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.appointment.update).not.toHaveBeenCalled();
    });

    it('should reject a token signed with a different secret', async () => {
      const body = Buffer.from(
        JSON.stringify({ ap: 'apt-1', tn: tenantId, iat: Math.floor(Date.now() / 1000) }),
        'utf8',
      ).toString('base64url');
      const sig = crypto.createHmac('sha256', 'wrong-secret').update(body).digest('base64url');

      await expect(
        service.cancelBooking(tenantId, 'apt-1', { cancel_token: `${body}.${sig}` }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should reject a cross-tenant token', async () => {
      await expect(
        service.cancelBooking(tenantId, 'apt-1', {
          cancel_token: makeCancelToken('apt-1', 'tenant-2'),
        }),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.appointment.update).not.toHaveBeenCalled();
    });

    it('should reject a token issued for a different appointment', async () => {
      await expect(
        service.cancelBooking(tenantId, 'apt-1', {
          cancel_token: makeCancelToken('apt-999', tenantId),
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should reject an expired token', async () => {
      const now = Math.floor(Date.now() / 1000);
      await expect(
        service.cancelBooking(tenantId, 'apt-1', {
          cancel_token: makeCancelToken('apt-1', tenantId, { iat: now - 7200, exp: now - 3600 }),
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should reject a malformed token', async () => {
      await expect(
        service.cancelBooking(tenantId, 'apt-1', { cancel_token: 'not-a-token' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw NotFoundException if appointment not found', async () => {
      mockPrisma.appointment.findFirst.mockResolvedValue(null);

      await expect(
        service.cancelBooking(tenantId, 'nonexistent', {
          cancel_token: makeCancelToken('nonexistent', tenantId),
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if already cancelled', async () => {
      mockPrisma.appointment.findFirst.mockResolvedValue({
        ...mockAppointment,
        status: 'CANCELLED',
      });

      await expect(
        service.cancelBooking(tenantId, 'apt-1', {
          cancel_token: makeCancelToken('apt-1', tenantId),
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if appointment is completed', async () => {
      mockPrisma.appointment.findFirst.mockResolvedValue({
        ...mockAppointment,
        status: 'COMPLETED',
      });

      await expect(
        service.cancelBooking(tenantId, 'apt-1', {
          cancel_token: makeCancelToken('apt-1', tenantId),
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should cancel without reason', async () => {
      mockPrisma.appointment.findFirst.mockResolvedValue(mockAppointment);
      mockPrisma.appointment.update.mockResolvedValue({ ...mockAppointment, status: 'CANCELLED' });

      await service.cancelBooking(tenantId, 'apt-1', {
        cancel_token: makeCancelToken('apt-1', tenantId),
      });

      expect(mockPrisma.appointment.update).toHaveBeenCalledWith({
        where: { id: 'apt-1' },
        data: { status: 'CANCELLED', notes: undefined },
      });
    });
  });

  // SEC-09 (Phase 0): the public booking portal must verify that the
  // tenant_id query parameter names an existing, ACTIVE tenant before doing
  // any work. Rejections are generic (404, same message for nonexistent and
  // inactive) so the portal cannot be used to probe tenant existence.
  describe('tenant validation (SEC-09 Phase 0)', () => {
    const validDto = {
      doctor_id: 'd1',
      scheduled_at: '2026-07-01T10:00:00Z',
      duration_minutes: 30,
      reason: 'Checkup',
      patient_full_name: 'John Doe',
    };

    it('should proceed for a valid active tenant on every endpoint', async () => {
      const slots = await service.getAvailableSlots(tenantId, 'd1', futureDateStr);
      expect(slots).toHaveLength(16);

      const doctors = await service.getAvailableDoctors(tenantId);
      expect(doctors).toBeDefined();

      const created = await service.createBooking(tenantId, validDto as any);
      expect(created.success).toBe(true);

      // The appointment now exists, so the cancel lookup can find it.
      mockPrisma.appointment.findFirst.mockResolvedValue(mockAppointment);
      mockPrisma.appointment.update.mockResolvedValue({ ...mockAppointment, status: 'CANCELLED' });

      const cancelled = await service.cancelBooking(tenantId, 'apt-1', {
        cancel_token: makeCancelToken('apt-1', tenantId),
      });
      expect(cancelled.success).toBe(true);

      expect(mockPrisma.tenant.findUnique).toHaveBeenCalled();
    });

    it('should reject a nonexistent tenant on every endpoint with a generic 404', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue(null);

      await expect(service.getAvailableSlots(tenantId, 'd1', futureDateStr)).rejects.toThrow(NotFoundException);
      await expect(service.getAvailableDoctors(tenantId)).rejects.toThrow(NotFoundException);
      await expect(service.createBooking(tenantId, validDto as any)).rejects.toThrow(NotFoundException);
      await expect(
        service.cancelBooking(tenantId, 'apt-1', { cancel_token: makeCancelToken('apt-1', tenantId) }),
      ).rejects.toThrow(NotFoundException);

      // No booking/cancellation side effects for an invalid tenant.
      expect(mockPrisma.appointment.create).not.toHaveBeenCalled();
      expect(mockPrisma.appointment.update).not.toHaveBeenCalled();
      expect(mockPrisma.patient.create).not.toHaveBeenCalled();
    });

    it('should reject an inactive tenant on every endpoint with a generic 404', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue({ is_active: false });

      await expect(service.getAvailableSlots(tenantId, 'd1', futureDateStr)).rejects.toThrow(NotFoundException);
      await expect(service.getAvailableDoctors(tenantId)).rejects.toThrow(NotFoundException);
      await expect(service.createBooking(tenantId, validDto as any)).rejects.toThrow(NotFoundException);
      await expect(
        service.cancelBooking(tenantId, 'apt-1', { cancel_token: makeCancelToken('apt-1', tenantId) }),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.appointment.create).not.toHaveBeenCalled();
      expect(mockPrisma.appointment.update).not.toHaveBeenCalled();
    });

    it('should not leak whether the tenant exists vs is inactive', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue(null);
      const nonexistent = await service.getAvailableDoctors('ghost-tenant').catch((err) => err);

      mockPrisma.tenant.findUnique.mockResolvedValue({ is_active: false });
      const inactive = await service.getAvailableDoctors('suspended-tenant').catch((err) => err);

      expect(nonexistent).toBeInstanceOf(NotFoundException);
      expect(inactive).toBeInstanceOf(NotFoundException);
      // Identical status and message for both cases.
      expect(nonexistent.getStatus()).toBe(404);
      expect(inactive.getStatus()).toBe(404);
      expect(nonexistent.message).toBe(inactive.message);
      expect(nonexistent.message).toContain('Invalid or inactive clinic');
      // Neither the requested tenant id nor the internal state leaks.
      expect(nonexistent.message).not.toContain('ghost-tenant');
      expect(inactive.message).not.toContain('suspended-tenant');
      expect(nonexistent.message).not.toMatch(/exist|inactive tenant|suspended/i);
    });

    it('should reject a missing or empty tenant_id without any DB lookup', async () => {
      await expect(service.getAvailableSlots('', 'd1', futureDateStr)).rejects.toThrow(NotFoundException);
      await expect(service.getAvailableDoctors(undefined as any)).rejects.toThrow(NotFoundException);
      await expect(service.createBooking('   ', validDto as any)).rejects.toThrow(NotFoundException);

      expect(mockPrisma.tenant.findUnique).not.toHaveBeenCalled();
      expect(mockPrisma.runWithTenant).not.toHaveBeenCalled();
    });

    it('should still enforce the cancellation token before the tenant check (SEC-09 intact)', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue({ is_active: false });

      // Invalid token on an inactive tenant: token verification runs first
      // (pure crypto, no DB) and still rejects with 401.
      await expect(
        service.cancelBooking(tenantId, 'apt-1', { cancel_token: 'garbage' }),
      ).rejects.toThrow(UnauthorizedException);

      // Missing token still rejects with 401 regardless of tenant state.
      await expect(service.cancelBooking(tenantId, 'apt-1', {})).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.tenant.findUnique).not.toHaveBeenCalled();
    });
  });
});
