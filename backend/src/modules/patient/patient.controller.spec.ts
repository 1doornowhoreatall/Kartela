import { Test, TestingModule } from '@nestjs/testing';
import { PatientController } from './patient.controller.js';
import { PatientService } from './patient.service.js';
import { PatientPdfService } from './patient-pdf.service.js';
import { GdprService } from './gdpr.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { NotFoundException } from '@nestjs/common';

const mockPrisma = { client: {} };

describe('PatientController', () => {
  let controller: PatientController;
  let patientService: Record<string, jest.Mock>;
  let patientPdfService: Record<string, jest.Mock>;
  let gdprService: Record<string, jest.Mock>;

  beforeEach(async () => {
    patientService = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      updateMedicalInfo: jest.fn(),
      addVitalSigns: jest.fn(),
      timeline: jest.fn(),
      getVisits: jest.fn(),
    };

    patientPdfService = {
      generateClinicalSummaryPdf: jest.fn(),
      generateClinicalSummaryThermalPdf: jest.fn(),
    };

    gdprService = {
      exportPatientData: jest.fn(),
      deletePatientData: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PatientController],
      providers: [
        { provide: PatientService, useValue: patientService },
        { provide: PatientPdfService, useValue: patientPdfService },
        { provide: GdprService, useValue: gdprService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .overrideInterceptor(AuditInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<PatientController>(PatientController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('POST /patients', () => {
    it('should create a patient', async () => {
      const dto = { full_name: 'John Doe', date_of_birth: '1990-01-01', gender: 'MALE' };
      const mockResult = { id: 'p1', ...dto };
      patientService.create.mockResolvedValue(mockResult);

      const result = await controller.create('tenant-1', 'user-1', dto as any);

      expect(patientService.create).toHaveBeenCalledWith('tenant-1', dto, 'user-1');
      expect(result.id).toBe('p1');
    });
  });

  describe('GET /patients', () => {
    it('should return paginated patients', async () => {
      const mockResult = { data: [{ id: 'p1' }], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } };
      patientService.findAll.mockResolvedValue(mockResult);

      const result = await controller.findAll(
        { tenant_id: 'tenant-1', role: 'DOCTOR' },
        undefined,
        '1',
        '20',
      );

      expect(patientService.findAll).toHaveBeenCalledWith('tenant-1', undefined, { page: 1, limit: 20 }, { tenant_id: 'tenant-1', role: 'DOCTOR' });
      expect(result.data).toHaveLength(1);
    });

    it('should pass search query', async () => {
      patientService.findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } });

      await controller.findAll(
        { tenant_id: 'tenant-1', role: 'DOCTOR' },
        'John',
        '1',
        '20',
      );

      expect(patientService.findAll).toHaveBeenCalledWith('tenant-1', 'John', { page: 1, limit: 20 }, expect.any(Object));
    });

    it('trims search and treats a blank search as absent', async () => {
      patientService.findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } });

      await controller.findAll({ tenant_id: 'tenant-1', role: 'DOCTOR' }, '  John  ', '1', '20');
      expect(patientService.findAll).toHaveBeenCalledWith('tenant-1', 'John', { page: 1, limit: 20 }, expect.any(Object));

      patientService.findAll.mockClear();
      await controller.findAll({ tenant_id: 'tenant-1', role: 'DOCTOR' }, '   ', '1', '20');
      expect(patientService.findAll).toHaveBeenCalledWith('tenant-1', undefined, { page: 1, limit: 20 }, expect.any(Object));
    });

    it('defaults malformed page/limit and clamps out-of-range values', async () => {
      patientService.findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } });

      // malformed input falls back to safe defaults (page 1, limit 20)
      await controller.findAll({ tenant_id: 'tenant-1', role: 'DOCTOR' }, undefined, 'abc', 'xyz');
      expect(patientService.findAll).toHaveBeenCalledWith('tenant-1', undefined, { page: 1, limit: 20 }, expect.any(Object));

      // out-of-range values are clamped (page floor 1, limit cap 100)
      patientService.findAll.mockClear();
      await controller.findAll({ tenant_id: 'tenant-1', role: 'DOCTOR' }, undefined, '0', '9999');
      expect(patientService.findAll).toHaveBeenCalledWith('tenant-1', undefined, { page: 1, limit: 100 }, expect.any(Object));
    });
  });

  describe('GET /patients/:id', () => {
    it('should return a single patient', async () => {
      patientService.findOne.mockResolvedValue({ id: 'p1', full_name: 'John Doe' });

      const result = await controller.findOne({ tenant_id: 'tenant-1', role: 'DOCTOR' }, 'p1');

      expect(patientService.findOne).toHaveBeenCalledWith('tenant-1', 'p1', expect.any(Object));
      expect(result.id).toBe('p1');
    });
  });

  describe('PATCH /patients/:id', () => {
    it('should update a patient', async () => {
      const dto = { phone: '+355691234567' };
      patientService.update.mockResolvedValue({ id: 'p1', phone: dto.phone });

      const result = await controller.update('tenant-1', 'user-1', 'p1', dto as any);

      expect(patientService.update).toHaveBeenCalledWith('tenant-1', 'p1', dto, 'user-1');
    });
  });

  describe('PATCH /patients/:id/medical-info', () => {
    it('should update medical info', async () => {
      const dto = { allergies: ['Penicillin'], chronic_diseases: ['Diabetes'] };
      patientService.updateMedicalInfo.mockResolvedValue({ id: 'mi-1', ...dto });

      const result = await controller.updateMedicalInfo('tenant-1', 'user-1', 'p1', dto as any);

      expect(patientService.updateMedicalInfo).toHaveBeenCalledWith('tenant-1', 'p1', dto, 'user-1');
    });
  });

  describe('POST /patients/:id/vitals', () => {
    it('should add vital signs', async () => {
      const dto = { weight_kg: 75, height_cm: 180, systolic_bp: 120, diastolic_bp: 80, heart_rate: 72 };
      patientService.addVitalSigns.mockResolvedValue({ id: 'vs-1', ...dto });

      const result = await controller.addVitalSigns('tenant-1', 'user-1', 'p1', dto as any);

      expect(patientService.addVitalSigns).toHaveBeenCalledWith('tenant-1', 'p1', dto, 'user-1');
    });
  });

  describe('GET /patients/:id/timeline', () => {
    it('should return patient timeline', async () => {
      // PatientService.timeline now returns a flat, sorted array of timeline
      // items (appointments/soap notes/prescriptions/invoices/documents merged).
      const mockTimeline = [
        { id: 'appointment-apt-1', record_id: 'apt-1', type: 'appointment', title: 'Checkup', description: 'BOOKED', occurred_at: new Date('2026-07-01T10:00:00Z'), href: '/dashboard/calendar', meta: { status: 'BOOKED' } },
      ];
      patientService.timeline.mockResolvedValue(mockTimeline);

      const result = await controller.timeline({ tenant_id: 'tenant-1', role: 'DOCTOR' }, 'p1');

      expect(patientService.timeline).toHaveBeenCalledWith('tenant-1', 'p1', expect.any(Object));
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('GET /patients/:id/export', () => {
    it('should export patient data (GDPR)', async () => {
      const mockData = { exported_at: '2026-01-01', patient: { full_name: 'John Doe' } };
      gdprService.exportPatientData.mockResolvedValue(mockData);

      const result = await controller.exportPatientData(
        { tenant_id: 'tenant-1', role: 'DOCTOR', patient_id: null },
        'p1',
      );

      expect(gdprService.exportPatientData).toHaveBeenCalledWith('tenant-1', 'p1');
      expect((result as any).patient.full_name).toBe("John Doe");
    });

    it('should allow PATIENT to export own data', async () => {
      const mockData = { exported_at: '2026-01-01', patient: { full_name: 'John Doe' } };
      gdprService.exportPatientData.mockResolvedValue(mockData);

      const result = await controller.exportPatientData(
        { tenant_id: 'tenant-1', role: 'PATIENT', patient_id: 'p1' },
        'p1',
      );

      expect(result).toBeDefined();
    });

    it('should deny PATIENT exporting other patient data', async () => {
      await expect(
        controller.exportPatientData(
          { tenant_id: 'tenant-1', role: 'PATIENT', patient_id: 'p1' },
          'p2',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFound when patient does not exist', async () => {
      gdprService.exportPatientData.mockResolvedValue(null);

      await expect(
        controller.exportPatientData(
          { tenant_id: 'tenant-1', role: 'DOCTOR', patient_id: null },
          'nonexistent',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('DELETE /patients/:id', () => {
    it('should delete patient data (GDPR)', async () => {
      // GdprService.deletePatientData returns { deleted_at, patient_id, tenant_id }.
      const deletedAt = new Date('2026-12-01T10:00:00.000Z').toISOString();
      gdprService.deletePatientData.mockResolvedValue({ deleted_at: deletedAt, patient_id: 'p1', tenant_id: 'tenant-1' });

      const result = await controller.deletePatientData('tenant-1', 'p1');

      expect(gdprService.deletePatientData).toHaveBeenCalledWith('tenant-1', 'p1');
      expect(result.deleted_at).toBeDefined();
      expect(result).toEqual({ deleted_at: deletedAt, patient_id: 'p1', tenant_id: 'tenant-1' });
    });

    it('should throw NotFound when patient does not exist', async () => {
      gdprService.deletePatientData.mockResolvedValue(null);

      await expect(controller.deletePatientData('tenant-1', 'nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('GET /patients/:id/summary.pdf', () => {
    it('should generate clinical summary PDF', async () => {
      const mockBuffer = Buffer.from('%PDF-1.4 test');
      patientPdfService.generateClinicalSummaryPdf.mockResolvedValue(mockBuffer);

      const mockRes = {
        set: jest.fn(),
        end: jest.fn(),
      };

      await controller.downloadClinicalSummaryPdf(
        { tenant_id: 'tenant-1', role: 'DOCTOR' },
        'p1',
        undefined as any,
        mockRes as any,
      );

      expect(patientPdfService.generateClinicalSummaryPdf).toHaveBeenCalledWith('tenant-1', 'p1', expect.any(Object));
      expect(mockRes.set).toHaveBeenCalledWith(expect.objectContaining({ 'Content-Type': 'application/pdf' }));
      expect(mockRes.end).toHaveBeenCalledWith(mockBuffer);
    });

    it('should generate 80mm patient summary when format=thermal', async () => {
      const mockBuffer = Buffer.from('%PDF-1.4 thermal');
      patientPdfService.generateClinicalSummaryThermalPdf.mockResolvedValue(mockBuffer);

      const mockRes = {
        set: jest.fn(),
        end: jest.fn(),
      };

      await controller.downloadClinicalSummaryPdf(
        { tenant_id: 'tenant-1', role: 'DOCTOR' },
        'p1',
        'thermal',
        mockRes as any,
      );

      expect(patientPdfService.generateClinicalSummaryThermalPdf).toHaveBeenCalledWith('tenant-1', 'p1', expect.any(Object));
      expect(mockRes.set).toHaveBeenCalledWith(expect.objectContaining({
        'Content-Disposition': 'attachment; filename="kartela-p1-80mm.pdf"',
      }));
      expect(mockRes.end).toHaveBeenCalledWith(mockBuffer);
    });
  });
});
