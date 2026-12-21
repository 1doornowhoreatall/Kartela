import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CreateAllergyDto, UpdateAllergyDto } from './dto/allergy.dto.js';

/**
 * Structured Allergy CRUD service.
 *
 * All queries go through `prisma.client.*` so the tenant RLS transaction
 * established by TenantInterceptor applies. The Allergy model has no status
 * field, so removal is a hard delete backed by an explicit audit entry
 * (CREATE_ALLERGY / UPDATE_ALLERGY / DELETE_ALLERGY).
 *
 * New records are consumed by PrescriptionSafetyService.checkPrescriptionSafety,
 * which already merges structured allergies with legacy MedicalInfo free-text.
 */
@Injectable()
export class AllergyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Verify the patient exists within the tenant (RLS also enforces this, but an
   * explicit check keeps error semantics consistent with PatientService).
   */
  private async assertPatientExists(tenantId: string, patientId: string) {
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException('The requested record was not found');
    }
  }

  async findAll(tenantId: string, patientId: string, user?: any) {
    // PATIENT role can only read their own allergies
    if (user?.role === 'PATIENT' && user?.patient_id && user.patient_id !== patientId) {
      throw new NotFoundException('The requested record was not found');
    }

    await this.assertPatientExists(tenantId, patientId);

    return this.prisma.client.allergy.findMany({
      where: { tenant_id: tenantId, patient_id: patientId },
      orderBy: { noted_at: 'desc' },
    });
  }

  async create(tenantId: string, patientId: string, dto: CreateAllergyDto, userId: string) {
    await this.assertPatientExists(tenantId, patientId);

    const allergen = dto.allergen.trim();
    if (!allergen) {
      throw new BadRequestException('Allergen is required');
    }

    try {
      const allergy = await this.prisma.client.allergy.create({
        data: {
          tenant_id: tenantId,
          patient_id: patientId,
          allergen,
          severity: dto.severity ?? 'MODERATE',
          reaction: dto.reaction ?? null,
          noted_at: dto.noted_at ? new Date(dto.noted_at) : undefined,
          created_by: userId,
        },
      });

      await this.auditService.log({
        tenantId,
        userId,
        action: 'CREATE_ALLERGY',
        targetTable: 'allergies',
        targetId: allergy.id,
        newValue: allergy,
      });

      return allergy;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new BadRequestException('An allergy to this allergen already exists for the patient.');
      }
      throw err;
    }
  }

  async update(tenantId: string, allergyId: string, dto: UpdateAllergyDto, userId: string) {
    const existing = await this.prisma.client.allergy.findFirst({
      where: { id: allergyId, tenant_id: tenantId },
    });
    if (!existing) {
      throw new NotFoundException('The requested record was not found');
    }

    const data: Record<string, unknown> = {};
    if (dto.allergen !== undefined) {
      const allergen = dto.allergen.trim();
      if (!allergen) {
        throw new BadRequestException('Allergen is required');
      }
      data.allergen = allergen;
    }
    if (dto.severity !== undefined) data.severity = dto.severity;
    if (dto.reaction !== undefined) data.reaction = dto.reaction;
    if (dto.noted_at !== undefined) data.noted_at = new Date(dto.noted_at);

    if (Object.keys(data).length === 0) {
      return existing;
    }

    try {
      const updated = await this.prisma.client.allergy.update({
        where: { id: allergyId },
        data,
      });

      await this.auditService.log({
        tenantId,
        userId,
        action: 'UPDATE_ALLERGY',
        targetTable: 'allergies',
        targetId: allergyId,
        oldValue: existing,
        newValue: updated,
      });

      return updated;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new BadRequestException('An allergy to this allergen already exists for the patient.');
      }
      throw err;
    }
  }

  /**
   * The Allergy model has no status/soft-delete field, so deletion is hard
   * delete; the removed record is preserved in the audit log.
   */
  async remove(tenantId: string, allergyId: string, userId: string) {
    const existing = await this.prisma.client.allergy.findFirst({
      where: { id: allergyId, tenant_id: tenantId },
    });
    if (!existing) {
      throw new NotFoundException('The requested record was not found');
    }

    await this.prisma.client.allergy.delete({
      where: { id: allergyId },
    });

    await this.auditService.log({
      tenantId,
      userId,
      action: 'DELETE_ALLERGY',
      targetTable: 'allergies',
      targetId: allergyId,
      oldValue: existing,
    });

    return { deleted: true, id: allergyId };
  }
}
