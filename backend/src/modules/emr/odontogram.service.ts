import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UpsertOdontogramDto } from './dto/upsert-odontogram.dto.js';
import { ALL_FDI_TEETH, isValidFdiTooth } from './odontogram.constants.js';

export interface OdontogramToothView {
  tooth_number: string;
  recorded: boolean;
  condition: string | null;
  procedure: string | null;
  notes: string | null;
  recorded_by: string | null;
  recorded_at: Date | null;
}

/**
 * Dentistry odontogram (tooth chart) — master-spec cycle 4, first specialty
 * template. CURRENT-CHART model: one OdontogramEntry row per (tenant, patient,
 * tooth); PUT upserts the current condition. FDI two-digit notation.
 */
@Injectable()
export class OdontogramService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * The patient's current tooth chart: all 52 FDI teeth in chart order.
   * Teeth without a recorded entry come back as recorded=false /
   * condition=null — deliberately NOT marked HEALTHY: the absence of a record
   * is not clinical evidence of health.
   */
  async getChart(tenantId: string, patientId: string, user?: any) {
    // PATIENT role can only view their own chart (same convention as SOAP notes).
    if (user?.role === 'PATIENT' && user?.patient_id && user.patient_id !== patientId) {
      throw new NotFoundException('The requested record was not found');
    }
    await this.ensurePatientBelongsToTenant(tenantId, patientId);

    const entries = await this.prisma.client.odontogramEntry.findMany({
      where: { tenant_id: tenantId, patient_id: patientId },
    });

    const byTooth = new Map(entries.map((e: any) => [e.tooth_number, e]));
    const teeth: OdontogramToothView[] = ALL_FDI_TEETH.map((toothNumber) => {
      const entry = byTooth.get(toothNumber);
      if (!entry) {
        return {
          tooth_number: toothNumber,
          recorded: false,
          condition: null,
          procedure: null,
          notes: null,
          recorded_by: null,
          recorded_at: null,
        };
      }
      return {
        tooth_number: toothNumber,
        recorded: true,
        condition: entry.condition,
        procedure: entry.procedure ?? null,
        notes: entry.notes ?? null,
        recorded_by: entry.recorded_by ?? null,
        recorded_at: entry.recorded_at ?? null,
      };
    });

    return { patient_id: patientId, teeth };
  }

  /**
   * Record or update the current condition of one tooth (upsert — one row per
   * tooth, enforced by the @@unique([tenant_id, patient_id, tooth_number])
   * constraint). Audited as RECORD_ODONTOGRAM_ENTRY (first record for the
   * tooth) or UPDATE_ODONTOGRAM_ENTRY (overwrite of a previous state).
   */
  async upsertTooth(
    tenantId: string,
    userId: string,
    patientId: string,
    toothNumber: string,
    dto: UpsertOdontogramDto,
  ) {
    if (!isValidFdiTooth(toothNumber)) {
      throw new BadRequestException(
        `Invalid FDI tooth number '${toothNumber}'. Expected a two-digit FDI tooth: permanent 11-18, 21-28, 31-38, 41-48; primary 51-55, 61-65, 71-75, 81-85.`,
      );
    }
    await this.ensurePatientBelongsToTenant(tenantId, patientId);

    const where = {
      tenant_id_patient_id_tooth_number: {
        tenant_id: tenantId,
        patient_id: patientId,
        tooth_number: toothNumber,
      },
    };

    const existing = await this.prisma.client.odontogramEntry.findUnique({ where });

    const recordedAt = new Date();
    // Upsert the current chart state AND append the append-only history row in ONE
    // transaction, so the tooth state and its audit-trail entry are written atomically
    // (cycle 14: OdontogramHistory is the change log; many rows per tooth are expected).
    const [entry] = await this.prisma.client.$transaction([
      this.prisma.client.odontogramEntry.upsert({
        where,
        create: {
          tenant_id: tenantId,
          patient_id: patientId,
          tooth_number: toothNumber,
          condition: dto.condition,
          procedure: dto.procedure ?? null,
          notes: dto.notes ?? null,
          recorded_by: userId,
          recorded_at: recordedAt,
        },
        update: {
          condition: dto.condition,
          procedure: dto.procedure ?? null,
          notes: dto.notes ?? null,
          recorded_by: userId,
          recorded_at: recordedAt,
        },
      }),
      this.prisma.client.odontogramHistory.create({
        data: {
          tenant_id: tenantId,
          patient_id: patientId,
          tooth_number: toothNumber,
          condition: dto.condition,
          procedure: dto.procedure ?? null,
          notes: dto.notes ?? null,
          changed_by: userId,
          changed_at: recordedAt,
        },
      }),
    ]);

    await this.audit.log({
      tenantId,
      userId,
      action: existing ? 'UPDATE_ODONTOGRAM_ENTRY' : 'RECORD_ODONTOGRAM_ENTRY',
      targetTable: 'odontogram_entries',
      targetId: entry.id,
      oldValue: existing
        ? {
            tooth_number: toothNumber,
            condition: existing.condition,
            procedure: existing.procedure,
            notes: existing.notes,
          }
        : null,
      newValue: {
        tooth_number: toothNumber,
        condition: dto.condition,
        procedure: dto.procedure ?? null,
        notes: dto.notes ?? null,
        recorded_by: userId,
        recorded_at: recordedAt.toISOString(),
      },
    });

    return entry;
  }

  /**
   * Append-only change history for a patient's odontogram (newest first). Optional
   * toothNumber filter. Same role rules as the chart read (PATIENT sees only own).
   */
  async getHistory(tenantId: string, patientId: string, user?: any, toothNumber?: string) {
    if (user?.role === 'PATIENT' && user?.patient_id && user.patient_id !== patientId) {
      throw new NotFoundException('The requested record was not found');
    }
    await this.ensurePatientBelongsToTenant(tenantId, patientId);

    const where: any = { tenant_id: tenantId, patient_id: patientId };
    if (toothNumber) {
      where.tooth_number = toothNumber;
    }
    const history = await this.prisma.client.odontogramHistory.findMany({
      where,
      orderBy: { changed_at: 'desc' },
    });
    return { patient_id: patientId, total: history.length, history };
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
}
