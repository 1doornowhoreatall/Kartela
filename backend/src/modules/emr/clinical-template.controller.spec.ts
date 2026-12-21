import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ClinicalTemplateController } from './clinical-template.controller.js';
import { ClinicalTemplateService } from './clinical-template.service.js';
import { ROLES_KEY } from '../../common/decorators/roles.decorator.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UserRole } from '@prisma/client';

describe('ClinicalTemplateController', () => {
  let controller: ClinicalTemplateController;
  let service: any;

  beforeEach(async () => {
    service = {
      create: jest.fn(),
      list: jest.fn(),
      get: jest.fn(),
      update: jest.fn(),
      deactivate: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ClinicalTemplateController],
      providers: [
        { provide: ClinicalTemplateService, useValue: service },
        // Dependencies of the controller-level @UseInterceptors(TenantInterceptor, AuditInterceptor)
        { provide: PrismaService, useValue: {} },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    controller = module.get<ClinicalTemplateController>(ClinicalTemplateController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates create to the service, tenant-scoped', async () => {
    const dto = { specialty: 'DENTISTRY', name: 'Intake', content: [] };
    await controller.create('tenant-1', 'user-1', dto as any);
    expect(service.create).toHaveBeenCalledWith('tenant-1', 'user-1', dto);
  });

  it('restricts create to CLINIC_OWNER and DOCTOR', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, ClinicalTemplateController.prototype.create);
    expect(roles).toEqual([UserRole.CLINIC_OWNER, UserRole.DOCTOR]);
  });

  it('delegates list with specialty + include_inactive parsing', async () => {
    await controller.list('tenant-1', 'dentistry', 'true');
    expect(service.list).toHaveBeenCalledWith('tenant-1', {
      specialty: 'dentistry',
      includeInactive: true,
    });
  });

  it('defaults include_inactive to false', async () => {
    await controller.list('tenant-1', undefined, undefined);
    expect(service.list).toHaveBeenCalledWith('tenant-1', {
      specialty: undefined,
      includeInactive: false,
    });
  });

  it('allows NURSE to read templates (list + get)', () => {
    for (const method of ['list', 'get'] as const) {
      const roles = Reflect.getMetadata(ROLES_KEY, ClinicalTemplateController.prototype[method]);
      expect(roles).toEqual(
        expect.arrayContaining([UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE]),
      );
    }
  });

  it('delegates get to the service, tenant-scoped', async () => {
    await controller.get('tenant-1', 'template-1');
    expect(service.get).toHaveBeenCalledWith('tenant-1', 'template-1');
  });

  it('delegates update to the service', async () => {
    const dto = { name: 'Renamed' };
    await controller.update('tenant-1', 'user-1', 'template-1', dto as any);
    expect(service.update).toHaveBeenCalledWith('tenant-1', 'template-1', 'user-1', dto);
  });

  it('restricts update to CLINIC_OWNER and DOCTOR', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, ClinicalTemplateController.prototype.update);
    expect(roles).toEqual([UserRole.CLINIC_OWNER, UserRole.DOCTOR]);
  });

  it('delegates deactivate (soft delete) to the service', async () => {
    await controller.deactivate('tenant-1', 'user-1', 'template-1');
    expect(service.deactivate).toHaveBeenCalledWith('tenant-1', 'template-1', 'user-1');
  });

  it('restricts deactivate to CLINIC_OWNER only', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, ClinicalTemplateController.prototype.deactivate);
    expect(roles).toEqual([UserRole.CLINIC_OWNER]);
  });
});
