import { Test, TestingModule } from '@nestjs/testing';
import { PatientService } from './patient.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

describe('PatientService', () => {
  let service: PatientService;
  let mockPrismaClient: any;

  const mockPatient = {
    id: 'patient-uuid-1',
    tenant_id: 'tenant-uuid-1',
    national_id: 'I12345678A',
    full_name: 'John Doe',
    gender: 'MALE',
    date_of_birth: '1990-01-01',
    phone: '+355691234567',
    email: 'john@example.com',
    address: 'Rruga e Durresit, Tirana',
    created_at: new Date(),
    updated_at: new Date(),
  };

  const mockPatientFull = {
    ...mockPatient,
    medical_info: { id: 'medical-uuid-1', patient_id: 'patient-uuid-1' },
    appointments: [],
    vital_signs: [],
    soap_notes: [],
    prescriptions: [],
    invoices: [],
  };

  beforeEach(async () => {
    mockPrismaClient = {
      patient: {
        create: jest.fn().mockResolvedValue(mockPatient),
        findMany: jest.fn().mockResolvedValue([mockPatient]),
        findFirst: jest.fn().mockResolvedValue(mockPatientFull),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(1),
      },
      medicalInfo: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ id: 'medical-uuid-1', patient_id: 'patient-uuid-1', tenant_id: 'tenant-uuid-1' }),
      },
      vitalSign: {
        create: jest.fn().mockResolvedValue({ id: 'vital-uuid-1' }),
      },
      tenant: {
        findUnique: jest.fn().mockResolvedValue({ subscription_plan: 'FREE' }),
      },
      plan: {
        findUnique: jest.fn().mockResolvedValue({ max_users: 2, max_patients: 50, max_storage_mb: 500 }),
      },
    };

    const mockPrisma = {
      client: mockPrismaClient,
      tenant: {
        findUnique: jest.fn().mockResolvedValue({ subscription_plan: 'FREE' }),
      },
      plan: {
        findUnique: jest.fn().mockResolvedValue({ max_users: 2, max_patients: 50, max_storage_mb: 500 }),
      },
      $queryRaw: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PatientService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<PatientService>(PatientService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a patient and auto-create medical_info', async () => {
      const dto = {
        national_id: 'I12345678A',
        full_name: 'John Doe',
        gender: 'MALE' as const,
        date_of_birth: '1990-01-01',
        phone: '+355691234567',
      };

      const result = await service.create('tenant-uuid-1', dto, 'user-uuid-1');

      expect(mockPrismaClient.patient.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            national_id: 'I12345678A',
            medical_info: expect.objectContaining({
              create: expect.objectContaining({
                tenant_id: 'tenant-uuid-1',
              }),
            }),
          }),
        }),
      );
      expect(result.id).toBe('patient-uuid-1');
    });
  });

  describe('findAll', () => {
    it('should return paginated list of patients for a tenant', async () => {
      const result = await service.findAll('tenant-uuid-1', undefined, { page: 1, limit: 20 });
      expect(Array.isArray(result.data)).toBe(true);
      expect(result.data.length).toBeGreaterThan(0);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(mockPrismaClient.patient.findMany).toHaveBeenCalled();
      expect(mockPrismaClient.patient.count).toHaveBeenCalled();
    });

    it('should pass search parameter when provided', async () => {
      await service.findAll('tenant-uuid-1', 'John', { page: 1, limit: 20 });
      expect(mockPrismaClient.patient.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-uuid-1',
          }),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return patient with all related data', async () => {
      const result = await service.findOne('tenant-uuid-1', 'patient-uuid-1');
      expect(result.medical_info).toBeDefined();
      expect(result.appointments).toBeDefined();
      expect(result.vital_signs).toBeDefined();
      expect(mockPrismaClient.patient.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'patient-uuid-1', tenant_id: 'tenant-uuid-1' },
        }),
      );
    });
  });

  describe('update', () => {
    it('should update patient fields', async () => {
      const result = await service.update('tenant-uuid-1', 'patient-uuid-1', {
        full_name: 'Updated Name',
      }, 'user-uuid-1');

      expect(mockPrismaClient.patient.updateMany).toHaveBeenCalledWith({
        where: { id: 'patient-uuid-1', tenant_id: 'tenant-uuid-1' },
        data: expect.objectContaining({
          full_name: 'Updated Name',
          updated_by: 'user-uuid-1',
        }),
      });
      expect(result.full_name).toBe(mockPatientFull.full_name);
    });
  });

  describe('updateMedicalInfo', () => {
    it('should update medical info with tenant scope', async () => {
      const result = await service.updateMedicalInfo('tenant-uuid-1', 'patient-uuid-1', {
        allergies: ['Penicillin'],
      }, 'user-uuid-1');

      expect(mockPrismaClient.medicalInfo.updateMany).toHaveBeenCalledWith({
        where: { patient_id: 'patient-uuid-1', tenant_id: 'tenant-uuid-1' },
        data: expect.objectContaining({
          allergies: ['Penicillin'],
          updated_by: 'user-uuid-1',
        }),
      });
      expect(result).toEqual({ id: 'medical-uuid-1', patient_id: 'patient-uuid-1', tenant_id: 'tenant-uuid-1' });
    });

    it('should not update medical info for patients outside tenant scope', async () => {
      mockPrismaClient.patient.findFirst.mockResolvedValue(null);

      await expect(service.updateMedicalInfo('tenant-uuid-1', 'patient-uuid-1', {
        allergies: ['Penicillin'],
      }, 'user-uuid-1')).rejects.toThrow();
      expect(mockPrismaClient.medicalInfo.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('addVitalSigns', () => {
    it('should create a vital signs record', async () => {
      const dto = {
        systolic_bp: 120,
        diastolic_bp: 80,
        heart_rate: 72,
      };

      const result = await service.addVitalSigns('tenant-uuid-1', 'patient-uuid-1', dto, 'user-uuid-1');
      expect(mockPrismaClient.vitalSign.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            systolic_bp: 120,
            diastolic_bp: 80,
            heart_rate: 72,
          }),
        }),
      );
    });
  });
});
