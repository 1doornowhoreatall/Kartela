import { Test, TestingModule } from '@nestjs/testing';
import { RecallController } from './recall.controller.js';
import { RecallService, RecallSendResult } from './recall.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';

const mockPrisma = { client: {} };

describe('RecallController', () => {
  let controller: RecallController;
  let recallService: Record<string, jest.Mock>;

  beforeEach(async () => {
    recallService = {
      findDueForRecall: jest.fn(),
      sendReminders: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [RecallController],
      providers: [
        { provide: RecallService, useValue: recallService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .overrideInterceptor(AuditInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<RecallController>(RecallController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /recall/due', () => {
    it('should return patients due for recall', async () => {
      const mockPatients = [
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
      ];
      recallService.findDueForRecall.mockResolvedValue(mockPatients);

      const result = await controller.getDuePatients('tenant-1');

      expect(recallService.findDueForRecall).toHaveBeenCalledWith('tenant-1');
      expect(result).toHaveLength(1);
      expect(result[0].patient_id).toBe('p1');
      expect(result[0].days_since_last).toBe(120);
    });

    it('should return empty array when no patients due', async () => {
      recallService.findDueForRecall.mockResolvedValue([]);

      const result = await controller.getDuePatients('tenant-1');

      expect(result).toEqual([]);
    });
  });

  describe('POST /recall/send', () => {
    it('should send reminders and return summary', async () => {
      const mockResults: RecallSendResult[] = [
        { patient_id: 'p1', patient_name: 'John Doe', channel: 'IN_APP', status: 'SENT' },
        { patient_id: 'p2', patient_name: 'Jane Doe', channel: 'IN_APP', status: 'SENT' },
        { patient_id: 'p3', patient_name: 'Bob Smith', channel: 'IN_APP', status: 'FAILED', error: 'No user account' },
      ];
      recallService.sendReminders.mockResolvedValue(mockResults);

      const dto = { patient_ids: ['p1', 'p2', 'p3'], channel: 'IN_APP' as const };
      const result = await controller.sendReminders('tenant-1', dto as any);

      expect(recallService.sendReminders).toHaveBeenCalledWith('tenant-1', dto);
      expect(result.total).toBe(3);
      expect(result.sent).toBe(2);
      expect(result.failed).toBe(1);
      expect(result.results).toEqual(mockResults);
    });

    it('should handle SMS channel', async () => {
      const mockResults: RecallSendResult[] = [
        { patient_id: 'p1', patient_name: 'John Doe', channel: 'SMS', status: 'SENT' },
      ];
      recallService.sendReminders.mockResolvedValue(mockResults);

      const dto = { patient_ids: ['p1'], channel: 'SMS' as const };
      const result = await controller.sendReminders('tenant-1', dto as any);

      expect(result.sent).toBe(1);
      expect(result.results[0].channel).toBe('SMS');
    });

    it('should handle empty results', async () => {
      recallService.sendReminders.mockResolvedValue([]);

      const dto = { patient_ids: ['nonexistent'] };
      const result = await controller.sendReminders('tenant-1', dto as any);

      expect(result.total).toBe(0);
      expect(result.sent).toBe(0);
      expect(result.failed).toBe(0);
    });
  });
});
