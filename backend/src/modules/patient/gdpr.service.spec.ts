import { Test, TestingModule } from '@nestjs/testing';
import { GdprService } from './gdpr.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

describe('GdprService', () => {
  let service: GdprService;
  let mockPrismaClient: any;

  beforeEach(async () => {
    mockPrismaClient = {
      patient: {
        findFirst: jest.fn(),
        deleteMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GdprService,
        { provide: PrismaService, useValue: { client: mockPrismaClient } },
      ],
    }).compile();

    service = module.get<GdprService>(GdprService);
  });

  it('returns null when deleting a patient outside the tenant scope', async () => {
    mockPrismaClient.patient.findFirst.mockResolvedValue(null);

    await expect(service.deletePatientData('tenant-1', 'patient-1')).resolves.toBeNull();
    expect(mockPrismaClient.patient.deleteMany).not.toHaveBeenCalled();
  });

  it('keeps tenant scope on the destructive patient delete', async () => {
    mockPrismaClient.patient.findFirst.mockResolvedValue({ id: 'patient-1', tenant_id: 'tenant-1' });
    mockPrismaClient.patient.deleteMany.mockResolvedValue({ count: 1 });

    await service.deletePatientData('tenant-1', 'patient-1');

    expect(mockPrismaClient.patient.deleteMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        id: 'patient-1',
      },
    });
  });

  it('returns null if the tenant-scoped delete misses after the pre-check', async () => {
    mockPrismaClient.patient.findFirst.mockResolvedValue({ id: 'patient-1', tenant_id: 'tenant-1' });
    mockPrismaClient.patient.deleteMany.mockResolvedValue({ count: 0 });

    await expect(service.deletePatientData('tenant-1', 'patient-1')).resolves.toBeNull();
  });
});
