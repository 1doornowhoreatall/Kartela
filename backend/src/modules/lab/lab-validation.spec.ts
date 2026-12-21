import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { LabService } from './lab.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationService } from '../notification/notification.service.js';
import { EmailService } from '../email/email.service.js';
import { AuditService } from '../audit/audit.service.js';

/**
 * SEC audit finding: lab results were PATCH-able directly with no validation
 * step. These tests cover the validate/reopen workflow. The lock is AUTHORITATIVE
 * on LabResult.validated_at (migration 20261221500000); VALIDATE_LAB_RESULT /
 * REOPEN_LAB_RESULT audit entries preserve the who/when/why compliance trail.
 */
describe('LabService validation workflow', () => {
  let service: LabService;
  let mockPrisma: any;
  let auditLog: jest.Mock;

  const tenantId = 'tenant-uuid-1';
  const otherTenantId = 'tenant-uuid-2';
  const orderId = 'order-uuid-1';
  const resultId = 'result-uuid-1';
  const validatorId = 'user-uuid-validator';

  const mockOrder = {
    id: orderId,
    tenant_id: tenantId,
    patient_id: 'patient-uuid-1',
    ordered_by_id: 'doctor-uuid-1',
    status: 'PROCESSING',
    results: [],
    patient: { id: 'patient-uuid-1', full_name: 'John Doe' },
    ordered_by: { id: 'doctor-uuid-1', first_name: 'Dr. Jane', last_name: 'Smith' },
  };

  const mockResult = {
    id: resultId,
    tenant_id: tenantId,
    lab_order_id: orderId,
    test_name: 'CBC',
    value: '12.5',
    unit: 'g/dL',
    reference_range: '12.0-16.0',
    vleresim: 'Normal',
    pdf_url: null,
    validated_at: null,
    validated_by: null,
  };

  const validatedResult = { ...mockResult, validated_at: new Date(), validated_by: validatorId };

  beforeEach(async () => {
    auditLog = jest.fn().mockResolvedValue([]);
    mockPrisma = {
      client: {
        labOrder: {
          findFirst: jest.fn(),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        labResult: {
          findFirst: jest.fn(),
          findFirstOrThrow: jest.fn(),
          count: jest.fn().mockResolvedValue(0),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          update: jest.fn().mockResolvedValue(validatedResult),
        },
        auditLog: {
          findMany: auditLog,
        },
        $transaction: jest.fn(async (ops: any) => (Array.isArray(ops) ? Promise.all(ops) : ops(mockPrisma.client))),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LabService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: NotificationService, useValue: { create: jest.fn().mockResolvedValue(undefined) } },
        { provide: EmailService, useValue: { sendLabResultEmail: jest.fn().mockResolvedValue(undefined) } },
        { provide: AuditService, useValue: { log: jest.fn().mockResolvedValue(undefined) } },
      ],
    }).compile();

    service = module.get<LabService>(LabService);
  });

  describe('validateResult', () => {
    it('marks a result validated and stamps validator info in the audit entry', async () => {
      mockPrisma.client.labResult.findFirst.mockResolvedValue(mockResult);
      auditLog.mockResolvedValue([]); // not validated yet
      const audit = module_get_audit();

      const result = await service.validateResult(tenantId, resultId, validatorId);

      expect(audit.log).toHaveBeenCalledTimes(1);
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId,
          userId: validatorId,
          action: 'VALIDATE_LAB_RESULT',
          targetTable: 'lab_results',
          targetId: resultId,
        }),
      );
      const entry = audit.log.mock.calls[0][0];
      expect(entry.newValue).toMatchObject({
        validated: true,
        validated_by: validatorId,
      });
      expect(typeof entry.newValue.validated_at).toBe('string');
      expect(result.validation_status).toBe('VALIDATED');
      expect(result.validated_by).toBe(validatorId);
    });

    it('rejects validating an already validated result with 409', async () => {
      mockPrisma.client.labResult.findFirst.mockResolvedValue(validatedResult);
      const audit = module_get_audit();

      await expect(service.validateResult(tenantId, resultId, validatorId)).rejects.toThrow(ConflictException);
      expect(audit.log).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the result does not exist', async () => {
      mockPrisma.client.labResult.findFirst.mockResolvedValue(null);
      const audit = module_get_audit();

      await expect(service.validateResult(tenantId, 'missing-result', validatorId)).rejects.toThrow(NotFoundException);
      expect(audit.log).not.toHaveBeenCalled();
    });
  });

  describe('updateResult after validation', () => {
    it('rejects edits to a validated result with 409 Conflict', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(mockOrder);
      mockPrisma.client.labResult.findFirst.mockResolvedValue(validatedResult);

      const dto = { test_name: 'CBC', value: '99.9' };

      await expect(service.updateResult(tenantId, orderId, resultId, dto as any)).rejects.toThrow(ConflictException);
      expect(mockPrisma.client.labResult.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.client.labOrder.updateMany).not.toHaveBeenCalled();
    });

    it('still allows edits while the result is not validated', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(mockOrder);
      mockPrisma.client.labResult.findFirst.mockResolvedValue(mockResult);
      mockPrisma.client.labResult.findFirstOrThrow.mockResolvedValue(mockResult);

      const dto = { test_name: 'CBC', value: '13.0' };

      const result = await service.updateResult(tenantId, orderId, resultId, dto as any);

      expect(result).toEqual(mockResult);
      expect(mockPrisma.client.labResult.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: resultId, lab_order_id: orderId, tenant_id: tenantId },
        }),
      );
    });

    it('allows edits again after the result has been reopened', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(mockOrder);
      // After a reopen, validated_at is cleared => editable again.
      mockPrisma.client.labResult.findFirst.mockResolvedValue(mockResult);
      mockPrisma.client.labResult.findFirstOrThrow.mockResolvedValue(mockResult);

      const dto = { test_name: 'CBC', value: '13.0' };

      await expect(service.updateResult(tenantId, orderId, resultId, dto as any)).resolves.toBeDefined();
      expect(mockPrisma.client.labResult.updateMany).toHaveBeenCalled();
    });
  });

  describe('reopenResult', () => {
    it('returns a validated result to editable state and re-audits with old/new values', async () => {
      mockPrisma.client.labResult.findFirst.mockResolvedValue(validatedResult);
      const audit = module_get_audit();

      const result = await service.reopenResult(tenantId, resultId, validatorId, 'Wrong value entered');

      expect(audit.log).toHaveBeenCalledTimes(1);
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId,
          userId: validatorId,
          action: 'REOPEN_LAB_RESULT',
          targetTable: 'lab_results',
          targetId: resultId,
        }),
      );
      const entry = audit.log.mock.calls[0][0];
      expect(entry.oldValue).toMatchObject({ validated: true });
      expect(entry.newValue).toMatchObject({
        validated: false,
        reopened_by: validatorId,
        reason: 'Wrong value entered',
      });
      expect(typeof entry.newValue.reopened_at).toBe('string');
      expect(result.validation_status).toBe('EDITABLE');
    });

    it('requires a reason', async () => {
      const audit = module_get_audit();

      await expect(service.reopenResult(tenantId, resultId, validatorId, '')).rejects.toThrow(BadRequestException);
      await expect(service.reopenResult(tenantId, resultId, validatorId, '   ')).rejects.toThrow(BadRequestException);
      expect(audit.log).not.toHaveBeenCalled();
    });

    it('rejects reopening a result that is not validated', async () => {
      mockPrisma.client.labResult.findFirst.mockResolvedValue(mockResult);
      const audit = module_get_audit();

      await expect(service.reopenResult(tenantId, resultId, validatorId, 'oops')).rejects.toThrow(BadRequestException);
      expect(audit.log).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the result does not exist', async () => {
      mockPrisma.client.labResult.findFirst.mockResolvedValue(null);

      await expect(service.reopenResult(tenantId, 'missing-result', validatorId, 'oops')).rejects.toThrow(NotFoundException);
    });
  });

  describe('tenant scoping', () => {
    it('never reads or writes outside the caller tenant', async () => {
      mockPrisma.client.labResult.findFirst.mockResolvedValue(null);
      auditLog.mockResolvedValue([]);

      await expect(service.validateResult(otherTenantId, resultId, validatorId)).rejects.toThrow(NotFoundException);

      // Result lookup is tenant-scoped, so a result from another tenant is
      // invisible (404) and nothing is audited for it.
      expect(mockPrisma.client.labResult.findFirst).toHaveBeenCalledWith({
        where: { id: resultId, tenant_id: otherTenantId },
      });
      expect((service as any).audit.log).not.toHaveBeenCalled();
    });

    it('updateResult lock check is tenant-scoped', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(mockOrder);
      mockPrisma.client.labResult.findFirst.mockResolvedValue(mockResult);
      mockPrisma.client.labResult.findFirstOrThrow.mockResolvedValue(mockResult);

      await service.updateResult(tenantId, orderId, resultId, { test_name: 'CBC', value: '13.0' } as any);

      // The result lookup (which drives the validated_at lock check) is tenant-scoped.
      expect(mockPrisma.client.labResult.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: resultId, tenant_id: tenantId }),
        }),
      );
    });
  });

  // Helper: fetch the mocked AuditService instance from the compiled module.
  function module_get_audit(): { log: jest.Mock } {
    const provider = (service as any).audit;
    return provider as { log: jest.Mock };
  }
});
