import { Test, TestingModule } from '@nestjs/testing';
import { LabService } from './lab.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { CreateLabOrderDto } from './dto/create-lab-order.dto.js';
import { CreateLabResultDto } from './dto/create-lab-result.dto.js';
import { NotificationService } from '../notification/notification.service.js';
import { EmailService } from '../email/email.service.js';
import { AuditService } from '../audit/audit.service.js';

describe('LabService', () => {
  let service: LabService;
  let mockPrisma: any;

  const tenantId = 'tenant-uuid-1';
  const doctorId = 'doctor-uuid-1';
  const patientId = 'patient-uuid-1';
  const orderId = 'order-uuid-1';
  const resultId = 'result-uuid-1';

  const mockOrder = {
    id: orderId,
    tenant_id: tenantId,
    patient_id: patientId,
    appointment_id: null,
    ordered_by_id: doctorId,
    status: 'ORDERED',
    notes: null,
    created_at: new Date(),
    results: [
      { id: resultId, lab_order_id: orderId, test_name: 'CBC', value: 'PENDING', vleresim: "Normal" },
    ],
    patient: { id: patientId, full_name: 'John Doe' },
    ordered_by: { id: doctorId, first_name: 'Dr. Jane', last_name: 'Smith' },
  };

  const mockResult = {
    id: resultId,
    tenant_id: tenantId,
    lab_order_id: orderId,
    test_name: 'CBC',
    value: '12.5',
    unit: 'g/dL',
    reference_range: '12.0-16.0',
    vleresim: "Normal",
    pdf_url: null,
  };

  beforeEach(async () => {
    mockPrisma = {
      client: {
        labOrder: {
          create: jest.fn(),
          findFirst: jest.fn(),
          findMany: jest.fn(),
          count: jest.fn(),
          update: jest.fn(),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          delete: jest.fn(),
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        labResult: {
          create: jest.fn(),
          findFirst: jest.fn(),
          findFirstOrThrow: jest.fn(),
          count: jest.fn(),
          update: jest.fn(),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          deleteMany: jest.fn(),
        },
        auditLog: {
          // No validation audit entries by default => results are editable.
          findMany: jest.fn().mockResolvedValue([]),
        },
        patient: {
          findFirst: jest.fn(),
          findUnique: jest.fn().mockResolvedValue({ full_name: 'John Doe' }),
        },
        appointment: {
          findFirst: jest.fn(),
        },
        user: {
          findUnique: jest.fn().mockResolvedValue({ email: 'dr.jane@clinic.al', first_name: 'Dr. Jane', last_name: 'Smith' }),
        },
        tenant: {
          findUnique: jest.fn().mockResolvedValue({ name: 'Klinika Test' }),
        },
        // Transactions receive an array of already-built query promises; run them.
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

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createOrder', () => {
    it('should create order with results', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      mockPrisma.client.labOrder.create.mockResolvedValue(mockOrder);

      const dto: CreateLabOrderDto = {
        patient_id: patientId,
        tests: [{ test_name: 'CBC' }, { test_name: 'Lipid Panel' }],
      };

      const result = await service.createOrder(tenantId, doctorId, dto);

      expect(result).toEqual(mockOrder);
      expect(mockPrisma.client.labOrder.create).toHaveBeenCalled();
    });

    it('should throw NotFoundException if patient not found', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue(null);

      const dto: CreateLabOrderDto = {
        patient_id: patientId,
        tests: [{ test_name: 'CBC' }],
      };

      await expect(service.createOrder(tenantId, doctorId, dto)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAllOrders', () => {
    it('should return paginated orders', async () => {
      mockPrisma.client.labOrder.findMany.mockResolvedValue([mockOrder]);
      mockPrisma.client.labOrder.count.mockResolvedValue(1);

      const result = await service.findAllOrders(tenantId);

      expect(result.data).toEqual([mockOrder]);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.totalPages).toBe(1);
    });

    it('should filter by patientId', async () => {
      mockPrisma.client.labOrder.findMany.mockResolvedValue([]);
      mockPrisma.client.labOrder.count.mockResolvedValue(0);

      await service.findAllOrders(tenantId, patientId);

      const whereArg = mockPrisma.client.labOrder.findMany.mock.calls[0][0].where;
      expect(whereArg.tenant_id).toBe(tenantId);
      expect(whereArg.patient_id).toBe(patientId);
    });
  });

  describe('findOrder', () => {
    it('should return order with results', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(mockOrder);

      const result = await service.findOrder(tenantId, orderId);

      expect(result).toEqual(mockOrder);
    });

    it('should throw NotFoundException for invalid id', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(null);

      await expect(service.findOrder(tenantId, 'nonexistent-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('createResult', () => {
    it('should create result', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(mockOrder);
      mockPrisma.client.labResult.create.mockResolvedValue(mockResult);

      const dto: CreateLabResultDto = {
        test_name: 'CBC',
        value: '12.5',
        unit: 'g/dL',
        reference_range: '12.0-16.0',
        vleresim: "Normal",
      };

      const result = await service.createResult(tenantId, orderId, dto);

      expect(result).toEqual(mockResult);
      expect(mockPrisma.client.labResult.create).toHaveBeenCalled();
    });

    it('should auto-transition order from ORDERED to PROCESSING', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(mockOrder);
      mockPrisma.client.labResult.create.mockResolvedValue(mockResult);

      const dto: CreateLabResultDto = {
        test_name: 'CBC',
        value: '12.5',
      };

      await service.createResult(tenantId, orderId, dto);

      // Auto-transition writes via updateMany with the tenant predicate.
      expect(mockPrisma.client.labOrder.updateMany).toHaveBeenCalledWith({
        where: { id: orderId, tenant_id: tenantId },
        data: { status: 'PROCESSING' },
      });
    });

    it('should not transition if value is PENDING', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(mockOrder);
      mockPrisma.client.labResult.create.mockResolvedValue({ ...mockResult, value: 'PENDING' });

      const dto: CreateLabResultDto = {
        test_name: 'CBC',
        value: 'PENDING',
      };

      await service.createResult(tenantId, orderId, dto);

      expect(mockPrisma.client.labOrder.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('updateResult', () => {
    it('should update result', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(mockOrder);
      mockPrisma.client.labResult.findFirst.mockResolvedValue(mockResult);
      mockPrisma.client.labResult.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.client.labResult.findFirstOrThrow.mockResolvedValue(mockResult);
      mockPrisma.client.labResult.count.mockResolvedValue(0);
      mockPrisma.client.labOrder.updateMany.mockResolvedValue({ count: 1 });

      const dto: CreateLabResultDto = {
        test_name: 'CBC',
        value: '13.0',
        unit: 'g/dL',
      };

      const result = await service.updateResult(tenantId, orderId, resultId, dto);

      expect(result).toEqual(mockResult);
      expect(mockPrisma.client.labResult.updateMany).toHaveBeenCalledWith({
        where: { id: resultId, lab_order_id: orderId, tenant_id: tenantId },
        data: expect.objectContaining({ value: '13.0', unit: 'g/dL' }),
      });
    });

    it('should mark order COMPLETED when all results entered', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(mockOrder);
      mockPrisma.client.labResult.findFirst.mockResolvedValue(mockResult);
      mockPrisma.client.labResult.findFirstOrThrow.mockResolvedValue(mockResult);
      mockPrisma.client.labResult.count.mockResolvedValue(0);
      mockPrisma.client.labOrder.updateMany.mockResolvedValue({ count: 1 });

      const dto: CreateLabResultDto = {
        test_name: 'CBC',
        value: '13.0',
      };

      await service.updateResult(tenantId, orderId, resultId, dto);

      const lastUpdateCall = mockPrisma.client.labOrder.updateMany.mock.calls[mockPrisma.client.labOrder.updateMany.mock.calls.length - 1];
      expect(lastUpdateCall[0].where).toEqual({ id: orderId, tenant_id: tenantId });
      expect(lastUpdateCall[0].data.status).toBe('COMPLETED');
    });

    it('should set PROCESSING when there are still pending results', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue({
        ...mockOrder,
        results: [
          { id: resultId, value: 'PENDING' },
          { id: 'result-2', value: 'PENDING' },
        ],
      });
      mockPrisma.client.labResult.findFirst.mockResolvedValue(mockResult);
      mockPrisma.client.labResult.findFirstOrThrow.mockResolvedValue(mockResult);
      mockPrisma.client.labResult.count.mockResolvedValue(1);
      mockPrisma.client.labOrder.updateMany.mockResolvedValue({ count: 1 });

      const dto: CreateLabResultDto = {
        test_name: 'CBC',
        value: '13.0',
      };

      await service.updateResult(tenantId, orderId, resultId, dto);

      const lastUpdateCall = mockPrisma.client.labOrder.updateMany.mock.calls[mockPrisma.client.labOrder.updateMany.mock.calls.length - 1];
      expect(lastUpdateCall[0].data.status).toBe('PROCESSING');
    });

    it('should throw NotFoundException for invalid result id', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(mockOrder);
      mockPrisma.client.labResult.findFirst.mockResolvedValue(null);

      const dto: CreateLabResultDto = {
        test_name: 'CBC',
        value: '13.0',
      };

      await expect(service.updateResult(tenantId, orderId, 'nonexistent-result', dto)).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteOrder', () => {
    it('should delete order and results', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(mockOrder);
      mockPrisma.client.labResult.deleteMany.mockResolvedValue({ count: 1 });
      mockPrisma.client.labOrder.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.deleteOrder(tenantId, orderId);

      // Order + results are removed inside one tenant-scoped transaction.
      expect(mockPrisma.client.$transaction).toHaveBeenCalled();
      expect(mockPrisma.client.labResult.deleteMany).toHaveBeenCalledWith({
        where: { lab_order_id: orderId, tenant_id: tenantId },
      });
      expect(mockPrisma.client.labOrder.deleteMany).toHaveBeenCalledWith({
        where: { id: orderId, tenant_id: tenantId },
      });
      expect(result).toEqual({ success: true });
    });

    it('should throw NotFoundException for invalid id', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue(null);

      await expect(service.deleteOrder(tenantId, 'nonexistent-id')).rejects.toThrow(NotFoundException);
    });

    it('rejects order deletion when any result is validated (validation lock)', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue({
        ...mockOrder,
        results: [
          { id: resultId, test_name: 'CBC', value: '12.5', validated_at: new Date(), validated_by: 'user-uuid-validator' },
          { id: 'result-uuid-2', test_name: 'Lipid Panel', value: 'PENDING', validated_at: null },
        ],
      });

      await expect(service.deleteOrder(tenantId, orderId)).rejects.toThrow(ConflictException);
      // Nothing is destroyed: no transaction is started.
      expect(mockPrisma.client.$transaction).not.toHaveBeenCalled();
      expect(mockPrisma.client.labResult.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.client.labOrder.deleteMany).not.toHaveBeenCalled();
    });

    it('lists the validated results and guides to the reopen endpoint in the error', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue({
        ...mockOrder,
        results: [
          { id: resultId, test_name: 'CBC', value: '12.5', validated_at: new Date() },
        ],
      });

      await expect(service.deleteOrder(tenantId, orderId)).rejects.toThrow(
        new RegExp(`${resultId} \\(CBC\\)`),
      );
      await expect(service.deleteOrder(tenantId, orderId)).rejects.toThrow(/\/labs\/results\/:id\/reopen/);
    });

    it('keeps orders without validated results deletable', async () => {
      mockPrisma.client.labOrder.findFirst.mockResolvedValue({
        ...mockOrder,
        results: [
          { id: resultId, test_name: 'CBC', value: '12.5', validated_at: null },
          { id: 'result-uuid-2', test_name: 'Lipid Panel', value: 'PENDING', validated_at: null },
        ],
      });

      const result = await service.deleteOrder(tenantId, orderId);

      expect(result).toEqual({ success: true });
      expect(mockPrisma.client.$transaction).toHaveBeenCalled();
      expect(mockPrisma.client.labResult.deleteMany).toHaveBeenCalledWith({
        where: { lab_order_id: orderId, tenant_id: tenantId },
      });
    });
  });
});
