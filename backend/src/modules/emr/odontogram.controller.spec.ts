import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { OdontogramController } from './odontogram.controller.js';
import { OdontogramService } from './odontogram.service.js';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UserRole } from '@prisma/client';

describe('OdontogramController', () => {
  let controller: OdontogramController;
  let odontogramService: any;

  beforeEach(async () => {
    odontogramService = {
      getChart: jest.fn(),
      upsertTooth: jest.fn(),
      getHistory: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [OdontogramController],
      providers: [
        { provide: OdontogramService, useValue: odontogramService },
        // Dependencies of the controller-level @UseInterceptors(TenantInterceptor, AuditInterceptor)
        { provide: PrismaService, useValue: {} },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    controller = module.get<OdontogramController>(OdontogramController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates chart fetch to the service, tenant-scoped', async () => {
    const user = { tenant_id: 'tenant-1', role: 'DOCTOR' };
    await controller.getChart(user as any, 'patient-1');
    expect(odontogramService.getChart).toHaveBeenCalledWith('tenant-1', 'patient-1', user);
  });

  it('delegates tooth upsert to the service', async () => {
    const dto = { condition: 'FILLED', procedure: 'FILLING', notes: 'ok' };
    await controller.upsertTooth('tenant-1', 'doctor-1', 'patient-1', '16', dto as any);
    expect(odontogramService.upsertTooth).toHaveBeenCalledWith('tenant-1', 'doctor-1', 'patient-1', '16', dto);
  });

  it('requires clinical.read for chart reads', () => {
    const perms = Reflect.getMetadata(PERMISSIONS_KEY, OdontogramController.prototype.getChart);
    expect(perms).toEqual(['clinical.read']);
  });

  it('requires odontogram.write for tooth writes', () => {
    const perms = Reflect.getMetadata(PERMISSIONS_KEY, OdontogramController.prototype.upsertTooth);
    expect(perms).toEqual(['odontogram.write']);
  });

  it('delegates history fetch to the service', async () => {
    const user = { tenant_id: 'tenant-1', role: 'DOCTOR' };
    await controller.getHistory(user as any, 'patient-1', '16');
    expect(odontogramService.getHistory).toHaveBeenCalledWith('tenant-1', 'patient-1', user, '16');
  });

  it('requires clinical.read for history reads', () => {
    const perms = Reflect.getMetadata(PERMISSIONS_KEY, OdontogramController.prototype.getHistory);
    expect(perms).toEqual(['clinical.read']);
  });
});
