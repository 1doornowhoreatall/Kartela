import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { PatientMergeController } from './patient-merge.controller.js';
import { PatientMergeService } from './patient-merge.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { ROLES_KEY } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

const mockPrisma = { client: {} };

describe('PatientMergeController', () => {
  let controller: PatientMergeController;
  let mergeService: Record<string, jest.Mock>;

  beforeEach(async () => {
    mergeService = {
      mergePatients: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PatientMergeController],
      providers: [
        { provide: PatientMergeService, useValue: mergeService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<PatientMergeController>(PatientMergeController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('POST /patients/merge', () => {
    it('delegates to the service with tenant id, user id, and both patient ids', async () => {
      const result = { source_id: 'src', target_id: 'tgt', merged: true, repointed: {} };
      mergeService.mergePatients.mockResolvedValue(result);

      const dto = {
        source_patient_id: 'src',
        target_patient_id: 'tgt',
        reason: 'duplicate intake',
      };
      const out = await controller.merge('tenant-1', 'user-1', dto);

      expect(mergeService.mergePatients).toHaveBeenCalledWith(
        'tenant-1',
        'src',
        'tgt',
        'user-1',
        'duplicate intake',
      );
      expect(out).toBe(result);
    });

    it('passes an undefined reason through when none is provided', async () => {
      mergeService.mergePatients.mockResolvedValue({});

      await controller.merge('tenant-1', 'user-1', {
        source_patient_id: 'src',
        target_patient_id: 'tgt',
      });

      expect(mergeService.mergePatients).toHaveBeenCalledWith('tenant-1', 'src', 'tgt', 'user-1', undefined);
    });
  });

  describe('role guards (@Roles metadata)', () => {
    it('is gated to CLINIC_OWNER only', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        PatientMergeController.prototype['merge'],
      ) as UserRole[];

      expect(roles).toEqual([UserRole.CLINIC_OWNER]);
      expect(roles).not.toContain(UserRole.DOCTOR);
      expect(roles).not.toContain(UserRole.NURSE);
      expect(roles).not.toContain(UserRole.RECEPTIONIST);
      expect(roles).not.toContain(UserRole.PATIENT);
    });
  });
});
