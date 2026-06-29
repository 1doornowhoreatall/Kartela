import { Test, TestingModule } from '@nestjs/testing';
import { IntakeService } from './intake.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotFoundException } from '@nestjs/common';

describe('IntakeService', () => {
  let service: IntakeService;
  let mockPrisma: any;

  const tenantId = 'tenant-1';

  const mockIntakeForm = {
    id: 'intake-1',
    tenant_id: tenantId,
    patient_id: 'p1',
    appointment_id: 'a1',
    form_data: { symptoms: ['headache'] },
    status: 'PENDING',
    created_by: 'user-1',
    created_at: new Date(),
    completed_at: null,
    reviewed_by: null,
  };

  beforeEach(async () => {
    mockPrisma = {
      client: {
        patientIntakeForm: {
          create: jest.fn().mockResolvedValue(mockIntakeForm),
          findUnique: jest.fn(),
          update: jest.fn(),
          findMany: jest.fn(),
          findFirst: jest.fn(),
        },
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IntakeService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<IntakeService>(IntakeService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create an intake form with PENDING status', async () => {
      const data = {
        patient_id: 'p1',
        appointment_id: 'a1',
        form_data: { symptoms: ['headache'] },
      };

      const result = await service.create(tenantId, data, 'user-1');

      expect(mockPrisma.client.patientIntakeForm.create).toHaveBeenCalledWith({
        data: {
          tenant_id: tenantId,
          patient_id: 'p1',
          appointment_id: 'a1',
          form_data: { symptoms: ['headache'] },
          status: 'PENDING',
          created_by: 'user-1',
        },
      });
      expect(result.status).toBe('PENDING');
    });

    it('should create intake form without appointment_id', async () => {
      const data = {
        patient_id: 'p1',
        form_data: { symptoms: ['cough'] },
      };

      await service.create(tenantId, data, 'user-1');

      expect(mockPrisma.client.patientIntakeForm.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          appointment_id: undefined,
        }),
      });
    });
  });

  describe('submit', () => {
    it('should update form data and set status to COMPLETED', async () => {
      mockPrisma.client.patientIntakeForm.findUnique.mockResolvedValue(mockIntakeForm);
      mockPrisma.client.patientIntakeForm.update.mockResolvedValue({
        ...mockIntakeForm,
        status: 'COMPLETED',
        completed_at: new Date(),
      });

      const formData = { symptoms: ['fever'], duration: '3 days' };
      const result = await service.submit(tenantId, 'intake-1', formData);

      expect(mockPrisma.client.patientIntakeForm.update).toHaveBeenCalledWith({
        where: { id: 'intake-1' },
        data: {
          form_data: formData,
          status: 'COMPLETED',
          completed_at: expect.any(Date),
        },
      });
      expect(result.status).toBe('COMPLETED');
    });

    it('should throw NotFoundException if form not found', async () => {
      mockPrisma.client.patientIntakeForm.findUnique.mockResolvedValue(null);

      await expect(service.submit(tenantId, 'nonexistent', {})).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException if form belongs to different tenant', async () => {
      mockPrisma.client.patientIntakeForm.findUnique.mockResolvedValue({
        ...mockIntakeForm,
        tenant_id: 'other-tenant',
      });

      await expect(service.submit(tenantId, 'intake-1', {})).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('review', () => {
    it('should set status to REVIEWED and record reviewer', async () => {
      mockPrisma.client.patientIntakeForm.update.mockResolvedValue({
        ...mockIntakeForm,
        status: 'REVIEWED',
        reviewed_by: 'doctor-1',
      });

      const result = await service.review(tenantId, 'intake-1', 'doctor-1');

      expect(mockPrisma.client.patientIntakeForm.update).toHaveBeenCalledWith({
        where: { id: 'intake-1' },
        data: {
          status: 'REVIEWED',
          reviewed_by: 'doctor-1',
        },
      });
      expect(result.status).toBe('REVIEWED');
    });
  });

  describe('findByPatient', () => {
    it('should return all intake forms for a patient ordered by created_at desc', async () => {
      const mockForms = [mockIntakeForm];
      mockPrisma.client.patientIntakeForm.findMany.mockResolvedValue(mockForms);

      const result = await service.findByPatient(tenantId, 'p1');

      expect(mockPrisma.client.patientIntakeForm.findMany).toHaveBeenCalledWith({
        where: { tenant_id: tenantId, patient_id: 'p1' },
        orderBy: { created_at: 'desc' },
      });
      expect(result).toHaveLength(1);
    });
  });

  describe('findByAppointment', () => {
    it('should return intake form for a specific appointment', async () => {
      mockPrisma.client.patientIntakeForm.findFirst.mockResolvedValue(mockIntakeForm);

      const result = await service.findByAppointment(tenantId, 'a1');

      expect(mockPrisma.client.patientIntakeForm.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: tenantId, appointment_id: 'a1' },
      });
      expect(result?.id).toBe('intake-1');
    });

    it('should return null if no form exists for appointment', async () => {
      mockPrisma.client.patientIntakeForm.findFirst.mockResolvedValue(null);

      const result = await service.findByAppointment(tenantId, 'a-no-form');

      expect(result).toBeNull();
    });
  });

  describe('findAll', () => {
    it('should return all forms for tenant with patient info', async () => {
      const mockForms = [
        { ...mockIntakeForm, patient: { id: 'p1', full_name: 'John Doe' } },
      ];
      mockPrisma.client.patientIntakeForm.findMany.mockResolvedValue(mockForms);

      const result = await service.findAll(tenantId);

      expect(mockPrisma.client.patientIntakeForm.findMany).toHaveBeenCalledWith({
        where: { tenant_id: tenantId },
        include: { patient: { select: { id: true, full_name: true } } },
        orderBy: { created_at: 'desc' },
        take: 50,
      });
      expect(result).toHaveLength(1);
    });

    it('should filter by status when provided', async () => {
      mockPrisma.client.patientIntakeForm.findMany.mockResolvedValue([]);

      await service.findAll(tenantId, 'COMPLETED');

      expect(mockPrisma.client.patientIntakeForm.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId, status: 'COMPLETED' },
        }),
      );
    });

    it('should not include status in filter when not provided', async () => {
      mockPrisma.client.patientIntakeForm.findMany.mockResolvedValue([]);

      await service.findAll(tenantId, undefined);

      const callArg = mockPrisma.client.patientIntakeForm.findMany.mock.calls[0][0];
      expect(callArg.where).toEqual({ tenant_id: tenantId });
    });
  });
});
