import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AllergyController } from './allergy.controller.js';
import { AllergyService } from './allergy.service.js';
import { CreateAllergyDto, UpdateAllergyDto } from './dto/allergy.dto.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { ROLES_KEY } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

const mockPrisma = { client: {} };

describe('AllergyController', () => {
  let controller: AllergyController;
  let allergyService: Record<string, jest.Mock>;

  beforeEach(async () => {
    allergyService = {
      findAll: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AllergyController],
      providers: [
        { provide: AllergyService, useValue: allergyService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<AllergyController>(AllergyController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /patients/:patientId/allergies', () => {
    it('should delegate to the service with tenant id from the current user', async () => {
      const user = { tenant_id: 'tenant-1', id: 'user-1', role: 'DOCTOR' };
      allergyService.findAll.mockResolvedValue([{ id: 'a1' }]);

      const result = await controller.findAll(user, 'patient-1');

      expect(allergyService.findAll).toHaveBeenCalledWith('tenant-1', 'patient-1', user);
      expect(result).toEqual([{ id: 'a1' }]);
    });
  });

  describe('POST /patients/:patientId/allergies', () => {
    it('should delegate create with tenant and user ids', async () => {
      const dto: CreateAllergyDto = { allergen: 'Penicillin', severity: 'SEVERE', reaction: 'Rash' };
      allergyService.create.mockResolvedValue({ id: 'a1', ...dto });

      const result = await controller.create('tenant-1', 'user-1', 'patient-1', dto);

      expect(allergyService.create).toHaveBeenCalledWith('tenant-1', 'patient-1', dto, 'user-1');
      expect(result.id).toBe('a1');
    });
  });

  describe('PATCH /patients/allergies/:id', () => {
    it('should delegate update with tenant and user ids', async () => {
      const dto: UpdateAllergyDto = { severity: 'FATAL' };
      allergyService.update.mockResolvedValue({ id: 'a1', ...dto });

      const result = await controller.update('tenant-1', 'user-1', 'allergy-1', dto);

      expect(allergyService.update).toHaveBeenCalledWith('tenant-1', 'allergy-1', dto, 'user-1');
      expect(result.severity).toBe('FATAL');
    });
  });

  describe('DELETE /patients/allergies/:id', () => {
    it('should delegate removal with tenant and user ids', async () => {
      allergyService.remove.mockResolvedValue({ deleted: true, id: 'allergy-1' });

      const result = await controller.remove('tenant-1', 'user-1', 'allergy-1');

      expect(allergyService.remove).toHaveBeenCalledWith('tenant-1', 'allergy-1', 'user-1');
      expect(result.deleted).toBe(true);
    });
  });

  describe('role guards (@Roles metadata)', () => {
    const rolesOf = (method: keyof AllergyController): UserRole[] =>
      Reflect.getMetadata(ROLES_KEY, AllergyController.prototype[method]) as UserRole[];

    it('read endpoint allows OWNER/DOCTOR/NURSE/RECEPTIONIST and PATIENT (own-record enforced in service)', () => {
      const roles = rolesOf('findAll');
      expect(roles).toEqual(expect.arrayContaining([
        UserRole.CLINIC_OWNER,
        UserRole.DOCTOR,
        UserRole.NURSE,
        UserRole.RECEPTIONIST,
        UserRole.PATIENT,
      ]));
    });

    it('write endpoints allow only OWNER/DOCTOR/NURSE', () => {
      for (const method of ['create', 'update', 'remove'] as const) {
        const roles = rolesOf(method);
        expect(roles).toEqual([UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE]);
        expect(roles).not.toContain(UserRole.PATIENT);
        expect(roles).not.toContain(UserRole.RECEPTIONIST);
      }
    });
  });

  describe('DTO validation', () => {
    it('accepts a valid create payload', async () => {
      const dto = plainToInstance(CreateAllergyDto, {
        allergen: 'Penicillin',
        severity: 'SEVERE',
        reaction: 'Anaphylaxis',
        noted_at: '2026-01-15',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('requires allergen', async () => {
      const dto = plainToInstance(CreateAllergyDto, {});
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('allergen');
    });

    it('rejects severity outside MILD/MODERATE/SEVERE/FATAL', async () => {
      const dto = plainToInstance(CreateAllergyDto, { allergen: 'Latex', severity: 'EXTREME' });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toContain('severity');
    });

    it('rejects invalid noted_at date', async () => {
      const dto = plainToInstance(CreateAllergyDto, { allergen: 'Latex', noted_at: 'not-a-date' });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toContain('noted_at');
    });

    it('update dto allows partial payloads but validates provided fields', async () => {
      const ok = plainToInstance(UpdateAllergyDto, { severity: 'MILD' });
      expect(await validate(ok)).toHaveLength(0);

      const bad = plainToInstance(UpdateAllergyDto, { severity: 'UNKNOWN' });
      const errors = await validate(bad);
      expect(errors.map((e) => e.property)).toContain('severity');
    });
  });
});
