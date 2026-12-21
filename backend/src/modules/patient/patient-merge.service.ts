import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

/** Per-relation count of rows re-pointed from the source to the target patient. */
export interface MergeRepointCounts {
  [relation: string]: number;
}

/** Summary returned by POST /patients/merge. */
export interface MergePatientsResult {
  source_id: string;
  target_id: string;
  merged: true;
  /** Rows re-pointed per relation (allergies included; medical_infos see medical_info_action). */
  repointed: MergeRepointCounts;
  /** Source allergies deleted because the target already had the same allergen. */
  allergies_removed: number;
  medical_info_action: 'repointed' | 'merged_into_target' | 'none';
  national_id_action: 'kept' | 'moved_to_target' | 'cleared' | 'not_applicable';
}

/**
 * Child relations whose patient_id FK is re-pointed verbatim (updateMany source -> target).
 * Deliberately excluded from this list (handled specially below):
 *   - allergies: @@unique([tenant_id, patient_id, allergen]) can collide -> dedupe first;
 *   - medical_infos: patient_id is @unique (1:1) -> repoint only when target has none,
 *     otherwise merge field-by-field (target wins) and delete the source row.
 * Indirect descendants need NO re-pointing because they follow their parent:
 *   diagnoses -> soap_notes, lab_results -> lab_orders, prescription_items -> prescriptions,
 *   invoice_items / payments / invoice_payment_plans -> invoices, appointment_status_history ->
 *   appointments, telemedicine_sessions -> appointments.
 */
const REPPOINT_RELATIONS = [
  'appointment',
  'vitalSign',
  'sOAPNote',
  'prescription',
  'medicationAdministration',
  'labOrder',
  'imagingOrder',
  'invoice',
  'document',
  'recurringAppointment',
  'patientIntakeForm',
  'recallLog',
  'consentSignature',
  // Patient-portal login accounts: re-pointed so the account follows the survivor.
  'user',
] as const;

/** Treat null/empty/whitespace identifiers as absent. */
function normalizeId(value: string | null | undefined): string | null {
  if (value == null) return null;
  const v = value.trim();
  return v === '' ? null : v;
}

/** Target-first union of two string lists (target values win; source fills gaps). */
function mergeStringLists(target: string[], source: string[]): string[] {
  const merged = [...target];
  for (const item of source) {
    if (!merged.includes(item)) merged.push(item);
  }
  return merged;
}

/**
 * Patient MERGE (write) operation - completes cycle 8's read-only duplicate detection.
 *
 * Merges a duplicate (SOURCE) patient record into the correct record (TARGET):
 *   1. Validates both patients exist in the tenant, differ, and neither is already merged.
 *   2. Handles the @@unique([tenant_id, national_id]) constraint: the source is being
 *      retired, so its national_id is cleared from the source row - moved onto the target
 *      when the target has none, simply dropped when the target has a different one,
 *      untouched when both are equal. passport_number / phone / email carry NO unique
 *      constraints in this schema, so they need no collision handling.
 *   3. In ONE tenant-scoped transaction (prisma.runWithTenant -> RLS session variable):
 *      dedupes + re-points allergies, repoints-or-merges medical_infos, re-points every
 *      other patient_id relation, then marks the source retired via merged_into_patient_id.
 *      The source row is NEVER deleted (history/audit preservation).
 *   4. Audits MERGE_PATIENT after commit with the re-pointed counts and optional reason.
 *
 * Gating: CLINIC_OWNER only (see PatientMergeController). Tenant scoping: TenantInterceptor
 * + runWithTenant RLS transaction + explicit tenant_id filters as defense in depth.
 */
