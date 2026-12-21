import { Test, TestingModule } from '@nestjs/testing';
import { UserService } from './user.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ConflictException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as planLimits from '../../common/utils/plan-limits.js';
import * as rolePolicy from '../../common/utils/role-policy.js';

jest.mock('bcrypt');
jest.mock('../../common/utils/plan-limits.js');
jest.mock('../../common/utils/role-policy.js');

describe('UserService', () => {
  let service: UserService;
  let mockPrismaClient: any;

  const tenantId = 'tenant-uuid-1';
  const userId = 'user-uuid-1';

  const mockUser = {
    id: userId,
    email: 'doctor@clinic.al',
    first_name: 'Dr. Smith',
    last_name: 'Johnson',
    phone: '+355691234567',
    role: UserRole.DOCTOR,
    is_active: true,
    created_at: new Date(),
  };

  beforeEach(async () => {
    (bcrypt.hash as jest.Mock).mockResolvedValue('$2b$12$hashedpassword');
    (planLimits.assertPlanLimit as jest.Mock).mockResolvedValue(undefined);
    (rolePolicy.assertCanAssignRole as jest.Mock).mockReturnValue(undefined);
    (rolePolicy.assertCanChangeRole as jest.Mock).mockReturnValue(undefined);
    (rolePolicy.assertCanManageUser as jest.Mock).mockReturnValue(undefined);

    mockPrismaClient = {
      user: {
        create: jest.fn().mockResolvedValue(mockUser),
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue(mockUser),
        findMany: jest.fn().mockResolvedValue([mockUser]),
        count: jest.fn().mockResolvedValue(1),
        update: jest.fn().mockResolvedValue(mockUser),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    const mockPrisma = {
      client: mockPrismaClient,
      tenant: {
        findUnique: jest.fn().mockResolvedValue({ subscription_plan: 'FREE' }),
      },
      plan: {
        findUnique: jest.fn().mockResolvedValue({ max_users: 10, max_patients: 50, max_storage_mb: 500 }),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a user with hashed password', async () => {
      const dto = {
        email: 'newdoctor@clinic.al',
        first_name: 'Jane',
        last_name: 'Doe',
        role: UserRole.DOCTOR,
        password: 'SecurePass123!',
      };

      const result = await service.create(tenantId, UserRole.CLINIC_OWNER, dto);

      expect(rolePolicy.assertCanAssignRole).toHaveBeenCalledWith(UserRole.CLINIC_OWNER, UserRole.DOCTOR);
      expect(planLimits.assertPlanLimit).toHaveBeenCalled();
      expect(bcrypt.hash).toHaveBeenCalledWith('SecurePass123!', 12);
      expect(mockPrismaClient.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            email: 'newdoctor@clinic.al',
            password_hash: '$2b$12$hashedpassword',
            role: UserRole.DOCTOR,
            is_active: true,
          }),
        }),
      );
      expect(result).toEqual(mockUser);
    });

    it('should throw ConflictException if email already exists', async () => {
      mockPrismaClient.user.findUnique.mockResolvedValue({ id: 'existing-user' });

      const dto = {
        email: 'existing@clinic.al',
        first_name: 'Jane',
        last_name: 'Doe',
        role: UserRole.DOCTOR,
        password: 'SecurePass123!',
      };

      await expect(service.create(tenantId, UserRole.CLINIC_OWNER, dto)).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('should return paginated users for a tenant', async () => {
      const result = await service.findAll(tenantId, { page: 1, limit: 20 });

      expect(result.data).toEqual([mockUser]);
      expect(result.meta).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
      expect(mockPrismaClient.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId },
          skip: 0,
          take: 20,
        }),
      );
      expect(mockPrismaClient.user.count).toHaveBeenCalledWith({ where: { tenant_id: tenantId } });
    });
  });

  describe('findOne', () => {
    it('should return a user by id', async () => {
      const result = await service.findOne(tenantId, userId);

      expect(result).toEqual(mockUser);
      expect(mockPrismaClient.user.findFirst).toHaveBeenCalledWith({
        where: { id: userId, tenant_id: tenantId },
        select: expect.objectContaining({
          id: true,
          email: true,
          first_name: true,
          last_name: true,
          role: true,
        }),
      });
    });

    it('should throw NotFoundException if user is not found', async () => {
      mockPrismaClient.user.findFirst.mockResolvedValue(null);

      await expect(service.findOne(tenantId, 'nonexistent-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update user fields', async () => {
      const dto = { first_name: 'Updated', last_name: 'Name' };

      const result = await service.update(tenantId, UserRole.CLINIC_OWNER, userId, userId, dto);

      // Service writes via updateMany with the tenant predicate (not update).
      expect(mockPrismaClient.user.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: userId, tenant_id: tenantId },
          data: expect.objectContaining({
            first_name: 'Updated',
            last_name: 'Name',
          }),
        }),
      );
      expect(result).toEqual(mockUser);
    });

    it('should hash password when updating password', async () => {
      const dto = { password: 'NewSecurePass123!' };

      await service.update(tenantId, UserRole.CLINIC_OWNER, userId, userId, dto);

      expect(bcrypt.hash).toHaveBeenCalledWith('NewSecurePass123!', 12);
      expect(mockPrismaClient.user.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: userId, tenant_id: tenantId },
          data: expect.objectContaining({
            password_hash: '$2b$12$hashedpassword',
          }),
        }),
      );
    });

    it('should throw NotFoundException if target user is not found', async () => {
      mockPrismaClient.user.findFirst.mockResolvedValue(null);

      await expect(
        service.update(tenantId, UserRole.CLINIC_OWNER, userId, 'nonexistent-id', { first_name: 'Test' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when actor tries to change their own role', async () => {
      const dto = { role: UserRole.DOCTOR };

      await expect(
        service.update(tenantId, UserRole.RECEPTIONIST, userId, userId, dto),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('remove', () => {
    it('should soft-delete a user by setting is_active to false', async () => {
      // First findFirst = pre-check (findOne), second = post-update reload.
      mockPrismaClient.user.findFirst
        .mockResolvedValueOnce(mockUser)
        .mockResolvedValueOnce({ id: userId, is_active: false });

      const result = await service.remove(tenantId, userId, UserRole.CLINIC_OWNER, 'actor-other');

      // Service deactivates via updateMany with the tenant predicate, then
      // reloads the user with a narrow select.
      expect(mockPrismaClient.user.updateMany).toHaveBeenCalledWith({
        where: { id: userId, tenant_id: tenantId },
        data: { is_active: false },
      });
      expect(mockPrismaClient.user.findFirst).toHaveBeenLastCalledWith({
        where: { id: userId, tenant_id: tenantId },
        select: { id: true, is_active: true },
      });
      expect(result?.is_active).toBe(false);
    });

    it('should throw NotFoundException if user is not found', async () => {
      mockPrismaClient.user.findFirst.mockResolvedValue(null);

        await expect(
          service.remove(tenantId, 'nonexistent-id', UserRole.CLINIC_OWNER, 'actor-other'),
        ).rejects.toThrow(NotFoundException);
    });
  });
});
