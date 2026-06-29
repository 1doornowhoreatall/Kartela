import { Test, TestingModule } from '@nestjs/testing';
import { UserController } from './user.controller.js';
import { UserService } from './user.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';

const mockPrisma = { client: {} };

describe('UserController', () => {
  let controller: UserController;
  let userService: Record<string, jest.Mock>;

  beforeEach(async () => {
    userService = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserController],
      providers: [
        { provide: UserService, useValue: userService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .overrideInterceptor(AuditInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<UserController>(UserController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('POST /users', () => {
    it('should create a user', async () => {
      const dto = { email: 'doctor@clinic.al', password: 'Pass123!', first_name: 'John', last_name: 'Doe', role: 'DOCTOR' };
      const mockResult = { id: 'u1', ...dto };
      userService.create.mockResolvedValue(mockResult);

      const result = await controller.create(
        { tenant_id: 'tenant-1', role: 'CLINIC_OWNER' },
        dto as any,
      );

      expect(userService.create).toHaveBeenCalledWith('tenant-1', 'CLINIC_OWNER', dto);
      expect(result.id).toBe('u1');
    });
  });

  describe('GET /users', () => {
    it('should return paginated users', async () => {
      const mockResult = {
        data: [{ id: 'u1', email: 'doctor@clinic.al', role: 'DOCTOR' }],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      };
      userService.findAll.mockResolvedValue(mockResult);

      const result = await controller.findAll('tenant-1', { page: 1, limit: 20 });

      expect(userService.findAll).toHaveBeenCalledWith('tenant-1', { page: 1, limit: 20 });
      expect(result.data).toHaveLength(1);
    });
  });

  describe('GET /users/:id', () => {
    it('should return a single user', async () => {
      userService.findOne.mockResolvedValue({ id: 'u1', email: 'doctor@clinic.al', role: 'DOCTOR' });

      const result = await controller.findOne('tenant-1', 'u1');

      expect(userService.findOne).toHaveBeenCalledWith('tenant-1', 'u1');
      expect(result.id).toBe('u1');
    });
  });

  describe('PATCH /users/:id', () => {
    it('should update a user', async () => {
      const dto = { first_name: 'Jane', role: 'DOCTOR' };
      userService.update.mockResolvedValue({ id: 'u1', ...dto });

      const result = await controller.update(
        { tenant_id: 'tenant-1', role: 'CLINIC_OWNER', id: 'admin-1' },
        'u1',
        dto as any,
      );

      expect(userService.update).toHaveBeenCalledWith('tenant-1', 'CLINIC_OWNER', 'admin-1', 'u1', dto);
      expect(result.first_name).toBe('Jane');
    });
  });

  describe('DELETE /users/:id', () => {
    it('should remove (deactivate) a user', async () => {
      userService.remove.mockResolvedValue({ id: 'u1', is_active: false });

      const result = await controller.remove('tenant-1', 'u1');

      expect(userService.remove).toHaveBeenCalledWith('tenant-1', 'u1');
      expect(result?.is_active).toBe(false);
    });
  });
});
