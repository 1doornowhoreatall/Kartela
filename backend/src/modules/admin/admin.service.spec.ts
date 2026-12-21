import { Test, TestingModule } from '@nestjs/testing';
import { AdminService } from './admin.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt');

describe('AdminService', () => {
  let service: AdminService;
  let mockPrisma: any;
  let mockJwt: any;
  // Captures $executeRaw calls made inside the runWithoutRls transaction
  // (platform_admins lockout-counter updates).
  let mockTxExecuteRaw: jest.Mock;
  let mockAuditFindMany: jest.Mock;
  let mockAuditCount: jest.Mock;

  const mockAdmin = {
    id: 'admin-uuid-1',
    email: 'admin@platform.al',
    first_name: 'Super',
    last_name: 'Admin',
    password_hash: '$2b$10$hashedpassword',
    is_active: true,
  };

  const mockTenant = {
    id: 'tenant-uuid-1',
    name: 'Test Clinic',
    email: 'clinic@example.com',
    fiscal_code: 'F12345678A',
    phone: '+355****4567',
    address: 'Rruga e Durresit',
    created_at: new Date(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    mockTxExecuteRaw = jest.fn().mockResolvedValue(1);
    mockAuditFindMany = jest.fn().mockResolvedValue([]);
    mockAuditCount = jest.fn().mockResolvedValue(0);

    mockJwt = {
      sign: jest.fn().mockReturnValue('mock-admin-jwt-token'),
    };

    // Shared tenant model mocks: used both at the top level and inside the
    // runWithoutRls transaction mock (platform-admin ops route through runWithoutRls).
    const tenantMock = {
      count: jest.fn().mockResolvedValue(5),
      findMany: jest.fn().mockResolvedValue([mockTenant]),
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn().mockResolvedValue(mockTenant),
      create: jest.fn().mockResolvedValue(mockTenant),
      update: jest.fn().mockResolvedValue(mockTenant),
    };

    const planMock = {
      findMany: jest.fn().mockResolvedValue([{ id: 'plan-uuid-1', name: 'BASIC', is_active: true }]),
      findUnique: jest.fn().mockResolvedValue({ id: 'plan-uuid-1', name: 'FREE', is_active: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: JwtService, useValue: mockJwt },
        {
          provide: PrismaService,
          useValue: {
            platformAdmin: {
              findUnique: jest.fn().mockResolvedValue(mockAdmin),
            },
            tenant: tenantMock,
            runWithoutRls: jest.fn().mockImplementation((fn: any) =>
              fn({
                platformAdmin: {
                  findUnique: mockPrisma?.platformAdmin?.findUnique ?? jest.fn().mockResolvedValue(mockAdmin),
                },
                $executeRaw: mockTxExecuteRaw,
                tenant: tenantMock,
                user: {
                  count: jest.fn().mockResolvedValue(10),
                  findMany: jest.fn().mockResolvedValue([]),
                },
                patient: {
                  count: jest.fn().mockResolvedValue(50),
                },
                subscription: {
                  count: jest.fn().mockResolvedValue(3),
                  findMany: jest.fn().mockResolvedValue([
                    { tenant_id: 'tenant-uuid-1' },
                    { tenant_id: 'tenant-uuid-2' },
                    { tenant_id: 'tenant-uuid-3' },
                  ]),
                  findFirst: jest.fn().mockResolvedValue(null),
                  create: jest.fn().mockResolvedValue({ id: 'sub-new' }),
                  groupBy: jest.fn().mockResolvedValue([{ plan_id: 'plan-uuid-1', _count: { id: 3 } }]),
                  findUnique: jest.fn().mockResolvedValue({
                    id: 'sub-uuid-1',
                    status: 'TRIAL',
                    tenant_id: 'tenant-uuid-1',
                    plan_id: 'plan-uuid-1',
                    tenant: { subscription_plan: 'PRO' },
                  }),
                  update: jest.fn().mockResolvedValue({ id: 'sub-uuid-1', status: 'ACTIVE' }),
                },
                plan: planMock,
                auditLog: {
                  create: jest.fn().mockResolvedValue({}),
                  findMany: mockAuditFindMany,
                  count: mockAuditCount,
                },
              }),
            ),
            plan: {
              findMany: jest.fn().mockResolvedValue([{ id: 'plan-uuid-1', name: 'BASIC' }]),
              findUnique: jest.fn().mockResolvedValue({ id: 'plan-uuid-1', name: 'FREE', is_active: true }),
            },
            $queryRaw: jest.fn().mockResolvedValue([{ failed_login_attempts: 0, lockout_until: null }]),
            $executeRaw: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get<AdminService>(AdminService);
    mockPrisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('login', () => {
    it('should return access_token for valid credentials', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.login({
        email: 'admin@platform.al',
        password: 'password123',
      });

      expect(result.access_token).toBe('mock-admin-jwt-token');
      expect(result.admin.email).toBe('admin@platform.al');
      expect(mockJwt.sign).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: 'admin-uuid-1',
          is_platform_admin: true,
        }),
      );
    });

    it('should throw UnauthorizedException for invalid credentials', async () => {
      mockPrisma.platformAdmin.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ email: 'wrong@example.com', password: 'password' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for inactive admin', async () => {
      mockPrisma.platformAdmin.findUnique.mockResolvedValue({
        ...mockAdmin,
        is_active: false,
      });

      await expect(
        service.login({ email: 'admin@platform.al', password: 'password' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for wrong password', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({ email: 'admin@platform.al', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should increment lockout counters via runWithoutRls on failed login', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({ email: 'admin@platform.al', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);

      expect(mockPrisma.runWithoutRls).toHaveBeenCalled();
      expect(mockTxExecuteRaw).toHaveBeenCalled();
      const sqlChunks = mockTxExecuteRaw.mock.calls[0][0] as string[];
      expect(sqlChunks.join(' ')).toContain('UPDATE platform_admins');
      expect(sqlChunks.join(' ')).toContain('failed_login_attempts');
      // No bare top-level $executeRaw for these cross-tenant writes anymore.
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('should reset lockout counters via runWithoutRls on successful login', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await service.login({
        email: 'admin@platform.al',
        password: 'password123',
      });

      expect(mockPrisma.runWithoutRls).toHaveBeenCalled();
      expect(mockTxExecuteRaw).toHaveBeenCalled();
      const sqlChunks = mockTxExecuteRaw.mock.calls[0][0] as string[];
      expect(sqlChunks.join(' ')).toContain('UPDATE platform_admins');
      expect(sqlChunks.join(' ')).toContain('failed_login_attempts = 0');
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });
  });

  describe('getDashboardStats', () => {
    it('should return tenant/user/patient/subscription counts', async () => {
      const result = await service.getDashboardStats();

      expect(result.tenants).toBe(5);
      expect(result.users).toBe(10);
      expect(result.patients).toBe(50);
      expect(result.activeSubscriptions).toBe(3);
    });
  });

  describe('refreshSession', () => {
    it('should sign a replacement admin-only token and preserve admin details', async () => {
      const result = await service.refreshSession(mockAdmin);

      expect(mockJwt.sign).toHaveBeenCalledWith({
        sub: mockAdmin.id,
        email: mockAdmin.email,
        is_platform_admin: true,
      });
      expect(result).toEqual({
        access_token: 'mock-admin-jwt-token',
        admin: {
          id: mockAdmin.id,
          email: mockAdmin.email,
          first_name: mockAdmin.first_name,
          last_name: mockAdmin.last_name,
        },
      });
    });
  });

  describe('findAllAuditLogs', () => {
    it('should return data and pagination metadata', async () => {
      mockAuditFindMany.mockResolvedValue([{ id: 'log-1' }]);
      mockAuditCount.mockResolvedValue(1);

      const result = await service.findAllAuditLogs();

      expect(mockAuditFindMany).toHaveBeenCalledWith(expect.objectContaining({
        where: {},
        skip: 0,
        take: 50,
      }));
      expect(result.meta).toEqual({ page: 1, limit: 50, total: 1, totalPages: 1 });
      expect(result.data).toEqual([{ id: 'log-1' }]);
    });

    it('should apply actor, clinic, action, date, and pagination filters', async () => {
      await service.findAllAuditLogs({
        action: 'ADMIN_UPDATE_USER',
        tenant_id: 'tenant-1',
        user_id: 'user-1',
        platform_admin_id: 'admin-1',
        from: '2026-12-01',
        to: '2026-12-21',
        page: 2,
        limit: 25,
      });

      const expectedWhere = {
        action: 'ADMIN_UPDATE_USER',
        tenant_id: 'tenant-1',
        user_id: 'user-1',
        platform_admin_id: 'admin-1',
        created_at: {
          gte: new Date('2026-12-01'),
          lt: new Date('2026-12-22'),
        },
      };
      expect(mockAuditFindMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expectedWhere,
        skip: 25,
        take: 25,
      }));
      expect(mockAuditCount).toHaveBeenCalledWith({ where: expectedWhere });
    });

    it('should defensively bound page and limit', async () => {
      await service.findAllAuditLogs({ page: 0, limit: 500 });

      expect(mockAuditFindMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 0, take: 100 }));
    });

    it('should reject an inverted date range', async () => {
      await expect(service.findAllAuditLogs({ from: '2026-12-22', to: '2026-12-21' }))
        .rejects.toThrow(BadRequestException);
      expect(mockAuditFindMany).not.toHaveBeenCalled();
    });
  });

  describe('findAllTenants', () => {
    it('should return all tenants', async () => {
      const result = await service.findAllTenants();

      expect(mockPrisma.tenant.findMany).toHaveBeenCalled();
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('tenant-uuid-1');
    });
  });

  describe('createTenant', () => {
    it('should create tenant', async () => {
      const dto = {
        name: 'New Clinic',
        email: 'new@clinic.al',
      };

      const result = await service.createTenant(dto, 'admin-uuid-1');

      expect(mockPrisma.tenant.findFirst).toHaveBeenCalled();
      expect(mockPrisma.tenant.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'New Clinic',
            email: 'new@clinic.al',
          }),
        }),
      );
      expect(result.name).toBe('Test Clinic');
    });

    it('should throw ConflictException if tenant already exists', async () => {
      mockPrisma.tenant.findFirst.mockResolvedValue(mockTenant);

      await expect(
        service.createTenant({ name: 'Test Clinic', email: 'clinic@example.com' }, 'admin-uuid-1'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findAllUsers', () => {
    it('should return all users', async () => {
      const result = await service.findAllUsers();

      expect(mockPrisma.runWithoutRls).toHaveBeenCalled();
      expect(Array.isArray(result)).toBe(true);
    });

    it('should return users with search', async () => {
      const result = await service.findAllUsers('test');

      expect(mockPrisma.runWithoutRls).toHaveBeenCalled();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('updateSubscription', () => {
    it('should update subscription status', async () => {
      const result = await service.updateSubscription('sub-uuid-1', 'ACTIVE' as any, 'admin-uuid-1');

      expect(mockPrisma.runWithoutRls).toHaveBeenCalled();
      expect(result.status).toBe('ACTIVE');
    });

    it('should throw NotFoundException when subscription is missing', async () => {
      const tx = {
        subscription: {
          findUnique: jest.fn().mockResolvedValue(null),
          update: jest.fn(),
        },
        auditLog: {
          create: jest.fn(),
        },
      };
      mockPrisma.runWithoutRls.mockImplementation((fn: any) => fn(tx));

      await expect(service.updateSubscription('missing-sub', 'ACTIVE' as any, 'admin-uuid-1')).rejects.toThrow(NotFoundException);
      expect(tx.subscription.update).not.toHaveBeenCalled();
      expect(tx.auditLog.create).not.toHaveBeenCalled();
    });
  });
});
