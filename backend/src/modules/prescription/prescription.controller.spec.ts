import { Test, TestingModule } from '@nestjs/testing';
import { PrescriptionController } from './prescription.controller.js';
import { PrescriptionService } from './prescription.service.js';
import { PrescriptionSafetyService } from './prescription-safety.service.js';
import { PrescriptionPdfService } from './prescription-pdf.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';

const mockPrisma = { client: {} };

describe('PrescriptionController', () => {
  let controller: PrescriptionController;
  let prescriptionService: Record<string, jest.Mock>;
  let safetyService: Record<string, jest.Mock>;

  beforeEach(async () => {
    prescriptionService = {
      createPrescription: jest.fn(),
      findTenantPrescriptions: jest.fn(),
      findOnePrescription: jest.fn(),
      updatePrescription: jest.fn(),
      deletePrescription: jest.fn(),
      cancelPrescription: jest.fn(),
    };

    safetyService = {
      checkPrescriptionSafety: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PrescriptionController],
      providers: [
        { provide: PrescriptionService, useValue: prescriptionService },
        { provide: PrescriptionSafetyService, useValue: safetyService },
        { provide: PrescriptionPdfService, useValue: { generatePrescriptionPdf: jest.fn() } },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .overrideInterceptor(AuditInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<PrescriptionController>(PrescriptionController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('POST /prescriptions', () => {
    it('should create a prescription', async () => {
      const dto = {
        patient_id: 'patient-1',
        items: [{ medication_name: 'Amoxicillin', dosage: '500mg', frequency: '3x/day', duration_days: 7 }],
      };
      const mockResult = { id: 'rx-1', ...dto };
      prescriptionService.createPrescription.mockResolvedValue(mockResult);

      const result = await controller.createPrescription('tenant-1', 'doctor-1', dto as any);
      expect(result).toEqual(mockResult);
    });
  });

  describe('POST /prescriptions/check-safety', () => {
    it('should return safe result', async () => {
      safetyService.checkPrescriptionSafety.mockResolvedValue({ safe: true, alerts: [], blocking_alerts: [] });
      const result = await controller.checkPrescriptionSafety('tenant-1', { patient_id: 'p1', items: [] } as any);
      expect(result.safe).toBe(true);
    });

    it('should return unsafe result with blocking alerts', async () => {
      safetyService.checkPrescriptionSafety.mockResolvedValue({
        safe: false,
        alerts: [{ severity: 'CRITICAL', type: 'DRUG_INTERACTION', message: 'test', details: '...', override_allowed: false }],
        blocking_alerts: [{ severity: 'CRITICAL', type: 'DRUG_INTERACTION', message: 'test', details: '...', override_allowed: false }],
      });
      const result = await controller.checkPrescriptionSafety('tenant-1', { patient_id: 'p1', items: [] } as any);
      expect(result.safe).toBe(false);
    });
  });

  describe('GET /prescriptions', () => {
    it('should return paginated prescriptions', async () => {
      prescriptionService.findTenantPrescriptions.mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } });
      const result = await controller.findTenantPrescriptions('tenant-1', { role: 'DOCTOR' }, { page: 1, limit: 20 });
      expect(result.data).toEqual([]);
    });
  });

  describe('GET /prescriptions/:id', () => {
    it('should return a single prescription', async () => {
      prescriptionService.findOnePrescription.mockResolvedValue({ id: 'rx-1' });
      const result = await controller.findOnePrescription('tenant-1', { role: 'DOCTOR' }, 'rx-1');
      expect(result.id).toBe('rx-1');
    });
  });

  describe('DELETE /prescriptions/:id', () => {
    it('should soft-delete a prescription', async () => {
      prescriptionService.deletePrescription.mockResolvedValue({ success: true });
      const result = await controller.deletePrescription('tenant-1', 'rx-1');
      
    });
  });

  describe('POST /prescriptions/:id/cancel', () => {
    it('should cancel a prescription', async () => {
      prescriptionService.cancelPrescription.mockResolvedValue({ id: 'rx-1', is_cancelled: true });
      const result = await controller.cancelPrescription('tenant-1', 'rx-1');
      expect(result.is_cancelled).toBe(true);
    });
  });
});
