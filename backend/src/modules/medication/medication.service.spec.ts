import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { MedicationService } from './medication.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

describe('MedicationService (tenant-scoped medication catalog)', () => {
  let service: MedicationService;
  let prismaClient: any;
  let mockAudit: { log: jest.Mock };

  const tenantA = 'tenant-uuid-A';

  const makeMed = (overrides: Record<string, any> = {}) => ({
    id: 'med-uuid-1',
    tenant_id: tenantA,
    name: 'Amoxicillin 500mg',
    generic_name: 'amoxicillin',
    brand_name: null,
    form: 'capsule',
    strength: '500mg',
    unit: 'capsule',
    default_dosage: '1 capsule',
    default_frequency: '3x/day',
    default_duration_days: 7,
    notes: null,
    is_active: true,
    created_at: new Date('2026-12-21T00:00:00.000Z'),
    updated_at: new Date('2026-12-21T00:00:00.000Z'),
    created_by: 'user-uuid-1',
    ...overrides,
  });

  beforeEach(async () => {
    prismaClient = {
      medication: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    mockAudit = { log: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MedicationService,
        { provide: PrismaService, useValue: { client: prismaClient } },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<MedicationService>(MedicationService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll (tenant scoping, search, pagination)', () => {
    it('scopes the list to the tenant and hides inactive entries by default', async () => {
      prismaClient.medication.findMany.mockResolvedValue([makeMed()]);
      prismaClient.medication.count.mockResolvedValue(1);

      const result = await service.findAll(tenantA);

      expect(prismaClient.medication.findMany).toHaveBeenCalledWith({
        where: { tenant_id: tenantA, is_active: true },
        skip: 0,
        take: 20,
        orderBy: { name: 'asc' },
      });
      expect(prismaClient.medication.count).toHaveBeenCalledWith({
        where: { tenant_id: tenantA, is_active: true },
      });
      expect(result.data).toHaveLength(1);
      expect(result.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
    });

    it('includes inactive entries when includeInactive is set', async () => {
      await service.findAll(tenantA, { includeInactive: true });

      const where = prismaClient.medication.findMany.mock.calls[0][0].where;
      expect(where).toEqual({ tenant_id: tenantA });
    });

    it('searches name, generic_name and brand_name case-insensitively', async () => {
      await service.findAll(tenantA, { search: 'amox' });

      const where = prismaClient.medication.findMany.mock.calls[0][0].where;
      expect(where.OR).toEqual([
        { name: { contains: 'amox', mode: 'insensitive' } },
        { generic_name: { contains: 'amox', mode: 'insensitive' } },
        { brand_name: { contains: 'amox', mode: 'insensitive' } },
      ]);
    });

    it('paginates with skip/take derived from page and limit', async () => {
      await service.findAll(tenantA, { page: 3, limit: 10 });

      expect(prismaClient.medication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 20, take: 10 }),
      );
    });
  });

  describe('findOne (tenant scoping)', () => {
    it('returns the medication when it belongs to the tenant', async () => {
      prismaClient.medication.findFirst.mockResolvedValue(makeMed());

      const result = await service.findOne(tenantA, 'med-uuid-1');

      expect(prismaClient.medication.findFirst).toHaveBeenCalledWith({
        where: { id: 'med-uuid-1', tenant_id: tenantA },
      });
      expect(result.name).toBe('Amoxicillin 500mg');
    });

    it('throws NotFound for a missing or cross-tenant id (404, no leak)', async () => {
      prismaClient.medication.findFirst.mockResolvedValue(null);

      await expect(service.findOne(tenantA, 'other-tenant-med')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create (unique name per tenant)', () => {
    it('creates a catalog entry scoped to the tenant and audits CREATE_MEDICATION', async () => {
      prismaClient.medication.create.mockImplementation(({ data }: any) =>
        Promise.resolve(makeMed({ ...data, id: 'med-new' })),
      );

      const result = await service.create(
        tenantA,
        {
          name: '  Amoxicillin 500mg  ',
          generic_name: 'amoxicillin',
          form: 'capsule',
          strength: '500mg',
          default_duration_days: 7,
        },
        'user-uuid-1',
      );

      expect(prismaClient.medication.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantA,
          name: 'Amoxicillin 500mg', // trimmed
          generic_name: 'amoxicillin',
          form: 'capsule',
          strength: '500mg',
          default_duration_days: 7,
          created_by: 'user-uuid-1',
        }),
      });
      expect(mockAudit.log).toHaveBeenCalledWith({
        tenantId: tenantA,
        userId: 'user-uuid-1',
        action: 'CREATE_MEDICATION',
        targetTable: 'medications',
        targetId: 'med-new',
        newValue: expect.anything(),
      });
      expect(result.id).toBe('med-new');
    });

    it('rejects a duplicate name within the tenant (P2002 -> 409) without auditing', async () => {
      const p2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '7.8.0',
      });
      prismaClient.medication.create.mockRejectedValue(p2002);

      await expect(
        service.create(tenantA, { name: 'Amoxicillin 500mg' }, 'user-uuid-1'),
      ).rejects.toThrow(ConflictException);
      expect(mockAudit.log).not.toHaveBeenCalled();
    });

    it('rejects an empty or whitespace-only name', async () => {
      await expect(
        service.create(tenantA, { name: '   ' }, 'user-uuid-1'),
      ).rejects.toThrow(BadRequestException);
      expect(prismaClient.medication.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('updates fields tenant-scoped and audits UPDATE_MEDICATION with old/new values', async () => {
      const existing = makeMed();
      prismaClient.medication.findFirst.mockResolvedValue(existing);
      prismaClient.medication.update.mockImplementation(({ data }: any) =>
        Promise.resolve(makeMed({ ...existing, ...data })),
      );

      const result = await service.update(
        tenantA,
        'med-uuid-1',
        { strength: '250mg', is_active: false },
        'user-uuid-1',
      );

      expect(prismaClient.medication.findFirst).toHaveBeenCalledWith({
        where: { id: 'med-uuid-1', tenant_id: tenantA },
      });
      expect(prismaClient.medication.update).toHaveBeenCalledWith({
        where: { id: 'med-uuid-1' },
        data: { strength: '250mg', is_active: false },
      });
      expect(mockAudit.log).toHaveBeenCalledWith({
        tenantId: tenantA,
        userId: 'user-uuid-1',
        action: 'UPDATE_MEDICATION',
        targetTable: 'medications',
        targetId: 'med-uuid-1',
        oldValue: existing,
        newValue: expect.objectContaining({ strength: '250mg', is_active: false }),
      });
      expect(result.strength).toBe('250mg');
    });

    it('throws NotFound when the medication does not exist in the tenant', async () => {
      prismaClient.medication.findFirst.mockResolvedValue(null);

      await expect(
        service.update(tenantA, 'missing-med', { strength: '250mg' }, 'user-uuid-1'),
      ).rejects.toThrow(NotFoundException);
      expect(prismaClient.medication.update).not.toHaveBeenCalled();
    });

    it('returns the existing record unchanged when the dto is empty', async () => {
      prismaClient.medication.findFirst.mockResolvedValue(makeMed());

      const result = await service.update(tenantA, 'med-uuid-1', {}, 'user-uuid-1');

      expect(prismaClient.medication.update).not.toHaveBeenCalled();
      expect(mockAudit.log).not.toHaveBeenCalled();
      expect(result.id).toBe('med-uuid-1');
    });

    it('rejects renaming onto an existing name (P2002 -> 409)', async () => {
      prismaClient.medication.findFirst.mockResolvedValue(makeMed());
      const p2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '7.8.0',
      });
      prismaClient.medication.update.mockRejectedValue(p2002);

      await expect(
        service.update(tenantA, 'med-uuid-1', { name: 'Ibuprofen 400mg' }, 'user-uuid-1'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('deactivate (soft delete)', () => {
    it('flips is_active to false instead of deleting, and audits DELETE_MEDICATION', async () => {
      const existing = makeMed();
      prismaClient.medication.findFirst.mockResolvedValue(existing);
      prismaClient.medication.update.mockResolvedValue(makeMed({ is_active: false }));

      const result = await service.deactivate(tenantA, 'med-uuid-1', 'user-uuid-1');

      expect(prismaClient.medication.findFirst).toHaveBeenCalledWith({
        where: { id: 'med-uuid-1', tenant_id: tenantA },
      });
      expect(prismaClient.medication.update).toHaveBeenCalledWith({
        where: { id: 'med-uuid-1' },
        data: { is_active: false },
      });
      expect(result).toEqual({ success: true, id: 'med-uuid-1' });
      expect(mockAudit.log).toHaveBeenCalledWith({
        tenantId: tenantA,
        userId: 'user-uuid-1',
        action: 'DELETE_MEDICATION',
        targetTable: 'medications',
        targetId: 'med-uuid-1',
        oldValue: existing,
      });
    });

    it('is a no-op (no update, no audit) when the entry is already inactive', async () => {
      prismaClient.medication.findFirst.mockResolvedValue(makeMed({ is_active: false }));

      const result = await service.deactivate(tenantA, 'med-uuid-1', 'user-uuid-1');

      expect(prismaClient.medication.update).not.toHaveBeenCalled();
      expect(mockAudit.log).not.toHaveBeenCalled();
      expect(result).toEqual({ success: true, id: 'med-uuid-1' });
    });

    it('throws NotFound for a missing or cross-tenant id', async () => {
      prismaClient.medication.findFirst.mockResolvedValue(null);

      await expect(service.deactivate(tenantA, 'missing-med', 'user-uuid-1')).rejects.toThrow(
        NotFoundException,
      );
      expect(prismaClient.medication.update).not.toHaveBeenCalled();
    });
  });
});
