import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { PatientMergeService } from './patient-merge.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

const TENANT = 'tenant-uuid-1';
const OTHER_TENANT = 'tenant-uuid-2';
const SOURCE = '11111111-1111-4111-8111-111111111111';
const TARGET = '22222222-2222-4222-8222-222222222222';
const USER = 'user-uuid-1';

/** Must match REPPOINT_RELATIONS in patient-merge.service.ts. */
const REPPOINT_MODELS = [
  'appointment',
  'vitalSign',
  'sOAPNote',
  'prescription',
  'medicationAdministration',
  'labOrder',
  'imagingOrder',
  'invoice',
  'document',
  'recurringAppointment',
  'patientIntakeForm',
  'recallLog',
  'consentSignature',
  'user',
] as const;

interface PatientRow {
  id: string;
  tenant_id: string;
  national_id: string | null;
  merged_into_patient_id: string | null;
  [key: string]: any;
}

interface MedicalInfoRow {
  id: string;
  tenant_id: string;
  patient_id: string;
  allergies: string[];
  chronic_diseases: string[];
  surgeries: string[];
  vaccinations: string[];
  medications: string[];
  family_history: string | null;
}

interface AllergyRow {
  id: string;
  tenant_id: string;
  patient_id: string;
  allergen: string;
}

/**
 * In-memory fake of the tenant transaction. The service must do ALL writes through the
 * tx handed to it by runWithTenant; this fake enforces nothing but records state so
 * specs can assert re-pointing, retirement, and unique-collision outcomes.
 */
function makeFakeDb() {
  const db = {
    patients: new Map<string, PatientRow>(),
    medicalInfos: [] as MedicalInfoRow[],
    allergies: [] as AllergyRow[],
    relationRows: {} as Record<string, Array<{ patient_id: string }>>,
  };
  for (const model of REPPOINT_MODELS) db.relationRows[model] = [];

  const tx: any = {
    patient: {
      findFirst: jest.fn(async ({ where }: any) => {
        const row = db.patients.get(where.id);
        return row && row.tenant_id === where.tenant_id ? row : null;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const row = db.patients.get(where.id);
        if (!row) throw new Error('patient.update on missing row ' + where.id);
        Object.assign(row, data);
        return row;
      }),
    },
    allergy: {
      findMany: jest.fn(async ({ where }: any) =>
        db.allergies.filter(
          (a) =>
            a.tenant_id === where.tenant_id &&
            a.patient_id === where.patient_id &&
            (where.allergen == null || where.allergen.in.includes(a.allergen)),
        ),
      ),
      deleteMany: jest.fn(async ({ where }: any) => {
        const before = db.allergies.length;
        db.allergies = db.allergies.filter(
          (a) =>
            !(a.tenant_id === where.tenant_id && a.patient_id === where.patient_id && where.id.in.includes(a.id)),
        );
        return { count: before - db.allergies.length };
      }),
      updateMany: jest.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const a of db.allergies) {
          if (a.tenant_id === where.tenant_id && a.patient_id === where.patient_id) {
            Object.assign(a, data);
            count++;
          }
        }
        return { count };
      }),
    },
    medicalInfo: {
      findUnique: jest.fn(async ({ where }: any) =>
        db.medicalInfos.find((m) => m.patient_id === where.patient_id) ?? null,
      ),
      update: jest.fn(async ({ where, data }: any) => {
        const row = db.medicalInfos.find((m) => m.id === where.id);
        if (!row) throw new Error('medicalInfo.update on missing row');
        Object.assign(row, data);
        return row;
      }),
      delete: jest.fn(async ({ where }: any) => {
        db.medicalInfos = db.medicalInfos.filter((m) => m.id !== where.id);
        return {};
      }),
      updateMany: jest.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const m of db.medicalInfos) {
          if (m.tenant_id === where.tenant_id && m.patient_id === where.patient_id) {
            Object.assign(m, data);
            count++;
          }
        }
        return { count };
      }),
    },
  };

  for (const model of REPPOINT_MODELS) {
    tx[model] = {
      updateMany: jest.fn(async ({ where, data }: any) => {
        const rows = db.relationRows[model];
        let count = 0;
        for (const r of rows) {
          if (r.patient_id === where.patient_id) {
            Object.assign(r, data);
            count++;
          }
        }
        return { count };
      }),
    };
  }

  return { db, tx };
}

