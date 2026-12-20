import { Test, TestingModule } from '@nestjs/testing';
import { AppointmentService } from './appointment.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';
import { RescheduleAppointmentDto } from './dto/reschedule-appointment.dto.js';
import { AvailabilityService } from '../availability/availability.service.js';
import { NotificationService } from '../notification/notification.service.js';
import { EmailService } from '../email/email.service.js';

describe('AppointmentService', () => {
  let service: AppointmentService;
  let mockPrisma: any;

  const tenantId = 'tenant-uuid-1';
  const doctorId = 'doctor-uuid-1';
  const patientId = 'patient-uuid-1';
  const appointmentId = 'appt-uuid-1';

  const mockAppointment = {
    id: appointmentId,
    tenant_id: tenantId,
    patient_id: patientId,
    doctor_id: doctorId,
    scheduled_at: new Date('2026-07-01T10:00:00Z'),
    duration_minutes: 30,
    reason: 'Checkup',
    notes: null,
    status: 'SCHEDULED',
    created_by: 'user-uuid-1',
    patient: { full_name: 'John Doe' },
    doctor: { first_name: 'Dr. Jane', last_name: 'Smith' },
  };

  beforeEach(async () => {
    mockPrisma = {
      client: {
        appointment: {
          findFirst: jest.fn(),
          create: jest.fn(),
          findMany: jest.fn(),
          count: jest.fn(),
          update: jest.fn(),
          updateMany: jest.fn(),
          deleteMany: jest.fn(),
        },
        patient: {
          findFirst: jest.fn(),
          findUnique: jest.fn().mockResolvedValue({ email: 'john@example.com', full_name: 'John Doe' }),
        },
        tenant: {
          findUnique: jest.fn().mockResolvedValue({ name: 'Klinika Test' }),
        },
        user: {
          findFirst: jest.fn(),
          findUnique: jest.fn().mockResolvedValue({ email: 'dr.jane@clinic.al', first_name: 'Dr. Jane', last_name: 'Smith' }),
        },
        appointmentStatusHistory: {
          create: jest.fn(),
          findMany: jest.fn().mockResolvedValue([]),
        },
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppointmentService,
        { provide: PrismaService, useValue: mockPrisma },
        // create/reschedule now check the schedule+time-off grid before overlap.
        { provide: AvailabilityService, useValue: { isSlotAvailable: jest.fn().mockResolvedValue({ available: true }) } },
        { provide: NotificationService, useValue: { create: jest.fn().mockResolvedValue(undefined) } },
        { provide: EmailService, useValue: { sendAppointmentConfirmation: jest.fn().mockResolvedValue(undefined) } },
      ],
    }).compile();

    service = module.get<AppointmentService>(AppointmentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create appointment with valid patient and doctor', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      mockPrisma.client.user.findFirst.mockResolvedValue({ id: doctorId });
      mockPrisma.client.appointment.findMany.mockResolvedValue([]);
      mockPrisma.client.appointment.create.mockResolvedValue(mockAppointment);

      const dto: CreateAppointmentDto = {
        patient_id: patientId,
        doctor_id: doctorId,
        scheduled_at: '2026-07-01T10:00:00Z',
        duration_minutes: 30,
        reason: 'Checkup',
      };

      const result = await service.create(tenantId, dto, 'user-uuid-1');

      expect(result).toEqual(mockAppointment);
      expect(mockPrisma.client.appointment.create).toHaveBeenCalled();
    });

    it('should throw NotFoundException if patient not found', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue(null);

      const dto: CreateAppointmentDto = {
        patient_id: patientId,
        doctor_id: doctorId,
        scheduled_at: '2026-07-01T10:00:00Z',
      };

      await expect(service.create(tenantId, dto, 'user-uuid-1')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if doctor is not active', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      mockPrisma.client.user.findFirst.mockResolvedValue(null);

      const dto: CreateAppointmentDto = {
        patient_id: patientId,
        doctor_id: doctorId,
        scheduled_at: '2026-07-01T10:00:00Z',
      };

      await expect(service.create(tenantId, dto, 'user-uuid-1')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when slot overlaps an existing appointment for the same doctor', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      mockPrisma.client.user.findFirst.mockResolvedValue({ id: doctorId });
      mockPrisma.client.appointment.findMany.mockResolvedValue([
        { id: 'existing-appt', doctor_id: doctorId, scheduled_at: new Date('2026-07-01T10:00:00Z'), duration_minutes: 30 },
      ]);

      const dto: CreateAppointmentDto = {
        patient_id: patientId,
        doctor_id: doctorId,
        scheduled_at: '2026-07-01T10:00:00Z',
        duration_minutes: 30,
      };

      await expect(service.create(tenantId, dto, 'user-uuid-1')).rejects.toThrow(BadRequestException);
    });

    it('should allow creating appointment when no overlap exists', async () => {
      mockPrisma.client.patient.findFirst.mockResolvedValue({ id: patientId });
      mockPrisma.client.user.findFirst.mockResolvedValue({ id: doctorId });
      mockPrisma.client.appointment.findMany.mockResolvedValue([]);
      mockPrisma.client.appointment.create.mockResolvedValue(mockAppointment);

      const dto: CreateAppointmentDto = {
        patient_id: patientId,
        doctor_id: doctorId,
        scheduled_at: '2026-07-01T10:00:00Z',
        duration_minutes: 30,
        reason: 'Checkup',
      };

      const result = await service.create(tenantId, dto, 'user-uuid-1');
      expect(result).toEqual(mockAppointment);
    });
  });

  describe('findAll', () => {
    it('should return paginated appointments', async () => {
      const appointments = [mockAppointment];
      mockPrisma.client.appointment.findMany.mockResolvedValue(appointments);
      mockPrisma.client.appointment.count.mockResolvedValue(1);

      const result = await service.findAll(tenantId);

      expect(result.data).toEqual(appointments);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.totalPages).toBe(1);
    });

    it('should filter by date range and doctor', async () => {
      mockPrisma.client.appointment.findMany.mockResolvedValue([]);
      mockPrisma.client.appointment.count.mockResolvedValue(0);

      await service.findAll(tenantId, '2026-07-01', '2026-07-31', doctorId);

      const whereArg = mockPrisma.client.appointment.findMany.mock.calls[0][0].where;
      expect(whereArg.tenant_id).toBe(tenantId);
      expect(whereArg.scheduled_at.gte).toEqual(new Date('2026-07-01'));
      expect(whereArg.scheduled_at.lte).toEqual(new Date('2026-07-31'));
      expect(whereArg.doctor_id).toBe(doctorId);
    });
  });

  describe('findOne', () => {
    it('should return appointment with relations', async () => {
      mockPrisma.client.appointment.findFirst.mockResolvedValue(mockAppointment);

      const result = await service.findOne(tenantId, appointmentId);

      expect(result).toEqual(mockAppointment);
    });

    it('should throw NotFoundException for invalid id', async () => {
      mockPrisma.client.appointment.findFirst.mockResolvedValue(null);

      await expect(service.findOne(tenantId, 'nonexistent-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('updates appointment with tenant scope and returns the reloaded appointment', async () => {
      mockPrisma.client.appointment.findFirst
        .mockResolvedValueOnce(mockAppointment)
        .mockResolvedValueOnce({ ...mockAppointment, notes: 'Updated note' });
      mockPrisma.client.appointment.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.client.appointment.findMany.mockResolvedValue([]);

      const result = await service.update(tenantId, appointmentId, { notes: 'Updated note' }, 'user-uuid-1');

      expect(mockPrisma.client.appointment.updateMany).toHaveBeenCalledWith({
        where: { id: appointmentId, tenant_id: tenantId },
        data: expect.objectContaining({ notes: 'Updated note', updated_by: 'user-uuid-1' }),
      });
      expect(result).toEqual({ ...mockAppointment, notes: 'Updated note' });
    });

    it('blocks update when new scheduled_at overlaps another appointment for same doctor', async () => {
      mockPrisma.client.appointment.findFirst.mockResolvedValue(mockAppointment);
      mockPrisma.client.appointment.findMany.mockResolvedValue([
        { id: 'other-appt', doctor_id: doctorId, scheduled_at: new Date('2026-07-02T11:00:00Z'), duration_minutes: 30 },
      ]);

      await expect(
        service.update(tenantId, appointmentId, { scheduled_at: '2026-07-02T11:00:00Z' }, 'user-uuid-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('allows update when only notes change (no overlap check needed)', async () => {
      mockPrisma.client.appointment.findFirst
        .mockResolvedValueOnce(mockAppointment)
        .mockResolvedValueOnce({ ...mockAppointment, notes: 'Updated note' });
      mockPrisma.client.appointment.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.update(tenantId, appointmentId, { notes: 'Updated note' }, 'user-uuid-1');
      expect(result).toEqual({ ...mockAppointment, notes: 'Updated note' });
      expect(mockPrisma.client.appointment.findMany).not.toHaveBeenCalled();
    });
  });

  describe('reschedule', () => {
    it('moves an appointment to a new slot with tenant scope and audit metadata', async () => {
      mockPrisma.client.appointment.findFirst
        .mockResolvedValueOnce(mockAppointment)
        .mockResolvedValueOnce({ ...mockAppointment, scheduled_at: new Date('2026-07-02T11:00:00Z') });
      mockPrisma.client.appointment.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.client.appointment.findMany.mockResolvedValue([]);

      const dto: RescheduleAppointmentDto = {
        scheduled_at: '2026-07-02T11:00:00Z',
        duration_minutes: 45,
        reason: 'Patient requested a later slot',
      };

      const result = await service.reschedule(tenantId, appointmentId, dto, 'user-uuid-1');

      expect(mockPrisma.client.appointment.updateMany).toHaveBeenCalledWith({
        where: { id: appointmentId, tenant_id: tenantId },
        data: expect.objectContaining({
          scheduled_at: new Date('2026-07-02T11:00:00Z'),
          duration_minutes: 45,
          notes: 'Patient requested a later slot',
          updated_by: 'user-uuid-1',
        }),
      });
      expect(result).toEqual({ ...mockAppointment, scheduled_at: new Date('2026-07-02T11:00:00Z') });
    });

    it('validates a changed doctor belongs to the tenant before rescheduling', async () => {
      mockPrisma.client.appointment.findFirst.mockResolvedValue(mockAppointment);
      mockPrisma.client.user.findFirst.mockResolvedValue(null);

      const dto: RescheduleAppointmentDto = {
        scheduled_at: '2026-07-02T11:00:00Z',
        doctor_id: 'other-doctor-uuid',
      };

      await expect(service.reschedule(tenantId, appointmentId, dto, 'user-uuid-1')).rejects.toThrow(BadRequestException);
    });

    it('blocks reschedule when new slot overlaps another appointment for same doctor', async () => {
      mockPrisma.client.appointment.findFirst.mockResolvedValue(mockAppointment);
      mockPrisma.client.appointment.findMany.mockResolvedValue([
        { id: 'other-appt', doctor_id: doctorId, scheduled_at: new Date('2026-07-02T11:00:00Z'), duration_minutes: 30 },
      ]);

      const dto: RescheduleAppointmentDto = {
        scheduled_at: '2026-07-02T11:00:00Z',
        duration_minutes: 30,
      };

      await expect(service.reschedule(tenantId, appointmentId, dto, 'user-uuid-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should delete appointment with tenant scope', async () => {
      mockPrisma.client.appointment.findFirst.mockResolvedValue(mockAppointment);
      mockPrisma.client.appointment.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.remove(tenantId, appointmentId);

      expect(result).toEqual({ success: true });
      expect(mockPrisma.client.appointment.deleteMany).toHaveBeenCalledWith({
        where: { id: appointmentId, tenant_id: tenantId },
      });
    });

    it('should throw NotFoundException if tenant-scoped delete misses after pre-check', async () => {
      mockPrisma.client.appointment.findFirst.mockResolvedValue(mockAppointment);
      mockPrisma.client.appointment.deleteMany.mockResolvedValue({ count: 0 });

      await expect(service.remove(tenantId, appointmentId)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException for invalid id', async () => {
      mockPrisma.client.appointment.findFirst.mockResolvedValue(null);

      await expect(service.remove(tenantId, 'nonexistent-id')).rejects.toThrow(NotFoundException);
    });
  });
});
