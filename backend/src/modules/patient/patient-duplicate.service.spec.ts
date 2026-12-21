import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { PatientDuplicateService, maskIdentifier, normalizeName, dateKey } from './patient-duplicate.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

describe('PatientDuplicateService', () => {
  let service: PatientDuplicateService;
  let mockPrismaClient: any;

  const patient = (overrides: Record<string, any> = {}) => ({
    id: 'patient-uuid-1',
    full_name: 'Arben Hoti',
    date_of_birth: new Date('1985-04-12T00:00:00.000Z'),
    national_id: null,
    phone: null,
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  });

  beforeEach(async () => {
    mockPrismaClient = {
      patient: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const mockPrisma = { client: mockPrismaClient };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PatientDuplicateService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<PatientDuplicateService>(PatientDuplicateService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('tenant scoping', () => {
    it('queries patients scoped by the tenant id with minimal fields', async () => {
      await service.findDuplicates('tenant-uuid-1');

      expect(mockPrismaClient.patient.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-uuid-1', merged_into_patient_id: null },
        select: {
          id: true,
          full_name: true,
          date_of_birth: true,
          national_id: true,
          phone: true,
          created_at: true,
        },
        orderBy: { created_at: 'asc' },
      });
    });
  });

  describe('merged-patient exclusion (cycle-10 merge)', () => {
    it('excludes already-merged sources from duplicate suggestions', async () => {
      // The query filters merged_into_patient_id: null, so retired (merged) sources
      // never reach group building even if they would still match a criterion.
      mockPrismaClient.patient.findMany.mockImplementation(async (args: any) => {
        if (args.where.merged_into_patient_id !== null) return [];
        return [
          // Same national_id ONLY: different name + DOB so the name_and_dob
          // criterion cannot add a second group and confuse the assertion.
          patient({ id: 'p-1', national_id: '123456789', created_at: new Date('2026-01-01T00:00:00.000Z') }),
          patient({ id: 'p-2', full_name: 'Besa Hoti', date_of_birth: new Date('1990-09-09T00:00:00.000Z'), national_id: '123456789', created_at: new Date('2026-02-01T00:00:00.000Z') }),
        ];
      });

      const report = await service.findDuplicates('tenant-uuid-1');

      expect(mockPrismaClient.patient.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-uuid-1', merged_into_patient_id: null },
        }),
      );
      expect(report.total_groups).toBe(1);
    });
  });

  describe('duplicate criteria', () => {
    it('flags patients sharing the same national_id', async () => {
      mockPrismaClient.patient.findMany.mockResolvedValue([
        patient({ id: 'p-1', national_id: '123456789', created_at: new Date('2026-01-01T00:00:00.000Z') }),
        // Different name + DOB so ONLY the national_id criterion matches.
        patient({ id: 'p-2', full_name: 'Besa Hoti', date_of_birth: new Date('1990-09-09T00:00:00.000Z'), national_id: '123456789', created_at: new Date('2026-02-01T00:00:00.000Z') }),
      ]);

      const report = await service.findDuplicates('tenant-uuid-1');

      expect(report.total_groups).toBe(1);
      const group = report.groups[0];
      expect(group.criterion).toBe('national_id');
      expect(group.patients.map((p) => p.id)).toEqual(['p-1', 'p-2']);
      expect(group.suggested_primary_id).toBe('p-1');
    });

    it('flags patients sharing the same phone', async () => {
      mockPrismaClient.patient.findMany.mockResolvedValue([
        patient({ id: 'p-1', full_name: 'Ana Hoxha', phone: '+355691234567', created_at: new Date('2026-01-01T00:00:00.000Z') }),
        patient({ id: 'p-2', full_name: 'Anisa Hoxha', phone: '+355691234567', created_at: new Date('2026-03-01T00:00:00.000Z') }),
      ]);

      const report = await service.findDuplicates('tenant-uuid-1');

      expect(report.total_groups).toBe(1);
      expect(report.groups[0].criterion).toBe('phone');
      expect(report.groups[0].patients.map((p) => p.id)).toEqual(['p-1', 'p-2']);
      expect(report.groups[0].suggested_primary_id).toBe('p-1');
    });

    it('flags patients with the same normalized name AND date_of_birth', async () => {
      mockPrismaClient.patient.findMany.mockResolvedValue([
        patient({ id: 'p-1', full_name: 'Arben   Hoti', date_of_birth: new Date('1985-04-12T00:00:00.000Z'), created_at: new Date('2026-01-01T00:00:00.000Z') }),
        patient({ id: 'p-2', full_name: 'arben hoti', date_of_birth: new Date('1985-04-12T08:30:00.000Z'), created_at: new Date('2026-02-01T00:00:00.000Z') }),
      ]);

      const report = await service.findDuplicates('tenant-uuid-1');

      expect(report.total_groups).toBe(1);
      expect(report.groups[0].criterion).toBe('name_and_dob');
      expect(report.groups[0].patients.map((p) => p.id)).toEqual(['p-1', 'p-2']);
      expect(report.groups[0].match_key).toContain('arben hoti');
      expect(report.groups[0].match_key).toContain('1985-04-12');
    });

    it('does NOT flag same name with different date_of_birth', async () => {
      mockPrismaClient.patient.findMany.mockResolvedValue([
        patient({ id: 'p-1', full_name: 'Arben Hoti', date_of_birth: new Date('1985-04-12T00:00:00.000Z') }),
        patient({ id: 'p-2', full_name: 'Arben Hoti', date_of_birth: new Date('1990-01-01T00:00:00.000Z') }),
      ]);

      const report = await service.findDuplicates('tenant-uuid-1');
      expect(report.total_groups).toBe(0);
      expect(report.groups).toEqual([]);
    });

    it('does NOT flag same date_of_birth with different names', async () => {
      mockPrismaClient.patient.findMany.mockResolvedValue([
        patient({ id: 'p-1', full_name: 'Arben Hoti', date_of_birth: new Date('1985-04-12T00:00:00.000Z') }),
        patient({ id: 'p-2', full_name: 'Besa Hoti', date_of_birth: new Date('1985-04-12T00:00:00.000Z') }),
      ]);

      const report = await service.findDuplicates('tenant-uuid-1');
      expect(report.total_groups).toBe(0);
    });

    it('ignores null/empty national_id and phone values', async () => {
      mockPrismaClient.patient.findMany.mockResolvedValue([
        patient({ id: 'p-1', national_id: null, phone: null }),
        patient({ id: 'p-2', full_name: 'Someone Else', national_id: '', phone: '   ', created_at: new Date('2026-02-01T00:00:00.000Z') }),
      ]);

      const report = await service.findDuplicates('tenant-uuid-1');
      expect(report.total_groups).toBe(0);
    });

    it('reports no duplicates when every patient is unique', async () => {
      mockPrismaClient.patient.findMany.mockResolvedValue([
        patient({ id: 'p-1', national_id: '111111111', phone: '+355690000001' }),
        patient({ id: 'p-2', full_name: 'Besa Krasniqi', national_id: '222222222', phone: '+355690000002', created_at: new Date('2026-02-01T00:00:00.000Z') }),
      ]);

      const report = await service.findDuplicates('tenant-uuid-1');
      expect(report.total_groups).toBe(0);
      expect(report.groups).toEqual([]);
      expect(report.generated_at).toEqual(expect.any(String));
    });

    it('returns one group per criterion when a patient matches multiple criteria', async () => {
      mockPrismaClient.patient.findMany.mockResolvedValue([
        patient({ id: 'p-1', full_name: 'Arben Hoti', national_id: '123456789', phone: '+355691234567', created_at: new Date('2026-01-01T00:00:00.000Z') }),
        patient({ id: 'p-2', full_name: 'Arben Hoti', national_id: '123456789', phone: '+355691234567', created_at: new Date('2026-02-01T00:00:00.000Z') }),
      ]);

      const report = await service.findDuplicates('tenant-uuid-1');
      expect(report.total_groups).toBe(3);
      expect(report.groups.map((g) => g.criterion).sort()).toEqual(['name_and_dob', 'national_id', 'phone']);
    });
  });

  describe('masking (PHI minimization)', () => {
    it('masks national_id and phone in every group member, keeping only the last 4 chars', async () => {
      mockPrismaClient.patient.findMany.mockResolvedValue([
        patient({ id: 'p-1', national_id: '123456789', phone: '+355691234567', created_at: new Date('2026-01-01T00:00:00.000Z') }),
        patient({ id: 'p-2', full_name: 'Arben Hoti', national_id: '123456789', phone: '+355691234567', created_at: new Date('2026-02-01T00:00:00.000Z') }),
      ]);

      const report = await service.findDuplicates('tenant-uuid-1');
      const nationalGroup = report.groups.find((g) => g.criterion === 'national_id')!;
      const phoneGroup = report.groups.find((g) => g.criterion === 'phone')!;

      for (const p of nationalGroup.patients) {
        expect(p.national_id).toBe('****6789');
        expect(p.national_id).not.toContain('123456789');
      }
      for (const p of phoneGroup.patients) {
        expect(p.phone).toBe('****4567');
      }
      expect(nationalGroup.match_key).toBe('****6789');
      expect(phoneGroup.match_key).toBe('****4567');
    });

    it('never leaks full values through the report JSON', async () => {
      mockPrismaClient.patient.findMany.mockResolvedValue([
        patient({ id: 'p-1', national_id: 'Q987654321', phone: '+355681112223', created_at: new Date('2026-01-01T00:00:00.000Z') }),
        patient({ id: 'p-2', full_name: 'Arben Hoti', national_id: 'Q987654321', phone: '+355681112223', created_at: new Date('2026-02-01T00:00:00.000Z') }),
      ]);

      const report = await service.findDuplicates('tenant-uuid-1');
      const json = JSON.stringify(report);
      expect(json).not.toContain('Q987654321');
      expect(json).not.toContain('+355681112223');
    });
  });

  describe('helpers', () => {
    it('maskIdentifier keeps only the last 4 chars for long values', () => {
      expect(maskIdentifier('123456789')).toBe('****6789');
      expect(maskIdentifier('+355691234567')).toBe('****4567');
    });

    it('maskIdentifier fully masks short values and returns null for null/empty', () => {
      expect(maskIdentifier('123')).toBe('****');
      expect(maskIdentifier('1234')).toBe('****');
      expect(maskIdentifier(null)).toBeNull();
      expect(maskIdentifier(undefined)).toBeNull();
      expect(maskIdentifier('   ')).toBeNull();
    });

    it('normalizeName trims, collapses whitespace and lowercases', () => {
      expect(normalizeName('  Arben   HOTI ')).toBe('arben hoti');
    });

    it('dateKey uses the ISO date part only', () => {
      expect(dateKey(new Date('1985-04-12T23:30:00.000Z'))).toBe('1985-04-12');
    });
  });

  describe('suggested primary', () => {
    it('suggests the earliest created_at patient regardless of row order', async () => {
      mockPrismaClient.patient.findMany.mockResolvedValue([
        patient({ id: 'p-late', full_name: 'Arben Hoti', created_at: new Date('2026-05-01T00:00:00.000Z') }),
        patient({ id: 'p-early', full_name: 'Arben Hoti', created_at: new Date('2024-01-01T00:00:00.000Z') }),
      ]);

      const report = await service.findDuplicates('tenant-uuid-1');
      expect(report.groups[0].suggested_primary_id).toBe('p-early');
    });
  });
});
