import { Test, TestingModule } from '@nestjs/testing';
import { TenantService } from './tenant.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotFoundException } from '@nestjs/common';

describe('TenantService', () => {
  let service: TenantService;
  let mockPrismaClient: any;

  const mockTenant = {
    id: 'tenant-uuid-1',
    name: 'Test Clinic',
    email: 'clinic@example.com',
    fiscal_code: 'F12345678A',
    phone: '+355691234567',
    address: 'Rruga e Durresit, Tirana',
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    mockPrismaClient = {
      tenant: {
        findUnique: jest.fn().mockResolvedValue(mockTenant),
        update: jest.fn().mockResolvedValue({ ...mockTenant, name: 'Updated Clinic' }),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TenantService,
        {
          provide: PrismaService,
          useValue: { client: mockPrismaClient },
        },
      ],
    }).compile();

    service = module.get<TenantService>(TenantService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOne', () => {
    it('should return tenant profile', async () => {
      const result = await service.findOne('tenant-uuid-1');

      expect(mockPrismaClient.tenant.findUnique).toHaveBeenCalledWith({
        where: { id: 'tenant-uuid-1' },
      });
      expect(result.id).toBe('tenant-uuid-1');
      expect(result.name).toBe('Test Clinic');
    });

    it('should throw NotFoundException if tenant not found', async () => {
      mockPrismaClient.tenant.findUnique.mockResolvedValue(null);

      await expect(service.findOne('nonexistent-uuid')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update tenant fields', async () => {
      const result = await service.update('tenant-uuid-1', {
        name: 'Updated Clinic',
      });

      expect(mockPrismaClient.tenant.findUnique).toHaveBeenCalledWith({
        where: { id: 'tenant-uuid-1' },
      });
      expect(mockPrismaClient.tenant.update).toHaveBeenCalledWith({
        where: { id: 'tenant-uuid-1' },
        data: { name: 'Updated Clinic' },
      });
      expect(result.name).toBe('Updated Clinic');
    });

    it('should throw NotFoundException if tenant not found', async () => {
      mockPrismaClient.tenant.findUnique.mockResolvedValue(null);

      await expect(
        service.update('nonexistent-uuid', { name: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
