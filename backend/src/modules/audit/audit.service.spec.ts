import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from './audit.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

describe('AuditService', () => {
  let service: AuditService;
  let mockPrismaClient: any;

  const mockAuditLog = {
    id: 'audit-uuid-1',
    tenant_id: 'tenant-uuid-1',
    user_id: 'user-uuid-1',
    action: 'CREATE',
    target_table: 'patient',
    target_id: 'patient-uuid-1',
    old_value: null,
    new_value: { name: 'John Doe' },
    ip_address: '127.0.0.1',
    user_agent: 'Mozilla/5.0',
    created_at: new Date(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});

    mockPrismaClient = {
      auditLog: {
        create: jest.fn().mockResolvedValue(mockAuditLog),
        findMany: jest.fn().mockResolvedValue([mockAuditLog]),
        count: jest.fn().mockResolvedValue(1),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditService,
        {
          provide: PrismaService,
          useValue: { client: mockPrismaClient },
        },
      ],
    }).compile();

    service = module.get<AuditService>(AuditService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('log', () => {
    it('should create audit log entry', async () => {
      await service.log({
        tenantId: 'tenant-uuid-1',
        userId: 'user-uuid-1',
        action: 'CREATE',
        targetTable: 'patient',
        targetId: 'patient-uuid-1',
        newValue: { name: 'John Doe' },
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0',
      });

      expect(mockPrismaClient.auditLog.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 'tenant-uuid-1',
          user_id: 'user-uuid-1',
          action: 'CREATE',
          target_table: 'patient',
          target_id: 'patient-uuid-1',
          old_value: null,
          new_value: { name: 'John Doe' },
          ip_address: '127.0.0.1',
          user_agent: 'Mozilla/5.0',
        },
      });
    });

    it('should handle missing optional fields', async () => {
      await service.log({
        tenantId: 'tenant-uuid-1',
        action: 'DELETE',
      });

      expect(mockPrismaClient.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-uuid-1',
          user_id: null,
          action: 'DELETE',
          target_table: null,
          target_id: null,
          old_value: null,
          new_value: null,
          ip_address: null,
          user_agent: null,
        }),
      });
    });

    it('should not throw on database error', async () => {
      mockPrismaClient.auditLog.create.mockRejectedValue(new Error('DB error'));

      await expect(
        service.log({ tenantId: 'tenant-uuid-1', action: 'CREATE' }),
      ).resolves.toBeUndefined();
    });
  });

  describe('findTenantAuditLogs', () => {
    it('should return paginated audit logs', async () => {
      const result = await service.findTenantAuditLogs('tenant-uuid-1', { id: 'u1', role: 'DOCTOR' as any });

      expect(mockPrismaClient.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-uuid-1' },
          skip: 0,
          take: 50,
        }),
      );
      expect(mockPrismaClient.auditLog.count).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-uuid-1' },
      });
      expect(result.data).toHaveLength(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(50);
      expect(result.meta.total).toBe(1);
      expect(result.meta.totalPages).toBe(1);
    });

    it('should use custom pagination', async () => {
      const result = await service.findTenantAuditLogs('tenant-uuid-1', { id: 'u1', role: 'DOCTOR' as any }, {
        page: 2,
        limit: 10,
      });

      expect(mockPrismaClient.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 10,
        }),
      );
      expect(result.meta.page).toBe(2);
      expect(result.meta.limit).toBe(10);
    });
  });
});
