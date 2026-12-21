import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CreateLabOrderDto } from './dto/create-lab-order.dto.js';
import { UpdateLabOrderDto } from './dto/update-lab-order.dto.js';
import { CreateLabResultDto } from './dto/create-lab-result.dto.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { NotificationService } from '../notification/notification.service.js';
import { EmailService } from '../email/email.service.js';

@Injectable()
export class LabService {
  private readonly logger = new Logger(LabService.name);

  // Validation workflow audit actions. The validated/locked state is authoritative
  // on LabResult.validated_at (set/cleared by validateResult/reopenResult); the audit
  // entries below preserve who/when/why for the compliance trail.
  static readonly VALIDATE_ACTION = 'VALIDATE_LAB_RESULT';
  static readonly REOPEN_ACTION = 'REOPEN_LAB_RESULT';

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
    private readonly email: EmailService,
    private readonly audit: AuditService,
  ) {}

  async createOrder(tenantId: string, doctorId: string, dto: CreateLabOrderDto) {
    await this.ensurePatientBelongsToTenant(tenantId, dto.patient_id);
    if (dto.appointment_id) {
      await this.ensureAppointmentBelongsToPatient(tenantId, dto.appointment_id, dto.patient_id);
    }

    return this.prisma.client.labOrder.create({
      data: {
        tenant_id: tenantId,
        patient_id: dto.patient_id,
        appointment_id: dto.appointment_id ?? null,
        ordered_by_id: doctorId,
        status: 'ORDERED',
        notes: dto.notes ?? null,
        sample_collected_at: dto.sample_collected_at ?? null,
        results: {
          create: dto.tests.map(test => ({
            tenant_id: tenantId,
            test_name: test.test_name,
            value: 'PENDING',
            vleresim: null,
          })),
        },
      },
      include: {
        results: true,
        patient: {
          select: { id: true, full_name: true, date_of_birth: true, address: true, gender: true },
        },
        ordered_by: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });
  }

  async findAllOrders(tenantId: string, patientId?: string, pagination?: PaginationDto, user?: { role: string; patient_id?: string | null }): Promise<PaginatedResponse<any>> {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const skip = (page - 1) * limit;

    const whereClause: any = {
      tenant_id: tenantId,
    };
    if (patientId) {
      whereClause.patient_id = patientId;
    }
    // Patients can only see their own lab orders
    if (user?.role === 'PATIENT' && user?.patient_id) {
      whereClause.patient_id = user.patient_id;
    }

    const [data, total] = await Promise.all([
      this.prisma.client.labOrder.findMany({
        where: whereClause,
        skip,
        take: limit,
        include: {
          results: true,
          patient: {
            select: { id: true, full_name: true, date_of_birth: true, address: true, gender: true },
          },
          ordered_by: {
            select: { id: true, first_name: true, last_name: true },
          },
        },
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.client.labOrder.count({ where: whereClause }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOrder(tenantId: string, id: string, user?: { role: string; patient_id?: string | null }) {
    const order = await this.prisma.client.labOrder.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        results: true,
        patient: {
          select: { id: true, full_name: true, date_of_birth: true, address: true, gender: true },
        },
        ordered_by: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });

    if (!order) {
      throw new NotFoundException(`Lab Order with ID ${id} not found`);
    }

    if (user?.role === 'PATIENT' && user?.patient_id && order.patient_id !== user.patient_id) {
      throw new NotFoundException(`Lab Order with ID ${id} not found`);
    }

    return order;
  }

  async updateOrder(tenantId: string, id: string, dto: UpdateLabOrderDto) {
    await this.findOrder(tenantId, id);

    await this.prisma.client.labOrder.updateMany({
      where: { id, tenant_id: tenantId },
      data: {
        status: dto.status,
        notes: dto.notes,
        sample_collected_at: dto.sample_collected_at,
        completed_at: dto.completed_at,
      },
    });

    return this.findOrder(tenantId, id);
  }

  async createResult(tenantId: string, orderId: string, dto: CreateLabResultDto) {
    const order = await this.findOrder(tenantId, orderId);

    const result = await this.prisma.client.labResult.create({
      data: {
        tenant_id: tenantId,
        lab_order_id: orderId,
        test_name: dto.test_name,
        value: dto.value,
        unit: dto.unit ?? null,
        reference_range: dto.reference_range ?? null,
        vleresim: dto.vleresim ?? null,
        pdf_url: dto.pdf_url ?? null,
      },
    });

    // If this is not a pending result and order is still ORDERED, move to PROCESSING
    if (dto.value !== 'PENDING' && order.status === 'ORDERED') {
      await this.prisma.client.labOrder.updateMany({
        where: { id: orderId, tenant_id: tenantId },
        data: { status: 'PROCESSING' },
      });
    }

    // Fire notification for the ordering doctor
    void this.notifyLabResult(tenantId, order.ordered_by_id, order, dto.test_name);

    return result;
  }

  async updateResult(tenantId: string, orderId: string, resultId: string, dto: CreateLabResultDto) {
    // Verify order exists
    await this.findOrder(tenantId, orderId);

    // Verify result exists
    const result = await this.prisma.client.labResult.findFirst({
      where: { id: resultId, lab_order_id: orderId, tenant_id: tenantId },
    });
    if (!result) {
      throw new NotFoundException(`Lab Result with ID ${resultId} not found under order ${orderId}`);
    }

    // Results cannot be silently edited after sign-off: a validated result is
    // locked until it is reopened (POST /labs/results/:id/reopen).
    // Authoritative check on the validated_at column (not the audit trail).
    if (result.validated_at) {
      throw new ConflictException(
        `Lab Result with ID ${resultId} is validated and locked. Reopen it before editing.`,
      );
    }

    // Update result
    await this.prisma.client.labResult.updateMany({
      where: { id: resultId, lab_order_id: orderId, tenant_id: tenantId },
      data: {
        value: dto.value,
        unit: dto.unit ?? null,
        reference_range: dto.reference_range ?? null,
        vleresim: dto.vleresim ?? null,
        pdf_url: dto.pdf_url ?? null,
      },
    });
    const updatedResult = await this.prisma.client.labResult.findFirstOrThrow({
      where: { id: resultId, lab_order_id: orderId, tenant_id: tenantId },
    });

    // Check if there are other pending results for this order
    const remainingPending = await this.prisma.client.labResult.count({
      where: {
        lab_order_id: orderId,
        tenant_id: tenantId,
        id: { not: resultId },
        value: 'PENDING',
      },
    });

    // Update order status: completed if all results are entered, otherwise processing
    const isOrderCompleted = remainingPending === 0 && dto.value !== 'PENDING';
    await this.prisma.client.labOrder.updateMany({
      where: { id: orderId, tenant_id: tenantId },
      data: {
        status: isOrderCompleted ? 'COMPLETED' : 'PROCESSING',
      },
    });

    return updatedResult;
  }

  /**
   * Mark a lab result as validated (signed off). Writes a VALIDATE_LAB_RESULT
   * audit entry stamping validator info; subsequent edits are rejected with 409
   * until the result is reopened.
   */
  async validateResult(tenantId: string, resultId: string, userId: string) {
    const result = await this.prisma.client.labResult.findFirst({
      where: { id: resultId, tenant_id: tenantId },
    });
    if (!result) {
      throw new NotFoundException(`Lab Result with ID ${resultId} not found`);
    }

    if (result.validated_at) {
      throw new ConflictException(`Lab Result with ID ${resultId} is already validated`);
    }

    const validatedAt = new Date();
    // Authoritative lock: stamp the row itself (survives audit-write failures).
    await this.prisma.client.labResult.update({
      where: { id: resultId, tenant_id: tenantId },
      data: { validated_at: validatedAt, validated_by: userId },
    });
    await this.audit.log({
      tenantId,
      userId,
      action: LabService.VALIDATE_ACTION,
      targetTable: 'lab_results',
      targetId: resultId,
      oldValue: { validated: false },
      newValue: {
        validated: true,
        validated_by: userId,
        validated_at: validatedAt.toISOString(),
      },
    });

    return {
      ...result,
      validation_status: 'VALIDATED',
      validated_by: userId,
      validated_at: validatedAt,
    };
  }

  /**
   * Re-open a validated result so it becomes editable again. Requires a reason;
   * writes a REOPEN_LAB_RESULT audit entry with old/new values.
   */
  async reopenResult(tenantId: string, resultId: string, userId: string, reason: string) {
    if (!reason || !reason.trim()) {
      throw new BadRequestException('A reason is required to reopen a validated lab result');
    }

    const result = await this.prisma.client.labResult.findFirst({
      where: { id: resultId, tenant_id: tenantId },
    });
    if (!result) {
      throw new NotFoundException(`Lab Result with ID ${resultId} not found`);
    }

    if (!result.validated_at) {
      throw new BadRequestException(`Lab Result with ID ${resultId} is not validated; nothing to reopen`);
    }

    const reopenedAt = new Date();
    // Clear the authoritative lock (the audit entry below preserves who/when/why).
    await this.prisma.client.labResult.update({
      where: { id: resultId, tenant_id: tenantId },
      data: { validated_at: null, validated_by: null },
    });
    await this.audit.log({
      tenantId,
      userId,
      action: LabService.REOPEN_ACTION,
      targetTable: 'lab_results',
      targetId: resultId,
      oldValue: { validated: true },
      newValue: {
        validated: false,
        reopened_by: userId,
        reopened_at: reopenedAt.toISOString(),
        reason: reason.trim(),
      },
    });

    return {
      ...result,
      validation_status: 'EDITABLE',
      reopened_by: userId,
      reopened_at: reopenedAt,
      reopen_reason: reason.trim(),
    };
  }

  async deleteOrder(tenantId: string, id: string) {
    const order = await this.findOrder(tenantId, id);

    // Validation lock (cycle-3 finding): a validated (signed-off) result must not be
    // silently destroyed with its order. Policy: block the whole order deletion while
    // ANY result of the order has validated_at set; the error lists the validated
    // results and points to the reopen endpoint. Unvalidated orders stay deletable.
    const validatedResults = (order.results ?? []).filter(
      (result: any) => result.validated_at,
    );
    if (validatedResults.length > 0) {
      const listing = validatedResults
        .map((result: any) => `${result.id} (${result.test_name})`)
        .join(', ');
      throw new ConflictException(
        `Lab Order with ID ${id} cannot be deleted because ${validatedResults.length} validated result(s) would be destroyed: ${listing}. Reopen them first (POST /labs/results/:id/reopen) or delete the results individually after an explicit override path.`,
      );
    }

    await this.prisma.client.$transaction([
      this.prisma.client.labResult.deleteMany({ where: { lab_order_id: id, tenant_id: tenantId } }),
      this.prisma.client.labOrder.deleteMany({ where: { id, tenant_id: tenantId } }),
    ]);

    return { success: true };
  }

  private async ensurePatientBelongsToTenant(tenantId: string, patientId: string) {
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException(`Patient with ID ${patientId} not found`);
    }
  }

  private async ensureAppointmentBelongsToPatient(tenantId: string, appointmentId: string, patientId: string) {
    const appointment = await this.prisma.client.appointment.findFirst({
      where: { id: appointmentId, tenant_id: tenantId, patient_id: patientId },
      select: { id: true },
    });
    if (!appointment) {
      throw new BadRequestException('Appointment does not belong to the selected patient');
    }
  }

  /**
   * Fire-and-forget: notify the ordering doctor when a lab result comes in.
   */
  private async notifyLabResult(
    tenantId: string,
    doctorId: string,
    order: any,
    testName: string,
  ) {
    try {
      const patientName = order.patient?.full_name || 'Patient';
      await this.notifications.create(tenantId, {
        user_id: doctorId,
        type: 'LAB_RESULT_READY',
        title: 'Lab Result Available',
        message: `${testName} result for ${patientName} is now available.`,
        metadata: { lab_order_id: order.id, test_name: testName },
      });

      // Fire email to ordering doctor
      void this.sendLabResultEmail(tenantId, doctorId, order, testName);
    } catch (error) {
      this.logger.error('Failed to send lab result notification', error);
    }
  }

  /**
   * Fire-and-forget: send lab result email to the ordering doctor.
   */
  private async sendLabResultEmail(tenantId: string, doctorId: string, order: any, testName: string) {
    try {
      const [doctor, patient, tenant] = await Promise.all([
        this.prisma.client.user.findUnique({
          where: { id: doctorId },
          select: { email: true, first_name: true, last_name: true },
        }),
        this.prisma.client.patient.findUnique({
          where: { id: order.patient_id },
          select: { full_name: true },
        }),
        this.prisma.client.tenant.findUnique({
          where: { id: tenantId },
          select: { name: true },
        }),
      ]);

      const patientName = patient?.full_name || 'Pacienti';
      const clinicName = tenant?.name || 'Klinika';

      if (doctor?.email) {
        await this.email.sendLabResultEmail(doctor.email, patientName, testName, clinicName);
      }
    } catch (error) {
      this.logger.error('Failed to send lab result email', error);
    }
  }
}
