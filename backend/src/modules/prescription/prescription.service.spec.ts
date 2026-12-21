import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { PrescriptionService } from './prescription.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SIGNATURE_PROVIDER } from './providers/signature.provider.js';
import { NotificationService } from '../notification/notification.service.js';
import { EmailService } from '../email/email.service.js';
import { PrescriptionSafetyService } from './prescription-safety.service.js';

describe('PrescriptionService (SEC-07: FINALIZED prescriptions are immutable)', () => {
  let service: PrescriptionService;
  let prisma: any;
  let signatureProvider: { sign: jest.Mock };

  const makeRx = (overrides: Record<string, any> = {}) => ({
    id: 'rx-1',
    tenant_id: 't1',
    patient_id: 'p1',
    doctor_id: 'd1',
    digital_signature: 'sig-original',
    signed_at: new Date('2026-12-01T10:00:00Z'),
    is_cancelled: false,
    prescription_status: 'DRAFT',
    items: [
      {
        id: 'item-1',
        medication_name: 'Amoxicillin',
        active_ingredient: null,
        dosage: '500mg',
        frequency: '3x/day',
        duration_days: 7,
        instructions: null,
      },
    ],
    ...overrides,
  });

  beforeEach(async () => {
    prisma = {
      client: {
        prescription: {
          findFirst: jest.fn(),
          create: jest.fn(),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        patient: {
          findFirst: jest.fn().mockResolvedValue({ id: 'p1' }),
          findUnique: jest.fn().mockResolvedValue({ full_name: 'Test Patient' }),
        },
        user: {
          findUnique: jest.fn().mockResolvedValue(null),
        },
        tenant: {
          findUnique: jest.fn().mockResolvedValue(null),
        },
        prescriptionItem: {
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        prescriptionAudit: {
          create: jest.fn().mockResolvedValue({}),
        },
        medication: {
          findMany: jest.fn().mockResolvedValue([]),
        },
        $transaction: jest.fn().mockResolvedValue([]),
      },
    };
    signatureProvider = { sign: jest.fn().mockResolvedValue({ signature: 'sig-new' }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrescriptionService,
        { provide: PrismaService, useValue: prisma },
        { provide: SIGNATURE_PROVIDER, useValue: signatureProvider },
        { provide: NotificationService, useValue: { create: jest.fn() } },
        { provide: EmailService, useValue: { sendPrescriptionEmail: jest.fn() } },
        {
          provide: PrescriptionSafetyService,
          useValue: {
            checkPrescriptionSafety: jest
              .fn()
              .mockResolvedValue({ safe: true, alerts: [], blocking_alerts: [] }),
          },
        },
      ],
    }).compile();

    service = module.get<PrescriptionService>(PrescriptionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createPrescription (composite tenant FK)', () => {
    it('stamps every nested prescription item with the parent tenant_id', async () => {
      prisma.client.prescription.create.mockImplementation(async (args: any) =>
        makeRx({ id: 'rx-new', items: args.data.items.create }),
      );

      await service.createPrescription(
        't1',
        'd1',
        {
          patient_id: 'p1',
          items: [
            { medication_name: 'Amoxicillin', dosage: '500mg', frequency: '3x/day', duration_days: 7 },
            { medication_name: 'Ibuprofen', dosage: '400mg', frequency: '2x/day', duration_days: 5 },
          ],
        } as any,
      );

      // Parent lookup must be tenant-scoped...
      expect(prisma.client.patient.findFirst).toHaveBeenCalledWith({
        where: { id: 'p1', tenant_id: 't1' },
        select: { id: true },
      });
      // ...and every nested item carries the same tenant_id as the prescription.
      const createArgs = prisma.client.prescription.create.mock.calls[0][0];
      const createdItems = createArgs.data.items.create;
      expect(createArgs.data.tenant_id).toBe('t1');
      expect(createdItems).toHaveLength(2);
      expect(createdItems.every((i: any) => i.tenant_id === 't1')).toBe(true);
    });
  });

  describe('updatePrescription', () => {
    it('rejects editing a FINALIZED prescription with 409 and never mutates or re-signs it', async () => {
      prisma.client.prescription.findFirst.mockResolvedValue(makeRx({ prescription_status: 'FINALIZED' }));

      await expect(
        service.updatePrescription(
          't1',
          'rx-1',
          { items: [{ medication_name: 'Ibuprofen', dosage: '400mg', frequency: '2x/day', duration_days: 5 }] },
          'd1',
        ),
      ).rejects.toThrow(ConflictException);

      await expect(
        service.updatePrescription(
          't1',
          'rx-1',
          { items: [{ medication_name: 'Ibuprofen', dosage: '400mg', frequency: '2x/day', duration_days: 5 }] },
          'd1',
        ),
      ).rejects.toThrow(/new prescription version/i);

      // Nothing touched: no item rewrite, no row update, no re-signature, no audit.
      expect(prisma.client.prescriptionItem.deleteMany).not.toHaveBeenCalled();
      expect(prisma.client.prescriptionItem.createMany).not.toHaveBeenCalled();
      expect(prisma.client.prescription.updateMany).not.toHaveBeenCalled();
      expect(signatureProvider.sign).not.toHaveBeenCalled();
      expect(prisma.client.prescriptionAudit.create).not.toHaveBeenCalled();
    });

    it('rejects editing a FINALIZED prescription even without item changes', async () => {
      prisma.client.prescription.findFirst.mockResolvedValue(makeRx({ prescription_status: 'FINALIZED' }));

      await expect(service.updatePrescription('t1', 'rx-1', {}, 'd1')).rejects.toThrow(ConflictException);
      expect(prisma.client.prescription.updateMany).not.toHaveBeenCalled();
    });

    it('allows editing a DRAFT prescription (items replaced, row re-signed, UPDATED audit)', async () => {
      prisma.client.prescription.findFirst.mockResolvedValue(makeRx({ prescription_status: 'DRAFT' }));

      const result: any = await service.updatePrescription(
        't1',
        'rx-1',
        { items: [{ medication_name: 'Ibuprofen', dosage: '400mg', frequency: '2x/day', duration_days: 5 }] },
        'd1',
      );

      expect(result).toBeDefined();
      expect(prisma.client.prescriptionItem.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ prescription_id: 'rx-1', prescription: { tenant_id: 't1' } }),
        }),
      );
      expect(prisma.client.prescription.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ digital_signature: 'sig-new' }),
        }),
      );
      expect(prisma.client.prescriptionItem.createMany).toHaveBeenCalledTimes(1);
      // Composite tenant FK (migration 20261221600000): every replaced item row
      // carries the parent prescription's tenant_id.
      const replaceCall = prisma.client.prescriptionItem.createMany.mock.calls[0][0];
      expect(replaceCall.data.length).toBeGreaterThan(0);
      expect(
        replaceCall.data.every((i: any) => i.tenant_id === 't1' && i.prescription_id === 'rx-1'),
      ).toBe(true);
      expect(prisma.client.prescriptionAudit.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'UPDATED' }),
        }),
      );
    });

    it('rejects editing a cancelled prescription', async () => {
      prisma.client.prescription.findFirst.mockResolvedValue(makeRx({ is_cancelled: true }));
      await expect(service.updatePrescription('t1', 'rx-1', {})).rejects.toThrow(BadRequestException);
    });
  });

  describe('finalizePrescription', () => {
    it('still finalizes a DRAFT prescription and writes the FINALIZED audit', async () => {
      prisma.client.prescription.findFirst.mockResolvedValue(makeRx({ prescription_status: 'DRAFT' }));

      await service.finalizePrescription('t1', 'rx-1', 'd1');

      expect(prisma.client.prescription.updateMany).toHaveBeenCalledWith({
        where: { id: 'rx-1', tenant_id: 't1' },
        data: { prescription_status: 'FINALIZED' },
      });
      expect(prisma.client.prescriptionAudit.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'FINALIZED' }),
        }),
      );
    });

    it('rejects finalizing an already-finalized prescription', async () => {
      prisma.client.prescription.findFirst.mockResolvedValue(makeRx({ prescription_status: 'FINALIZED' }));
      await expect(service.finalizePrescription('t1', 'rx-1', 'd1')).rejects.toThrow(BadRequestException);
      expect(prisma.client.prescription.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('deletePrescription', () => {
    it('rejects deleting a FINALIZED prescription with 409', async () => {
      prisma.client.prescription.findFirst.mockResolvedValue(makeRx({ prescription_status: 'FINALIZED' }));

      await expect(service.deletePrescription('t1', 'rx-1')).rejects.toThrow(ConflictException);
      expect(prisma.client.$transaction).not.toHaveBeenCalled();
    });

    it('deletes a DRAFT prescription', async () => {
      prisma.client.prescription.findFirst.mockResolvedValue(makeRx({ prescription_status: 'DRAFT' }));

      const result = await service.deletePrescription('t1', 'rx-1');
      expect(result).toEqual({ success: true });
      expect(prisma.client.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe('cancelPrescription', () => {
    it('rejects cancelling a FINALIZED prescription with 409 (DB freeze trigger blocks the UPDATE)', async () => {
      prisma.client.prescription.findFirst.mockResolvedValue(makeRx({ prescription_status: 'FINALIZED' }));
      await expect(service.cancelPrescription('t1', 'rx-1')).rejects.toThrow(ConflictException);
      expect(prisma.client.prescription.updateMany).not.toHaveBeenCalled();
    });

    it('cancels a DRAFT prescription', async () => {
      prisma.client.prescription.findFirst.mockResolvedValue(makeRx({ prescription_status: 'DRAFT' }));
      await service.cancelPrescription('t1', 'rx-1');
      expect(prisma.client.prescription.updateMany).toHaveBeenCalledWith({
        where: { id: 'rx-1', tenant_id: 't1' },
        data: { is_cancelled: true },
      });
    });
  });

  describe('ConflictException status', () => {
    it('ConflictException maps to HTTP 409', () => {
      expect(new ConflictException('x').getStatus()).toBe(409);
    });
  });

  describe('DB freeze trigger migration (20261221400000_freeze_finalized_prescriptions)', () => {
    const migrationPath = path.resolve(
      __dirname,
      '../../../../prisma/migrations/20261221400000_freeze_finalized_prescriptions/migration.sql',
    );
    let sql: string;

    beforeAll(() => {
      sql = fs.readFileSync(migrationPath, 'utf8');
    });

    it('migration file exists', () => {
      expect(fs.existsSync(migrationPath)).toBe(true);
    });

    it('is idempotent (drops trigger and function before creating them)', () => {
      expect(sql).toMatch(/DROP TRIGGER IF EXISTS freeze_finalized_prescriptions ON "prescriptions"/);
      expect(sql).toMatch(/DROP FUNCTION IF EXISTS prevent_finalized_prescription_modification\(\)/);
    });

    it('creates a BEFORE UPDATE OR DELETE row trigger on prescriptions', () => {
      expect(sql).toMatch(/CREATE TRIGGER freeze_finalized_prescriptions/);
      expect(sql).toMatch(/BEFORE UPDATE OR DELETE ON "prescriptions"/);
      expect(sql).toMatch(/FOR EACH ROW/);
      expect(sql).toMatch(/EXECUTE FUNCTION prevent_finalized_prescription_modification\(\)/);
    });

    it('raises an exception for FINALIZED rows', () => {
      expect(sql).toMatch(/OLD\.prescription_status = 'FINALIZED'/);
      expect(sql).toMatch(/RAISE EXCEPTION/);
    });

    it('allows bypass via app.bypass_rls maintenance setting', () => {
      expect(sql).toMatch(/current_setting\('app\.bypass_rls', true\) = 'true'/);
    });
  });

  describe('medication catalog integration (medication_id)', () => {
    it('passes a valid medication_id through to the created prescription item', async () => {
      prisma.client.medication.findMany.mockResolvedValue([{ id: 'med-1' }]);
      prisma.client.prescription.create.mockImplementation(async (args: any) =>
        makeRx({ id: 'rx-new', items: args.data.items.create }),
      );

      await service.createPrescription(
        't1',
        'd1',
        {
          patient_id: 'p1',
          items: [
            {
              medication_name: 'Amoxicillin',
              medication_id: 'med-1',
              dosage: '500mg',
              frequency: '3x/day',
              duration_days: 7,
            },
          ],
        } as any,
      );

      // The catalog reference must be verified tenant-scoped BEFORE anything is written...
      expect(prisma.client.medication.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 't1', id: { in: ['med-1'] } },
        select: { id: true },
      });
      // ...and persisted on the item row.
      const createArgs = prisma.client.prescription.create.mock.calls[0][0];
      expect(createArgs.data.items.create[0].medication_id).toBe('med-1');
    });

    it('rejects with 404 when a medication_id does not belong to the tenant', async () => {
      prisma.client.medication.findMany.mockResolvedValue([]); // not found in tenant t1

      await expect(
        service.createPrescription(
          't1',
          'd1',
          {
            patient_id: 'p1',
            items: [
              {
                medication_name: 'Amoxicillin',
                medication_id: 'foreign-med',
                dosage: '500mg',
                frequency: '3x/day',
                duration_days: 7,
              },
            ],
          } as any,
        ),
      ).rejects.toThrow(NotFoundException);

      // Nothing written: no prescription row, no signature.
      expect(prisma.client.prescription.create).not.toHaveBeenCalled();
      expect(signatureProvider.sign).not.toHaveBeenCalled();
    });

    it('does not touch the medication table when no item references the catalog', async () => {
      prisma.client.prescription.create.mockImplementation(async (args: any) =>
        makeRx({ id: 'rx-new', items: args.data.items.create }),
      );

      await service.createPrescription(
        't1',
        'd1',
        {
          patient_id: 'p1',
          items: [
            { medication_name: 'Ibuprofen', dosage: '400mg', frequency: '2x/day', duration_days: 5 },
          ],
        } as any,
      );

      expect(prisma.client.medication.findMany).not.toHaveBeenCalled();
      const createArgs = prisma.client.prescription.create.mock.calls[0][0];
      expect(createArgs.data.items.create[0].medication_id).toBeNull();
    });

    it('validates medication_id on update as well (DRAFT items replacement)', async () => {
      prisma.client.prescription.findFirst.mockResolvedValue(makeRx({ prescription_status: 'DRAFT' }));
      prisma.client.medication.findMany.mockResolvedValue([]); // foreign/missing catalog entry

      await expect(
        service.updatePrescription(
          't1',
          'rx-1',
          {
            items: [
              {
                medication_name: 'Amoxicillin',
                medication_id: 'foreign-med',
                dosage: '500mg',
                frequency: '3x/day',
                duration_days: 7,
              },
            ],
          },
          'd1',
        ),
      ).rejects.toThrow(NotFoundException);

      // Rejected before any item rows are deleted or re-created.
      expect(prisma.client.prescriptionItem.deleteMany).not.toHaveBeenCalled();
      expect(prisma.client.prescriptionItem.createMany).not.toHaveBeenCalled();
    });

    it('persists medication_id when replacing DRAFT items with catalog references', async () => {
      prisma.client.prescription.findFirst.mockResolvedValue(makeRx({ prescription_status: 'DRAFT' }));
      prisma.client.medication.findMany.mockResolvedValue([{ id: 'med-1' }]);

      await service.updatePrescription(
        't1',
        'rx-1',
        {
          items: [
            {
              medication_name: 'Amoxicillin',
              medication_id: 'med-1',
              dosage: '500mg',
              frequency: '3x/day',
              duration_days: 7,
            },
          ],
        },
        'd1',
      );

      const replaceCall = prisma.client.prescriptionItem.createMany.mock.calls[0][0];
      expect(replaceCall.data[0].medication_id).toBe('med-1');
    });
  });
});
