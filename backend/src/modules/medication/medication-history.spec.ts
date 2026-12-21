import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { MedicationService } from './medication.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

describe('MedicationService.getPatientHistory', () => {
  let service: MedicationService;
  let mockPrisma: any;
  const TENANT = 'tenant-uuid-1';
  const PATIENT = 'patient-uuid-1';

  const mockPrescription = {
    id: 'rx1',
    prescription_number: 'RX-001',
    prescription_status: 'FINALIZED',
    is_cancelled: false,
    created_at: new Date('2026-12-01T00:00:00Z'),
    signed_at: new Date('2026-12-01T00:00:00Z'),
    doctor: { id: 'doc1', first_name: 'Endri', last_name: 'Krasniqi' },
    items: [
      {
        id: 'pi1',
        medication_name: 'Amoxicillin',
        active_ingredient: 'Amoxicillin',
        dosage: '500mg',
        frequency: '3x daily',
        duration_days: 7,
        instructions: 'After meals',
        medication: { id: 'med1', name: 'Amoxicillin 500mg' },
      },
    ],
  };

  beforeEach(async () => {
    mockPrisma = {
      client: {
        patient: { findFirst: jest.fn().mockResolvedValue({ id: PATIENT }) },
        prescription: { findMany: jest.fn().mockResolvedValue([mockPrescription]) },
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MedicationService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: { log: jest.fn().mockResolvedValue(undefined) } },
      ],
    }).compile();
    service = module.get<MedicationService>(MedicationService);
  });

  it('is tenant-scoped on the patient lookup', async () => {
    await service.getPatientHistory(TENANT, PATIENT);
    expect(mockPrisma.client.patient.findFirst).toHaveBeenCalledWith({
      where: { id: PATIENT, tenant_id: TENANT },
      select: { id: true },
    });
  });

  it('throws NotFoundException when the patient is not in the tenant', async () => {
    mockPrisma.client.patient.findFirst.mockResolvedValue(null);
    await expect(service.getPatientHistory(TENANT, 'other-patient')).rejects.toThrow(NotFoundException);
  });

  it('returns the timeline with items, prescriber, and catalog medication', async () => {
    const result = await service.getPatientHistory(TENANT, PATIENT);
    expect(result.patient_id).toBe(PATIENT);
    expect(result.total).toBe(1);
    const rx = result.prescriptions[0];
    expect(rx.prescription_id).toBe('rx1');
    expect(rx.prescription_status).toBe('FINALIZED');
    expect(rx.prescriber.name).toBe('Endri Krasniqi');
    expect(rx.items[0].medication_name).toBe('Amoxicillin');
    expect(rx.items[0].catalog_medication).toEqual({ id: 'med1', name: 'Amoxicillin 500mg' });
  });

  it('applies the status filter to the query', async () => {
    await service.getPatientHistory(TENANT, PATIENT, undefined, 'FINALIZED');
    expect(mockPrisma.client.prescription.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: TENANT, patient_id: PATIENT, prescription_status: 'FINALIZED' }),
      }),
    );
  });

  it('lets a PATIENT user read only their own history', async () => {
    // Matching patient_id -> allowed.
    await expect(
      service.getPatientHistory(TENANT, PATIENT, { role: 'PATIENT', patient_id: PATIENT }),
    ).resolves.toBeDefined();

    // Different patient_id -> rejected before any query.
    mockPrisma.client.prescription.findMany.mockClear();
    await expect(
      service.getPatientHistory(TENANT, 'other-patient', { role: 'PATIENT', patient_id: PATIENT }),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrisma.client.prescription.findMany).not.toHaveBeenCalled();
  });

  it('allows staff roles to read any patient in the tenant', async () => {
    const result = await service.getPatientHistory(TENANT, PATIENT, { role: 'DOCTOR', patient_id: null });
    expect(result.total).toBe(1);
  });

  it('returns an empty timeline when the patient has no prescriptions', async () => {
    mockPrisma.client.prescription.findMany.mockResolvedValue([]);
    const result = await service.getPatientHistory(TENANT, PATIENT);
    expect(result.total).toBe(0);
    expect(result.prescriptions).toEqual([]);
  });
});
