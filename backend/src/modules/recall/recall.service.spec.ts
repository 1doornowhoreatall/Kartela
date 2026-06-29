import { Test, TestingModule } from '@nestjs/testing';
import { RecallService, RecallPatient, RecallSendResult } from './recall.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationService } from '../notification/notification.service.js';
import { SmsService } from '../sms/sms.service.js';
import { NotFoundException, HttpException } from '@nestjs/common';

describe('RecallService', () => {
  let service: RecallService;
  let mockPrisma: any;
  let notificationService: Record<string, jest.Mock>;
  let smsService: Record<string, jest.Mock>;

  const tenantId = 'tenant-1';

  const mockTenant = {
    id: tenantId,
    name: 'Test Clinic',
    recall_days: 90,
  };

  const mockDuePatients: RecallPatient[] = [
    {
      patient_id: 'p1',
      patient_name: 'John Doe',
      patient_phone: '+355691234567',
      patient_email: 'john@example.com',
      last_appointment_id: 'a1',
      last_appointment_date: new Date('2026-01-01'),
      days_since_last: 120,
      doctor_id: 'd1',
      doctor_name: 'Dr. Smith',
      recall_threshold: 90,
    },
    {
      patient_id: 'p2',
      patient_name: 'Jane Doe',
      patient_phone: '+355692345678',
      patient_email: null,
      last_appointment_id: 'a2',
      last_appointment_date: new Date('2026-02-01'),
      days_since_last: 90,
      doctor_id: 'd1',
      doctor_name: 'Dr. Smith',
      recall_threshold: 90,
    },
  ];

  beforeEach(async () => {
    notificationService = {
      create: jest.fn().mockResolvedValue({ id: 'n1' }),
    };

    smsService = {
      sendSms: jest.fn().mockResolvedValue({ success: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecallService,
        {
          provide: PrismaService,
          useValue: {
            runWithoutRls: jest.fn(),
          },
        },
        { provide: NotificationService, useValue: notificationService },
        { provide: SmsService, useValue: smsService },
      ],
    }).compile();

    service = module.get<RecallService>(RecallService);
    mockPrisma = module.get(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findDueForRecall', () => {
    it('should return patients whose last completed appointment is older than recall_days', async () => {
      mockPrisma.runWithoutRls
        .mockImplementationOnce(async (_fn: any) => mockTenant)
        .mockImplementationOnce(async (_fn: any) => mockDuePatients);

      const result = await service.findDueForRecall(tenantId);

      expect(result).toHaveLength(2);
      expect(result[0].patient_id).toBe('p1');
      expect(result[0].days_since_last).toBe(120);
      expect(result[0].recall_threshold).toBe(90);
    });

    it('should throw NotFoundException when tenant not found', async () => {
      mockPrisma.runWithoutRls.mockImplementationOnce(async (_fn: any) => null);

      await expect(service.findDueForRecall('nonexistent-tenant')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should use default 90 days when recall_days is null', async () => {
      mockPrisma.runWithoutRls
        .mockImplementationOnce(async (_fn: any) => ({ ...mockTenant, recall_days: null }))
        .mockImplementationOnce(async (_fn: any) => mockDuePatients);

      const result = await service.findDueForRecall(tenantId);

      expect(result).toBeDefined();
    });

    it('should return empty array when no patients are due', async () => {
      mockPrisma.runWithoutRls
        .mockImplementationOnce(async (_fn: any) => mockTenant)
        .mockImplementationOnce(async (_fn: any) => []);

      const result = await service.findDueForRecall(tenantId);

      expect(result).toEqual([]);
    });

    it('should throw HttpException on database error', async () => {
      mockPrisma.runWithoutRls
        .mockImplementationOnce(async (_fn: any) => mockTenant)
        .mockImplementationOnce(async (_fn: any) => {
          throw new Error('DB error');
        });

      await expect(service.findDueForRecall(tenantId)).rejects.toThrow(HttpException);
    });
  });

  describe('sendReminders', () => {
    it('should send IN_APP notifications to linked users', async () => {
      const linkedUser = { id: 'u1' };

      // Mock findDueForRecall internally
      mockPrisma.runWithoutRls
        // First call: get tenant
        .mockImplementationOnce(async (_fn: any) => mockTenant)
        // Second call: query due patients (returns only p1 to match dto)
        .mockImplementationOnce(async (_fn: any) => [mockDuePatients[0]])
        // Third call: find linked user
        .mockImplementationOnce(async (_fn: any) => linkedUser)
        // Fourth call: create recall log
        .mockImplementationOnce(async (_fn: any) => ({ id: 'rl1' }));

      const dto = { patient_ids: ['p1'], channel: 'IN_APP' as const };
      const result = await service.sendReminders(tenantId, dto);

      expect(result).toHaveLength(1);
      expect(result[0].status).toBe('SENT');
      expect(result[0].channel).toBe('IN_APP');
      expect(result[0].patient_id).toBe('p1');
      expect(notificationService.create).toHaveBeenCalled();
    });

    it('should send SMS when channel is SMS and patient has phone', async () => {
      mockPrisma.runWithoutRls
        .mockImplementationOnce(async (_fn: any) => mockTenant)
        .mockImplementationOnce(async (_fn: any) => [mockDuePatients[0]])
        .mockImplementationOnce(async (_fn: any) => ({ id: 'rl1' }));

      const dto = { patient_ids: ['p1'], channel: 'SMS' as const };
      const result = await service.sendReminders(tenantId, dto);

      expect(result[0].status).toBe('SENT');
      expect(smsService.sendSms).toHaveBeenCalledWith(
        tenantId,
        expect.objectContaining({
          phone: '+355691234567',
          message: expect.stringContaining('Kartela.al'),
        }),
      );
    });

    it('should handle patient with no phone for SMS channel', async () => {
      const patientNoPhone = { ...mockDuePatients[0], patient_phone: null };
      mockPrisma.runWithoutRls
        .mockImplementationOnce(async (_fn: any) => mockTenant)
        .mockImplementationOnce(async (_fn: any) => [patientNoPhone])
        .mockImplementationOnce(async (_fn: any) => ({ id: 'rl1' }));

      const dto = { patient_ids: ['p1'], channel: 'SMS' as const };
      const result = await service.sendReminders(tenantId, dto);

      expect(result[0].error).toBe('No phone number available');
    });

    it('should handle patient with no linked user for IN_APP', async () => {
      mockPrisma.runWithoutRls
        .mockImplementationOnce(async (_fn: any) => mockTenant)
        .mockImplementationOnce(async (_fn: any) => [mockDuePatients[0]])
        .mockImplementationOnce(async (_fn: any) => null) // No linked user
        .mockImplementationOnce(async (_fn: any) => ({ id: 'rl1' }));

      const dto = { patient_ids: ['p1'], channel: 'IN_APP' as const };
      const result = await service.sendReminders(tenantId, dto);

      expect(result[0].status).toBe('SENT');
      expect(notificationService.create).not.toHaveBeenCalled();
    });

    it('should mark FAILED when an error occurs', async () => {
      mockPrisma.runWithoutRls
        .mockImplementationOnce(async (_fn: any) => mockTenant)
        .mockImplementationOnce(async (_fn: any) => [mockDuePatients[0]])
        .mockImplementationOnce(async (_fn: any) => {
          throw new Error('Notification service down');
        });

      const dto = { patient_ids: ['p1'], channel: 'IN_APP' as const };
      const result = await service.sendReminders(tenantId, dto);

      expect(result[0].status).toBe('FAILED');
      expect(result[0].error).toBeDefined();
    });

    it('should default channel to IN_APP when not specified', async () => {
      mockPrisma.runWithoutRls
        .mockImplementationOnce(async (_fn: any) => mockTenant)
        .mockImplementationOnce(async (_fn: any) => [mockDuePatients[0]])
        .mockImplementationOnce(async (_fn: any) => null)
        .mockImplementationOnce(async (_fn: any) => ({ id: 'rl1' }));

      const dto = { patient_ids: ['p1'] };
      const result = await service.sendReminders(tenantId, dto as any);

      expect(result[0].channel).toBe('IN_APP');
    });

    it('should skip patients not in the due list', async () => {
      mockPrisma.runWithoutRls
        .mockImplementationOnce(async (_fn: any) => mockTenant)
        .mockImplementationOnce(async (_fn: any) => [mockDuePatients[0]]); // Only p1 is due

      const dto = { patient_ids: ['p1', 'nonexistent'], channel: 'IN_APP' as const };
      const result = await service.sendReminders(tenantId, dto);

      expect(result).toHaveLength(1);
      expect(result[0].patient_id).toBe('p1');
    });
  });

  describe('processRecallSweep', () => {
    it('should process all active tenants and create notifications', async () => {
      const tenants = [
        { id: 't1', name: 'Clinic A', recall_days: 90 },
        { id: 't2', name: 'Clinic B', recall_days: null },
      ];

      const duePatientsT1 = [
        {
          patient_id: 'p1',
          patient_name: 'John Doe',
          last_appointment_id: 'a1',
          last_appointment_date: new Date('2026-01-01'),
          doctor_id: 'd1',
          days_since_last: 120,
        },
      ];

      const staffUsers = [{ id: 's1' }, { id: 's2' }];

      let callIndex = 0;
      mockPrisma.runWithoutRls.mockImplementation(async (_fn: any) => {
        callIndex++;
        // Call 1: get all tenants
        if (callIndex === 1) return tenants;
        // Calls for tenant t1:
        // Call 2: get due patients for t1
        if (callIndex === 2) return duePatientsT1;
        // Call 3: check recent recall log for p1 in t1
        if (callIndex === 3) return null;
        // Call 4: get staff users for t1
        if (callIndex === 4) return staffUsers;
        // Calls 5-6: create notifications for s1, s2
        if (callIndex === 5) return { id: 'n1' };
        if (callIndex === 6) return { id: 'n2' };
        // Call 7: create recall log for p1 in t1
        if (callIndex === 7) return { id: 'rl1' };
        // Calls for tenant t2:
        // Call 8: get due patients for t2
        if (callIndex === 8) return [];
        return null;
      });

      const result = await service.processRecallSweep();

      expect(result.tenants_processed).toBe(2);
      expect(result.notifications_created).toBe(1); // 1 patient processed (2 staff notifications but counter is per patient)
    });

    it('should skip patients with recent recall within 7 days', async () => {
      const tenants = [{ id: 't1', name: 'Clinic A', recall_days: 90 }];
      const duePatients = [
        {
          patient_id: 'p1',
          patient_name: 'John Doe',
          last_appointment_id: 'a1',
          last_appointment_date: new Date('2026-01-01'),
          doctor_id: 'd1',
          days_since_last: 120,
        },
      ];

      let callIndex = 0;
      mockPrisma.runWithoutRls.mockImplementation(async (_fn: any) => {
        callIndex++;
        if (callIndex === 1) return tenants;
        if (callIndex === 2) return duePatients;
        if (callIndex === 3) return { id: 'recent-rl' }; // Recent recall found
        return null;
      });

      const result = await service.processRecallSweep();

      expect(result.tenants_processed).toBe(1);
      expect(result.notifications_created).toBe(0);
    });
  });
});
