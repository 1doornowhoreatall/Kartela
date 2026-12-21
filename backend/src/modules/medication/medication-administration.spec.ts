import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MedicationService } from './medication.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

describe('MedicationService dispensing workflow (cycle 9)', () => {
  let service: MedicationService;
  let mockPrisma: any;
  let mockAudit: { log: jest.Mock };
  const TENANT = 'tenant-uuid-1';
  const PATIENT = 'patient-uuid-1';
  const USER = 'user-uuid-1';

  const makeRecord = (overrides: Record<string, any> = {}) => ({
    id: 'admin-uuid-1',
    tenant_id: TENANT,
    patient_id: PATIENT,
    prescription_id: null,
    prescription_item_id: null,
    medication_name: 'Amoxicillin 500mg',
    quantity_dispensed: 14,
    dosage_form: 'capsule',
    dispensed_by: USER,
    dispensed_at: new Date('2026-12-21T10:00:00.000Z'),
    status: 'DISPENSED',
    notes: null,
    ...overrides,
  });

  beforeEach(async () => {
    mockPrisma = {
      client: {
        patient: { findFirst: jest.fn().mockResolvedValue({ id: PATIENT }) },
        prescription: { findFirst: jest.fn().mockResolvedValue({ id: 'rx1', patient_id: PATIENT }) },
        prescriptionItem: { findFirst: jest.fn().mockResolvedValue({ id: 'pi1' }) },
        medicationAdministration: {
          create: jest.fn(),
          findMany: jest.fn().mockResolvedValue([]),
          count: jest.fn().mockResolvedValue(0),
        },
      },
    };
    mockAudit = { log: jest.fn().mockResolvedValue(undefined) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MedicationService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();
    service = module.get<MedicationService>(MedicationService);
  });

  describe('dispenseMedication', () => {
    it('records the dispensing scoped to the tenant and audits DISPENSE_MEDICATION', async () => {
      mockPrisma.client.medicationAdministration.create.mockImplementation(({ data }: any) =>
        Promise.resolve(makeRecord({ ...data, id: 'admin-new' })),
      );

      const result = await service.dispenseMedication(
        TENANT,
        {
          patient_id: PATIENT,
          medication_name: '  Amoxicillin 500mg  ',
          quantity_dispensed: 14,
          dosage_form: 'capsule',
        },
        USER,
      );

      // Patient must be verified inside the tenant before any write.
      expect(mockPrisma.client.patient.findFirst).toHaveBeenCalledWith({
        where: { id: PATIENT, tenant_id: TENANT },
        select: { id: true },
      });
      expect(mockPrisma.client.medicationAdministration.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          patient_id: PATIENT,
          medication_name: 'Amoxicillin 500mg', // trimmed
          quantity_dispensed: 14,
          dosage_form: 'capsule',
          dispensed_by: USER,
          status: 'DISPENSED', // default
          prescription_id: null,
          prescription_item_id: null,
        }),
      });
      expect(mockAudit.log).toHaveBeenCalledWith({
        tenantId: TENANT,
        userId: USER,
        action: 'DISPENSE_MEDICATION',
        targetTable: 'medication_administrations',
        targetId: 'admin-new',
        newValue: expect.anything(),
      });
      expect(result.id).toBe('admin-new');
    });

    it('rejects a patient outside the tenant (404, no audit, no write)', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue(null);

      await expect(
        service.dispenseMedication(TENANT, { patient_id: 'other', medication_name: 'X' }, USER),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.medicationAdministration.create).not.toHaveBeenCalled();
      expect(mockAudit.log).not.toHaveBeenCalled();
    });

    it('passes an explicit status through (PARTIALLY_DISPENSED)', async () => {
      mockPrisma.client.medicationAdministration.create.mockImplementation(({ data }: any) =>
        Promise.resolve(makeRecord({ ...data, status: data.status })),
      );

      await service.dispenseMedication(
        TENANT,
        { patient_id: PATIENT, medication_name: 'X', status: 'PARTIALLY_DISPENSED' },
        USER,
      );

      expect(mockPrisma.client.medicationAdministration.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ status: 'PARTIALLY_DISPENSED' }),
      });
    });

    it('validates a referenced prescription within the tenant and its patient', async () => {
      mockPrisma.client.medicationAdministration.create.mockImplementation(({ data }: any) =>
        Promise.resolve(makeRecord({ ...data, prescription_id: data.prescription_id })),
      );

      await service.dispenseMedication(
        TENANT,
        { patient_id: PATIENT, prescription_id: 'rx1', medication_name: 'X' },
        USER,
      );
      expect(mockPrisma.client.prescription.findFirst).toHaveBeenCalledWith({
        where: { id: 'rx1', tenant_id: TENANT },
        select: { id: true, patient_id: true },
      });
      expect(mockPrisma.client.medicationAdministration.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ prescription_id: 'rx1' }),
      });
    });

    it('rejects a prescription that does not exist in the tenant (404)', async () => {
      mockPrisma.client.prescription.findFirst.mockResolvedValue(null);
      await expect(
        service.dispenseMedication(
          TENANT,
          { patient_id: PATIENT, prescription_id: 'rx-other', medication_name: 'X' },
          USER,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.medicationAdministration.create).not.toHaveBeenCalled();
    });

    it('rejects a prescription belonging to a different patient (400)', async () => {
      mockPrisma.client.prescription.findFirst.mockResolvedValue({ id: 'rx1', patient_id: 'other-patient' });
      await expect(
        service.dispenseMedication(
          TENANT,
          { patient_id: PATIENT, prescription_id: 'rx1', medication_name: 'X' },
          USER,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.client.medicationAdministration.create).not.toHaveBeenCalled();
    });

    it('validates a referenced prescription item within the tenant (and the given prescription)', async () => {
      mockPrisma.client.medicationAdministration.create.mockImplementation(({ data }: any) =>
        Promise.resolve(makeRecord({ ...data, prescription_item_id: data.prescription_item_id })),
      );

      await service.dispenseMedication(
        TENANT,
        { patient_id: PATIENT, prescription_id: 'rx1', prescription_item_id: 'pi1', medication_name: 'X' },
        USER,
      );
      expect(mockPrisma.client.prescriptionItem.findFirst).toHaveBeenCalledWith({
        where: { id: 'pi1', tenant_id: TENANT, prescription_id: 'rx1' },
        select: { id: true },
      });
    });

    it('rejects a prescription item outside the tenant (404)', async () => {
      mockPrisma.client.prescriptionItem.findFirst.mockResolvedValue(null);
      await expect(
        service.dispenseMedication(
          TENANT,
          { patient_id: PATIENT, prescription_item_id: 'pi-other', medication_name: 'X' },
          USER,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.medicationAdministration.create).not.toHaveBeenCalled();
    });
  });

  describe('getAdministrationHistory', () => {
    const mockAdmin = makeRecord({
      prescription: { id: 'rx1', prescription_number: 'RX-001', prescription_status: 'FINALIZED' },
      dispenser: { id: USER, first_name: 'Endri', last_name: 'Krasniqi' },
    });

    it('is tenant-scoped on the patient lookup and returns mapped dispensings', async () => {
      mockPrisma.client.medicationAdministration.findMany.mockResolvedValue([mockAdmin]);

      const result = await service.getAdministrationHistory(TENANT, PATIENT);

      expect(mockPrisma.client.patient.findFirst).toHaveBeenCalledWith({
        where: { id: PATIENT, tenant_id: TENANT },
        select: { id: true },
      });
      expect(mockPrisma.client.medicationAdministration.findMany).toHaveBeenCalledWith({
        where: { tenant_id: TENANT, patient_id: PATIENT },
        orderBy: { dispensed_at: 'desc' },
        include: expect.anything(),
      });
      expect(result.total).toBe(1);
      expect(result.administrations[0].prescription).toEqual({
        id: 'rx1',
        prescription_number: 'RX-001',
        prescription_status: 'FINALIZED',
      });
      expect(result.administrations[0].dispenser).toEqual({ id: USER, name: 'Endri Krasniqi' });
    });

    it('throws NotFoundException when the patient is not in the tenant', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue(null);
      await expect(service.getAdministrationHistory(TENANT, 'other-patient')).rejects.toThrow(NotFoundException);
    });

    it('lets a PATIENT user read only their own dispensing history', async () => {
      await expect(
        service.getAdministrationHistory(TENANT, PATIENT, { role: 'PATIENT', patient_id: PATIENT }),
      ).resolves.toBeDefined();

      mockPrisma.client.medicationAdministration.findMany.mockClear();
      await expect(
        service.getAdministrationHistory(TENANT, 'other-patient', { role: 'PATIENT', patient_id: PATIENT }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.medicationAdministration.findMany).not.toHaveBeenCalled();
    });

    it('allows staff roles to read any patient in the tenant', async () => {
      mockPrisma.client.medicationAdministration.findMany.mockResolvedValue([]);
      const result = await service.getAdministrationHistory(TENANT, PATIENT, { role: 'DOCTOR', patient_id: null });
      expect(result.total).toBe(0);
    });
  });

  describe('listAdministrations', () => {
    it('scopes the list to the tenant with pagination', async () => {
      mockPrisma.client.medicationAdministration.findMany.mockResolvedValue([makeRecord()]);
      mockPrisma.client.medicationAdministration.count.mockResolvedValue(1);

      const result = await service.listAdministrations(TENANT);

      expect(mockPrisma.client.medicationAdministration.findMany).toHaveBeenCalledWith({
        where: { tenant_id: TENANT },
        skip: 0,
        take: 20,
        orderBy: { dispensed_at: 'desc' },
        include: expect.anything(),
      });
      expect(result.data).toHaveLength(1);
      expect(result.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
    });

    it('applies patient and dispenser filters and page/limit', async () => {
      await service.listAdministrations(TENANT, { patient_id: PATIENT, dispensed_by: USER, page: 2, limit: 10 });

      expect(mockPrisma.client.medicationAdministration.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT, patient_id: PATIENT, dispensed_by: USER },
          skip: 10,
          take: 10,
        }),
      );
    });
  });
});