@Injectable()
export class PatientMergeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async mergePatients(
    tenantId: string,
    sourcePatientId: string,
    targetPatientId: string,
    userId: string,
    reason?: string,
  ): Promise<MergePatientsResult> {
    const result = await this.prisma.runWithTenant(tenantId, async (tx) => {
      const source = await tx.patient.findFirst({
        where: { id: sourcePatientId, tenant_id: tenantId },
      });
      if (!source) {
        throw new NotFoundException(
          `Patient ${sourcePatientId} not found in this tenant`,
        );
      }
      const target = await tx.patient.findFirst({
        where: { id: targetPatientId, tenant_id: tenantId },
      });
      if (!target) {
        throw new NotFoundException(
          `Patient ${targetPatientId} not found in this tenant`,
        );
      }

      if (source.id === target.id) {
        throw new ConflictException('Source and target must be different patients');
      }
      if (source.merged_into_patient_id) {
        throw new ConflictException(
          'Source patient is already merged into another record',
        );
      }
      if (target.merged_into_patient_id) {
        throw new ConflictException(
          'Target patient is already merged into another record',
        );
      }

      // --- Unique-collision handling: @@unique([tenant_id, national_id]) -------------
      // The source is retired, so its national_id never stays on the source row:
      //   target has none            -> move it to the target (preserve the identifier)
      //   target has a different one -> clear it from the source (target keeps its own)
      //   both equal                 -> keep both rows (no collision is possible)
      const sourceNid = normalizeId(source.national_id);
      const targetNid = normalizeId(target.national_id);
      let nationalIdAction:
        | 'kept'
        | 'moved_to_target'
        | 'cleared'
        | 'not_applicable' = 'not_applicable';
      let nationalIdForTarget: string | null = null;
      if (sourceNid != null) {
        if (targetNid == null) {
          nationalIdAction = 'moved_to_target';
          nationalIdForTarget = source.national_id;
        } else if (targetNid !== sourceNid) {
          nationalIdAction = 'cleared';
        } else {
          nationalIdAction = 'kept';
        }
      }

      // --- Allergies: @@unique([tenant_id, patient_id, allergen]) --------------------
      // Drop source allergies whose allergen the target already carries, then re-point
      // the remaining ones. Colliding rows are redundant (same tenant + allergen).
      let allergiesRemoved = 0;
      const targetAllergies = await tx.allergy.findMany({
        where: { tenant_id: tenantId, patient_id: targetPatientId },
        select: { allergen: true },
      });
      const targetAllergens = new Set(targetAllergies.map((a) => a.allergen));
      if (targetAllergens.size > 0) {
        const colliding = await tx.allergy.findMany({
          where: {
            tenant_id: tenantId,
            patient_id: sourcePatientId,
            allergen: { in: [...targetAllergens] },
          },
          select: { id: true },
        });
        if (colliding.length > 0) {
          await tx.allergy.deleteMany({
            where: {
              tenant_id: tenantId,
              patient_id: sourcePatientId,
              id: { in: colliding.map((c) => c.id) },
            },
          });
          allergiesRemoved = colliding.length;
        }
      }
      const allergyRepoint = await tx.allergy.updateMany({
        where: { tenant_id: tenantId, patient_id: sourcePatientId },
        data: { patient_id: targetPatientId },
      });

      // --- MedicalInfo: patient_id is @unique (1:1) ----------------------------------
      const sourceMedicalInfo = await tx.medicalInfo.findUnique({
        where: { patient_id: sourcePatientId },
      });
      let medicalInfoAction: 'repointed' | 'merged_into_target' | 'none' = 'none';
      if (sourceMedicalInfo) {
        const targetMedicalInfo = await tx.medicalInfo.findUnique({
          where: { patient_id: targetPatientId },
        });
        if (targetMedicalInfo) {
          // Both records have medical info: merge field-by-field, target wins and the
          // source fills gaps (list union, target-first; family_history: target first).
          await tx.medicalInfo.update({
            where: { id: targetMedicalInfo.id },
            data: {
              allergies: mergeStringLists(
                targetMedicalInfo.allergies,
                sourceMedicalInfo.allergies,
              ),
              chronic_diseases: mergeStringLists(
                targetMedicalInfo.chronic_diseases,
                sourceMedicalInfo.chronic_diseases,
              ),
              surgeries: mergeStringLists(
                targetMedicalInfo.surgeries,
                sourceMedicalInfo.surgeries,
              ),
              vaccinations: mergeStringLists(
                targetMedicalInfo.vaccinations,
                sourceMedicalInfo.vaccinations,
              ),
              medications: mergeStringLists(
                targetMedicalInfo.medications,
                sourceMedicalInfo.medications,
              ),
              family_history:
                targetMedicalInfo.family_history ?? sourceMedicalInfo.family_history,
            },
          });
          await tx.medicalInfo.delete({ where: { id: sourceMedicalInfo.id } });
          medicalInfoAction = 'merged_into_target';
        } else {
          await tx.medicalInfo.updateMany({
            where: { tenant_id: tenantId, patient_id: sourcePatientId },
            data: { patient_id: targetPatientId },
          });
          medicalInfoAction = 'repointed';
        }
      }

      // --- Re-point every remaining patient_id relation -------------------------------
      const repointed: MergeRepointCounts = {};
      repointed.allergies = allergyRepoint.count;
      for (const relation of REPPOINT_RELATIONS) {
        const res = await (tx as any)[relation].updateMany({
          where: { tenant_id: tenantId, patient_id: sourcePatientId },
          data: { patient_id: targetPatientId },
        });
        repointed[relation] = res.count;
      }

      // --- Mark the source retired (never delete it) ---------------------------------
      const sourceUpdateData: Record<string, unknown> = {
        merged_into_patient_id: targetPatientId,
        updated_by: userId,
      };
      if (nationalIdAction === 'cleared' || nationalIdAction === 'moved_to_target') {
        sourceUpdateData.national_id = null;
      }
      await tx.patient.update({
        where: { id: sourcePatientId },
        data: sourceUpdateData,
      });

      // Move the national_id onto the target ONLY after the source row was cleared, so
      // the @@unique([tenant_id, national_id]) constraint is never transiently violated.
      if (nationalIdForTarget != null) {
        await tx.patient.update({
          where: { id: targetPatientId },
          data: { national_id: nationalIdForTarget, updated_by: userId },
        });
      }

      return {
        source_id: sourcePatientId,
        target_id: targetPatientId,
        merged: true as const,
        repointed,
        allergies_removed: allergiesRemoved,
        medical_info_action: medicalInfoAction,
        national_id_action: nationalIdAction,
      };
    });

    // Audit AFTER the merge transaction commits. AuditService.log swallows its own
    // write errors (SEC-11 convention), so it can never break the merge response.
    await this.auditService.log({
      tenantId,
      userId,
      action: 'MERGE_PATIENT',
      targetTable: 'patients',
      targetId: targetPatientId,
      oldValue: {
        source_patient_id: sourcePatientId,
        reason: reason ?? null,
        repointed: result.repointed,
        allergies_removed: result.allergies_removed,
        medical_info_action: result.medical_info_action,
        national_id_action: result.national_id_action,
      },
      newValue: {
        merged_into_patient_id: targetPatientId,
      },
    });

    return result;
  }
}
