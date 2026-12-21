import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CreateMedicationDto } from './dto/create-medication.dto.js';
import { UpdateMedicationDto } from './dto/update-medication.dto.js';

export interface MedicationListParams {
  search?: string;
  includeInactive?: boolean;
  page?: number;
  limit?: number;
}

/**
 * Tenant-scoped medication catalog (formulary) CRUD.
 *
 * DESIGN DECISION (Phase 0 audit, per lead): the catalog belongs to each organization —
 * it starts EMPTY and clinics add their own entries. No national drug database is
 * seeded or fabricated.
 *
 * All queries go through `prisma.client.*` so the tenant RLS transaction established by
 * TenantInterceptor applies. Deletion is SOFT (is_active = false) because prescription
 * items may reference catalog entries (medication_id, SetNull on hard delete — we never
 * hard-delete). Auditing is written explicitly (CREATE/UPDATE/DELETE_MEDICATION) by this
 * service, following the AllergyService pattern.
 */
@Injectable()
export class MedicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(tenantId: string, params?: MedicationListParams) {
    const page = params?.page || 1;
    const limit = params?.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = { tenant_id: tenantId };
    if (!params?.includeInactive) {
      where.is_active = true;
    }
    if (params?.search) {
      where.OR = [
        { name: { contains: params.search, mode: 'insensitive' } },
        { generic_name: { contains: params.search, mode: 'insensitive' } },
        { brand_name: { contains: params.search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.client.medication.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      this.prisma.client.medication.count({ where }),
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

  async findOne(tenantId: string, id: string) {
    const medication = await this.prisma.client.medication.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!medication) {
      throw new NotFoundException(`Medication with ID ${id} not found`);
    }
    return medication;
  }

  async create(tenantId: string, dto: CreateMedicationDto, userId: string) {
    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException('Medication name is required');
    }

    try {
      const medication = await this.prisma.client.medication.create({
        data: {
          tenant_id: tenantId,
          name,
          generic_name: dto.generic_name?.trim() || null,
          brand_name: dto.brand_name?.trim() || null,
          form: dto.form?.trim() || null,
          strength: dto.strength?.trim() || null,
          unit: dto.unit?.trim() || null,
          default_dosage: dto.default_dosage?.trim() || null,
          default_frequency: dto.default_frequency?.trim() || null,
          default_duration_days: dto.default_duration_days ?? null,
          notes: dto.notes ?? null,
          created_by: userId,
        },
      });

      await this.auditService.log({
        tenantId,
        userId,
        action: 'CREATE_MEDICATION',
        targetTable: 'medications',
        targetId: medication.id,
        newValue: medication,
      });

      return medication;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException(`A medication named "${name}" already exists in this clinic`);
      }
      throw err;
    }
  }

  async update(tenantId: string, id: string, dto: UpdateMedicationDto, userId: string) {
    const existing = await this.prisma.client.medication.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) {
      throw new NotFoundException(`Medication with ID ${id} not found`);
    }

    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw new BadRequestException('Medication name is required');
      }
      data.name = name;
    }
    if (dto.generic_name !== undefined) data.generic_name = dto.generic_name?.trim() || null;
    if (dto.brand_name !== undefined) data.brand_name = dto.brand_name?.trim() || null;
    if (dto.form !== undefined) data.form = dto.form?.trim() || null;
    if (dto.strength !== undefined) data.strength = dto.strength?.trim() || null;
    if (dto.unit !== undefined) data.unit = dto.unit?.trim() || null;
    if (dto.default_dosage !== undefined) data.default_dosage = dto.default_dosage?.trim() || null;
    if (dto.default_frequency !== undefined) data.default_frequency = dto.default_frequency?.trim() || null;
    if (dto.default_duration_days !== undefined) data.default_duration_days = dto.default_duration_days ?? null;
    if (dto.notes !== undefined) data.notes = dto.notes ?? null;
    if (dto.is_active !== undefined) data.is_active = dto.is_active;

    if (Object.keys(data).length === 0) {
      return existing;
    }

    try {
      const updated = await this.prisma.client.medication.update({
        where: { id },
        data,
      });

      await this.auditService.log({
        tenantId,
        userId,
        action: 'UPDATE_MEDICATION',
        targetTable: 'medications',
        targetId: id,
        oldValue: existing,
        newValue: updated,
      });

      return updated;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException(`A medication named "${data.name}" already exists in this clinic`);
      }
      throw err;
    }
  }

  /**
   * READ-ONLY medication history (cycle 8): a chronological medication timeline for
   * one patient — every prescription (FINALIZED, plus DRAFT/CANCELLED flagged) with
   * its items, prescriber and dates, most recent first. History only: no dispensing
   * or pharmacy writes happen here (a dispensing workflow would need its own
   * Dispensing/MedicationAdministration model — a later schema cycle).
   *
   * All queries go through `prisma.client.*` so tenant RLS applies. A PATIENT-role
   * user may only read their own timeline (same convention as AllergyService).
   */
  async getPatientHistory(
    tenantId: string,
    patientId: string,
    user?: { role?: string; patient_id?: string | null },
    status?: 'DRAFT' | 'FINALIZED' | 'CANCELLED',
  ) {
    // PATIENT role can only read their own history.
    if (user?.role === 'PATIENT' && user?.patient_id && user.patient_id !== patientId) {
      throw new NotFoundException('The requested record was not found');
    }

    // Explicit tenant-scoped patient check keeps error semantics consistent with
    // AllergyService/PrescriptionService (RLS also enforces isolation).
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException('The requested record was not found');
    }

    const where: any = { tenant_id: tenantId, patient_id: patientId };
    if (status) {
      where.prescription_status = status;
    }

    const prescriptions = await this.prisma.client.prescription.findMany({
      where,
      orderBy: { created_at: 'desc' },
      include: {
        items: { include: { medication: { select: { id: true, name: true } } } },
        doctor: { select: { id: true, first_name: true, last_name: true } },
      },
    });

    return {
      patient_id: patientId,
      total: prescriptions.length,
      prescriptions: prescriptions.map((p) => ({
        prescription_id: p.id,
        prescription_number: p.prescription_number ?? null,
        prescription_status: p.prescription_status,
        is_cancelled: p.is_cancelled,
        created_at: p.created_at,
        signed_at: p.signed_at,
        prescriber: p.doctor
          ? { id: p.doctor.id, name: (p.doctor.first_name + ' ' + p.doctor.last_name).trim() }
          : null,
        items: p.items.map((i) => ({
          item_id: i.id,
          medication_name: i.medication_name,
          active_ingredient: i.active_ingredient,
          dosage: i.dosage,
          frequency: i.frequency,
          duration_days: i.duration_days,
          instructions: i.instructions,
          catalog_medication: i.medication ? { id: i.medication.id, name: i.medication.name } : null,
        })),
      })),
    };
  }

  /**
   * SOFT delete: flips is_active to false. Catalog entries are never hard-deleted —
   * prescription items may reference them (and deleting a referenced row would null
   * out those references). Reactivation goes through update({ is_active: true }).
   */
  async deactivate(tenantId: string, id: string, userId: string) {
    const existing = await this.prisma.client.medication.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) {
      throw new NotFoundException(`Medication with ID ${id} not found`);
    }

    if (existing.is_active) {
      await this.prisma.client.medication.update({
        where: { id },
        data: { is_active: false },
      });

      await this.auditService.log({
        tenantId,
        userId,
        action: 'DELETE_MEDICATION',
        targetTable: 'medications',
        targetId: id,
        oldValue: existing,
      });
    }

    return { success: true, id };
  }
}
