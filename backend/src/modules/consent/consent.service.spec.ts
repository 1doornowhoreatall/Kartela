import { Test, TestingModule } from '@nestjs/testing';
import { ConsentService } from './consent.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('ConsentService', () => {
  let service: ConsentService;
  let mockPrisma: any;

  const tenantId = 'tenant-1';

  const mockPatient = {
    id: 'p1',
    tenant_id: tenantId,
    full_name: 'John Doe',
  };

  const mockSignature = {
    id: 'cs-1',
    tenant_id: tenantId,
    patient_id: 'p1',
    appointment_id: 'a1',
    signature_data: 'base64data'.repeat(20),
    consent_type: 'GENERAL',
    ip_address: '127.0.0.1',
    signed_at: new Date(),
    created_at: new Date(),
  };

  beforeEach(async () => {
    mockPrisma = {
      client: {
        patient: {
          findFirst: jest.fn().mockResolvedValue(mockPatient),
        },
        consentSignature: {
          create: jest.fn().mockResolvedValue(mockSignature),
          findMany: jest.fn().mockResolvedValue([mockSignature]),
        },
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConsentService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ConsentService>(ConsentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sign', () => {
    it('should create a consent signature', async () => {
      const signatureData = 'base64signature'.repeat(10); // > 100 chars

      const result = await service.sign(
        tenantId,
        'p1',
        signatureData,
        'GENERAL',
        'a1',
        '127.0.0.1',
      );

      expect(mockPrisma.client.consentSignature.create).toHaveBeenCalledWith({
        data: {
          tenant_id: tenantId,
          patient_id: 'p1',
          appointment_id: 'a1',
          signature_data: signatureData,
          consent_type: 'GENERAL',
          ip_address: '127.0.0.1',
        },
      });
      expect(result.consent_type).toBe('GENERAL');
    });

    it('should throw NotFoundException if patient not found', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue(null);

      await expect(
        service.sign(tenantId, 'nonexistent', 'a'.repeat(200), 'GENERAL'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if patient belongs to different tenant', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue(null);

      await expect(
        service.sign(tenantId, 'p1', 'a'.repeat(200), 'GENERAL'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if signature data is too short', async () => {
      await expect(
        service.sign(tenantId, 'p1', 'short', 'GENERAL'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if signature data is empty', async () => {
      await expect(
        service.sign(tenantId, 'p1', '', 'GENERAL'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid consent type', async () => {
      await expect(
        service.sign(tenantId, 'p1', 'a'.repeat(200), 'INVALID_TYPE'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should accept all valid consent types', async () => {
      const validTypes = ['GENERAL', 'PROCEDURE', 'DATA_PROCESSING', 'TELEMEDICINE', 'RESEARCH'];

      for (const type of validTypes) {
        mockPrisma.client.consentSignature.create.mockResolvedValue({
          ...mockSignature,
          consent_type: type,
        });

        const result = await service.sign(tenantId, 'p1', 'a'.repeat(200), type);
        expect(result.consent_type).toBe(type);
      }
    });

    it('should default consent type to GENERAL when not provided', async () => {
      await service.sign(tenantId, 'p1', 'a'.repeat(200), undefined as any);

      expect(mockPrisma.client.consentSignature.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ consent_type: 'GENERAL' }),
        }),
      );
    });

    it('should handle appointment_id as undefined when not provided', async () => {
      await service.sign(tenantId, 'p1', 'a'.repeat(200), 'GENERAL', undefined, undefined);

      expect(mockPrisma.client.consentSignature.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            appointment_id: null,
            ip_address: null,
          }),
        }),
      );
    });

    it('should uppercase consent type', async () => {
      await service.sign(tenantId, 'p1', 'a'.repeat(200), 'general');

      expect(mockPrisma.client.consentSignature.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ consent_type: 'GENERAL' }),
        }),
      );
    });
  });

  describe('findByPatient', () => {
    it('should return all consent signatures for a patient', async () => {
      const mockSignatures = [
        { ...mockSignature, id: 'cs-1', consent_type: 'GENERAL' },
        { ...mockSignature, id: 'cs-2', consent_type: 'PROCEDURE' },
      ];
      mockPrisma.client.consentSignature.findMany.mockResolvedValue(mockSignatures);

      const result = await service.findByPatient(tenantId, 'p1');

      expect(mockPrisma.client.consentSignature.findMany).toHaveBeenCalledWith({
        where: {
          patient_id: 'p1',
          tenant_id: tenantId,
        },
        orderBy: { signed_at: 'desc' },
        select: {
          id: true,
          patient_id: true,
          appointment_id: true,
          consent_type: true,
          signed_at: true,
          ip_address: true,
          created_at: true,
        },
      });
      expect(result).toHaveLength(2);
    });

    it('should throw NotFoundException if patient not found', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue(null);

      await expect(service.findByPatient(tenantId, 'nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should return empty array when patient has no signatures', async () => {
      mockPrisma.client.consentSignature.findMany.mockResolvedValue([]);

      const result = await service.findByPatient(tenantId, 'p1');

      expect(result).toEqual([]);
    });
  });
});
