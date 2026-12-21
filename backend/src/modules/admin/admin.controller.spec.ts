import { Test, TestingModule } from '@nestjs/testing';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { ConfigService } from '@nestjs/config';
import { PlatformAdminGuard } from './guards/platform-admin.guard.js';
import { ContactService } from '../contact/contact.service.js';

describe('AdminController', () => {
  let controller: AdminController;
  let adminService: Record<string, jest.Mock>;
  let mockResponse: any;

  beforeEach(async () => {
    adminService = {
      login: jest.fn(),
      refreshSession: jest.fn(),
      getDashboardStats: jest.fn(),
      findAllTenants: jest.fn(),
      createTenant: jest.fn(),
      updateTenant: jest.fn(),
      findAllUsers: jest.fn(),
      createUser: jest.fn(),
      updateUser: jest.fn(),
      findAllSubscriptions: jest.fn(),
      updateSubscription: jest.fn(),
      findAllAuditLogs: jest.fn(),
      findAllPlans: jest.fn(),
      createPlan: jest.fn(),
      updatePlan: jest.fn(),
      deletePlan: jest.fn(),
    };

    mockResponse = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [
        { provide: AdminService, useValue: adminService },
        { provide: ContactService, useValue: { findAll: jest.fn(), markRead: jest.fn(), archive: jest.fn() } },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, def?: any) => {
              if (key === 'nodeEnv') return 'test';
              return def;
            }),
          },
        },
      ],
    })
      .overrideGuard(PlatformAdminGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AdminController>(AdminController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('POST /admin/auth/login', () => {
    it('should login and set admin cookie', async () => {
      const dto = { email: 'admin@kartela.al', password: 'AdminPass123!' };
      const result = { access_token: 'admin-jwt-tok', admin: { id: 'a1', email: dto.email } };
      adminService.login.mockResolvedValue(result);

      const mockReq = { ip: '127.0.0.1', headers: { 'user-agent': 'test-agent' } } as any;

      const ret = await controller.login(dto as any, mockReq, mockResponse);

      expect(adminService.login).toHaveBeenCalledWith(dto, '127.0.0.1', 'test-agent');
      expect(mockResponse.cookie).toHaveBeenCalledWith('adminAccessToken', 'admin-jwt-tok', expect.objectContaining({
        httpOnly: true,
        maxAge: 15 * 60 * 1000,
      }));
      expect(ret.access_token).toBeDefined();
    });
  });

  describe('POST /admin/auth/logout', () => {
    it('should clear admin cookie', async () => {
      const result = await controller.logout(mockResponse);

      expect(mockResponse.clearCookie).toHaveBeenCalledWith('adminAccessToken', expect.any(Object));
      expect(result).toEqual({ success: true });
    });
  });

  describe('GET /admin/auth/me', () => {
    it('should return current admin user', async () => {
      const mockReq = { user: { id: 'a1', email: 'admin@kartela.al' } } as any;

      const result = await controller.me(mockReq);

      expect(result.admin).toEqual({ id: 'a1', email: 'admin@kartela.al' });
    });
  });

  describe('POST /admin/auth/refresh', () => {
    it('should issue a fresh token and replace the admin cookie', async () => {
      const admin = {
        id: 'a1',
        email: 'admin@kartela.al',
        first_name: 'Super',
        last_name: 'Admin',
        is_platform_admin: true,
      };
      adminService.refreshSession.mockResolvedValue({ access_token: 'fresh-admin-jwt', admin });
      const mockReq = { user: admin } as any;

      const result = await controller.refresh(mockReq, mockResponse);

      expect(adminService.refreshSession).toHaveBeenCalledWith(admin);
      expect(mockResponse.cookie).toHaveBeenCalledWith('adminAccessToken', 'fresh-admin-jwt', expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 15 * 60 * 1000,
        path: '/api/v1/admin',
      }));
      expect(result.access_token).toBe('fresh-admin-jwt');
    });
  });

  describe('GET /admin/dashboard', () => {
    it('should return dashboard stats', async () => {
      const mockStats = { tenants: 5, users: 50, revenue: 250000 };
      adminService.getDashboardStats.mockResolvedValue(mockStats);

      const result = await controller.dashboard();

      expect(adminService.getDashboardStats).toHaveBeenCalled();
      expect(result.tenants).toBe(5);
    });
  });

  describe('GET /admin/tenants', () => {
    it('should return all tenants', async () => {
      const mockTenants = [{ id: 't1', name: 'Clinic A' }, { id: 't2', name: 'Clinic B' }];
      adminService.findAllTenants.mockResolvedValue(mockTenants);

      const result = await controller.findAllTenants();

      expect(adminService.findAllTenants).toHaveBeenCalled();
      expect(result).toHaveLength(2);
    });
  });

  describe('POST /admin/tenants', () => {
    it('should create a tenant', async () => {
      const dto = { name: 'New Clinic', email: 'clinic@test.al', fiscal_code: 'L12345678B' };
      adminService.createTenant.mockResolvedValue({ id: 't3', ...dto });

      const mockReq = { user: { id: 'a1' }, ip: '127.0.0.1', headers: { 'user-agent': 'test' } } as any;

      const result = await controller.createTenant(dto as any, mockReq);

      expect(adminService.createTenant).toHaveBeenCalledWith(dto, 'a1', '127.0.0.1', 'test');
      expect(result.id).toBe('t3');
    });
  });

  describe('PATCH /admin/tenants/:id', () => {
    it('should update a tenant', async () => {
      const dto = { name: 'Updated Clinic' };
      adminService.updateTenant.mockResolvedValue({ id: 't1', name: 'Updated Clinic' });

      const mockReq = { user: { id: 'a1' }, ip: '127.0.0.1', headers: { 'user-agent': 'test' } } as any;

      const result = await controller.updateTenant('t1', dto as any, mockReq);

      expect(adminService.updateTenant).toHaveBeenCalledWith('t1', dto, 'a1', '127.0.0.1', 'test');
    });
  });

  describe('GET /admin/users', () => {
    it('should return all users', async () => {
      adminService.findAllUsers.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]);

      const result = await controller.findAllUsers();

      expect(adminService.findAllUsers).toHaveBeenCalledWith(undefined);
    });

    it('should pass query parameter', async () => {
      adminService.findAllUsers.mockResolvedValue([{ id: 'u1', email: 'test@test.com' }]);

      await controller.findAllUsers('test');

      expect(adminService.findAllUsers).toHaveBeenCalledWith('test');
    });
  });

  describe('POST /admin/users', () => {
    it('should create a user', async () => {
      const dto = { email: 'new@test.com', tenant_id: 't1', role: 'DOCTOR' };
      adminService.createUser.mockResolvedValue({ id: 'u3', ...dto });

      const mockReq = { user: { id: 'a1' }, ip: '127.0.0.1', headers: { 'user-agent': 'test' } } as any;

      const result = await controller.createUser(dto as any, mockReq);

      expect(adminService.createUser).toHaveBeenCalledWith(dto, 'a1', '127.0.0.1', 'test');
    });
  });

  describe('PATCH /admin/users/:id', () => {
    it('should update a user', async () => {
      const dto = { is_active: false };
      adminService.updateUser.mockResolvedValue({ id: 'u1', is_active: false });

      const mockReq = { user: { id: 'a1' }, ip: '127.0.0.1', headers: { 'user-agent': 'test' } } as any;

      const result = await controller.updateUser('u1', dto as any, mockReq);

      expect(adminService.updateUser).toHaveBeenCalledWith('u1', dto, 'a1', '127.0.0.1', 'test');
    });
  });

  describe('GET /admin/subscriptions', () => {
    it('should return all subscriptions', async () => {
      adminService.findAllSubscriptions.mockResolvedValue([{ id: 's1', status: 'ACTIVE' }]);

      const result = await controller.findAllSubscriptions();

      expect(adminService.findAllSubscriptions).toHaveBeenCalled();
    });
  });

  describe('PATCH /admin/subscriptions/:id', () => {
    it('should update a subscription', async () => {
      adminService.updateSubscription.mockResolvedValue({ id: 's1', status: 'SUSPENDED' });

      const mockReq = { user: { id: 'a1' }, ip: '127.0.0.1', headers: { 'user-agent': 'test' } } as any;

      const result = await controller.updateSubscription('s1', { status: 'SUSPENDED' } as any, mockReq);

      expect(adminService.updateSubscription).toHaveBeenCalledWith('s1', 'SUSPENDED', 'a1', '127.0.0.1', 'test');
    });
  });

  describe('GET /admin/audit', () => {
    it('should pass filters and return paginated audit logs', async () => {
      const query = { action: 'ADMIN_UPDATE_USER', page: 2, limit: 25 };
      const response = {
        data: [{ id: 'log-1', action: 'ADMIN_UPDATE_USER' }],
        meta: { page: 2, limit: 25, total: 26, totalPages: 2 },
      };
      adminService.findAllAuditLogs.mockResolvedValue(response);

      const result = await controller.findAllAuditLogs(query as any);

      expect(adminService.findAllAuditLogs).toHaveBeenCalledWith(query);
      expect(result).toEqual(response);
    });
  });

  describe('GET /admin/plans', () => {
    it('should return all plans', async () => {
      adminService.findAllPlans.mockResolvedValue([{ id: 'p1', name: 'PRO', price: 4990 }]);

      const result = await controller.findAllPlans();

      expect(adminService.findAllPlans).toHaveBeenCalled();
    });
  });

  describe('POST /admin/plans', () => {
    it('should create a plan', async () => {
      const dto = { name: 'ENTERPRISE', price: 9990, features: ['all'] };
      adminService.createPlan.mockResolvedValue({ id: 'p2', ...dto });

      const mockReq = { user: { id: 'a1' }, ip: '127.0.0.1', headers: { 'user-agent': 'test' } } as any;

      const result = await controller.createPlan(dto as any, mockReq);

      expect(adminService.createPlan).toHaveBeenCalledWith(dto, 'a1', '127.0.0.1', 'test');
    });
  });

  describe('PATCH /admin/plans/:id', () => {
    it('should update a plan', async () => {
      const dto = { price: 5990 };
      adminService.updatePlan.mockResolvedValue({ id: 'p1', price: 5990 });

      const mockReq = { user: { id: 'a1' }, ip: '127.0.0.1', headers: { 'user-agent': 'test' } } as any;

      const result = await controller.updatePlan('p1', dto as any, mockReq);

      expect(adminService.updatePlan).toHaveBeenCalledWith('p1', dto, 'a1', '127.0.0.1', 'test');
    });
  });

  describe('DELETE /admin/plans/:id', () => {
    it('should delete a plan', async () => {
      adminService.deletePlan.mockResolvedValue({ success: true });

      const mockReq = { user: { id: 'a1' }, ip: '127.0.0.1', headers: { 'user-agent': 'test' } } as any;

      const result = await controller.deletePlan('p1', mockReq);

      expect(adminService.deletePlan).toHaveBeenCalledWith('p1', 'a1', '127.0.0.1', 'test');
      expect(result).toEqual({ success: true });
    });
  });
});
