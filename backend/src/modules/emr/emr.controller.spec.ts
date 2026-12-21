import { Test, TestingModule } from '@nestjs/testing';
import { EmrController } from './emr.controller.js';
import { EmrService } from './emr.service.js';
import { EmrPdfService } from './emr-pdf.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

describe('EmrController', () => {
  let controller: EmrController;
  let emrService: any;

  beforeEach(async () => {
    emrService = {
      signSoap: jest.fn(),
      amendSoap: jest.fn(),
      findSoapAmendments: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [EmrController],
      providers: [
        { provide: EmrService, useValue: emrService },
        { provide: EmrPdfService, useValue: {} },
        // Dependencies of the controller-level @UseInterceptors(TenantInterceptor, AuditInterceptor)
        { provide: PrismaService, useValue: {} },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    controller = module.get<EmrController>(EmrController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should delegate sign endpoint to the service', async () => {
    await controller.signSoap('tenant-1', 'doctor-1', 'soap-1');
    expect(emrService.signSoap).toHaveBeenCalledWith('tenant-1', 'soap-1', 'doctor-1');
  });

  it('should delegate amend endpoint to the service', async () => {
    const dto = { reason: 'typo', changes: { diagnoses: [] } };
    await controller.amendSoap('tenant-1', 'doctor-1', 'soap-1', dto as any);
    expect(emrService.amendSoap).toHaveBeenCalledWith('tenant-1', 'soap-1', 'doctor-1', dto);
  });

  it('should delegate amendments listing to the service', async () => {
    const user = { tenant_id: 'tenant-1', role: 'DOCTOR' };
    await controller.findSoapAmendments(user as any, 'soap-1');
    expect(emrService.findSoapAmendments).toHaveBeenCalledWith('tenant-1', 'soap-1', user);
  });
});
