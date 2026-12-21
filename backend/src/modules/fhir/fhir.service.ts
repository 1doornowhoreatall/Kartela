// Kartela.al FHIR R4 — service (Phase 0 cycle 6; Observation write slice).
//
// Queries the tenant-scoped Prisma client (this.prisma.client.*) and maps domain
// rows to FHIR resources via the pure mappers. Every query is tenant_id-predicated
// (defense in depth on top of RLS). Reads are read-only (no create/update/delete);
// the single write slice is Observation create -> domain VitalSign (see
// createObservation below), tenant-scoped and audited.

import { Injectable, NotFoundException, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { TenantContext } from '../../common/context/tenant-context.js';
import {
  mapPatient, mapPractitioner, mapOrganization, mapAppointment, mapEncounter,
  mapCondition, mapAllergyIntolerance, mapObservationsFromVital,
  mapMedicationRequest, mapServiceRequest, mapDiagnosticReport, mapDocumentReference,
  VITAL_FIELD_BY_LOINC, VitalFieldSpec,
} from './fhir-mappers.js';
import { FhirResource, SupportedResource, ObservationWriteInput, VitalSignRow } from './fhir.types.js';

@Injectable()
export class FhirService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private tenantId(): string {
    const t = TenantContext.getTenantId();
    if (!t) {
      // Fail closed: no tenant context means we must not leak across tenants.
      throw new NotFoundException('Tenant context unavailable');
    }
    return t;
  }

  /** List/search a resource type for the current tenant. */
  async search(resourceType: SupportedResource, limit = 50): Promise<FhirResource[]> {
    const tenantId = this.tenantId();
    const take = Math.min(Math.max(limit, 1), 200);

    switch (resourceType) {
      case 'Patient': {
        const rows = await this.prisma.client.patient.findMany({ where: { tenant_id: tenantId }, take });
        return rows.map(mapPatient);
      }
      case 'Practitioner': {
        // Clinicians only (doctors + nurses); reception/accounting are not practitioners.
        const rows = await this.prisma.client.user.findMany({
          where: { tenant_id: tenantId, role: { in: ['DOCTOR', 'NURSE'] } },
          take,
        });
        return rows.map(mapPractitioner);
      }
      case 'Organization': {
        // The current tenant IS the organization.
        const rows = await this.prisma.client.tenant.findMany({ where: { id: tenantId }, take: 1 });
        return rows.map(mapOrganization);
      }
      case 'Appointment': {
        const rows = await this.prisma.client.appointment.findMany({ where: { tenant_id: tenantId }, take });
        return rows.map(mapAppointment);
      }
      case 'Encounter': {
        const rows = await this.prisma.client.appointment.findMany({ where: { tenant_id: tenantId }, take });
        return rows.map(mapEncounter);
      }
      case 'Condition': {
        const rows = await this.prisma.client.diagnosis.findMany({
          where: { tenant_id: tenantId },
          include: { soap_note: { select: { patient_id: true } } },
          take,
        });
        return rows.map(mapCondition);
      }
      case 'AllergyIntolerance': {
        const rows = await this.prisma.client.allergy.findMany({ where: { tenant_id: tenantId }, take });
        return rows.map(mapAllergyIntolerance);
      }
      case 'Observation': {
        const rows = await this.prisma.client.vitalSign.findMany({ where: { tenant_id: tenantId }, take });
        return rows.flatMap(mapObservationsFromVital);
      }
      case 'MedicationRequest': {
        const rows = await this.prisma.client.prescriptionItem.findMany({
          where: { tenant_id: tenantId },
          include: { prescription: true },
          take,
        });
        return rows.map(mapMedicationRequest);
      }
      case 'ServiceRequest': {
        const rows = await this.prisma.client.labOrder.findMany({ where: { tenant_id: tenantId }, take });
        return rows.map(mapServiceRequest);
      }
      case 'DiagnosticReport': {
        const rows = await this.prisma.client.labResult.findMany({
          where: { tenant_id: tenantId },
          include: { lab_order: true },
          take,
        });
        return rows.map(mapDiagnosticReport);
      }
      case 'DocumentReference': {
        const rows = await this.prisma.client.document.findMany({ where: { tenant_id: tenantId }, take });
        return rows.map(mapDocumentReference);
      }
      default:
        throw new NotFoundException('Unsupported resource type: ' + String(resourceType));
    }
  }

  /** Read a single resource by id (tenant-scoped). */
  async read(resourceType: SupportedResource, id: string): Promise<FhirResource> {
    const tenantId = this.tenantId();
    let resource: FhirResource | null = null;

    switch (resourceType) {
      case 'Patient': {
        const row = await this.prisma.client.patient.findFirst({ where: { id, tenant_id: tenantId } });
        resource = row ? mapPatient(row) : null;
        break;
      }
      case 'Practitioner': {
        const row = await this.prisma.client.user.findFirst({
          where: { id, tenant_id: tenantId, role: { in: ['DOCTOR', 'NURSE'] } },
        });
        resource = row ? mapPractitioner(row) : null;
        break;
      }
      case 'Organization': {
        const row = await this.prisma.client.tenant.findFirst({ where: { id: tenantId } });
        resource = row ? mapOrganization(row) : null;
        break;
      }
      case 'Appointment': {
        const row = await this.prisma.client.appointment.findFirst({ where: { id, tenant_id: tenantId } });
        resource = row ? mapAppointment(row) : null;
        break;
      }
      case 'Encounter': {
        const row = await this.prisma.client.appointment.findFirst({ where: { id, tenant_id: tenantId } });
        resource = row ? mapEncounter(row) : null;
        break;
      }
      case 'Condition': {
        const row = await this.prisma.client.diagnosis.findFirst({
          where: { id, tenant_id: tenantId },
          include: { soap_note: { select: { patient_id: true } } },
        });
        resource = row ? mapCondition(row) : null;
        break;
      }
      case 'AllergyIntolerance': {
        const row = await this.prisma.client.allergy.findFirst({ where: { id, tenant_id: tenantId } });
        resource = row ? mapAllergyIntolerance(row) : null;
        break;
      }
      case 'Observation': {
        // Observation ids are "<vitalSignId>-<vital>"; look up by the vital id prefix.
        const vitalId = id.includes('-') ? id.slice(0, id.lastIndexOf('-')) : id;
        const row = await this.prisma.client.vitalSign.findFirst({ where: { id: vitalId, tenant_id: tenantId } });
        if (row) {
          const obs = mapObservationsFromVital(row);
          resource = obs.find((o) => o.id === id) || obs[0] || null;
        }
        break;
      }
      case 'MedicationRequest': {
        const row = await this.prisma.client.prescriptionItem.findFirst({
          where: { id, tenant_id: tenantId },
          include: { prescription: true },
        });
        resource = row ? mapMedicationRequest(row) : null;
        break;
      }
      case 'ServiceRequest': {
        const row = await this.prisma.client.labOrder.findFirst({ where: { id, tenant_id: tenantId } });
        resource = row ? mapServiceRequest(row) : null;
        break;
      }
      case 'DiagnosticReport': {
        const row = await this.prisma.client.labResult.findFirst({
          where: { id, tenant_id: tenantId },
          include: { lab_order: true },
        });
        resource = row ? mapDiagnosticReport(row) : null;
        break;
      }
      case 'DocumentReference': {
        const row = await this.prisma.client.document.findFirst({ where: { id, tenant_id: tenantId } });
        resource = row ? mapDocumentReference(row) : null;
        break;
      }
      default:
        throw new NotFoundException('Unsupported resource type: ' + String(resourceType));
    }

    if (!resource) {
      throw new NotFoundException(resourceType + ' not found: ' + id);
    }
    return resource;
  }

  // ── Write slice: Observation create ─────────────────────────────────────
  //
  // Narrow, safe FHIR write: POST /fhir/Observation maps ONE inbound FHIR
  // Observation onto the domain VitalSign model and creates one vital_signs
  // row. Field-mapping decisions (inbound FHIR -> domain):
  //
  //   status            required; only 'final' is accepted. vital_signs has
  //                     no status column and the read mapper always emits
  //                     'final', so other FHIR statuses are rejected (400)
  //                     rather than silently coerced.
  //   code.coding       must carry system 'http://loinc.org' with one of the
  //                     seven vital LOINC codes (VITAL_FIELD_BY_LOINC). The
  //                     code selects the domain column (e.g. 8867-4 ->
  //                     heart_rate). Any other code is rejected (400), never
  //                     silently dropped.
  //   value[x]          exactly one of valueQuantity / valueInteger. Units
  //                     are validated against the LOINC code's UCUM unit (no
  //                     unit conversion is attempted). Int columns
  //                     (heart_rate, systolic_bp, diastolic_bp,
  //                     oxygen_saturation) require whole numbers. valueString
  //                     and the other value types have no domain target and
  //                     are rejected.
  //   subject           required; 'Patient/<id>' is resolved WITHIN THE
  //                     CURRENT TENANT. Unknown and cross-tenant ids are both
  //                     404 (a miss never reveals existence across tenants).
  //   effectiveDateTime recorded_at (effectivePeriod.start accepted as
  //                     fallback); defaults to now() when absent.
  //   id/meta/...       ignored — the server assigns the row id (uuid);
  //                     client-supplied ids are not trusted.
  //
  // The created row is re-mapped through the READ mapper
  // (mapObservationsFromVital) so the 201 response is a valid FHIR
  // Observation with the canonical '<vitalSignId>-<vital>' id, and the write
  // is audited as FHIR_OBSERVATION_CREATE (target vital_signs), following the
  // EmrService convention of service-managed audit entries (the URL-based
  // AuditInterceptor has no /fhir mapping).

  async createObservation(input: unknown): Promise<FhirResource> {
    const tenantId = this.tenantId();
    const parsed = this.parseObservationInput(input);

    // Resolve the subject Patient within the current tenant (tenant_id is
    // predicated explicitly; RLS is the second line of defense).
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: parsed.patientId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found: ' + parsed.patientId);
    }

    const userId = TenantContext.getUserId();
    const data: Record<string, unknown> = {
      tenant_id: tenantId, // defense in depth on top of RLS
      patient_id: patient.id,
      recorded_at: parsed.recordedAt,
      [parsed.field]: parsed.value,
      created_by: userId ?? null,
      updated_by: userId ?? null,
    };
    const row = (await this.prisma.client.vitalSign.create({ data: data as any })) as VitalSignRow;

    // Audit the write (service-managed, EmrService convention). AuditService.log
    // swallows its own failures, so this can never break the clinical request.
    await this.audit.log({
      tenantId,
      userId,
      action: 'FHIR_OBSERVATION_CREATE',
      targetTable: 'vital_signs',
      targetId: row.id,
      newValue: {
        patient_id: parsed.patientId,
        loinc: parsed.loinc,
        field: parsed.field,
        value: parsed.value,
        unit: parsed.unit,
        recorded_at: parsed.recordedAt.toISOString(),
      },
    });

    // Reuse the read mapper so the response is a valid FHIR Observation.
    const created = mapObservationsFromVital(row).find((o) => o.id === row.id + '-' + parsed.field);
    if (!created) {
      throw new InternalServerErrorException('Created Observation could not be mapped for the response');
    }
    return created;
  }

  /**
   * Validates an untrusted inbound FHIR Observation body and maps it onto the
   * domain write target. Never trusts the body: every accepted field is
   * type- and value-checked, and anything this narrow slice cannot represent
   * is rejected with 400 rather than silently dropped.
   */
  private parseObservationInput(input: unknown): ObservationWriteInput {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new BadRequestException('Body must be a FHIR Observation JSON object');
    }
    const body = input as Record<string, unknown>;

    if (body.resourceType !== 'Observation') {
      throw new BadRequestException("resourceType must be 'Observation'");
    }

    // status: required; only 'final' is representable in the domain model.
    if (body.status === undefined || body.status === null) {
      throw new BadRequestException('status is required');
    }
    if (body.status !== 'final') {
      throw new BadRequestException("status must be 'final' (the domain vital_signs model has no observation status)");
    }

    // components carry their own code/value[x]; this slice cannot represent them.
    if (body.component !== undefined && body.component !== null) {
      throw new BadRequestException('Observation.component is not supported by this FHIR slice');
    }

    const spec = this.parseObservationCode(body.code);
    const value = this.parseObservationValue(body, spec);
    const patientId = this.parseObservationSubject(body.subject);
    const recordedAt = this.parseObservationTiming(body);

    return {
      patientId,
      field: spec.field,
      value,
      recordedAt,
      loinc: spec.loinc,
      display: spec.display,
      unit: spec.unit,
    };
  }

  /** code -> domain column: requires a LOINC coding for one of the seven vitals. */
  private parseObservationCode(code: unknown): VitalFieldSpec {
    if (typeof code !== 'object' || code === null) {
      throw new BadRequestException('code is required (CodeableConcept)');
    }
    const codings = (code as Record<string, unknown>).coding;
    if (!Array.isArray(codings) || codings.length === 0) {
      throw new BadRequestException('code.coding is required');
    }
    for (const coding of codings) {
      if (typeof coding !== 'object' || coding === null) continue;
      const c = coding as Record<string, unknown>;
      if (c.system !== 'http://loinc.org' || typeof c.code !== 'string') continue;
      const spec = VITAL_FIELD_BY_LOINC[c.code];
      if (spec) return spec;
    }
    throw new BadRequestException(
      'code.coding must reference a supported LOINC vital code: ' + Object.keys(VITAL_FIELD_BY_LOINC).join(', '),
    );
  }

  /** value[x]: exactly one of valueQuantity / valueInteger; units must agree with the code. */
  private parseObservationValue(body: Record<string, unknown>, spec: VitalFieldSpec): number {
    const present = (key: string) => body[key] !== undefined && body[key] !== null;
    const hasQuantity = present('valueQuantity');
    const hasInteger = present('valueInteger');
    if (hasQuantity && hasInteger) {
      throw new BadRequestException('Provide exactly one value[x] (got both valueQuantity and valueInteger)');
    }
    // Reject the value types that have no domain target instead of dropping them.
    const unsupportedTypes = [
      'valueString', 'valueBoolean', 'valueRange', 'valueSampledData',
      'valueDateTime', 'valuePeriod', 'valueTime', 'valueCodeableConcept',
    ].filter(present);
    if (unsupportedTypes.length > 0) {
      throw new BadRequestException(unsupportedTypes[0] + ' has no domain target in this FHIR slice');
    }
    if (hasQuantity) {
      const q = body.valueQuantity;
      if (typeof q !== 'object' || q === null) {
        throw new BadRequestException('valueQuantity must be an object');
      }
      const qty = q as Record<string, unknown>;
      const value = qty.value;
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new BadRequestException('valueQuantity.value must be a finite number');
      }
      // No unit conversion is attempted: an inbound unit/code that disagrees
      // with the LOINC code's UCUM unit is rejected.
      for (const key of ['unit', 'code']) {
        if (qty[key] !== undefined && qty[key] !== null && qty[key] !== spec.unit) {
          throw new BadRequestException(
            'valueQuantity.' + key + ' must be ' + spec.unit + ' for LOINC ' + spec.loinc + ' (no unit conversion is performed)',
          );
        }
      }
      if (qty.system !== undefined && qty.system !== null && qty.system !== 'http://unitsofmeasure.org') {
        throw new BadRequestException('valueQuantity.system must be http://unitsofmeasure.org');
      }
      this.assertNumericKind(value, spec, 'valueQuantity.value');
      return value;
    }
    if (hasInteger) {
      const value = body.valueInteger;
      if (typeof value !== 'number' || !Number.isInteger(value)) {
        throw new BadRequestException('valueInteger must be an integer');
      }
      this.assertNumericKind(value, spec, 'valueInteger');
      return value;
    }
    throw new BadRequestException('A value[x] is required (valueQuantity or valueInteger)');
  }

  private assertNumericKind(value: number, spec: VitalFieldSpec, label: string): void {
    if (spec.integer && !Number.isInteger(value)) {
      throw new BadRequestException(label + ' must be a whole number for ' + spec.display + ' (domain column is integer)');
    }
  }

  /** subject -> patient id: must be a local 'Patient/<id>' reference. */
  private parseObservationSubject(subject: unknown): string {
    if (typeof subject !== 'object' || subject === null) {
      throw new BadRequestException('subject is required (a Patient reference)');
    }
    const reference = (subject as Record<string, unknown>).reference;
    if (typeof reference !== 'string' || !/^Patient\/[A-Za-z0-9_-]+$/.test(reference)) {
      throw new BadRequestException("subject.reference must be of the form 'Patient/<id>'");
    }
    return reference.slice('Patient/'.length);
  }

  /** effectiveDateTime (or effectivePeriod.start) -> recorded_at; defaults to now. */
  private parseObservationTiming(body: Record<string, unknown>): Date {
    const period = body.effectivePeriod;
    const hasDateTime = body.effectiveDateTime !== undefined && body.effectiveDateTime !== null;
    const raw = hasDateTime
      ? body.effectiveDateTime
      : typeof period === 'object' && period !== null
        ? (period as Record<string, unknown>).start
        : undefined;
    if (raw === undefined || raw === null) {
      return new Date();
    }
    if (typeof raw !== 'string') {
      throw new BadRequestException('effectiveDateTime must be an ISO datetime string');
    }
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException('effectiveDateTime is not a valid datetime: ' + raw);
    }
    return d;
  }
}
