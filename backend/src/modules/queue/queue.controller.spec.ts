import { Test, TestingModule } from '@nestjs/testing';
import { QueueController } from './queue.controller.js';
import { QueueService } from './queue.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';

const mockPrisma = { client: {} };

describe('QueueController', () => {
  let controller: QueueController;
  let queueService: Record<string, jest.Mock>;

  beforeEach(async () => {
    queueService = {
      getQueue: jest.fn(),
      getQueueStats: jest.fn(),
      updateStatus: jest.fn(),
      getQueueAnalytics: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [QueueController],
      providers: [
        { provide: QueueService, useValue: queueService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .overrideInterceptor(AuditInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<QueueController>(QueueController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /queue', () => {
    it('should return current queue', async () => {
      const mockQueue = [
        { id: 'apt-1', patient_name: 'John', status: 'CHECKED_IN', queue_position: 1 },
      ];
      queueService.getQueue.mockResolvedValue(mockQueue);

      const result = await controller.getQueue('tenant-1', undefined, undefined);

      expect(queueService.getQueue).toHaveBeenCalledWith('tenant-1', undefined, undefined);
      expect(result).toHaveLength(1);
    });

    it('should pass date and doctor_id filters', async () => {
      queueService.getQueue.mockResolvedValue([]);

      await controller.getQueue('tenant-1', '2026-07-01', 'd1');

      expect(queueService.getQueue).toHaveBeenCalledWith('tenant-1', '2026-07-01', 'd1');
    });
  });

  describe('GET /queue/stats', () => {
    it('should return queue statistics', async () => {
      const mockStats = {
        total_appointments: 10,
        waiting: 3,
        in_consultation: 1,
        completed: 5,
        no_shows: 1,
        cancelled: 0,
        avg_wait_minutes: 15,
      };
      queueService.getQueueStats.mockResolvedValue(mockStats);

      const result = await controller.getQueueStats('tenant-1', undefined);

      expect(queueService.getQueueStats).toHaveBeenCalledWith('tenant-1', undefined);
      expect(result.total_appointments).toBe(10);
      expect(result.waiting).toBe(3);
    });

    it('should pass date filter', async () => {
      queueService.getQueueStats.mockResolvedValue({});

      await controller.getQueueStats('tenant-1', '2026-07-01');

      expect(queueService.getQueueStats).toHaveBeenCalledWith('tenant-1', '2026-07-01');
    });
  });

  describe('POST /queue/:id/checkin', () => {
    it('should check in a patient', async () => {
      queueService.updateStatus.mockResolvedValue({ success: true, status: 'CHECKED_IN' });

      const result = await controller.checkIn('tenant-1', 'apt-1');

      expect(queueService.updateStatus).toHaveBeenCalledWith('tenant-1', 'apt-1', 'CHECKED_IN');
      expect(result.status).toBe('CHECKED_IN');
    });
  });

  describe('POST /queue/:id/start', () => {
    it('should start consultation', async () => {
      queueService.updateStatus.mockResolvedValue({ success: true, status: 'IN_CONSULTATION' });

      const result = await controller.startConsultation('tenant-1', 'apt-1');

      expect(queueService.updateStatus).toHaveBeenCalledWith('tenant-1', 'apt-1', 'IN_CONSULTATION');
      expect(result.status).toBe('IN_CONSULTATION');
    });
  });

  describe('POST /queue/:id/complete', () => {
    it('should complete an appointment', async () => {
      queueService.updateStatus.mockResolvedValue({ success: true, status: 'COMPLETED' });

      const result = await controller.completeAppointment('tenant-1', 'apt-1');

      expect(queueService.updateStatus).toHaveBeenCalledWith('tenant-1', 'apt-1', 'COMPLETED');
      expect(result.status).toBe('COMPLETED');
    });
  });

  describe('GET /queue/analytics', () => {
    it('should return queue analytics', async () => {
      const mockAnalytics = {
        waitTimeByHour: [{ hour: '08:00', avg_wait_min: 10, queue_length: 2 }],
        heatmap: [{ day: 'E hënë', hour: '09:00', value: 3 }],
        overallAvgWait: 12,
      };
      queueService.getQueueAnalytics.mockResolvedValue(mockAnalytics);

      const result = await controller.getQueueAnalytics('tenant-1', undefined);

      expect(queueService.getQueueAnalytics).toHaveBeenCalledWith('tenant-1', undefined);
      expect(result.overallAvgWait).toBe(12);
    });
  });

  describe('POST /queue/:id/noshow', () => {
    it('should mark appointment as no-show', async () => {
      queueService.updateStatus.mockResolvedValue({ success: true, status: 'NO_SHOW' });

      const result = await controller.markNoShow('tenant-1', 'apt-1');

      expect(queueService.updateStatus).toHaveBeenCalledWith('tenant-1', 'apt-1', 'NO_SHOW');
      expect(result.status).toBe('NO_SHOW');
    });
  });

  describe('PATCH /queue/:id/status', () => {
    it('should update status with notes', async () => {
      const dto = { status: 'CANCELLED' as any, notes: 'Patient requested' };
      queueService.updateStatus.mockResolvedValue({ success: true, status: 'CANCELLED' });

      const result = await controller.updateStatus('tenant-1', 'apt-1', dto);

      expect(queueService.updateStatus).toHaveBeenCalledWith(
        'tenant-1',
        'apt-1',
        'CANCELLED',
        'Patient requested',
      );
      expect(result.status).toBe('CANCELLED');
    });
  });
});
