import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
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
      // Models used to scope the DOCTOR role's visible audit trail.
      appointment: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      sOAPNote: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      prescription: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      labOrder: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditService,
        {
          provide: PrismaService,
          useValue: {
            client: mockPrismaClient,
            // log() now writes through runWithoutRls(tx => tx.auditLog.create(...));
            // hand the same client to the callback so assertions stay on one object.
            runWithoutRls: jest.fn(async (fn: (tx: any) => Promise<any>) => fn(mockPrismaClient)),
          },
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

    it('SEC-11: logs a loud error when the audit write fails (never silent)', async () => {
      mockPrismaClient.auditLog.create.mockRejectedValue(new Error('DB down'));
      const errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});

      await expect(
        service.log({
          tenantId: 'tenant-uuid-1',
          userId: 'user-uuid-1',
          action: 'SIGN_CONSENT',
          targetTable: 'consent_signatures',
          targetId: 'patient-uuid-1',
        }),
      ).resolves.toBeUndefined();

      expect(errorSpy).toHaveBeenCalled();
      const message = String(errorSpy.mock.calls[0][0]);
      expect(message).toContain('Failed to write audit log');
      expect(message).toContain('SIGN_CONSENT');
      expect(String(errorSpy.mock.calls[0][1])).toContain('DB down');
    });
  });

  describe('findTenantAuditLogs', () => {
    it('should return paginated audit logs', async () => {
      const result = await service.findTenantAuditLogs('tenant-uuid-1', { id: 'u1', role: 'DOCTOR' as any });

      // DOCTOR role scopes the trail to own actions plus actions on patients,
      // appointments, soap notes, prescriptions and lab orders they touched
      // (all scope lookups return [] in this test, so the IN lists are empty).
      const doctorWhere = {
        tenant_id: 'tenant-uuid-1',
        OR: [
          { user_id: 'u1' },
          { target_table: 'patients', target_id: { in: [] } },
          { target_table: 'appointments', target_id: { in: [] } },
          { target_table: 'soap_notes', target_id: { in: [] } },
          { target_table: 'prescriptions', target_id: { in: [] } },
          { target_table: 'lab_orders', target_id: { in: [] } },
        ],
      };

      expect(mockPrismaClient.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: doctorWhere,
          skip: 0,
          take: 50,
        }),
      );
      expect(mockPrismaClient.auditLog.count).toHaveBeenCalledWith({
        where: doctorWhere,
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
