import { Test, TestingModule } from '@nestjs/testing';
import { BookingController } from './booking.controller.js';
import { BookingService } from './booking.service.js';
import { BookingRateLimitGuard } from './booking-rate-limit.guard.js';
import { Reflector } from '@nestjs/core';

describe('BookingController', () => {
  let controller: BookingController;
  let bookingService: Record<string, jest.Mock>;

  beforeEach(async () => {
    bookingService = {
      getAvailableSlots: jest.fn(),
      getAvailableDoctors: jest.fn(),
      createBooking: jest.fn(),
      cancelBooking: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [BookingController],
      providers: [
        { provide: BookingService, useValue: bookingService },
        BookingRateLimitGuard,
        Reflector,
      ],
    }).compile();

    controller = module.get<BookingController>(BookingController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /booking/slots', () => {
    it('should return available time slots', async () => {
      const mockSlots = [
        { time: '09:00', available: true },
        { time: '09:30', available: false },
        { time: '10:00', available: true },
      ];
      bookingService.getAvailableSlots.mockResolvedValue(mockSlots);

      const result = await controller.getAvailableSlots('tenant-1', 'd1', '2026-07-01');

      expect(bookingService.getAvailableSlots).toHaveBeenCalledWith('tenant-1', 'd1', '2026-07-01');
      expect(result).toHaveLength(3);
      expect(result[0].time).toBe('09:00');
    });

    it('should return empty array when no slots available', async () => {
      bookingService.getAvailableSlots.mockResolvedValue([]);

      const result = await controller.getAvailableSlots('tenant-1', 'd1', '2026-07-01');

      expect(result).toEqual([]);
    });
  });

  describe('GET /booking/doctors', () => {
    it('should return available doctors', async () => {
      const mockDoctors = [
        { id: 'd1', full_name: 'Dr. Jane Smith', role: 'DOCTOR', availability: { start_time: '08:00', end_time: '16:00' } },
      ];
      bookingService.getAvailableDoctors.mockResolvedValue(mockDoctors);

      const result = await controller.getAvailableDoctors('tenant-1', '2026-07-01');

      expect(bookingService.getAvailableDoctors).toHaveBeenCalledWith('tenant-1', '2026-07-01');
      expect(result).toHaveLength(1);
      expect(result[0].full_name).toBe('Dr. Jane Smith');
    });

    it('should work without date parameter', async () => {
      bookingService.getAvailableDoctors.mockResolvedValue([]);

      await controller.getAvailableDoctors('tenant-1', undefined);

      expect(bookingService.getAvailableDoctors).toHaveBeenCalledWith('tenant-1', undefined);
    });
  });

  describe('POST /booking', () => {
    it('should create a booking', async () => {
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
      const mockResult = {
        success: true,
        appointment_id: 'apt-1',
        scheduled_at: new Date('2026-07-01T10:00:00Z'),
        doctor_name: 'Dr. Jane Smith',
        patient_name: 'John Doe',
        message: 'Appointment booked successfully.',
      };
      bookingService.createBooking.mockResolvedValue(mockResult);

      const result = await controller.createBooking('tenant-1', dto as any);

      expect(bookingService.createBooking).toHaveBeenCalledWith('tenant-1', dto);
      expect(result.success).toBe(true);
      expect(result.appointment_id).toBe('apt-1');
    });
  });

  describe('POST /booking/:id/cancel', () => {
    it('should cancel a booking with the ownership token', async () => {
      const dto = { cancel_token: 'body.sig', reason: 'Patient request' };
      const mockResult = { success: true, message: 'Appointment cancelled successfully.' };
      bookingService.cancelBooking.mockResolvedValue(mockResult);

      const result = await controller.cancelBooking('tenant-1', 'apt-1', dto as any);

      // SEC-09: the full DTO (including cancel_token) is forwarded to the service.
      expect(bookingService.cancelBooking).toHaveBeenCalledWith('tenant-1', 'apt-1', dto);
      expect(result.success).toBe(true);
    });

    it('should forward the DTO even without a reason', async () => {
      const dto = { cancel_token: 'body.sig' };
      bookingService.cancelBooking.mockResolvedValue({ success: true });

      await controller.cancelBooking('tenant-1', 'apt-1', dto as any);

      expect(bookingService.cancelBooking).toHaveBeenCalledWith('tenant-1', 'apt-1', dto);
    });
  });
});