function addPatient(db: ReturnType<typeof makeFakeDb>['db'], overrides: Partial<PatientRow> & { id: string; tenant_id: string }) {
  const row: PatientRow = {
    national_id: null,
    merged_into_patient_id: null,
    ...overrides,
  };
  db.patients.set(row.id, row);
  return row;
}

function addMedicalInfo(db: ReturnType<typeof makeFakeDb>['db'], overrides: Partial<MedicalInfoRow> & { id: string; patient_id: string }) {
  const row: MedicalInfoRow = {
    tenant_id: TENANT,
    allergies: [],
    chronic_diseases: [],
    surgeries: [],
    vaccinations: [],
    medications: [],
    family_history: null,
    ...overrides,
  };
  db.medicalInfos.push(row);
  return row;
}

function addAllergy(db: ReturnType<typeof makeFakeDb>['db'], patientId: string, allergen: string, id = 'al-' + allergen) {
  const row: AllergyRow = { id, tenant_id: TENANT, patient_id: patientId, allergen };
  db.allergies.push(row);
  return row;
}

describe('PatientMergeService', () => {
  let service: PatientMergeService;
  let mockPrisma: any;
  let mockTx: any;
  let db: ReturnType<typeof makeFakeDb>['db'];
  let auditService: { log: jest.Mock };

  beforeEach(async () => {
    const fake = makeFakeDb();
    db = fake.db;
    mockTx = fake.tx;
    auditService = { log: jest.fn().mockResolvedValue(undefined) };
    mockPrisma = {
      client: {},
      runWithTenant: jest.fn(async (_tenantId: string, fn: (tx: any) => Promise<any>) => fn(mockTx)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PatientMergeService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<PatientMergeService>(PatientMergeService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('happy path', () => {
    beforeEach(() => {
      addPatient(db, { id: SOURCE, tenant_id: TENANT });
      addPatient(db, { id: TARGET, tenant_id: TENANT });
      db.relationRows.appointment.push({ patient_id: SOURCE }, { patient_id: SOURCE });
      db.relationRows.invoice.push({ patient_id: TARGET }); // target's own rows must not move
      db.relationRows.user.push({ patient_id: SOURCE });
    });

    it('re-points every relation, marks the source merged, and never deletes the source', async () => {
      const result = await service.mergePatients(TENANT, SOURCE, TARGET, USER);

      expect(result).toMatchObject({
        source_id: SOURCE,
        target_id: TARGET,
        merged: true,
      });
      expect(result.repointed.appointment).toBe(2);
      expect(result.repointed.invoice).toBe(0);
      expect(result.repointed.user).toBe(1);

      // Source retired, target untouched apart from inherited rows.
      expect(db.patients.get(SOURCE)!.merged_into_patient_id).toBe(TARGET);
      expect(db.patients.get(TARGET)!.merged_into_patient_id).toBeNull();
      expect(db.patients.size).toBe(2); // source is NOT deleted

      // Rows actually moved in the fake DB.
      expect(db.relationRows.appointment.map((r) => r.patient_id)).toEqual([TARGET, TARGET]);
      expect(db.relationRows.user.map((r) => r.patient_id)).toEqual([TARGET]);
      expect(db.relationRows.invoice.map((r) => r.patient_id)).toEqual([TARGET]);
    });

    it('re-points every patient_id relation exactly once with tenant-scoped filters', async () => {
      await service.mergePatients(TENANT, SOURCE, TARGET, USER);

      for (const model of REPPOINT_MODELS) {
        expect(mockTx[model].updateMany).toHaveBeenCalledTimes(1);
        expect(mockTx[model].updateMany).toHaveBeenCalledWith({
          where: { tenant_id: TENANT, patient_id: SOURCE },
          data: { patient_id: TARGET },
        });
      }
      expect(mockTx.allergy.updateMany).toHaveBeenCalledWith({
        where: { tenant_id: TENANT, patient_id: SOURCE },
        data: { patient_id: TARGET },
      });
    });

    it('runs inside ONE tenant-scoped transaction and audits MERGE_PATIENT after commit', async () => {
      await service.mergePatients(TENANT, SOURCE, TARGET, USER, 'duplicate intake record');

      expect(mockPrisma.runWithTenant).toHaveBeenCalledTimes(1);
      expect(mockPrisma.runWithTenant).toHaveBeenCalledWith(TENANT, expect.any(Function));
      expect(auditService.log).toHaveBeenCalledTimes(1);
      const entry = auditService.log.mock.calls[0][0];
      expect(entry).toMatchObject({
        tenantId: TENANT,
        userId: USER,
        action: 'MERGE_PATIENT',
        targetTable: 'patients',
        targetId: TARGET,
      });
      expect(entry.oldValue.source_patient_id).toBe(SOURCE);
      expect(entry.oldValue.reason).toBe('duplicate intake record');
      expect(entry.oldValue.repointed.appointment).toBe(2);
      expect(entry.newValue.merged_into_patient_id).toBe(TARGET);
    });

    it('audits with a null reason when none is provided', async () => {
      await service.mergePatients(TENANT, SOURCE, TARGET, USER);
      const entry = auditService.log.mock.calls[0][0];
      expect(entry.oldValue.reason).toBeNull();
    });
  });

  describe('validation', () => {
    it('404s when the source patient does not exist', async () => {
      addPatient(db, { id: TARGET, tenant_id: TENANT });
      await expect(service.mergePatients(TENANT, SOURCE, TARGET, USER)).rejects.toThrow(NotFoundException);
      expect(auditService.log).not.toHaveBeenCalled();
      expect(mockTx.appointment.updateMany).not.toHaveBeenCalled();
    });

    it('404s when the target patient does not exist', async () => {
      addPatient(db, { id: SOURCE, tenant_id: TENANT });
      await expect(service.mergePatients(TENANT, SOURCE, TARGET, USER)).rejects.toThrow(NotFoundException);
      expect(auditService.log).not.toHaveBeenCalled();
    });

    it('404s when a patient belongs to ANOTHER tenant (tenant scoping)', async () => {
      addPatient(db, { id: SOURCE, tenant_id: OTHER_TENANT });
      addPatient(db, { id: TARGET, tenant_id: TENANT });
      await expect(service.mergePatients(TENANT, SOURCE, TARGET, USER)).rejects.toThrow(NotFoundException);
      expect(mockTx.appointment.updateMany).not.toHaveBeenCalled();
    });

    it('409s when source and target are the same patient', async () => {
      addPatient(db, { id: SOURCE, tenant_id: TENANT });
      await expect(service.mergePatients(TENANT, SOURCE, SOURCE, USER)).rejects.toThrow(ConflictException);
      expect(auditService.log).not.toHaveBeenCalled();
    });

    it('409s when the source is already merged', async () => {
      addPatient(db, { id: SOURCE, tenant_id: TENANT, merged_into_patient_id: 'some-other-record' });
      addPatient(db, { id: TARGET, tenant_id: TENANT });
      await expect(service.mergePatients(TENANT, SOURCE, TARGET, USER)).rejects.toThrow(ConflictException);
      expect(mockTx.appointment.updateMany).not.toHaveBeenCalled();
      expect(auditService.log).not.toHaveBeenCalled();
    });

    it('409s when the target is already merged (a merged record cannot be a merge endpoint)', async () => {
      addPatient(db, { id: SOURCE, tenant_id: TENANT });
      addPatient(db, { id: TARGET, tenant_id: TENANT, merged_into_patient_id: 'some-other-record' });
      await expect(service.mergePatients(TENANT, SOURCE, TARGET, USER)).rejects.toThrow(ConflictException);
      expect(mockTx.appointment.updateMany).not.toHaveBeenCalled();
      expect(auditService.log).not.toHaveBeenCalled();
    });
  });

  describe('unique-collision handling (@@unique([tenant_id, national_id]))', () => {
    beforeEach(() => {
      addPatient(db, { id: TARGET, tenant_id: TENANT });
    });

    it('clears the source national_id when the target has a DIFFERENT one', async () => {
      addPatient(db, { id: SOURCE, tenant_id: TENANT, national_id: 'SRC111' });
      db.patients.get(TARGET)!.national_id = 'TGT222';

      const result = await service.mergePatients(TENANT, SOURCE, TARGET, USER);

      expect(result.national_id_action).toBe('cleared');
      expect(db.patients.get(SOURCE)!.national_id).toBeNull();
      expect(db.patients.get(TARGET)!.national_id).toBe('TGT222');
    });

    it('moves the source national_id onto the target when the target has none', async () => {
      addPatient(db, { id: SOURCE, tenant_id: TENANT, national_id: 'SRC111' });

      const result = await service.mergePatients(TENANT, SOURCE, TARGET, USER);

      expect(result.national_id_action).toBe('moved_to_target');
      expect(db.patients.get(SOURCE)!.national_id).toBeNull();
      expect(db.patients.get(TARGET)!.national_id).toBe('SRC111');
      // The source must be cleared BEFORE the target receives the value, so the
      // unique constraint is never transiently violated inside the transaction.
      const sourceCallOrder = mockTx.patient.update.mock.calls.findIndex((c: any[]) => c[0].where.id === SOURCE);
      const targetCallOrder = mockTx.patient.update.mock.calls.findIndex((c: any[]) => c[0].where.id === TARGET);
      expect(sourceCallOrder).toBeGreaterThanOrEqual(0);
      expect(targetCallOrder).toBeGreaterThan(sourceCallOrder);
    });

    it('keeps both national_ids when they are EQUAL (no collision possible)', async () => {
      addPatient(db, { id: SOURCE, tenant_id: TENANT, national_id: 'SAME111' });
      db.patients.get(TARGET)!.national_id = 'SAME111';

      const result = await service.mergePatients(TENANT, SOURCE, TARGET, USER);

      expect(result.national_id_action).toBe('kept');
      expect(db.patients.get(SOURCE)!.national_id).toBe('SAME111');
      expect(db.patients.get(TARGET)!.national_id).toBe('SAME111');
      // The source update must not touch national_id at all.
      const sourceUpdate = mockTx.patient.update.mock.calls.find((c: any[]) => c[0].where.id === SOURCE);
      expect(sourceUpdate[0].data).not.toHaveProperty('national_id');
    });

    it('is not_applicable when the source has no national_id', async () => {
      addPatient(db, { id: SOURCE, tenant_id: TENANT });

      const result = await service.mergePatients(TENANT, SOURCE, TARGET, USER);

      expect(result.national_id_action).toBe('not_applicable');
      expect(mockTx.patient.update).toHaveBeenCalledTimes(1); // source retirement only
    });

    it('treats a whitespace-only national_id as absent', async () => {
      addPatient(db, { id: SOURCE, tenant_id: TENANT, national_id: '   ' });

      const result = await service.mergePatients(TENANT, SOURCE, TARGET, USER);

      expect(result.national_id_action).toBe('not_applicable');
      expect(db.patients.get(SOURCE)!.national_id).toBe('   '); // untouched, no collision risk
    });
  });

  describe('allergy dedupe (@@unique([tenant_id, patient_id, allergen]))', () => {
    beforeEach(() => {
      addPatient(db, { id: SOURCE, tenant_id: TENANT });
      addPatient(db, { id: TARGET, tenant_id: TENANT });
    });

    it('deletes source allergies whose allergen the target already has, re-points the rest', async () => {
      addAllergy(db, TARGET, 'Penicillin', 'al-t-1');
      addAllergy(db, SOURCE, 'Penicillin', 'al-s-1');
      addAllergy(db, SOURCE, 'Latex', 'al-s-2');

      const result = await service.mergePatients(TENANT, SOURCE, TARGET, USER);

      expect(result.allergies_removed).toBe(1);
      expect(result.repointed.allergies).toBe(1);
      const remaining = db.allergies.map((a) => `${a.id}:${a.patient_id}`);
      expect(remaining).toEqual(['al-t-1:' + TARGET, 'al-s-2:' + TARGET]);
      expect(mockTx.allergy.deleteMany).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          patient_id: SOURCE,
          id: { in: ['al-s-1'] },
        },
      });
    });

    it('does not call deleteMany when there is nothing colliding', async () => {
      addAllergy(db, SOURCE, 'Latex', 'al-s-2');

      const result = await service.mergePatients(TENANT, SOURCE, TARGET, USER);

      expect(mockTx.allergy.deleteMany).not.toHaveBeenCalled();
      expect(result.allergies_removed).toBe(0);
      expect(result.repointed.allergies).toBe(1);
    });
  });

  describe('medical_infos (patient_id is @unique, 1:1)', () => {
    beforeEach(() => {
      addPatient(db, { id: SOURCE, tenant_id: TENANT });
      addPatient(db, { id: TARGET, tenant_id: TENANT });
    });

    it('re-points the source medical info when the target has none', async () => {
      addMedicalInfo(db, { id: 'mi-s', patient_id: SOURCE, allergies: ['Latex'] });

      const result = await service.mergePatients(TENANT, SOURCE, TARGET, USER);

      expect(result.medical_info_action).toBe('repointed');
      expect(db.medicalInfos).toHaveLength(1);
      expect(db.medicalInfos[0].patient_id).toBe(TARGET);
    });

    it('merges field-by-field (target wins, source fills gaps) when both have medical info', async () => {
      addMedicalInfo(db, {
        id: 'mi-t',
        patient_id: TARGET,
        allergies: ['Latex'],
        chronic_diseases: [],
        family_history: 'target FH',
      });
      addMedicalInfo(db, {
        id: 'mi-s',
        patient_id: SOURCE,
        allergies: ['Latex', 'Peanut'],
        chronic_diseases: ['Asthma'],
        family_history: 'source FH',
      });

      const result = await service.mergePatients(TENANT, SOURCE, TARGET, USER);

      expect(result.medical_info_action).toBe('merged_into_target');
      expect(db.medicalInfos).toHaveLength(1);
      const merged = db.medicalInfos[0];
      expect(merged.id).toBe('mi-t');
      expect(merged.patient_id).toBe(TARGET);
      expect(merged.allergies).toEqual(['Latex', 'Peanut']);
      expect(merged.chronic_diseases).toEqual(['Asthma']);
      expect(merged.family_history).toBe('target FH'); // target wins
    });

    it('takes family_history from the source when the target has none', async () => {
      addMedicalInfo(db, { id: 'mi-t', patient_id: TARGET, family_history: null });
      addMedicalInfo(db, { id: 'mi-s', patient_id: SOURCE, family_history: 'source FH' });

      await service.mergePatients(TENANT, SOURCE, TARGET, USER);

      expect(db.medicalInfos[0].family_history).toBe('source FH');
    });

    it('is none when the source has no medical info', async () => {
      const result = await service.mergePatients(TENANT, SOURCE, TARGET, USER);
      expect(result.medical_info_action).toBe('none');
      expect(mockTx.medicalInfo.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('failure isolation', () => {
    it('propagates transaction errors and never audits a failed merge', async () => {
      mockPrisma.runWithTenant = jest.fn(async (_tenantId: string, fn: (tx: any) => Promise<any>) => fn(mockTx));
      addPatient(db, { id: SOURCE, tenant_id: TENANT });
      // No target -> NotFoundException thrown INSIDE the transaction callback.
      await expect(service.mergePatients(TENANT, SOURCE, TARGET, USER)).rejects.toThrow(NotFoundException);
      expect(auditService.log).not.toHaveBeenCalled();
      expect(mockTx.appointment.updateMany).not.toHaveBeenCalled();
    });
  });
});
