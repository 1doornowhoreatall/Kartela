import { Test, TestingModule } from '@nestjs/testing';
import { RecurringController } from './recurring.controller.js';
import { RecurringService } from './recurring.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';

const mockPrisma = { client: {} };

describe('RecurringController', () => {
  let controller: RecurringController;
  let recurringService: Record<string, jest.Mock>;

  beforeEach(async () => {
    recurringService = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      deactivate: jest.fn(),
      generateUpcoming: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [RecurringController],
      providers: [
        { provide: RecurringService, useValue: recurringService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .overrideInterceptor(AuditInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<RecurringController>(RecurringController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('POST /recurring', () => {
    it('should create a recurring appointment series', async () => {
      const body = {
        patient_id: 'p1',
        doctor_id: 'd1',
        frequency: 'MONTHLY',
        start_date: '2026-07-01',
        reason: 'Checkup',
      };
      const mockResult = { id: 'ra1', ...body, active: true };
      recurringService.create.mockResolvedValue(mockResult);

      const result = await controller.create('tenant-1', body as any, { id: 'user-1' });

      expect(recurringService.create).toHaveBeenCalledWith('tenant-1', body, 'user-1');
      expect(result.id).toBe('ra1');
    });
  });

  describe('GET /recurring', () => {
    it('should return all recurring series for tenant', async () => {
      const mockSeries = [
        { id: 'ra1', frequency: 'MONTHLY', patient: {}, doctor: {} },
        { id: 'ra2', frequency: 'WEEKLY', patient: {}, doctor: {} },
      ];
      recurringService.findAll.mockResolvedValue(mockSeries);

      const result = await controller.findAll('tenant-1');

      expect(recurringService.findAll).toHaveBeenCalledWith('tenant-1');
      expect(result).toHaveLength(2);
    });
  });

  describe('GET /recurring/:id', () => {
    it('should return a single recurring series', async () => {
      const mockSeries = {
        id: 'ra1',
        frequency: 'MONTHLY',
        patient: { full_name: 'John' },
        doctor: { first_name: 'Dr.' },
        appointments: [],
      };
      recurringService.findOne.mockResolvedValue(mockSeries);

      const result = await controller.findOne('tenant-1', 'ra1');

      expect(recurringService.findOne).toHaveBeenCalledWith('tenant-1', 'ra1');
      expect(result.id).toBe('ra1');
    });
  });

  describe('POST /recurring/:id/deactivate', () => {
    it('should deactivate a recurring series', async () => {
      recurringService.deactivate.mockResolvedValue({ id: 'ra1', active: false });

      const result = await controller.deactivate('tenant-1', 'ra1');

      expect(recurringService.deactivate).toHaveBeenCalledWith('tenant-1', 'ra1');
      expect(result.active).toBe(false);
    });
  });

  describe('POST /recurring/generate-upcoming', () => {
    it('should trigger generation of upcoming appointments', async () => {
      recurringService.generateUpcoming.mockResolvedValue({ generated: 5 });

      const result = await controller.generateUpcoming();

      expect(recurringService.generateUpcoming).toHaveBeenCalled();
      expect(result.generated).toBe(5);
    });
  });
});
