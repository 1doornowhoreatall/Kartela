import { Test, TestingModule } from '@nestjs/testing';
import { QueueService, QueueItem, QueueStats } from './queue.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('QueueService', () => {
  let service: QueueService;
  let mockPrisma: any;

  const tenantId = 'tenant-1';

  const mockAppointments = [
    {
      id: 'apt-1',
      tenant_id: tenantId,
      scheduled_at: new Date('2026-07-01T09:00:00Z'),
      duration_minutes: 30,
      status: 'CHECKED_IN',
      reason: 'Checkup',
      updated_at: new Date('2026-07-01T09:05:00Z'),
      patient: { full_name: 'John Doe', phone: '+355****4567' },
      doctor: { first_name: 'Jane', last_name: 'Smith' },
    },
    {
      id: 'apt-2',
      tenant_id: tenantId,
      scheduled_at: new Date('2026-07-01T09:30:00Z'),
      duration_minutes: 30,
      status: 'BOOKED',
      reason: 'Follow-up',
      updated_at: new Date('2026-07-01T08:00:00Z'),
      patient: { full_name: 'Jane Doe', phone: '+355****5678' },
      doctor: { first_name: 'Jane', last_name: 'Smith' },
    },
    {
      id: 'apt-3',
      tenant_id: tenantId,
      scheduled_at: new Date('2026-07-01T08:00:00Z'),
      duration_minutes: 30,
      status: 'COMPLETED',
      reason: 'Consultation',
      updated_at: new Date('2026-07-01T08:25:00Z'),
      patient: { full_name: 'Bob Smith', phone: null },
      doctor: { first_name: 'Jane', last_name: 'Smith' },
    },
  ];

  beforeEach(async () => {
    mockPrisma = {
      appointment: {
        findMany: jest.fn().mockResolvedValue(mockAppointments),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      appointmentStatusHistory: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    // Service reads tenant-scoped models via prisma.client (TenantInterceptor context).
    mockPrisma.client = mockPrisma;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueueService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<QueueService>(QueueService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getQueue', () => {
    it('should return queue items with correct structure', async () => {
      const result = await service.getQueue(tenantId);

      expect(mockPrisma.appointment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: tenantId,
            status: { in: ['BOOKED', 'CHECKED_IN', 'IN_CONSULTATION', 'COMPLETED', 'NO_SHOW'] },
          }),
        }),
      );
      expect(result).toHaveLength(3);
    });

    it('should assign queue positions to BOOKED and CHECKED_IN patients', async () => {
      const result = await service.getQueue(tenantId);

      const checkedIn = result.find((r) => r.status === 'CHECKED_IN');
      const booked = result.find((r) => r.status === 'BOOKED');
      const completed = result.find((r) => r.status === 'COMPLETED');

      expect(checkedIn?.queue_position).toBeGreaterThan(0);
      expect(booked?.queue_position).toBeGreaterThan(0);
      expect(completed?.queue_position).toBe(0);
    });

    it('should calculate wait time for CHECKED_IN patients', async () => {
      const result = await service.getQueue(tenantId);

      const checkedIn = result.find((r) => r.status === 'CHECKED_IN');
      expect(checkedIn?.wait_time_minutes).toBeGreaterThanOrEqual(0);
    });

    it('should filter by doctor_id when provided', async () => {
      mockPrisma.appointment.findMany.mockResolvedValue([]);

      await service.getQueue(tenantId, undefined, 'd1');

      const whereArg = mockPrisma.appointment.findMany.mock.calls[0][0].where;
      expect(whereArg.doctor_id).toBe('d1');
    });

    it('should filter by date when provided', async () => {
      mockPrisma.appointment.findMany.mockResolvedValue([]);

      await service.getQueue(tenantId, '2026-07-15', undefined);

      const whereArg = mockPrisma.appointment.findMany.mock.calls[0][0].where;
      // Service converts the date to LOCAL start/end of day (setHours(0,0,0,0)),
      // so compute the expectation the same way — TZ-independent.
      const expectedStartOfDay = new Date('2026-07-15');
      expectedStartOfDay.setHours(0, 0, 0, 0);
      expect(whereArg.scheduled_at.gte).toEqual(expectedStartOfDay);
    });

    it('should format doctor name correctly', async () => {
      const result = await service.getQueue(tenantId);

      expect(result[0].doctor_name).toBe('Jane Smith');
    });

    it('should set checked_in_at for non-BOOKED appointments', async () => {
      const result = await service.getQueue(tenantId);

      const completed = result.find((r) => r.status === 'COMPLETED');
      expect(completed?.checked_in_at).toBeDefined();

      const booked = result.find((r) => r.status === 'BOOKED');
      expect(booked?.checked_in_at).toBeUndefined();
    });
  });

  describe('getQueueStats', () => {
    it('should return correct statistics', async () => {
      mockPrisma.appointment.findFirst.mockResolvedValue(null);

      const result = await service.getQueueStats(tenantId);

      expect(result.total_appointments).toBe(3);
      expect(result.waiting).toBe(1); // CHECKED_IN
      expect(result.in_consultation).toBe(0);
      expect(result.completed).toBe(1);
      expect(result.no_shows).toBe(0);
      expect(result.cancelled).toBe(0);
    });

    it('should calculate average wait time for completed appointments', async () => {
      mockPrisma.appointment.findFirst.mockResolvedValue(null);

      const result = await service.getQueueStats(tenantId);

      // apt-3: scheduled 08:00, updated 08:25 → 25 min wait
      expect(result.avg_wait_minutes).toBe(25);
    });

    it('should return 0 avg wait when no completed appointments', async () => {
      mockPrisma.appointment.findMany.mockResolvedValue([
        { status: 'BOOKED', scheduled_at: new Date(), updated_at: new Date() },
      ]);
      mockPrisma.appointment.findFirst.mockResolvedValue(null);

      const result = await service.getQueueStats(tenantId);

      expect(result.avg_wait_minutes).toBe(0);
    });

    it('should find next available appointment', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 1);
      mockPrisma.appointment.findFirst.mockResolvedValue({ scheduled_at: futureDate });

      const result = await service.getQueueStats(tenantId);

      expect(result.next_available).toBeDefined();
    });

    it('should return undefined next_available when no future appointments', async () => {
      mockPrisma.appointment.findFirst.mockResolvedValue(null);

      const result = await service.getQueueStats(tenantId);

      expect(result.next_available).toBeUndefined();
    });
  });

  describe('getQueueAnalytics', () => {
    it('should return analytics with wait time by hour and heatmap', async () => {
      const result = await service.getQueueAnalytics(tenantId);

      expect(result.waitTimeByHour).toBeDefined();
      expect(result.heatmap).toBeDefined();
      expect(result.overallAvgWait).toBeDefined();
      expect(Array.isArray(result.waitTimeByHour)).toBe(true);
    });

    it('should generate wait time data for hours 7-20', async () => {
      const result = await service.getQueueAnalytics(tenantId);

      expect(result.waitTimeByHour.length).toBe(14); // 7 to 20 inclusive
      expect(result.waitTimeByHour[0].hour).toBe('07:00');
      expect(result.waitTimeByHour[13].hour).toBe('20:00');
    });

    it('should compute wait times from status history', async () => {
      // Service buckets by LOCAL getHours(), so build the timestamps in local
      // time to keep the '09:00' bucket expectation TZ-independent.
      const historyRecords = [
        {
          appointment_id: 'apt-1',
          to_status: 'CHECKED_IN',
          changed_at: new Date(2026, 6, 1, 9, 0, 0),
        },
        {
          appointment_id: 'apt-1',
          to_status: 'IN_CONSULTATION',
          changed_at: new Date(2026, 6, 1, 9, 15, 0),
        },
      ];
      mockPrisma.appointmentStatusHistory.findMany.mockResolvedValue(historyRecords);

      const result = await service.getQueueAnalytics(tenantId);

      // 9:00 hour should have avg wait of 15 minutes
      const nineAm = result.waitTimeByHour.find((h: any) => h.hour === '09:00');
      expect(nineAm?.avg_wait_min).toBe(15);
    });

    it('should count queue length by hour', async () => {
      // Service buckets by LOCAL getHours(); schedule appointments in local time.
      mockPrisma.appointment.findMany.mockResolvedValue([
        { scheduled_at: new Date(2026, 6, 1, 8, 0), status: 'COMPLETED' },
        { scheduled_at: new Date(2026, 6, 1, 9, 0), status: 'CHECKED_IN' },
        { scheduled_at: new Date(2026, 6, 1, 9, 30), status: 'BOOKED' },
      ]);

      const result = await service.getQueueAnalytics(tenantId);

      // apt-1 at 09:00, apt-2 at 09:30, apt-3 at 08:00
      const eightAm = result.waitTimeByHour.find((h: any) => h.hour === '08:00');
      const nineAm = result.waitTimeByHour.find((h: any) => h.hour === '09:00');

      expect(eightAm?.queue_length).toBe(1);
      expect(nineAm?.queue_length).toBe(2);
    });
  });

  describe('updateStatus', () => {
    it('should update appointment status', async () => {
      const apt = mockAppointments[0]; // CHECKED_IN
      mockPrisma.appointment.findFirst.mockResolvedValue(apt);
      mockPrisma.appointment.update.mockResolvedValue({ ...apt, status: 'IN_CONSULTATION' });

      const result = await service.updateStatus(tenantId, 'apt-1', 'IN_CONSULTATION');

      expect(mockPrisma.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'apt-1' },
          data: expect.objectContaining({ status: 'IN_CONSULTATION' }),
        }),
      );
      expect(result.success).toBe(true);
      expect(result.status).toBe('IN_CONSULTATION');
    });

    it('should throw NotFoundException if appointment not found', async () => {
      mockPrisma.appointment.findFirst.mockResolvedValue(null);

      await expect(
        service.updateStatus(tenantId, 'nonexistent', 'CHECKED_IN'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid transition', async () => {
      const apt = mockAppointments[2]; // COMPLETED
      mockPrisma.appointment.findFirst.mockResolvedValue(apt);

      await expect(
        service.updateStatus(tenantId, 'apt-3', 'CHECKED_IN'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow BOOKED → CHECKED_IN transition', async () => {
      const bookedApt = mockAppointments[1]; // BOOKED
      mockPrisma.appointment.findFirst.mockResolvedValue(bookedApt);
      mockPrisma.appointment.update.mockResolvedValue({ ...bookedApt, status: 'CHECKED_IN' });

      const result = await service.updateStatus(tenantId, 'apt-2', 'CHECKED_IN');

      expect(result.success).toBe(true);
    });

    it('should allow BOOKED → CANCELLED transition', async () => {
      const bookedApt = mockAppointments[1]; // BOOKED
      mockPrisma.appointment.findFirst.mockResolvedValue(bookedApt);
      mockPrisma.appointment.update.mockResolvedValue({ ...bookedApt, status: 'CANCELLED' });

      const result = await service.updateStatus(tenantId, 'apt-2', 'CANCELLED');

      expect(result.success).toBe(true);
    });

    it('should allow BOOKED → NO_SHOW transition', async () => {
      const bookedApt = mockAppointments[1]; // BOOKED
      mockPrisma.appointment.findFirst.mockResolvedValue(bookedApt);
      mockPrisma.appointment.update.mockResolvedValue({ ...bookedApt, status: 'NO_SHOW' });

      const result = await service.updateStatus(tenantId, 'apt-2', 'NO_SHOW');

      expect(result.success).toBe(true);
    });

    it('should allow CHECKED_IN → IN_CONSULTATION transition', async () => {
      const checkedInApt = mockAppointments[0]; // CHECKED_IN
      mockPrisma.appointment.findFirst.mockResolvedValue(checkedInApt);
      mockPrisma.appointment.update.mockResolvedValue({ ...checkedInApt, status: 'IN_CONSULTATION' });

      const result = await service.updateStatus(tenantId, 'apt-1', 'IN_CONSULTATION');

      expect(result.success).toBe(true);
    });

    it('should allow IN_CONSULTATION → COMPLETED transition', async () => {
      const inConsultApt = {
        ...mockAppointments[0],
        status: 'IN_CONSULTATION',
      };
      mockPrisma.appointment.findFirst.mockResolvedValue(inConsultApt);
      mockPrisma.appointment.update.mockResolvedValue({ ...inConsultApt, status: 'COMPLETED' });

      const result = await service.updateStatus(tenantId, 'apt-1', 'COMPLETED');

      expect(result.success).toBe(true);
    });

    it('should reject COMPLETED → BOOKED transition', async () => {
      const completedApt = mockAppointments[2]; // COMPLETED
      mockPrisma.appointment.findFirst.mockResolvedValue(completedApt);

      await expect(
        service.updateStatus(tenantId, 'apt-3', 'BOOKED'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should append notes when provided', async () => {
      const apt = mockAppointments[0]; // CHECKED_IN
      mockPrisma.appointment.findFirst.mockResolvedValue(apt);
      mockPrisma.appointment.update.mockResolvedValue({ ...apt, status: 'IN_CONSULTATION' });

      await service.updateStatus(tenantId, 'apt-1', 'IN_CONSULTATION', 'Patient ready');

      expect(mockPrisma.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            notes: expect.stringContaining('Patient ready'),
          }),
        }),
      );
    });

    it('should not modify notes when not provided', async () => {
      const apt = mockAppointments[0]; // CHECKED_IN
      mockPrisma.appointment.findFirst.mockResolvedValue(apt);
      mockPrisma.appointment.update.mockResolvedValue({ ...apt, status: 'IN_CONSULTATION' });

      await service.updateStatus(tenantId, 'apt-1', 'IN_CONSULTATION');

      const updateData = mockPrisma.appointment.update.mock.calls[0][0];
      expect(updateData.data.notes).toBeUndefined();
    });

    it('should return patient and doctor names in result', async () => {
      const apt = mockAppointments[0];
      mockPrisma.appointment.findFirst.mockResolvedValue(apt);
      mockPrisma.appointment.update.mockResolvedValue({ ...apt, status: 'IN_CONSULTATION' });

      const result = await service.updateStatus(tenantId, 'apt-1', 'IN_CONSULTATION');

      expect(result.patient_name).toBe('John Doe');
      expect(result.doctor_name).toBe('Jane Smith');
    });
  });
});
