import { Test, TestingModule } from '@nestjs/testing';
import { EmrService } from './emr.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { CreateSoapDto } from './dto/create-soap.dto.js';

describe('EmrService', () => {
  let service: EmrService;
  let mockPrisma: any;
  let mockAudit: any;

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
    status: 'DRAFT',
    signed_by: null,
    signed_at: null,
    amendment_reason: null,
    superseded_by: null,
    created_at: new Date(),
    diagnoses: [
      { id: 'diag-1', icd10_code: 'I10', description: 'Essential hypertension', severity: null, status: 'ACTIVE' },
    ],
  };

  const mockSignedNote = {
    ...mockSoapNote,
    status: 'SIGNED',
    signed_by: doctorId,
    signed_at: new Date('2026-12-20T10:00:00Z'),
  };

  beforeEach(async () => {
    mockPrisma = {
      client: {
        sOAPNote: {
          create: jest.fn(),
          findFirst: jest.fn(),
          findMany: jest.fn(),
          update: jest.fn(),
          updateMany: jest.fn(),
          delete: jest.fn(),
        },
        sOAPNoteAmendment: {
          create: jest.fn(),
          findMany: jest.fn(),
        },
        diagnosis: {
          deleteMany: jest.fn(),
          create: jest.fn(),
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
    mockAudit = { log: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmrService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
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

  describe('signSoap', () => {
    it('should sign a DRAFT note and audit the transition', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(mockSoapNote);
      mockPrisma.client.sOAPNote.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.signSoap(tenantId, soapNoteId, doctorId);

      expect(mockPrisma.client.sOAPNote.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: soapNoteId, tenant_id: tenantId, status: 'DRAFT' },
          data: expect.objectContaining({
            status: 'SIGNED',
            signed_by: doctorId,
          }),
        }),
      );
      const signCall = mockPrisma.client.sOAPNote.updateMany.mock.calls[0][0];
      expect(signCall.data.signed_at).toBeInstanceOf(Date);
      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId,
          userId: doctorId,
          action: 'SIGN_SOAP_NOTE',
          targetTable: 'soap_notes',
          targetId: soapNoteId,
          oldValue: { status: 'DRAFT' },
        }),
      );
      expect(result).toEqual(mockSoapNote);
    });

    it('should reject signing an already SIGNED note', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(mockSignedNote);

      await expect(service.signSoap(tenantId, soapNoteId, doctorId)).rejects.toThrow(BadRequestException);
      expect(mockPrisma.client.sOAPNote.updateMany).not.toHaveBeenCalled();
      expect(mockAudit.log).not.toHaveBeenCalled();
    });

    it('should reject signing when the note vanished concurrently (count 0)', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(mockSoapNote);
      mockPrisma.client.sOAPNote.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.signSoap(tenantId, soapNoteId, doctorId)).rejects.toThrow(BadRequestException);
      expect(mockAudit.log).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException for invalid id', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(null);

      await expect(service.signSoap(tenantId, 'nonexistent-id', doctorId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateSoap', () => {
    it('should reject edits on SIGNED notes with ConflictException', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(mockSignedNote);

      await expect(
        service.updateSoap(tenantId, soapNoteId, { subjective: 'rewritten after sign-off' }),
      ).rejects.toThrow(ConflictException);

      expect(mockPrisma.client.sOAPNote.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.client.diagnosis.deleteMany).not.toHaveBeenCalled();
    });

    it('should still allow editing DRAFT notes', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(mockSoapNote);
      mockPrisma.client.sOAPNote.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.updateSoap(tenantId, soapNoteId, { plan: 'Updated plan' });

      expect(mockPrisma.client.sOAPNote.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: soapNoteId, tenant_id: tenantId },
          data: expect.objectContaining({ plan: 'Updated plan' }),
        }),
      );
      expect(result).toEqual(mockSoapNote);
    });
  });

  describe('amendSoap', () => {
    it('should create an amendment record and NEW diagnosis rows without deleting old ones', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(mockSignedNote);
      mockPrisma.client.sOAPNoteAmendment.create.mockResolvedValue({
        id: 'amend-1',
        tenant_id: tenantId,
        soap_note_id: soapNoteId,
        amended_by: doctorId,
        amendment_reason: 'Wrong ICD-10 code',
        changes: { diagnoses: [{ icd10_code: 'I11', description: 'Hypertensive heart disease' }] },
        created_at: new Date(),
      });
      mockPrisma.client.diagnosis.create.mockResolvedValue({ id: 'diag-2' });
      mockPrisma.client.sOAPNote.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.amendSoap(tenantId, soapNoteId, doctorId, {
        reason: 'Wrong ICD-10 code',
        changes: {
          diagnoses: [{ icd10_code: 'I11', description: 'Hypertensive heart disease', severity: 'MODERATE' }],
        },
      });

      expect(mockPrisma.client.sOAPNoteAmendment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            soap_note_id: soapNoteId,
            amended_by: doctorId,
            amendment_reason: 'Wrong ICD-10 code',
            changes: {
              diagnoses: [{ icd10_code: 'I11', description: 'Hypertensive heart disease', severity: 'MODERATE' }],
            },
          }),
        }),
      );
      expect(mockPrisma.client.diagnosis.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.client.diagnosis.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            soap_note_id: soapNoteId,
            icd10_code: 'I11',
            description: 'Hypertensive heart disease',
            severity: 'MODERATE',
            status: 'ACTIVE',
            created_by: doctorId,
          }),
        }),
      );
      // History preservation: old diagnosis rows must never be deleted.
      expect(mockPrisma.client.diagnosis.deleteMany).not.toHaveBeenCalled();
      // The note itself gets a METADATA-ONLY stamp (never clinical content).
      expect(mockPrisma.client.sOAPNote.updateMany).toHaveBeenCalledTimes(1);
      expect(mockPrisma.client.sOAPNote.updateMany).toHaveBeenCalledWith({
        where: { id: soapNoteId, tenant_id: tenantId },
        data: {
          amendment_reason: 'Wrong ICD-10 code',
          superseded_by: 'amend-1',
        },
      });
      const stampCall = mockPrisma.client.sOAPNote.updateMany.mock.calls[0][0];
      for (const clinicalField of ['subjective', 'objective', 'assessment', 'plan', 'follow_up_date', 'status', 'signed_by', 'signed_at']) {
        expect(stampCall.data).not.toHaveProperty(clinicalField);
      }
      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'AMEND_SOAP_NOTE',
          targetTable: 'soap_notes',
          targetId: soapNoteId,
          oldValue: expect.objectContaining({
            diagnoses: [
              expect.objectContaining({ icd10_code: 'I10' }),
            ],
          }),
          newValue: expect.objectContaining({
            amendment_reason: 'Wrong ICD-10 code',
            superseded_by: 'amend-1',
          }),
        }),
      );
      expect(result.amendment.id).toBe('amend-1');
      expect(result.note).toEqual(mockSignedNote);
    });

    it('should stamp amendment_reason + superseded_by on a SIGNED note (metadata-only, trigger-permitted without bypass)', async () => {
      // A SIGNED note can still receive the metadata stamp: the replacement
      // prevent_signed_soap_note_modification trigger allows UPDATEs that touch
      // ONLY amendment_reason / superseded_by / updated_at on SIGNED rows.
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(mockSignedNote);
      mockPrisma.client.sOAPNoteAmendment.create.mockResolvedValue({ id: 'amend-9' });
      mockPrisma.client.sOAPNote.updateMany.mockResolvedValue({ count: 1 });

      await service.amendSoap(tenantId, soapNoteId, doctorId, {
        reason: 'Late addendum: lab results received',
        changes: {},
      });

      expect(mockPrisma.client.sOAPNote.updateMany).toHaveBeenCalledWith({
        where: { id: soapNoteId, tenant_id: tenantId },
        data: {
          amendment_reason: 'Late addendum: lab results received',
          superseded_by: 'amend-9',
        },
      });
    });

    it('should stamp amendment metadata on a DRAFT note too', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(mockSoapNote);
      mockPrisma.client.sOAPNoteAmendment.create.mockResolvedValue({ id: 'amend-3' });
      mockPrisma.client.sOAPNote.updateMany.mockResolvedValue({ count: 1 });

      await service.amendSoap(tenantId, soapNoteId, doctorId, {
        reason: 'Corrected allergy entry',
        changes: {},
      });

      expect(mockPrisma.client.sOAPNote.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            amendment_reason: 'Corrected allergy entry',
            superseded_by: 'amend-3',
          }),
        }),
      );
    });

    it('should create only the amendment record when no diagnoses changed', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(mockSignedNote);
      mockPrisma.client.sOAPNoteAmendment.create.mockResolvedValue({ id: 'amend-2' });

      await service.amendSoap(tenantId, soapNoteId, doctorId, {
        reason: 'Addendum: patient reports symptom resolution',
        changes: { addendum: 'Patient reports symptoms resolved after rest.' },
      });

      expect(mockPrisma.client.sOAPNoteAmendment.create).toHaveBeenCalled();
      expect(mockPrisma.client.diagnosis.create).not.toHaveBeenCalled();
      expect(mockPrisma.client.diagnosis.deleteMany).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException for invalid id', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(null);

      await expect(
        service.amendSoap(tenantId, 'nonexistent-id', doctorId, { reason: 'x', changes: {} }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.sOAPNoteAmendment.create).not.toHaveBeenCalled();
    });
  });

  describe('findSoapAmendments', () => {
    it('should list amendments for a note, newest first', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(mockSignedNote);
      const amendments = [{ id: 'amend-1' }, { id: 'amend-0' }];
      mockPrisma.client.sOAPNoteAmendment.findMany.mockResolvedValue(amendments);

      const result = await service.findSoapAmendments(tenantId, soapNoteId);

      expect(result).toEqual(amendments);
      expect(mockPrisma.client.sOAPNoteAmendment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { soap_note_id: soapNoteId, tenant_id: tenantId },
          orderBy: { created_at: 'desc' },
        }),
      );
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

    it('should refuse to delete a SIGNED note (DB trigger also blocks this)', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(mockSignedNote);

      await expect(service.deleteSoap(tenantId, soapNoteId)).rejects.toThrow(BadRequestException);

      expect(mockPrisma.client.sOAPNote.delete).not.toHaveBeenCalled();
      expect(mockPrisma.client.diagnosis.deleteMany).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException for invalid id', async () => {
      mockPrisma.client.sOAPNote.findFirst.mockResolvedValue(null);

      await expect(service.deleteSoap(tenantId, 'nonexistent-id')).rejects.toThrow(NotFoundException);
    });
  });
});
