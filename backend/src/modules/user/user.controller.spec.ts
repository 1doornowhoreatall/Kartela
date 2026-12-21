import { Test, TestingModule } from '@nestjs/testing';
import { UserController } from './user.controller.js';
import { UserService } from './user.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';

const mockPrisma = { client: {} };

const ownerUser = {
  tenant_id: 'tenant-1',
  role: 'CLINIC_OWNER',
  id: 'owner-1',
  permissions: ['staff.read', 'staff.manage', 'patients.portal.manage'],
};

const doctorUser = {
  tenant_id: 'tenant-1',
  role: 'DOCTOR',
  id: 'doctor-1',
  permissions: ['staff.read'],
};

describe('UserController', () => {
  let controller: UserController;
  let userService: Record<string, jest.Mock>;

  beforeEach(async () => {
    userService = {
      create: jest.fn(),
      createPatientAccount: jest.fn(),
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
    it('creates a staff user', async () => {
      const dto = { email: 'doctor@clinic.al', password: 'Pass123!', first_name: 'John', last_name: 'Doe', role: 'DOCTOR' };
      userService.create.mockResolvedValue({ id: 'u1', ...dto });

      const result = await controller.create(ownerUser, dto as any);

      expect(userService.create).toHaveBeenCalledWith('tenant-1', 'CLINIC_OWNER', dto);
      expect(result.id).toBe('u1');
    });
  });

  describe('POST /users/patient-account', () => {
    it('creates a linked PATIENT account with the actor id', async () => {
      const dto = { patient_id: 'p1', email: 'patient@clinic.al', password: 'PatientPass1!' };
      userService.createPatientAccount.mockResolvedValue({ id: 'u2', role: 'PATIENT', patient_id: 'p1' });

      const result = await controller.createPatientAccount(ownerUser, dto as any);

      expect(userService.createPatientAccount).toHaveBeenCalledWith('tenant-1', 'owner-1', dto);
      expect(result.patient_id).toBe('p1');
    });
  });

  describe('GET /users', () => {
    it('managers see patient portal accounts too', async () => {
      const mockResult = { data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } };
      userService.findAll.mockResolvedValue(mockResult);

      await controller.findAll(ownerUser, { page: 1, limit: 20 });

      expect(userService.findAll).toHaveBeenCalledWith('tenant-1', { page: 1, limit: 20 }, true);
    });

    it('non-managers get staff only (patient portal accounts excluded)', async () => {
      userService.findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } });

      await controller.findAll(doctorUser, { page: 1, limit: 20 });

      expect(userService.findAll).toHaveBeenCalledWith('tenant-1', { page: 1, limit: 20 }, false);
    });
  });

  describe('GET /users/:id', () => {
    it('returns a single user with the same patient visibility rule', async () => {
      userService.findOne.mockResolvedValue({ id: 'u1', email: 'doctor@clinic.al', role: 'DOCTOR' });

      const result = await controller.findOne(doctorUser, 'u1');

      expect(userService.findOne).toHaveBeenCalledWith('tenant-1', 'u1', false);
      expect(result.id).toBe('u1');
    });
  });

  describe('PATCH /users/:id', () => {
    it('updates a user through the actor-aware service signature', async () => {
      const dto = { first_name: 'Jane' };
      userService.update.mockResolvedValue({ id: 'u1', ...dto });

      const result = await controller.update(ownerUser, 'u1', dto as any);

      expect(userService.update).toHaveBeenCalledWith('tenant-1', 'CLINIC_OWNER', 'owner-1', 'u1', dto);
      expect(result.first_name).toBe('Jane');
    });
  });

  describe('DELETE /users/:id', () => {
    it('deactivates a user through the actor-aware service signature', async () => {
      userService.remove.mockResolvedValue({ id: 'u1', is_active: false });

      const result = await controller.remove(ownerUser, 'u1');

      expect(userService.remove).toHaveBeenCalledWith('tenant-1', 'u1', 'CLINIC_OWNER', 'owner-1');
      expect(result?.is_active).toBe(false);
    });
  });
});
