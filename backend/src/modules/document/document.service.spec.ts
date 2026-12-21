import { Test, TestingModule } from '@nestjs/testing';
import { DocumentService } from './document.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import * as fs from 'node:fs';

jest.mock('node:fs');

describe('DocumentService', () => {
  let service: DocumentService;
  let mockPrismaClient: any;
  let mockPrisma: any;

  const mockDocument = {
    id: 'doc-uuid-1',
    tenant_id: 'tenant-uuid-1',
    patient_id: 'patient-uuid-1',
    file_name: 'report.pdf',
    file_url: 'tenant-uuid-1/patient-uuid-1/report.pdf',
    file_type: 'application/pdf',
    size_bytes: 1024,
    category: 'PATIENT_SCAN',
    created_by: 'user-uuid-1',
    created_at: new Date(),
  };

  const mockPatient = {
    id: 'patient-uuid-1',
    tenant_id: 'tenant-uuid-1',
    full_name: 'John Doe',
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    (fs.existsSync as jest.Mock).mockReturnValue(true);
    (fs.mkdirSync as jest.Mock).mockReturnValue(undefined);
    (fs.writeFileSync as jest.Mock).mockReturnValue(undefined);
    (fs.readFileSync as jest.Mock).mockReturnValue(Buffer.from('file-content'));
    (fs.unlinkSync as jest.Mock).mockReturnValue(undefined);

    mockPrismaClient = {
      patient: {
        findFirst: jest.fn().mockResolvedValue(mockPatient),
      },
      document: {
        create: jest.fn().mockResolvedValue(mockDocument),
        findFirst: jest.fn().mockResolvedValue(mockDocument),
        findMany: jest.fn().mockResolvedValue([mockDocument]),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        aggregate: jest.fn().mockResolvedValue({ _sum: { size_bytes: 0 } }),
      },
      tenant: {
        findUnique: jest.fn().mockResolvedValue({ subscription_plan: 'FREE' }),
      },
      plan: {
        findUnique: jest.fn().mockResolvedValue({ max_users: 10, max_patients: 50, max_storage_mb: 500 }),
      },
    };

    mockPrisma = {
      client: mockPrismaClient,
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<DocumentService>(DocumentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('uploadDocument', () => {
    it('should save file and create DB record', async () => {
      const file = {
        originalname: 'report.pdf',
        buffer: Buffer.from('test'),
        mimetype: 'application/pdf',
        size: 1024,
      };

      const result = await service.uploadDocument(
        'tenant-uuid-1',
        'patient-uuid-1',
        file,
        'PATIENT_SCAN',
        'user-uuid-1',
      );

      expect(fs.writeFileSync).toHaveBeenCalled();
      expect(mockPrismaClient.document.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 'tenant-uuid-1',
            patient_id: 'patient-uuid-1',
            file_name: 'report.pdf',
            category: 'PATIENT_SCAN',
            created_by: 'user-uuid-1',
          }),
        }),
      );
      expect(result.id).toBe('doc-uuid-1');
    });

    it('should throw NotFoundException if patient not found', async () => {
      mockPrismaClient.patient.findFirst.mockResolvedValue(null);

      const file = {
        originalname: 'report.pdf',
        buffer: Buffer.from('test'),
        mimetype: 'application/pdf',
        size: 1024,
      };

      await expect(
        service.uploadDocument('tenant-uuid-1', 'patient-uuid-1', file, 'PATIENT_SCAN', 'user-uuid-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should sum the tenant document sizes when checking the storage limit', async () => {
      mockPrismaClient.document.aggregate.mockResolvedValue({
        _sum: { size_bytes: 10 * 1024 * 1024 }, // 10MB already stored
      });

      const file = {
        originalname: 'report.pdf',
        buffer: Buffer.from('test'),
        mimetype: 'application/pdf',
        size: 1024,
      };

      await service.uploadDocument('tenant-uuid-1', 'patient-uuid-1', file, 'PATIENT_SCAN', 'user-uuid-1');

      expect(mockPrismaClient.document.aggregate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-uuid-1' },
          _sum: { size_bytes: true },
        }),
      );
    });

    it('should reject an upload that would exceed the plan storage limit', async () => {
      mockPrismaClient.document.aggregate.mockResolvedValue({
        _sum: { size_bytes: 499 * 1024 * 1024 }, // 499MB used, limit is 500MB
      });

      const file = {
        originalname: 'big.pdf',
        buffer: Buffer.from('test'),
        mimetype: 'application/pdf',
        size: 2 * 1024 * 1024, // 2MB would push the tenant to 501MB
      };

      await expect(
        service.uploadDocument('tenant-uuid-1', 'patient-uuid-1', file, 'PATIENT_SCAN', 'user-uuid-1'),
      ).rejects.toThrow(ForbiddenException);

      expect(fs.writeFileSync).not.toHaveBeenCalled();
      expect(mockPrismaClient.document.create).not.toHaveBeenCalled();
    });

    it('should reject an upload when the tenant is already at the storage limit', async () => {
      mockPrismaClient.document.aggregate.mockResolvedValue({
        _sum: { size_bytes: 500 * 1024 * 1024 }, // exactly at the 500MB limit
      });

      const file = {
        originalname: 'report.pdf',
        buffer: Buffer.from('test'),
        mimetype: 'application/pdf',
        size: 1024,
      };

      await expect(
        service.uploadDocument('tenant-uuid-1', 'patient-uuid-1', file, 'PATIENT_SCAN', 'user-uuid-1'),
      ).rejects.toThrow(ForbiddenException);

      expect(fs.writeFileSync).not.toHaveBeenCalled();
      expect(mockPrismaClient.document.create).not.toHaveBeenCalled();
    });

    it('should allow an upload that exactly fills the plan storage limit', async () => {
      mockPrismaClient.document.aggregate.mockResolvedValue({
        _sum: { size_bytes: 499 * 1024 * 1024 }, // 499MB used, limit is 500MB
      });

      const file = {
        originalname: 'fill.pdf',
        buffer: Buffer.from('test'),
        mimetype: 'application/pdf',
        size: 1 * 1024 * 1024, // 1MB brings the tenant to exactly 500MB
      };

      const result = await service.uploadDocument('tenant-uuid-1', 'patient-uuid-1', file, 'PATIENT_SCAN', 'user-uuid-1');

      expect(result.id).toBe('doc-uuid-1');
      expect(fs.writeFileSync).toHaveBeenCalled();
    });
  });

  describe('findPatientDocuments', () => {
    it('should return documents for patient', async () => {
      const result = await service.findPatientDocuments('tenant-uuid-1', 'patient-uuid-1');

      expect(mockPrismaClient.patient.findFirst).toHaveBeenCalledWith({
        where: { id: 'patient-uuid-1', tenant_id: 'tenant-uuid-1' },
      });
      expect(mockPrismaClient.document.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { patient_id: 'patient-uuid-1', tenant_id: 'tenant-uuid-1' },
        }),
      );
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(1);
    });

    it('should throw NotFoundException if patient not found', async () => {
      mockPrismaClient.patient.findFirst.mockResolvedValue(null);

      await expect(
        service.findPatientDocuments('tenant-uuid-1', 'patient-uuid-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findDocument', () => {
    it('should return document', async () => {
      const result = await service.findDocument('tenant-uuid-1', 'doc-uuid-1');

      expect(mockPrismaClient.document.findFirst).toHaveBeenCalledWith({
        where: { id: 'doc-uuid-1', tenant_id: 'tenant-uuid-1' },
      });
      expect(result.id).toBe('doc-uuid-1');
    });

    it('should throw NotFoundException if document not found', async () => {
      mockPrismaClient.document.findFirst.mockResolvedValue(null);

      await expect(
        service.findDocument('tenant-uuid-1', 'doc-uuid-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('downloadDocument', () => {
    it('should return file buffer', async () => {
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readFileSync as jest.Mock).mockReturnValue(Buffer.from('file-content'));

      const result = await service.downloadDocument('tenant-uuid-1', 'doc-uuid-1');

      expect(result.buffer).toBeInstanceOf(Buffer);
      expect(result.fileName).toBe('report.pdf');
      expect(result.mimeType).toBe('application/pdf');
      expect(fs.readFileSync).toHaveBeenCalled();
    });

    it('should throw NotFoundException if file not on disk', async () => {
      (fs.existsSync as jest.Mock).mockReturnValue(false);

      await expect(
        service.downloadDocument('tenant-uuid-1', 'doc-uuid-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteDocument', () => {
    it('should delete file and DB record', async () => {
      (fs.existsSync as jest.Mock).mockReturnValue(true);

      const result = await service.deleteDocument('tenant-uuid-1', 'doc-uuid-1');

      expect(fs.unlinkSync).toHaveBeenCalled();
      expect(mockPrismaClient.document.deleteMany).toHaveBeenCalledWith({
        where: { id: 'doc-uuid-1', tenant_id: 'tenant-uuid-1' },
      });
      expect(result.success).toBe(true);
    });

    it('should not delete file or DB record if document is outside tenant scope', async () => {
      mockPrismaClient.document.findFirst.mockResolvedValue(null);

      await expect(service.deleteDocument('tenant-uuid-1', 'doc-uuid-1')).rejects.toThrow(NotFoundException);
      expect(fs.unlinkSync).not.toHaveBeenCalled();
      expect(mockPrismaClient.document.deleteMany).not.toHaveBeenCalled();
    });
  });
});
