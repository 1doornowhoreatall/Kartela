import { Test, TestingModule } from '@nestjs/testing';
import { OdontogramService } from './odontogram.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ALL_FDI_TEETH, ODONTOGRAM_CONDITIONS, isValidFdiTooth } from './odontogram.constants.js';

describe('OdontogramService', () => {
  let service: OdontogramService;
  let mockPrisma: any;
  let mockAudit: any;

  const tenantId = 'tenant-uuid-1';
  const doctorId = 'doctor-uuid-1';
  const patientId = 'patient-uuid-1';
  const entryId = 'odontogram-entry-uuid-1';

  beforeEach(async () => {
    mockPrisma = {
      client: {
        odontogramEntry: {
          findMany: jest.fn(),
          findUnique: jest.fn(),
          upsert: jest.fn(),
        },
        odontogramHistory: {
          create: jest.fn().mockResolvedValue({ id: 'hist-uuid-1' }),
          findMany: jest.fn(),
        },
        patient: {
          findFirst: jest.fn(),
        },
        // upsertTooth runs the tooth write + the append-only history write in one
        // $transaction([...]); resolve the array so the service destructures [entry].
        $transaction: jest.fn().mockImplementation(async (ops: any[]) => Promise.all(ops)),
      },
    };
    mockAudit = { log: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OdontogramService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<OdontogramService>(OdontogramService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('FDI notation helpers', () => {
    it('accepts permanent and primary boundary teeth', () => {
      for (const tooth of ['11', '18', '28', '31', '48', '51', '55', '81', '85']) {
        expect(isValidFdiTooth(tooth)).toBe(true);
      }
    });

    it('rejects invalid FDI tooth numbers', () => {
      for (const tooth of ['00', '19', '20', '49', '50', '56', '86', '88', '91', '1', '111', 'ab', '']) {
        expect(isValidFdiTooth(tooth)).toBe(false);
      }
    });

    it('lists all 52 FDI teeth (32 permanent + 20 primary), all valid', () => {
      expect(ALL_FDI_TEETH).toHaveLength(52);
      expect(ALL_FDI_TEETH.every(isValidFdiTooth)).toBe(true);
      expect(new Set(ALL_FDI_TEETH).size).toBe(52);
    });

    it('exposes the documented condition set', () => {
      expect(ODONTOGRAM_CONDITIONS).toEqual(
        expect.arrayContaining(['HEALTHY', 'CARIES', 'FILLED', 'ROOT_CANAL', 'CROWN', 'MISSING', 'EXTRACTED', 'IMPLANT']),
      );
    });
  });

  describe('getChart', () => {
    it('returns the full 52-tooth chart with unrecorded teeth marked recorded=false', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      const recordedAt = new Date('2026-12-21T10:00:00Z');
      mockPrisma.client.odontogramEntry.findMany.mockResolvedValue([
        {
          tooth_number: '16',
          condition: 'CARIES',
          procedure: null,
          notes: 'DST on occlusal',
          recorded_by: doctorId,
          recorded_at: recordedAt,
        },
      ]);

      const result = await service.getChart(tenantId, patientId);

      expect(result.patient_id).toBe(patientId);
      expect(result.teeth).toHaveLength(52);

      const tooth16 = result.teeth.find((t) => t.tooth_number === '16');
      expect(tooth16).toMatchObject({
        recorded: true,
        condition: 'CARIES',
        notes: 'DST on occlusal',
        recorded_by: doctorId,
      });

      const tooth11 = result.teeth.find((t) => t.tooth_number === '11');
      expect(tooth11).toMatchObject({ recorded: false, condition: null });

      // Tenant-scoped query
      expect(mockPrisma.client.odontogramEntry.findMany).toHaveBeenCalledWith({
        where: { tenant_id: tenantId, patient_id: patientId },
      });
    });

    it('throws NotFoundException when the patient belongs to another tenant', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue(null);

      await expect(service.getChart(tenantId, patientId)).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.odontogramEntry.findMany).not.toHaveBeenCalled();
    });

    it('hides other patients charts from the PATIENT role', async () => {
      await expect(
        service.getChart(tenantId, patientId, { role: 'PATIENT', patient_id: 'other-patient' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.patient.findFirst).not.toHaveBeenCalled();
    });

    it('allows the PATIENT role to view their own chart', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      mockPrisma.client.odontogramEntry.findMany.mockResolvedValue([]);

      const result = await service.getChart(tenantId, patientId, {
        role: 'PATIENT',
        patient_id: patientId,
      });
      expect(result.teeth).toHaveLength(52);
    });
  });

  describe('upsertTooth', () => {
    const upsertedEntry = {
      id: entryId,
      tenant_id: tenantId,
      patient_id: patientId,
      tooth_number: '16',
      condition: 'FILLED',
      procedure: 'FILLING',
      notes: 'Composite restoration',
      recorded_by: doctorId,
      recorded_at: new Date(),
    };

    it('creates a new entry and audits RECORD_ODONTOGRAM_ENTRY', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      mockPrisma.client.odontogramEntry.findUnique.mockResolvedValue(null);
      mockPrisma.client.odontogramEntry.upsert.mockResolvedValue(upsertedEntry);

      const result = await service.upsertTooth(tenantId, doctorId, patientId, '16', {
        condition: 'FILLED',
        procedure: 'FILLING',
        notes: 'Composite restoration',
      });

      expect(result.id).toBe(entryId);
      expect(mockPrisma.client.odontogramEntry.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id_patient_id_tooth_number: {
              tenant_id: tenantId,
              patient_id: patientId,
              tooth_number: '16',
            },
          },
          create: expect.objectContaining({
            tenant_id: tenantId,
            patient_id: patientId,
            tooth_number: '16',
            condition: 'FILLED',
            procedure: 'FILLING',
            recorded_by: doctorId,
          }),
        }),
      );
      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId,
          userId: doctorId,
          action: 'RECORD_ODONTOGRAM_ENTRY',
          targetTable: 'odontogram_entries',
          targetId: entryId,
          newValue: expect.objectContaining({ tooth_number: '16', condition: 'FILLED' }),
        }),
      );
    });

    it('updates an existing entry and audits UPDATE_ODONTOGRAM_ENTRY with the old state', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      mockPrisma.client.odontogramEntry.findUnique.mockResolvedValue({
        id: entryId,
        condition: 'CARIES',
        procedure: null,
        notes: 'DST',
      });
      mockPrisma.client.odontogramEntry.upsert.mockResolvedValue({
        ...upsertedEntry,
        condition: 'FILLED',
      });

      await service.upsertTooth(tenantId, doctorId, patientId, '16', { condition: 'FILLED' });

      expect(mockPrisma.client.odontogramEntry.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({ condition: 'FILLED', procedure: null, notes: null }),
        }),
      );
      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'UPDATE_ODONTOGRAM_ENTRY',
          oldValue: expect.objectContaining({ tooth_number: '16', condition: 'CARIES', notes: 'DST' }),
        }),
      );
    });

    it('rejects invalid FDI tooth numbers with BadRequestException', async () => {
      for (const tooth of ['19', '56', '00', 'abc']) {
        await expect(
          service.upsertTooth(tenantId, doctorId, patientId, tooth, { condition: 'CARIES' }),
        ).rejects.toThrow(BadRequestException);
      }
      expect(mockPrisma.client.odontogramEntry.upsert).not.toHaveBeenCalled();
      expect(mockAudit.log).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the patient belongs to another tenant', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue(null);

      await expect(
        service.upsertTooth(tenantId, doctorId, patientId, '16', { condition: 'CARIES' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.odontogramEntry.upsert).not.toHaveBeenCalled();
    });

    it('appends an append-only history row capturing the new tooth state', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      mockPrisma.client.odontogramEntry.findUnique.mockResolvedValue(null);
      mockPrisma.client.odontogramEntry.upsert.mockResolvedValue(upsertedEntry);

      await service.upsertTooth(tenantId, doctorId, patientId, '16', {
        condition: 'FILLED',
        procedure: 'FILLING',
        notes: 'Composite restoration',
      });

      expect(mockPrisma.client.odontogramHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            patient_id: patientId,
            tooth_number: '16',
            condition: 'FILLED',
            procedure: 'FILLING',
            notes: 'Composite restoration',
            changed_by: doctorId,
          }),
        }),
      );
    });
  });

  describe('getHistory', () => {
    it('returns the append-only change log newest-first, tenant-scoped', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      const historyRows = [
        { id: 'h2', tooth_number: '16', condition: 'FILLED', changed_at: new Date('2026-12-02') },
        { id: 'h1', tooth_number: '16', condition: 'CARIES', changed_at: new Date('2026-12-01') },
      ];
      mockPrisma.client.odontogramHistory.findMany.mockResolvedValue(historyRows);

      const result = await service.getHistory(tenantId, patientId);

      expect(result.total).toBe(2);
      expect(result.history).toEqual(historyRows);
      expect(mockPrisma.client.odontogramHistory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId, patient_id: patientId },
          orderBy: { changed_at: 'desc' },
        }),
      );
    });

    it('filters by tooth number when provided', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      mockPrisma.client.odontogramHistory.findMany.mockResolvedValue([]);

      await service.getHistory(tenantId, patientId, undefined, '16');

      expect(mockPrisma.client.odontogramHistory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId, patient_id: patientId, tooth_number: '16' },
        }),
      );
    });

    it('throws NotFoundException when the patient belongs to another tenant', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue(null);
      await expect(service.getHistory(tenantId, patientId)).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.odontogramHistory.findMany).not.toHaveBeenCalled();
    });

    it('hides other patients history from the PATIENT role', async () => {
      await expect(
        service.getHistory(tenantId, patientId, { role: 'PATIENT', patient_id: 'other-patient' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.patient.findFirst).not.toHaveBeenCalled();
    });
  });
});
