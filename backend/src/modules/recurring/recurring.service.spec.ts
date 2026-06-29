import { Test, TestingModule } from '@nestjs/testing';
import { RecurringService } from './recurring.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotFoundException } from '@nestjs/common';

describe('RecurringService', () => {
  let service: RecurringService;
  let mockPrisma: any;

  const tenantId = 'tenant-1';
  const mockRecurring = {
    id: 'ra1',
    tenant_id: tenantId,
    patient_id: 'p1',
    doctor_id: 'd1',
    frequency: 'MONTHLY',
    interval_days: 30,
    start_date: new Date('2026-07-01'),
    end_date: null,
    occurrences: 12,
    generated_count: 0,
    active: true,
    reason: 'Checkup',
    duration_minutes: 30,
    created_by: 'user-1',
  };

  beforeEach(async () => {
    mockPrisma = {
      client: {
        recurringAppointment: {
          create: jest.fn().mockResolvedValue(mockRecurring),
          findUnique: jest.fn(),
          findMany: jest.fn(),
          update: jest.fn(),
        },
        appointment: {
          create: jest.fn(),
        },
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecurringService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<RecurringService>(RecurringService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a recurring appointment series with correct interval', async () => {
      mockPrisma.client.appointment.create.mockResolvedValue({ id: 'apt1' });

      const data = {
        patient_id: 'p1',
        doctor_id: 'd1',
        frequency: 'MONTHLY',
        start_date: '2026-07-01',
        reason: 'Checkup',
        duration_minutes: 30,
      };

      const result = await service.create(tenantId, data, 'user-1');

      expect(mockPrisma.client.recurringAppointment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            frequency: 'MONTHLY',
            interval_days: 30,
            occurrences: 12,
            created_by: 'user-1',
          }),
        }),
      );
      expect(result).toEqual(mockRecurring);
    });

    it('should calculate correct interval for WEEKLY frequency', async () => {
      mockPrisma.client.appointment.create.mockResolvedValue({ id: 'apt1' });

      const data = {
        patient_id: 'p1',
        doctor_id: 'd1',
        frequency: 'WEEKLY',
        start_date: '2026-07-01',
      };

      await service.create(tenantId, data, 'user-1');

      expect(mockPrisma.client.recurringAppointment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ interval_days: 7 }),
        }),
      );
    });

    it('should calculate correct interval for BIWEEKLY frequency', async () => {
      mockPrisma.client.appointment.create.mockResolvedValue({ id: 'apt1' });

      const data = {
        patient_id: 'p1',
        doctor_id: 'd1',
        frequency: 'BIWEEKLY',
        start_date: '2026-07-01',
      };

      await service.create(tenantId, data, 'user-1');

      expect(mockPrisma.client.recurringAppointment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ interval_days: 14 }),
        }),
      );
    });

    it('should calculate correct interval for QUARTERLY frequency', async () => {
      mockPrisma.client.appointment.create.mockResolvedValue({ id: 'apt1' });

      const data = {
        patient_id: 'p1',
        doctor_id: 'd1',
        frequency: 'QUARTERLY',
        start_date: '2026-07-01',
      };

      await service.create(tenantId, data, 'user-1');

      expect(mockPrisma.client.recurringAppointment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ interval_days: 90 }),
        }),
      );
    });

    it('should calculate correct interval for YEARLY frequency', async () => {
      mockPrisma.client.appointment.create.mockResolvedValue({ id: 'apt1' });

      const data = {
        patient_id: 'p1',
        doctor_id: 'd1',
        frequency: 'YEARLY',
        start_date: '2026-07-01',
      };

      await service.create(tenantId, data, 'user-1');

      expect(mockPrisma.client.recurringAppointment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ interval_days: 365 }),
        }),
      );
    });

    it('should default to 30 days for unknown frequency', async () => {
      mockPrisma.client.appointment.create.mockResolvedValue({ id: 'apt1' });

      const data = {
        patient_id: 'p1',
        doctor_id: 'd1',
        frequency: 'UNKNOWN',
        start_date: '2026-07-01',
      };

      await service.create(tenantId, data as any, 'user-1');

      expect(mockPrisma.client.recurringAppointment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ interval_days: 30 }),
        }),
      );
    });

    it('should generate the first appointment immediately', async () => {
      mockPrisma.client.recurringAppointment.findUnique.mockResolvedValue(mockRecurring);
      mockPrisma.client.appointment.create.mockResolvedValue({ id: 'apt1' });
      mockPrisma.client.recurringAppointment.update.mockResolvedValue({
        ...mockRecurring,
        generated_count: 1,
      });

      const data = {
        patient_id: 'p1',
        doctor_id: 'd1',
        frequency: 'MONTHLY',
        start_date: '2026-07-01',
        reason: 'Checkup',
      };

      await service.create(tenantId, data, 'user-1');

      expect(mockPrisma.client.appointment.create).toHaveBeenCalled();
    });

    it('should default occurrences to 12 and duration to 30', async () => {
      mockPrisma.client.appointment.create.mockResolvedValue({ id: 'apt1' });

      const data = {
        patient_id: 'p1',
        doctor_id: 'd1',
        frequency: 'MONTHLY',
        start_date: '2026-07-01',
      };

      await service.create(tenantId, data, 'user-1');

      expect(mockPrisma.client.recurringAppointment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            occurrences: 12,
            duration_minutes: 30,
          }),
        }),
      );
    });
  });

  describe('generateNextAppointment', () => {
    it('should generate next appointment and increment count', async () => {
      mockPrisma.client.recurringAppointment.findUnique.mockResolvedValue(mockRecurring);
      mockPrisma.client.appointment.create.mockResolvedValue({ id: 'apt-new' });
      mockPrisma.client.recurringAppointment.update.mockResolvedValue({
        ...mockRecurring,
        generated_count: 1,
      });

      const result = await service.generateNextAppointment('ra1', tenantId);

      expect(mockPrisma.client.appointment.create).toHaveBeenCalled();
      expect(mockPrisma.client.recurringAppointment.update).toHaveBeenCalledWith({
        where: { id: 'ra1' },
        data: { generated_count: { increment: 1 } },
      });
      expect(result).toEqual({ id: 'apt-new' });
    });

    it('should return null if recurring series not found', async () => {
      mockPrisma.client.recurringAppointment.findUnique.mockResolvedValue(null);

      const result = await service.generateNextAppointment('nonexistent', tenantId);

      expect(result).toBeNull();
    });

    it('should return null and deactivate if series is inactive', async () => {
      mockPrisma.client.recurringAppointment.findUnique.mockResolvedValue({
        ...mockRecurring,
        active: false,
      });

      const result = await service.generateNextAppointment('ra1', tenantId);

      expect(result).toBeNull();
    });

    it('should return null and deactivate if end_date has passed', async () => {
      mockPrisma.client.recurringAppointment.findUnique.mockResolvedValue({
        ...mockRecurring,
        end_date: new Date('2020-01-01'),
      });
      mockPrisma.client.recurringAppointment.update.mockResolvedValue({
        ...mockRecurring,
        active: false,
      });

      const result = await service.generateNextAppointment('ra1', tenantId);

      expect(result).toBeNull();
      expect(mockPrisma.client.recurringAppointment.update).toHaveBeenCalledWith({
        where: { id: 'ra1' },
        data: { active: false },
      });
    });

    it('should return null and deactivate if all occurrences generated', async () => {
      mockPrisma.client.recurringAppointment.findUnique.mockResolvedValue({
        ...mockRecurring,
        generated_count: 12,
        occurrences: 12,
      });
      mockPrisma.client.recurringAppointment.update.mockResolvedValue({
        ...mockRecurring,
        active: false,
      });

      const result = await service.generateNextAppointment('ra1', tenantId);

      expect(result).toBeNull();
      expect(mockPrisma.client.recurringAppointment.update).toHaveBeenCalledWith({
        where: { id: 'ra1' },
        data: { active: false },
      });
    });
  });

  describe('findAll', () => {
    it('should return all recurring series for tenant with relations', async () => {
      const mockSeries = [
        { ...mockRecurring, patient: { full_name: 'John' }, doctor: { first_name: 'Dr.' } },
      ];
      mockPrisma.client.recurringAppointment.findMany.mockResolvedValue(mockSeries);

      const result = await service.findAll(tenantId);

      expect(mockPrisma.client.recurringAppointment.findMany).toHaveBeenCalledWith({
        where: { tenant_id: tenantId },
        include: { patient: true, doctor: true },
        orderBy: { created_at: 'desc' },
      });
      expect(result).toHaveLength(1);
    });
  });

  describe('findOne', () => {
    it('should return a recurring series with appointments', async () => {
      const mockWithAppointments = {
        ...mockRecurring,
        patient: {},
        doctor: {},
        appointments: [{ id: 'apt1', scheduled_at: new Date() }],
      };
      mockPrisma.client.recurringAppointment.findUnique.mockResolvedValue(mockWithAppointments);

      const result = await service.findOne(tenantId, 'ra1');

      expect(result.appointments).toHaveLength(1);
    });

    it('should throw NotFoundException if series belongs to different tenant', async () => {
      mockPrisma.client.recurringAppointment.findUnique.mockResolvedValue({
        ...mockRecurring,
        tenant_id: 'other-tenant',
      });

      await expect(service.findOne(tenantId, 'ra1')).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if series not found', async () => {
      mockPrisma.client.recurringAppointment.findUnique.mockResolvedValue(null);

      await expect(service.findOne(tenantId, 'nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('deactivate', () => {
    it('should deactivate a recurring series', async () => {
      mockPrisma.client.recurringAppointment.update.mockResolvedValue({
        ...mockRecurring,
        active: false,
      });

      const result = await service.deactivate(tenantId, 'ra1');

      expect(mockPrisma.client.recurringAppointment.update).toHaveBeenCalledWith({
        where: { id: 'ra1' },
        data: { active: false },
      });
      expect(result.active).toBe(false);
    });
  });

  describe('generateUpcoming', () => {
    it('should generate appointments for series within 7 days of next slot', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 3); // 3 days from now

      const activeSeries = [
        {
          ...mockRecurring,
          start_date: new Date(),
          generated_count: 0,
          interval_days: 30,
        },
      ];
      mockPrisma.client.recurringAppointment.findMany.mockResolvedValue(activeSeries);
      mockPrisma.client.recurringAppointment.findUnique.mockResolvedValue(activeSeries[0]);
      mockPrisma.client.appointment.create.mockResolvedValue({ id: 'apt-new' });
      mockPrisma.client.recurringAppointment.update.mockResolvedValue({
        ...activeSeries[0],
        generated_count: 1,
      });

      const result = await service.generateUpcoming();

      expect(result.generated).toBe(1);
    });

    it('should not generate for series whose next slot is more than 7 days away', async () => {
      const activeSeries = [
        {
          ...mockRecurring,
          start_date: new Date(),
          generated_count: 0,
          interval_days: 365, // Next slot is 365 days away
        },
      ];
      mockPrisma.client.recurringAppointment.findMany.mockResolvedValue(activeSeries);

      const result = await service.generateUpcoming();

      expect(result.generated).toBe(0);
    });

    it('should return 0 when no active series exist', async () => {
      mockPrisma.client.recurringAppointment.findMany.mockResolvedValue([]);

      const result = await service.generateUpcoming();

      expect(result.generated).toBe(0);
    });
  });
});
