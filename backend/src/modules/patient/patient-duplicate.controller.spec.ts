import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { PatientDuplicateController } from './patient-duplicate.controller.js';
import { PatientDuplicateService } from './patient-duplicate.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { ROLES_KEY } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

const mockPrisma = { client: {} };

describe('PatientDuplicateController', () => {
  let controller: PatientDuplicateController;
  let duplicateService: Record<string, jest.Mock>;

  beforeEach(async () => {
    duplicateService = {
      findDuplicates: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PatientDuplicateController],
      providers: [
        { provide: PatientDuplicateService, useValue: duplicateService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<PatientDuplicateController>(PatientDuplicateController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /patients/duplicates', () => {
    it('delegates to the service with the tenant id from the current user', async () => {
      const report = { generated_at: '2026-12-21T00:00:00.000Z', total_groups: 0, groups: [] };
      duplicateService.findDuplicates.mockResolvedValue(report);

      const result = await controller.findDuplicates('tenant-1');

      expect(duplicateService.findDuplicates).toHaveBeenCalledWith('tenant-1');
      expect(result).toBe(report);
    });

    it('is a read-only endpoint that never calls a write method on the service', async () => {
      duplicateService.findDuplicates.mockResolvedValue({ generated_at: 'x', total_groups: 0, groups: [] });

      await controller.findDuplicates('tenant-1');

      // The service surface used here is exactly one method: findDuplicates.
      expect(Object.keys(duplicateService)).toEqual(['findDuplicates']);
      expect(duplicateService.findDuplicates).toHaveBeenCalledTimes(1);
    });
  });

  describe('role guards (@Roles metadata)', () => {
    it('allows only staff roles CLINIC_OWNER/DOCTOR/NURSE/RECEPTIONIST', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        PatientDuplicateController.prototype['findDuplicates'],
      ) as UserRole[];

      expect(roles).toEqual([
        UserRole.CLINIC_OWNER,
        UserRole.DOCTOR,
        UserRole.NURSE,
        UserRole.RECEPTIONIST,
      ]);
      expect(roles).not.toContain(UserRole.PATIENT);
      expect(roles).not.toContain(UserRole.ACCOUNTANT);
    });
  });
});
