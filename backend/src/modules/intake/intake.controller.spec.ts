import { Test, TestingModule } from '@nestjs/testing';
import { IntakeController } from './intake.controller.js';
import { IntakeService } from './intake.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';

const mockPrisma = { client: {} };

describe('IntakeController', () => {
  let controller: IntakeController;
  let intakeService: Record<string, jest.Mock>;

  beforeEach(async () => {
    intakeService = {
      create: jest.fn(),
      submit: jest.fn(),
      review: jest.fn(),
      findByPatient: jest.fn(),
      findByAppointment: jest.fn(),
      findAll: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [IntakeController],
      providers: [
        { provide: IntakeService, useValue: intakeService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .overrideInterceptor(AuditInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<IntakeController>(IntakeController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('POST /intake', () => {
    it('should create an intake form', async () => {
      const body = {
        patient_id: 'p1',
        appointment_id: 'a1',
        form_data: { symptoms: ['headache'] },
      };
      const mockResult = { id: 'intake-1', ...body, status: 'PENDING' };
      intakeService.create.mockResolvedValue(mockResult);

      const result = await controller.create('tenant-1', body as any, { id: 'user-1' });

      expect(intakeService.create).toHaveBeenCalledWith('tenant-1', body, 'user-1');
      expect(result.id).toBe('intake-1');
      expect(result.status).toBe('PENDING');
    });
  });

  describe('POST /intake/:id/submit', () => {
    it('should submit completed form data', async () => {
      const body = { form_data: { symptoms: ['fever'], duration: '3 days' } };
      const mockResult = { id: 'intake-1', status: 'COMPLETED' };
      intakeService.submit.mockResolvedValue(mockResult);

      const result = await controller.submit('tenant-1', 'intake-1', body as any);

      expect(intakeService.submit).toHaveBeenCalledWith('tenant-1', 'intake-1', body.form_data);
      expect(result.status).toBe('COMPLETED');
    });
  });

  describe('POST /intake/:id/review', () => {
    it('should mark form as reviewed', async () => {
      const mockResult = { id: 'intake-1', status: 'REVIEWED', reviewed_by: 'user-1' };
      intakeService.review.mockResolvedValue(mockResult);

      const result = await controller.review('tenant-1', 'intake-1', { id: 'user-1' });

      expect(intakeService.review).toHaveBeenCalledWith('tenant-1', 'intake-1', 'user-1');
      expect(result.status).toBe('REVIEWED');
    });
  });

  describe('GET /intake/patient/:patientId', () => {
    it('should return intake forms for a patient', async () => {
      const mockForms = [
        { id: 'intake-1', patient_id: 'p1', status: 'COMPLETED' },
        { id: 'intake-2', patient_id: 'p1', status: 'PENDING' },
      ];
      intakeService.findByPatient.mockResolvedValue(mockForms);

      const result = await controller.findByPatient('tenant-1', 'p1');

      expect(intakeService.findByPatient).toHaveBeenCalledWith('tenant-1', 'p1');
      expect(result).toHaveLength(2);
    });
  });

  describe('GET /intake/appointment/:appointmentId', () => {
    it('should return intake form for an appointment', async () => {
      const mockForm = { id: 'intake-1', appointment_id: 'a1' };
      intakeService.findByAppointment.mockResolvedValue(mockForm);

      const result = await controller.findByAppointment('tenant-1', 'a1');

      expect(intakeService.findByAppointment).toHaveBeenCalledWith('tenant-1', 'a1');
      expect((result as any).id).toBe('intake-1');
    });
  });

  describe('GET /intake', () => {
    it('should return all intake forms for tenant', async () => {
      const mockForms = [
        { id: 'intake-1', status: 'PENDING', patient: { id: 'p1', full_name: 'John' } },
      ];
      intakeService.findAll.mockResolvedValue(mockForms);

      const result = await controller.findAll('tenant-1', undefined);

      expect(intakeService.findAll).toHaveBeenCalledWith('tenant-1', undefined);
      expect(result).toHaveLength(1);
    });

    it('should filter by status', async () => {
      intakeService.findAll.mockResolvedValue([]);

      await controller.findAll('tenant-1', 'COMPLETED');

      expect(intakeService.findAll).toHaveBeenCalledWith('tenant-1', 'COMPLETED');
    });
  });
});
