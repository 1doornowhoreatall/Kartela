import { Test, TestingModule } from '@nestjs/testing';
import { AllergyService } from './allergy.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

describe('AllergyService', () => {
  let service: AllergyService;
  let mockPrismaClient: any;
  let mockAudit: { log: jest.Mock };

  const mockAllergy = {
    id: 'allergy-uuid-1',
    tenant_id: 'tenant-uuid-1',
    patient_id: 'patient-uuid-1',
    allergen: 'Penicillin',
    severity: 'SEVERE',
    reaction: 'Anaphylaxis',
    noted_at: new Date('2026-01-15T00:00:00.000Z'),
    created_at: new Date('2026-01-15T00:00:00.000Z'),
    updated_at: new Date('2026-01-15T00:00:00.000Z'),
    created_by: 'user-uuid-1',
  };

  beforeEach(async () => {
    mockPrismaClient = {
      patient: {
        findFirst: jest.fn().mockResolvedValue({ id: 'patient-uuid-1' }),
      },
      allergy: {
        findMany: jest.fn().mockResolvedValue([mockAllergy]),
        findFirst: jest.fn().mockResolvedValue(mockAllergy),
        create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ ...mockAllergy, ...data })),
        update: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ ...mockAllergy, ...data })),
        delete: jest.fn().mockResolvedValue(mockAllergy),
      },
    };

    mockAudit = { log: jest.fn().mockResolvedValue(undefined) };

    const mockPrisma = { client: mockPrismaClient };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AllergyService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<AllergyService>(AllergyService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should list allergies scoped by tenant and patient', async () => {
      const result = await service.findAll('tenant-uuid-1', 'patient-uuid-1', { role: 'DOCTOR' });

      expect(mockPrismaClient.patient.findFirst).toHaveBeenCalledWith({
        where: { id: 'patient-uuid-1', tenant_id: 'tenant-uuid-1' },
        select: { id: true },
      });
      expect(mockPrismaClient.allergy.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-uuid-1', patient_id: 'patient-uuid-1' },
        orderBy: { noted_at: 'desc' },
      });
      expect(result).toHaveLength(1);
    });

    it('should throw NotFound when patient does not belong to tenant', async () => {
      mockPrismaClient.patient.findFirst.mockResolvedValue(null);

      await expect(
        service.findAll('tenant-uuid-1', 'other-patient', { role: 'DOCTOR' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaClient.allergy.findMany).not.toHaveBeenCalled();
    });

    it('should allow PATIENT to read their own allergies', async () => {
      const result = await service.findAll('tenant-uuid-1', 'patient-uuid-1', {
        role: 'PATIENT',
        patient_id: 'patient-uuid-1',
      });

      expect(result).toHaveLength(1);
    });

    it('should deny PATIENT reading another patient allergies', async () => {
      await expect(
        service.findAll('tenant-uuid-1', 'patient-uuid-2', {
          role: 'PATIENT',
          patient_id: 'patient-uuid-1',
        }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaClient.allergy.findMany).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('should create an allergy with tenant scoping and audit it', async () => {
      const result = await service.create(
        'tenant-uuid-1',
        'patient-uuid-1',
        { allergen: 'Penicillin', severity: 'SEVERE', reaction: 'Anaphylaxis' },
        'user-uuid-1',
      );

      expect(mockPrismaClient.allergy.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-uuid-1',
          patient_id: 'patient-uuid-1',
          allergen: 'Penicillin',
          severity: 'SEVERE',
          reaction: 'Anaphylaxis',
          created_by: 'user-uuid-1',
        }),
      });
      expect(result.severity).toBe('SEVERE');
      expect(mockAudit.log).toHaveBeenCalledWith({
        tenantId: 'tenant-uuid-1',
        userId: 'user-uuid-1',
        action: 'CREATE_ALLERGY',
        targetTable: 'allergies',
        targetId: result.id,
        newValue: result,
      });
    });

    it('should default severity to MODERATE and omit reaction when not provided', async () => {
      const result = await service.create(
        'tenant-uuid-1',
        'patient-uuid-1',
        { allergen: 'Latex' },
        'user-uuid-1',
      );

      const createArg = mockPrismaClient.allergy.create.mock.calls[0][0];
      expect(createArg.data.severity).toBe('MODERATE');
      expect(createArg.data.reaction).toBeNull();
      expect(result).toBeDefined();
    });

    it('should throw NotFound when patient does not belong to tenant', async () => {
      mockPrismaClient.patient.findFirst.mockResolvedValue(null);

      await expect(
        service.create('tenant-uuid-1', 'other-patient', { allergen: 'Latex' }, 'user-uuid-1'),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaClient.allergy.create).not.toHaveBeenCalled();
    });

    it('should throw BadRequest on duplicate allergen (unique constraint P2002)', async () => {
      const p2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '7.8.0',
      });
      mockPrismaClient.allergy.create.mockRejectedValue(p2002);

      await expect(
        service.create('tenant-uuid-1', 'patient-uuid-1', { allergen: 'Penicillin' }, 'user-uuid-1'),
      ).rejects.toThrow(BadRequestException);
      expect(mockAudit.log).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('should update an allergy scoped by tenant and audit old/new values', async () => {
      const result = await service.update(
        'tenant-uuid-1',
        'allergy-uuid-1',
        { severity: 'FATAL', reaction: 'Anaphylactic shock' },
        'user-uuid-1',
      );

      expect(mockPrismaClient.allergy.findFirst).toHaveBeenCalledWith({
        where: { id: 'allergy-uuid-1', tenant_id: 'tenant-uuid-1' },
      });
      expect(mockPrismaClient.allergy.update).toHaveBeenCalledWith({
        where: { id: 'allergy-uuid-1' },
        data: { severity: 'FATAL', reaction: 'Anaphylactic shock' },
      });
      expect(result.severity).toBe('FATAL');
      expect(mockAudit.log).toHaveBeenCalledWith({
        tenantId: 'tenant-uuid-1',
        userId: 'user-uuid-1',
        action: 'UPDATE_ALLERGY',
        targetTable: 'allergies',
        targetId: 'allergy-uuid-1',
        oldValue: mockAllergy,
        newValue: result,
      });
    });

    it('should throw NotFound when allergy does not exist in tenant', async () => {
      mockPrismaClient.allergy.findFirst.mockResolvedValue(null);

      await expect(
        service.update('tenant-uuid-1', 'missing-allergy', { severity: 'MILD' }, 'user-uuid-1'),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaClient.allergy.update).not.toHaveBeenCalled();
    });

    it('should return existing record unchanged when dto is empty', async () => {
      const result = await service.update('tenant-uuid-1', 'allergy-uuid-1', {}, 'user-uuid-1');

      expect(mockPrismaClient.allergy.update).not.toHaveBeenCalled();
      expect(mockAudit.log).not.toHaveBeenCalled();
      expect(result.id).toBe('allergy-uuid-1');
    });
  });

  describe('remove', () => {
    it('should hard-delete the allergy and audit the removed record', async () => {
      const result = await service.remove('tenant-uuid-1', 'allergy-uuid-1', 'user-uuid-1');

      expect(mockPrismaClient.allergy.findFirst).toHaveBeenCalledWith({
        where: { id: 'allergy-uuid-1', tenant_id: 'tenant-uuid-1' },
      });
      expect(mockPrismaClient.allergy.delete).toHaveBeenCalledWith({
        where: { id: 'allergy-uuid-1' },
      });
      expect(result).toEqual({ deleted: true, id: 'allergy-uuid-1' });
      expect(mockAudit.log).toHaveBeenCalledWith({
        tenantId: 'tenant-uuid-1',
        userId: 'user-uuid-1',
        action: 'DELETE_ALLERGY',
        targetTable: 'allergies',
        targetId: 'allergy-uuid-1',
        oldValue: mockAllergy,
      });
    });

    it('should throw NotFound when allergy does not exist in tenant', async () => {
      mockPrismaClient.allergy.findFirst.mockResolvedValue(null);

      await expect(
        service.remove('tenant-uuid-1', 'missing-allergy', 'user-uuid-1'),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaClient.allergy.delete).not.toHaveBeenCalled();
    });
  });
});
