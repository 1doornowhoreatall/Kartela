import { Test, TestingModule } from '@nestjs/testing';
import { AuditController } from './audit.controller.js';
import { AuditService } from './audit.service.js';
import { AuditRetentionService } from './audit-retention.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';

const mockPrisma = { client: {} };

describe('AuditController', () => {
  let controller: AuditController;
  let auditService: Record<string, jest.Mock>;
  let retentionService: Record<string, jest.Mock>;

  beforeEach(async () => {
    auditService = {
      findTenantAuditLogs: jest.fn(),
    };

    retentionService = {
      getStats: jest.fn(),
      purgeOldLogs: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuditController],
      providers: [
        { provide: AuditService, useValue: auditService },
        { provide: AuditRetentionService, useValue: retentionService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<AuditController>(AuditController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /audit', () => {
    it('should return paginated audit logs', async () => {
      const mockResult = {
        data: [{ id: 'log-1', action: 'LOGIN', target_table: 'users' }],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      };
      auditService.findTenantAuditLogs.mockResolvedValue(mockResult);

      const result = await controller.getAuditLogs('tenant-1', { role: 'CLINIC_OWNER' }, { page: 1, limit: 20 });

      expect(auditService.findTenantAuditLogs).toHaveBeenCalledWith('tenant-1', { role: 'CLINIC_OWNER' }, { page: 1, limit: 20 });
      expect(result.data).toHaveLength(1);
    });

    it('should pass filter query parameters', async () => {
      auditService.findTenantAuditLogs.mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } });

      await controller.getAuditLogs('tenant-1', { role: 'CLINIC_OWNER' }, {
        page: 1,
        limit: 20,
        action: 'LOGIN',
        target_table: 'users',
        from: '2026-01-01',
        to: '2026-06-27',
      } as any);

      expect(auditService.findTenantAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        { role: 'CLINIC_OWNER' },
        expect.objectContaining({ action: 'LOGIN', target_table: 'users' }),
      );
    });
  });

  describe('GET /audit/retention/stats', () => {
    it('should return retention statistics', async () => {
      const mockStats = {
        total_logs: 1500,
        oldest_log: '2025-06-01',
        newest_log: '2026-06-27',
        size_mb: 12.5,
      };
      retentionService.getStats.mockResolvedValue(mockStats);

      const result = await controller.getRetentionStats();

      expect(retentionService.getStats).toHaveBeenCalled();
      expect(result.total_logs).toBe(1500);
    });
  });

  describe('POST /audit/retention/purge', () => {
    it('should purge old logs with default retention', async () => {
      const mockResult = { retention_days: 365, purged_count: 50, cutoff_date: '2025-06-27' };
      retentionService.purgeOldLogs.mockResolvedValue(mockResult);

      const result = await controller.purgeOldLogs(undefined);

      expect(retentionService.purgeOldLogs).toHaveBeenCalledWith(undefined);
      expect(result.purged_count).toBe(50);
    });

    it('should purge with custom retention days', async () => {
      retentionService.purgeOldLogs.mockResolvedValue({ retention_days: 90, purged_count: 200, cutoff_date: '2026-03-29' });

      const result = await controller.purgeOldLogs({ retention_days: 90 } as any);

      expect(retentionService.purgeOldLogs).toHaveBeenCalledWith(90);
      expect(result.purged_count).toBe(200);
    });
  });
});
