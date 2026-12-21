import { Test, TestingModule } from '@nestjs/testing';
import { ConsentController } from './consent.controller.js';
import { ConsentService } from './consent.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { BadRequestException } from '@nestjs/common';

const mockPrisma = { client: {} };

describe('ConsentController', () => {
  let controller: ConsentController;
  let consentService: Record<string, jest.Mock>;

  beforeEach(async () => {
    consentService = {
      sign: jest.fn(),
      findByPatient: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConsentController],
      providers: [
        { provide: ConsentService, useValue: consentService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideInterceptor(TenantInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .overrideInterceptor(AuditInterceptor)
      .useValue({ intercept: (_ctx: any, next: any) => next.handle() })
      .compile();

    controller = module.get<ConsentController>(ConsentController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('POST /consent/sign', () => {
    it('should sign a consent form', async () => {
      const body = {
        patient_id: 'p1',
        signature_data: 'a'.repeat(200),
        consent_type: 'GENERAL',
        appointment_id: 'a1',
      };
      const mockResult = { id: 'cs-1', ...body, signed_at: new Date() };
      consentService.sign.mockResolvedValue(mockResult);

      const result = await controller.sign('tenant-1', 'user-1', body as any);

      expect(consentService.sign).toHaveBeenCalledWith(
        'tenant-1',
        'p1',
        'a'.repeat(200),
        'GENERAL',
        'a1',
        null,
      );
      expect(result.id).toBe('cs-1');
    });

    it('should throw BadRequestException if patient_id is missing', async () => {
      const body = { signature_data: 'a'.repeat(200) };

      await expect(
        controller.sign('tenant-1', 'user-1', body as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if signature_data is missing', async () => {
      const body = { patient_id: 'p1' };

      await expect(
        controller.sign('tenant-1', 'user-1', body as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('should default consent_type to GENERAL when not provided', async () => {
      const body = {
        patient_id: 'p1',
        signature_data: 'a'.repeat(200),
      };
      consentService.sign.mockResolvedValue({ id: 'cs-1' });

      await controller.sign('tenant-1', 'user-1', body as any);

      expect(consentService.sign).toHaveBeenCalledWith(
        'tenant-1',
        'p1',
        'a'.repeat(200),
        'GENERAL',
        undefined,
        null,
      );
    });

    it('should pass appointment_id when provided', async () => {
      const body = {
        patient_id: 'p1',
        signature_data: 'a'.repeat(200),
        consent_type: 'PROCEDURE',
        appointment_id: 'a1',
      };
      consentService.sign.mockResolvedValue({ id: 'cs-1' });

      await controller.sign('tenant-1', 'user-1', body as any);

      expect(consentService.sign).toHaveBeenCalledWith(
        'tenant-1',
        'p1',
        'a'.repeat(200),
        'PROCEDURE',
        'a1',
        null,
      );
    });
  });

  describe('GET /consent/patient/:patientId', () => {
    it('should return consent signatures for a patient', async () => {
      const mockSignatures = [
        { id: 'cs-1', consent_type: 'GENERAL', signed_at: new Date() },
        { id: 'cs-2', consent_type: 'PROCEDURE', signed_at: new Date() },
      ];
      consentService.findByPatient.mockResolvedValue(mockSignatures);

      const result = await controller.findByPatient('tenant-1', { role: 'DOCTOR' }, 'p1');

      expect(consentService.findByPatient).toHaveBeenCalledWith('tenant-1', 'p1', { role: 'DOCTOR' });
      expect(result).toHaveLength(2);
    });

    it('should return empty array when no signatures exist', async () => {
      consentService.findByPatient.mockResolvedValue([]);

      const result = await controller.findByPatient('tenant-1', { role: 'DOCTOR' }, 'p1');

      expect(result).toEqual([]);
    });
  });
});
