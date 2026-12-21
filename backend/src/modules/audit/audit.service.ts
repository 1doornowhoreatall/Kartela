import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { UserRole } from '@prisma/client';

export interface AuditQueryFilter {
  page?: number;
  limit?: number;
  action?: string;
  target_table?: string;
  from?: string;
  to?: string;
}

export interface AuditLogParams {
  tenantId: string;
  userId?: string;
  action: string;
  targetTable?: string;
  targetId?: string;
  oldValue?: any;
  newValue?: any;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(params: AuditLogParams) {
    try {
      // Use runWithoutRls because audit logging is called from auth flows
      // that may not have an active tenant context
      await this.prisma.runWithoutRls((tx) =>
        tx.auditLog.create({
          data: {
            tenant_id: params.tenantId,
            user_id: params.userId || null,
            action: params.action,
            target_table: params.targetTable || null,
            target_id: params.targetId || null,
            old_value: params.oldValue || null,
            new_value: params.newValue || null,
            ip_address: params.ipAddress || null,
            user_agent: params.userAgent || null,
          },
        }),
      );
    } catch (err) {
      // SEC-11 (Phase 0): a failed audit write must never be silent.
      // Log loudly via the Nest Logger (same convention as AdminService)
      // but keep the promise resolved so a broken audit trail cannot
      // crash the user request (auth flows await log() directly).
      this.logger.error(
        'Failed to write audit log ' +
          JSON.stringify({
            action: params.action,
            targetTable: params.targetTable ?? null,
            targetId: params.targetId ?? null,
          }),
        err instanceof Error ? err.stack : String(err),
      );
    }
  }

  async findTenantAuditLogs(
    tenantId: string,
    user: { id: string; role: UserRole; patient_id?: string | null },
    query?: AuditQueryFilter,
  ): Promise<PaginatedResponse<any>> {
    const page = query?.page || 1;
    const limit = query?.limit || 50;
    const skip = (page - 1) * limit;

    const role = user.role;
    const userId = user.id;

    // Build the role-based filter base
    let roleWhereClause: any = {};

    if (role === UserRole.SUPER_ADMIN || role === UserRole.CLINIC_OWNER) {
      roleWhereClause = {};
    } else if (role === UserRole.DOCTOR) {
      // Doctor: own actions + actions on patients they treated
      const appointments = await this.prisma.client.appointment.findMany({
        where: { doctor_id: userId },
        select: { patient_id: true, id: true }
      });
      const patientIds = Array.from(new Set(appointments.map((a) => a.patient_id)));
      const appointmentIds = appointments.map((a) => a.id);

      const soapNotes = await this.prisma.client.sOAPNote.findMany({
        where: { doctor_id: userId },
        select: { id: true }
      });
      const soapNoteIds = soapNotes.map((n) => n.id);

      const prescriptions = await this.prisma.client.prescription.findMany({
        where: { doctor_id: userId },
        select: { id: true }
      });
      const prescriptionIds = prescriptions.map((p) => p.id);

      const labOrders = await this.prisma.client.labOrder.findMany({
        where: { ordered_by_id: userId },
        select: { id: true }
      });
      const labOrderIds = labOrders.map((l) => l.id);

      roleWhereClause = {
        OR: [
          { user_id: userId },
          { target_table: 'patients', target_id: { in: patientIds } },
          { target_table: 'appointments', target_id: { in: appointmentIds } },
          { target_table: 'soap_notes', target_id: { in: soapNoteIds } },
          { target_table: 'prescriptions', target_id: { in: prescriptionIds } },
          { target_table: 'lab_orders', target_id: { in: labOrderIds } }
        ]
      };
    } else if (role === UserRole.NURSE) {
      // Nurse: own actions only
      roleWhereClause = { user_id: userId };
    } else if (role === UserRole.RECEPTIONIST) {
      // Receptionist: own actions + patient/appointment create/update/delete
      roleWhereClause = {
        OR: [
          { user_id: userId },
          { target_table: { in: ['patients', 'appointments'] } }
        ]
      };
    } else if (role === UserRole.LABORATORY_STAFF) {
      // Lab staff: own actions + lab order/result actions
      roleWhereClause = {
        OR: [
          { user_id: userId },
          { target_table: { in: ['lab_orders', 'lab_results'] } }
        ]
      };
    } else if (role === UserRole.ACCOUNTANT) {
      // Accountant: own actions + invoice/payment actions
      roleWhereClause = {
        OR: [
          { user_id: userId },
          { target_table: { in: ['invoices', 'payments'] } }
        ]
      };
    } else if (role === UserRole.PATIENT) {
      const patientId = user.patient_id;
      if (!patientId) {
        roleWhereClause = { id: 'none' };
      } else {
        const appointments = await this.prisma.client.appointment.findMany({
          where: { patient_id: patientId },
          select: { id: true }
        });
        const appointmentIds = appointments.map((a) => a.id);

        const prescriptions = await this.prisma.client.prescription.findMany({
          where: { patient_id: patientId },
          select: { id: true }
        });
        const prescriptionIds = prescriptions.map((p) => p.id);

        const labOrders = await this.prisma.client.labOrder.findMany({
          where: { patient_id: patientId },
          select: { id: true }
        });
        const labOrderIds = labOrders.map((l) => l.id);

        const invoices = await this.prisma.client.invoice.findMany({
          where: { patient_id: patientId },
          select: { id: true }
        });
        const invoiceIds = invoices.map((i) => i.id);

        roleWhereClause = {
          OR: [
            { target_table: 'patients', target_id: patientId },
            { target_table: 'appointments', target_id: { in: appointmentIds } },
            { target_table: 'prescriptions', target_id: { in: prescriptionIds } },
            { target_table: 'lab_orders', target_id: { in: labOrderIds } },
            { target_table: 'invoices', target_id: { in: invoiceIds } }
          ]
        };
      }
    }

    // Combine role filter with query parameters
    const where: any = {
      tenant_id: tenantId,
      ...roleWhereClause,
    };

    if (query?.action) {
      where.action = query.action;
    }

    if (query?.target_table) {
      where.target_table = query.target_table;
    }

    if (query?.from || query?.to) {
      where.created_at = {};
      if (query.from) {
        where.created_at.gte = new Date(query.from);
      }
      if (query.to) {
        where.created_at.lte = new Date(query.to);
      }
    }

    const [data, total] = await Promise.all([
      this.prisma.client.auditLog.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: {
            select: {
              first_name: true,
              last_name: true,
              email: true,
              role: true,
            },
          },
        },
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.client.auditLog.count({ where }),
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
}
