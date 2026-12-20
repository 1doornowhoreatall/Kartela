import { Test, TestingModule } from '@nestjs/testing';
import { EmrService } from './emr.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { CreateSoapDto } from './dto/create-soap.dto.js';

describe('EmrService', () => {
  let service: EmrService;
  let mockPrisma: any;

  const tenantId = 'tenant-uuid-1';
  const doctorId = 'doctor-uuid-1';
  const patientId = 'patient-uuid-1';
  const soapNoteId = 'soap-uuid-1';
  const appointmentId = 'appt-uuid-1';

  const mockSoapNote = {
    id: soapNoteId,
    tenant_id: tenantId,
    patient_id: patientId,
    appointment_id: appointmentId,
    doctor_id: doctorId,
    subjective: 'Headache for 3 days',
    objective: 'BP 150/90',
    assessment: 'Hypertension',
    plan: 'Start medication',
    follow_up_date: null,
    created_at: new Date(),
    diagnoses: [
      { id: 'diag-1', icd10_code: 'I10', description: 'Essential hypertension', status: 'ACTIVE' },
    ],
  };

  beforeEach(async () => {
    mockPrisma = {
      client: {
        sOAPNote: {
          create: jest.fn(),
          findFirst: jest.fn(),
          findMany: jest.fn(),
          update: jest.fn(),
          delete: jest.fn(),
        },
        diagnosis: {
          deleteMany: jest.fn(),
        },
        appointment: {
          findFirst: jest.fn(),
          create: jest.fn(),
        },
        patient: {
          findFirst: jest.fn(),
        },
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmrService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<EmrService>(EmrService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createSoap', () => {
    it('should create SOAP note with diagnoses', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      mockPrisma.client.appointment.findFirst.mockResolvedValue({ id: appointmentId });
      mockPrisma.client.sOAPNote.create.mockResolvedValue(mockSoapNote);

      const dto: CreateSoapDto & { diagnoses?: any[] } = {
        patient_id: patientId,
        appointment_id: appointmentId,
        subjective: 'Headache for 3 days',
        objective: 'BP 150/90',
        assessment: 'Hypertension',
        plan: 'Start medication',
        diagnoses: [
          { icd10_code: 'I10', description: 'Essential hypertension', severity: 'MODERATE' },
        ],
      };

      const result = await service.createSoap(tenantId, doctorId, dto);

      expect(result.id).toBe(soapNoteId);
      expect(result.diagnoses).toEqual(mockSoapNote.diagnoses);
      expect(result.ai_suggestions).toBeDefined();
      expect(result.ai_suggestions.icd10.length).toBeGreaterThan(0);
      expect(mockPrisma.client.sOAPNote.create).toHaveBeenCalled();
    });

    it('should create appointment if not provided', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      mockPrisma.client.appointment.create.mockResolvedValue({ id: appointmentId });
      mockPrisma.client.sOAPNote.create.mockResolvedValue(mockSoapNote);

      const dto: CreateSoapDto = {
        patient_id: patientId,
        subjective: 'Headache for 3 days',
        objective: 'BP 150/90',
        assessment: 'Hypertension',
        plan: 'Start medication',
      };

      await service.createSoap(tenantId, doctorId, dto);

      expect(mockPrisma.client.appointment.create).toHaveBeenCalled();
      expect(mockPrisma.client.sOAPNote.create).toHaveBeenCalled();
    });

    it('should throw NotFoundException if patient not found', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue(null);

      const dto: CreateSoapDto = {
        patient_id: patientId,
        subjective: 'Headache',
        objective: 'Normal',
        assessment: 'Tension headache',
        plan: 'Rest',
      };

      await expect(service.createSoap(tenantId, doctorId, dto)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if appointment does not belong to patient', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      mockPrisma.client.appointment.findFirst.mockResolvedValue(null);

      const dto: CreateSoapDto = {
        patient_id: patientId,
        appointment_id: appointmentId,
        subjective: 'Headache',
        objective: 'Normal',
        assessment: 'Tension headache',
        plan: 'Rest',
      };

      await expect(service.createSoap(tenantId, doctorId, dto)).rejects.toThrow(BadRequestException);
    });
  });

  describe('findPatientSoapNotes', () => {
    it('should return notes for patient', async () => {
      const notes = [mockSoapNote];
      mockPrisma.client.sOAPNote.findMany.mockResolvedValue(notes);

      const result = await service.findPatientSoapNotes(tenantId, patientId);

      expect(result).toEqual(notes);
      expect(mockPrisma.client.sOAPNote.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId, patient_id: patientId },
        }),
      );
    });
  });

  describe('findSoapNote', () => {
    it('should return note with relations', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(mockSoapNote);

      const result = await service.findSoapNote(tenantId, soapNoteId);

      expect(result).toEqual(mockSoapNote);
    });

    it('should throw NotFoundException for invalid id', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(null);

      await expect(service.findSoapNote(tenantId, 'nonexistent-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('generateSuggestions', () => {
    it('should suggest ICD-10 for hypertension', () => {
      const result = service.generateSuggestions('Patient has hypertension');
      expect(result.icd10.some((i) => i.code === 'I10')).toBe(true);
      expect(result.prescriptions.length).toBeGreaterThan(0);
    });

    it('should suggest ICD-10 for headache', () => {
      const result = service.generateSuggestions('Patient complains of headache');
      expect(result.icd10.some((i) => i.code === 'R51')).toBe(true);
    });

    it('should suggest ICD-10 for diabetes', () => {
      const result = service.generateSuggestions('Patient has diabetes');
      expect(result.icd10.some((i) => i.code === 'E11')).toBe(true);
    });

    it('should suggest ICD-10 for cough', () => {
      const result = service.generateSuggestions('Patient has cough and cold');
      expect(result.icd10.some((i) => i.code === 'J06')).toBe(true);
    });

    it('should suggest ICD-10 for back pain', () => {
      const result = service.generateSuggestions('Patient has back pain');
      expect(result.icd10.some((i) => i.code === 'M54')).toBe(true);
    });

    it('should default to headache if nothing matches', () => {
      const result = service.generateSuggestions('random text with no medical terms');
      expect(result.icd10.length).toBe(1);
      expect(result.icd10[0].code).toBe('R51');
      expect(result.prescriptions.length).toBe(1);
      expect(result.prescriptions[0].medication).toBe('Paracetamol 500mg');
    });
  });

  describe('deleteSoap', () => {
    // Behavior change: the service now refuses to hard-delete clinical SOAP
    // notes (patient-safety guard in deleteSoap) after verifying the note exists.
    it('should refuse to delete an existing note and never mutate data', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(mockSoapNote);

      await expect(service.deleteSoap(tenantId, soapNoteId)).rejects.toThrow(BadRequestException);

      expect(mockPrisma.client.sOAPNote.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: soapNoteId, tenant_id: tenantId },
        }),
      );
      expect(mockPrisma.client.diagnosis.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.client.sOAPNote.delete).not.toHaveBeenCalled();
      expect(mockPrisma.client.sOAPNote.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException for invalid id', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(null);

      await expect(service.deleteSoap(tenantId, 'nonexistent-id')).rejects.toThrow(NotFoundException);
    });
  });
});
