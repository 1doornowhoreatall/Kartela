// Kartela.al FHIR R4 — service (Phase 0 cycle 6; Observation/Condition/AllergyIntolerance/
// MedicationRequest/ServiceRequest write slices).
//
// Queries the tenant-scoped Prisma client (this.prisma.client.*) and maps domain
// rows to FHIR resources via the pure mappers. Every query is tenant_id-predicated
// (defense in depth on top of RLS). Reads are read-only (no update/delete); the
// write slices are create-only: Observation -> VitalSign, Condition -> Diagnosis,
// AllergyIntolerance -> Allergy, MedicationRequest -> Prescription +
// PrescriptionItem, ServiceRequest -> LabOrder (see createObservation /
// createCondition / createAllergyIntolerance / createMedicationRequest /
// createServiceRequest below), tenant-scoped and audited.

import { Injectable, NotFoundException, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { TenantContext } from '../../common/context/tenant-context.js';
import {
  mapPatient, mapPractitioner, mapOrganization, mapAppointment, mapEncounter,
  mapCondition, mapAllergyIntolerance, mapObservationsFromVital,
  mapMedicationRequest, mapServiceRequest, mapDiagnosticReport, mapDocumentReference,
  VITAL_FIELD_BY_LOINC, VitalFieldSpec,
} from './fhir-mappers.js';
import {
  FhirResource, SupportedResource, ObservationWriteInput, VitalSignRow,
  ConditionWriteInput, AllergyIntoleranceWriteInput, DiagnosisRow, AllergyRow,
  MedicationRequestWriteInput, ServiceRequestWriteInput,
  PrescriptionItemRow, LabOrderRow,
} from './fhir.types.js';

// ── Condition / AllergyIntolerance write registries (FHIR write slice) ──────
//
// Accepted value sets (lead-specified for the cycle-15 slice):
//
//   Condition clinicalStatus: active | remission | resolved | inactive. Stored
//   upper-cased on diagnoses.status (a free String column). NOTE: the READ
//   mapper (CONDITION_STATUS) only knows ACTIVE / RESOLVED / CHRONIC and falls
//   back to 'active', so REMISSION / INACTIVE read back as 'active' — reads
//   stay byte-identical in this cycle; the stored value is exact.
//   Accepting clinicalStatus (the R4 element) or a plain status string alias.
//
//   AllergyIntolerance clinicalStatus: active | unconfirmed | inactive |
//   entered-in-error | no-known. The domain Allergy model has NO status column
//   (the read mapper never emits a status), so only 'active' can be written —
//   any other valid code is rejected (400), mirroring the Observation
//   'final'-only rule. Accepting clinicalStatus or a plain status string alias.
//
//   AllergyIntolerance.category: food | drug | environment | biologic. 'drug'
//   is the slice's code; 'medication' (the canonical R4 code, and the one the
//   READ mapper emits) is accepted as a synonym so re-mapped reads round-trip.
//   The domain Allergy model has no category column (reads infer it from the
//   allergen name), so validated categories are echoed to the audit log only.
//
//   AllergyIntolerance.criticality (R4): low | high | unable-to-assess, mapped
//   to the domain severity (low->MILD, high->SEVERE, unable-to-assess->MODERATE;
//   the READ mapper maps MILD/MODERATE->low and SEVERE/FATAL->high). Default
//   severity is MODERATE, the domain column default.
//
//   verificationStatus (both resources): only 'confirmed' is representable
//   (the domain has no verification column; reads always report 'confirmed'),
//   so any other value is rejected rather than silently dropped.

const ICD10_SYSTEM = 'http://hl7.org/fhir/sid/icd-10';
const VERIFIED_STATUS = 'confirmed';

const CONDITION_CLINICAL_STATUSES = ['active', 'remission', 'resolved', 'inactive'];
const ALLERGY_CLINICAL_STATUSES = ['active', 'unconfirmed', 'inactive', 'entered-in-error', 'no-known'];
const ALLERGY_CATEGORIES = ['food', 'drug', 'medication', 'environment', 'biologic'];
const ALLERGY_CRITICALITIES = ['low', 'high', 'unable-to-assess'];

const ALLERGY_CRITICALITY_TO_SEVERITY: Record<string, string> = {
  low: 'MILD',
  high: 'SEVERE',
  'unable-to-assess': 'MODERATE',
};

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

  // ── Write slice: Condition create ─────────────────────────────────────
  //
  // POST /fhir/Condition maps ONE inbound FHIR Condition onto the domain
  // Diagnosis model. A Diagnosis row must belong to a SOAP note (required
  // relation) and the domain has no "diagnosis outside a note" path, so this
  // slice follows the domain's own EmrService.createSoap convention: one
  // container appointment (COMPLETED, 'Direct Clinical Consultation') + one
  // DRAFT SOAP note are created for the subject patient, and the diagnosis is
  // attached to that note. Field mapping (inbound FHIR -> domain):
  //
  //   clinicalStatus (or the plain 'status' alias)  required; active /
  //     remission / resolved / inactive (the slice value set). Stored
  //     upper-cased (ACTIVE / REMISSION / RESOLVED / INACTIVE) on
  //     diagnoses.status (a free String column).
  //   code.coding     must carry system 'http://hl7.org/fhir/sid/icd-10'
  //     (the system the read mapper emits) with a non-empty code ->
  //     diagnoses.icd10_code. code.text (else the coding display) is required
  //     as the domain description (a required column).
  //   subject         required; 'Patient/<id>' is resolved WITHIN THE
  //     CURRENT TENANT. Unknown and cross-tenant ids are both 404 (a miss
  //     never reveals existence across tenants).
  //   recordedDate    -> diagnoses.created_at; defaults to now() when absent.
  //   verificationStatus  only 'confirmed' is representable (rejected else).
  //   id/meta/...       ignored — the server assigns the row id (uuid).
  //
  // The created row is re-mapped through the READ mapper (mapCondition) so the
  // 201 response is a valid FHIR Condition with the canonical row id, and the
  // write is audited as FHIR_CONDITION_CREATE (target diagnoses), following the
  // EmrService convention of service-managed audit entries.

  async createCondition(input: unknown): Promise<FhirResource> {
    const tenantId = this.tenantId();
    const parsed = this.parseConditionInput(input);

    // Resolve the subject Patient within the current tenant (tenant_id is
    // predicated explicitly; RLS is the second line of defense).
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: parsed.patientId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found: ' + parsed.patientId);
    }

    // The domain SOAP note requires a doctor; attribute the container note to
    // the authenticated user (the route is gated to clinical roles).
    const userId = TenantContext.getUserId();
    if (!userId) {
      throw new BadRequestException('User context is required to record a diagnosis (the domain SOAP note requires a doctor)');
    }

    // Container SOAP-note scaffolding, mirroring EmrService.createSoap's
    // direct-consultation path (a diagnosis cannot exist outside a note).
    const appointment = await this.prisma.client.appointment.create({
      data: {
        tenant_id: tenantId,
        patient_id: patient.id,
        doctor_id: userId,
        scheduled_at: new Date(),
        status: 'COMPLETED',
        reason: 'Direct Clinical Consultation',
      } as any,
    });
    const note = await this.prisma.client.sOAPNote.create({
      data: {
        tenant_id: tenantId,
        patient_id: patient.id,
        appointment_id: appointment.id,
        doctor_id: userId,
        subjective: 'Not provided (FHIR Condition import)',
        objective: 'Not provided (FHIR Condition import)',
        assessment: parsed.description,
        plan: 'Not provided (FHIR Condition import)',
      } as any,
    });
    const row = (await this.prisma.client.diagnosis.create({
      data: {
        tenant_id: tenantId, // defense in depth on top of RLS
        soap_note_id: note.id,
        icd10_code: parsed.icd10Code,
        description: parsed.description,
        status: parsed.status,
        ...(parsed.recordedAt ? { created_at: parsed.recordedAt } : {}),
        created_by: userId,
      } as any,
    })) as DiagnosisRow;

    // Audit the write (service-managed, EmrService convention). AuditService.log
    // swallows its own failures, so this can never break the clinical request.
    await this.audit.log({
      tenantId,
      userId,
      action: 'FHIR_CONDITION_CREATE',
      targetTable: 'diagnoses',
      targetId: row.id,
      newValue: {
        patient_id: parsed.patientId,
        icd10_code: parsed.icd10Code,
        description: parsed.description,
        status: parsed.status,
        soap_note_id: note.id,
        appointment_id: appointment.id,
      },
    });

    // Reuse the read mapper so the response is a valid FHIR Condition.
    return mapCondition({ ...row, soap_note: { patient_id: patient.id } });
  }

  // ── Write slice: AllergyIntolerance create ────────────────────────────
  //
  // POST /fhir/AllergyIntolerance maps ONE inbound FHIR AllergyIntolerance
  // onto the domain Allergy model. Field mapping (inbound FHIR -> domain):
  //
  //   clinicalStatus (or the plain 'status' alias)  required; the slice value
  //     set is active / unconfirmed / inactive / entered-in-error / no-known,
  //     but only 'active' is writable: the domain Allergy model has no status
  //     column and the read mapper never emits one (mirrors the Observation
  //     'final'-only rule; anything else is 400, never silently coerced).
  //   category        required; food / drug / environment / biologic (plus the
  //     canonical R4 synonym 'medication'). The domain has no category column
  //     (reads infer it from the allergen name), so validated categories are
  //     echoed to the audit log only.
  //   code            required; the allergen name is code.text (else the first
  //     code.coding[].display) — the domain allergen is free text.
  //   patient         required; 'Patient/<id>' resolved WITHIN THE CURRENT
  //     TENANT (unknown and cross-tenant ids are both 404). A subject
  //     reference is accepted as an alias when patient is absent.
  //   criticality     optional; low->MILD, high->SEVERE,
  //     unable-to-assess->MODERATE (default MODERATE, the column default).
  //   note[]          free text joined into the domain reaction column.
  //   recordedDate    -> noted_at; defaults to now() when absent.
  //   reaction        the structured FHIR element has no clean domain target
  //     in this slice and is rejected (use criticality + note[] instead).
  //   verificationStatus  only 'confirmed' is representable (rejected else).
  //   id/meta/...       ignored — the server assigns the row id (uuid).
  //
  // A duplicate (tenant, patient, allergen) violates the domain unique
  // constraint and is mapped to 400, exactly like AllergyService.create.
  // The created row is re-mapped through the READ mapper
  // (mapAllergyIntolerance) so the 201 response is a valid FHIR
  // AllergyIntolerance with the canonical row id, and the write is audited as
  // FHIR_ALLERGY_CREATE (target allergies).

  async createAllergyIntolerance(input: unknown): Promise<FhirResource> {
    const tenantId = this.tenantId();
    const parsed = this.parseAllergyIntoleranceInput(input);

    // Resolve the patient within the current tenant (tenant_id is predicated
    // explicitly; RLS is the second line of defense).
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: parsed.patientId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found: ' + parsed.patientId);
    }

    const userId = TenantContext.getUserId();

    let row: AllergyRow;
    try {
      row = (await this.prisma.client.allergy.create({
        data: {
          tenant_id: tenantId, // defense in depth on top of RLS
          patient_id: patient.id,
          allergen: parsed.allergen,
          severity: parsed.severity,
          reaction: parsed.reaction,
          noted_at: parsed.notedAt,
          created_by: userId ?? null,
        } as any,
      })) as AllergyRow;
    } catch (err) {
      // @@unique([tenant_id, patient_id, allergen]) — same semantics as
      // AllergyService.create: a duplicate is a client conflict, not a leak.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new BadRequestException('An allergy to this allergen already exists for the patient.');
      }
      throw err;
    }

    // Audit the write (service-managed, EmrService convention).
    await this.audit.log({
      tenantId,
      userId,
      action: 'FHIR_ALLERGY_CREATE',
      targetTable: 'allergies',
      targetId: row.id,
      newValue: {
        patient_id: parsed.patientId,
        allergen: parsed.allergen,
        severity: parsed.severity,
        categories: parsed.categories,
        noted_at: parsed.notedAt.toISOString(),
      },
    });

    // Reuse the read mapper so the response is a valid FHIR AllergyIntolerance.
    return mapAllergyIntolerance(row);
  }

  // ── Write slice: MedicationRequest create ─────────────────────────────
  //
  // POST /fhir/MedicationRequest maps ONE inbound FHIR MedicationRequest onto
  // the domain Prescription + PrescriptionItem models. The READ mapper maps
  // each prescription ITEM to one MedicationRequest, so this slice creates one
  // DRAFT prescription with exactly one item — mirroring the domain create
  // path (PrescriptionService.create), minus the finalization workflow and
  // digital signature this create-only slice does not cover. Field mapping
  // (inbound FHIR -> domain):
  //
  //   status            required; only 'draft' is accepted. The domain's own
  //                     create path produces DRAFT prescriptions; 'active'
  //                     (FINALIZED) / 'cancelled' are lifecycle states owned by
  //                     the prescription module's workflows and are rejected
  //                     (400) rather than coerced.
  //   intent            required; only 'order' (the domain creates orders and
  //                     the read mapper always emits 'order').
  //   medicationCodeableConcept  required; text (else the first non-empty
  //                     coding display) -> prescription_items.medication_name.
  //   subject           required; 'Patient/<id>' resolved WITHIN THE CURRENT
  //                     TENANT. Unknown and cross-tenant ids are both 404 (a
  //                     miss never reveals existence across tenants).
  //   requester         the prescribing doctor is attributed to the
  //                     authenticated user (like the domain create path); an
  //                     inbound requester reference must name the same user
  //                     (rejected otherwise, never silently overridden).
  //   dosageInstruction required; exactly ONE entry. text -> dosage;
  //                     timing.repeat { frequency, period, periodUnit } ->
  //                     frequency (composed text) + duration_days (period;
  //                     periodUnit must be 'd' — daily intervals only, no unit
  //                     conversion). The domain item requires all three
  //                     columns, so missing timing data is rejected (400).
  //   authoredOn        -> prescriptions.created_at; defaults to now when absent.
  //   id/meta/...       ignored — the server assigns the row ids (uuid).
  //
  // The created rows are re-mapped through the READ mapper
  // (mapMedicationRequest) so the 201 response is a valid FHIR
  // MedicationRequest with the canonical item id, and the write is audited
  // as FHIR_MEDICATIONREQUEST_CREATE (target prescription_items), following
  // the EmrService convention of service-managed audit entries.

  async createMedicationRequest(input: unknown): Promise<FhirResource> {
    const tenantId = this.tenantId();
    const parsed = this.parseMedicationRequestInput(input);

    // Resolve the subject Patient within the current tenant (tenant_id is
    // predicated explicitly; RLS is the second line of defense).
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: parsed.patientId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found: ' + parsed.patientId);
    }

    // The domain prescription requires a doctor; attribute it to the
    // authenticated user (the route is gated to clinical roles).
    const userId = TenantContext.getUserId();
    if (!userId) {
      throw new BadRequestException('User context is required to record a prescription (the domain prescription requires a doctor)');
    }

    // One DRAFT prescription with exactly one item (create-only slice: the
    // finalize/cancel lifecycle stays with the prescription module).
    const prescription = (await this.prisma.client.prescription.create({
      data: {
        tenant_id: tenantId, // defense in depth on top of RLS
        patient_id: patient.id,
        doctor_id: userId,
        soap_note_id: null,
        prescription_status: 'DRAFT',
        is_cancelled: false,
        created_by: userId,
        ...(parsed.authoredOn ? { created_at: parsed.authoredOn } : {}),
      } as any,
    })) as NonNullable<PrescriptionItemRow['prescription']> & { id: string };
    const item = (await this.prisma.client.prescriptionItem.create({
      data: {
        tenant_id: tenantId, // composite tenant FK: must equal the parent's
        prescription_id: prescription.id,
        medication_name: parsed.medicationName,
        active_ingredient: null,
        dosage: parsed.dosage,
        frequency: parsed.frequency,
        duration_days: parsed.durationDays,
        instructions: null,
      } as any,
    })) as PrescriptionItemRow;

    // Audit the write (service-managed, EmrService convention). AuditService.log
    // swallows its own failures, so this can never break the clinical request.
    await this.audit.log({
      tenantId,
      userId,
      action: 'FHIR_MEDICATIONREQUEST_CREATE',
      targetTable: 'prescription_items',
      targetId: item.id,
      newValue: {
        patient_id: parsed.patientId,
        prescription_id: prescription.id,
        medication_name: parsed.medicationName,
        dosage: parsed.dosage,
        frequency: parsed.frequency,
        duration_days: parsed.durationDays,
      },
    });

    // Reuse the READ mapper so the response is a valid FHIR MedicationRequest.
    return mapMedicationRequest({ ...item, prescription } as PrescriptionItemRow);
  }

  // ── Write slice: ServiceRequest create ───────────────────────────────
  //
  // POST /fhir/ServiceRequest maps ONE inbound FHIR ServiceRequest onto the
  // domain LabOrder model, mirroring LabService.createOrder's initial state.
  // Field mapping (inbound FHIR -> domain):
  //
  //   status            required; only 'active' is accepted — the domain
  //                     creates orders in the ORDERED state (which the read
  //                     mapper reports as 'active'); the other lifecycle
  //                     states (draft/on-hold/cancelled/completed/...
  //                     entered-in-error/...) cannot be created and are
  //                     rejected (400), never coerced.
  //   intent            required; only 'order' (the domain creates orders).
  //   code              optional; text (else the first coding display) ->
  //                     lab_orders.notes free text (the READ mapper emits
  //                     code.text = notes || 'Laboratory order'). Absent code
  //                     leaves notes null. The domain's structured LabResult
  //                     tests have no FHIR ServiceRequest target in this
  //                     slice, so the created order has no result rows until
  //                     the lab module records them.
  //   subject           required; 'Patient/<id>' resolved WITHIN THE CURRENT
  //                     TENANT. Unknown and cross-tenant ids are both 404 (a
  //                     miss never reveals existence across tenants).
  //   requester         the ordering clinician is attributed to the
  //                     authenticated user; an inbound requester reference
  //                     must name the same user (rejected otherwise).
  //   authoredOn        -> lab_orders.created_at; defaults to now when absent.
  //   category/occurrence[x]/...  no domain column in this slice; ignored
  //                     (optional elements with no target).
  //   id/meta/...       ignored — the server assigns the row id (uuid).
  //
  // The created row is re-mapped through the READ mapper (mapServiceRequest)
  // so the 201 response is a valid FHIR ServiceRequest with the canonical row
  // id, and the write is audited as FHIR_SERVICEREQUEST_CREATE (target
  // lab_orders), following the EmrService convention of service-managed
  // audit entries.

  async createServiceRequest(input: unknown): Promise<FhirResource> {
    const tenantId = this.tenantId();
    const parsed = this.parseServiceRequestInput(input);

    // Resolve the subject Patient within the current tenant (tenant_id is
    // predicated explicitly; RLS is the second line of defense).
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: parsed.patientId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found: ' + parsed.patientId);
    }

    // The domain lab order requires an ordering clinician; attribute it to
    // the authenticated user (the route is gated to clinical roles).
    const userId = TenantContext.getUserId();
    if (!userId) {
      throw new BadRequestException('User context is required to record a laboratory order (the domain order requires an ordering clinician)');
    }

    const row = (await this.prisma.client.labOrder.create({
      data: {
        tenant_id: tenantId, // defense in depth on top of RLS
        patient_id: patient.id,
        appointment_id: null,
        ordered_by_id: userId,
        status: 'ORDERED',
        notes: parsed.notes,
        ...(parsed.authoredOn ? { created_at: parsed.authoredOn } : {}),
      } as any,
    })) as LabOrderRow;

    // Audit the write (service-managed, EmrService convention).
    await this.audit.log({
      tenantId,
      userId,
      action: 'FHIR_SERVICEREQUEST_CREATE',
      targetTable: 'lab_orders',
      targetId: row.id,
      newValue: {
        patient_id: parsed.patientId,
        notes: parsed.notes,
        status: 'ORDERED',
      },
    });

    // Reuse the read mapper so the response is a valid FHIR ServiceRequest.
    return mapServiceRequest(row);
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
  // ── Condition / AllergyIntolerance write-slice parsers ──────────────────
  // Same validation philosophy as parseObservationInput: every accepted field
  // is type- and value-checked, and anything the slice cannot represent is
  // rejected with 400 rather than silently dropped or coerced.

  private parseConditionInput(input: unknown): ConditionWriteInput {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new BadRequestException('Body must be a FHIR Condition JSON object');
    }
    const body = input as Record<string, unknown>;

    if (body.resourceType !== 'Condition') {
      throw new BadRequestException("resourceType must be 'Condition'");
    }

    const status = this.parseClinicalStatus(body, CONDITION_CLINICAL_STATUSES);
    this.parseVerifiedStatus(body);
    const { icd10Code, description } = this.parseConditionCode(body.code);
    const patientId = this.parsePatientReference(body.subject, 'subject');
    const recordedAt = this.parseRecordedDate(body);

    return {
      patientId,
      icd10Code,
      description,
      status: status.toUpperCase(),
      recordedAt,
    };
  }

  private parseAllergyIntoleranceInput(input: unknown): AllergyIntoleranceWriteInput {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new BadRequestException('Body must be a FHIR AllergyIntolerance JSON object');
    }
    const body = input as Record<string, unknown>;

    if (body.resourceType !== 'AllergyIntolerance') {
      throw new BadRequestException("resourceType must be 'AllergyIntolerance'");
    }

    // status: validated against the slice value set first, then restricted to
    // 'active' (the domain Allergy model has no status column).
    const status = this.parseClinicalStatus(body, ALLERGY_CLINICAL_STATUSES);
    if (status !== 'active') {
      throw new BadRequestException(
        "status must be 'active' (the domain Allergy model has no status column; 'unconfirmed'/'inactive'/'entered-in-error'/'no-known' records cannot be represented by this write slice)",
      );
    }
    this.parseVerifiedStatus(body);

    // The structured reaction element has no clean domain target in this slice.
    if (body.reaction !== undefined && body.reaction !== null) {
      throw new BadRequestException(
        'reaction is not supported by this FHIR slice (use criticality for severity and note[] for reaction text)',
      );
    }

    const categories = this.parseAllergyCategories(body.category);
    const allergen = this.parseAllergyCode(body.code);
    const severity = this.parseAllergySeverity(body.criticality);
    const reaction = this.parseAllergyNotes(body.note);

    // R4 requires patient; a subject reference is accepted as an alias.
    let patientId: string | null = null;
    if (body.patient !== undefined && body.patient !== null) {
      patientId = this.parsePatientReference(body.patient, 'patient');
    } else if (body.subject !== undefined && body.subject !== null) {
      patientId = this.parsePatientReference(body.subject, 'subject');
    }
    if (!patientId) {
      throw new BadRequestException('patient is required (a Patient reference)');
    }

    const recordedAt = this.parseRecordedDate(body);

    return {
      patientId,
      allergen,
      severity,
      reaction,
      notedAt: recordedAt ?? new Date(),
      categories,
    };
  }

  /**
   * Clinical status for Condition/AllergyIntolerance creates. The R4 element
   * is clinicalStatus (CodeableConcept); a plain status string is accepted as
   * a narrow-slice alias and both must agree when both are present.
   */
  private parseClinicalStatus(body: Record<string, unknown>, valid: string[]): string {
    let fromConcept: string | null = null;
    const cc = body.clinicalStatus;
    if (cc !== undefined && cc !== null) {
      if (typeof cc !== 'object' || Array.isArray(cc)) {
        throw new BadRequestException('clinicalStatus must be a CodeableConcept object');
      }
      const codings = (cc as Record<string, unknown>).coding;
      if (Array.isArray(codings)) {
        for (const coding of codings) {
          if (typeof coding !== 'object' || coding === null) continue;
          const code = (coding as Record<string, unknown>).code;
          if (typeof code === 'string' && valid.includes(code)) {
            fromConcept = code;
            break;
          }
        }
      }
      if (!fromConcept) {
        const text = (cc as Record<string, unknown>).text;
        if (typeof text === 'string' && valid.includes(text.trim())) {
          fromConcept = text.trim();
        }
      }
      if (!fromConcept) {
        throw new BadRequestException('clinicalStatus.coding must use one of: ' + valid.join(', '));
      }
    }

    let fromStatus: string | null = null;
    const st = body.status;
    if (st !== undefined && st !== null) {
      if (typeof st !== 'string') {
        throw new BadRequestException('status must be a string');
      }
      if (!valid.includes(st)) {
        throw new BadRequestException('status must be one of: ' + valid.join(', '));
      }
      fromStatus = st;
    }

    if (fromConcept && fromStatus && fromConcept !== fromStatus) {
      throw new BadRequestException('clinicalStatus and status disagree (' + fromConcept + ' vs ' + fromStatus + ')');
    }

    const result = fromConcept ?? fromStatus;
    if (!result) {
      throw new BadRequestException('clinicalStatus (or status) is required (one of: ' + valid.join(', ') + ')');
    }
    return result;
  }

  /** verificationStatus: only the confirmed state is representable in the domain. */
  private parseVerifiedStatus(body: Record<string, unknown>): void {
    const vs = body.verificationStatus;
    if (vs === undefined || vs === null) return;
    if (typeof vs !== 'object' || Array.isArray(vs)) {
      throw new BadRequestException('verificationStatus must be a CodeableConcept object');
    }
    const codings = (vs as Record<string, unknown>).coding;
    if (!Array.isArray(codings) || codings.length === 0) {
      throw new BadRequestException('verificationStatus.coding is required');
    }
    const codes = codings
      .filter((coding) => typeof coding === 'object' && coding !== null)
      .map((coding) => (coding as Record<string, unknown>).code)
      .filter((code): code is string => typeof code === 'string');
    if (!codes.includes(VERIFIED_STATUS)) {
      throw new BadRequestException(
        "verificationStatus must be '" + VERIFIED_STATUS + "' (the domain has no verification status; reads always report 'confirmed')",
      );
    }
  }

  /** code -> domain icd10_code + description (ICD-10 system required). */
  private parseConditionCode(code: unknown): { icd10Code: string; description: string } {
    if (typeof code !== 'object' || code === null) {
      throw new BadRequestException('code is required (CodeableConcept)');
    }
    const codings = (code as Record<string, unknown>).coding;
    if (!Array.isArray(codings) || codings.length === 0) {
      throw new BadRequestException('code.coding is required');
    }
    let icd10Code: string | null = null;
    let codingDisplay: string | null = null;
    for (const coding of codings) {
      if (typeof coding !== 'object' || coding === null) continue;
      const c = coding as Record<string, unknown>;
      if (c.system !== ICD10_SYSTEM || typeof c.code !== 'string' || !c.code.trim()) continue;
      if (!icd10Code) icd10Code = c.code.trim();
      if (!codingDisplay && typeof c.display === 'string' && c.display.trim()) {
        codingDisplay = c.display.trim();
      }
    }
    if (!icd10Code) {
      throw new BadRequestException("code.coding must include an ICD-10 coding (system '" + ICD10_SYSTEM + "')");
    }
    const text = typeof (code as Record<string, unknown>).text === 'string'
      ? ((code as Record<string, unknown>).text as string).trim()
      : '';
    const description = text || codingDisplay || '';
    if (!description) {
      throw new BadRequestException('code.text (or code.coding[].display) is required as the diagnosis description');
    }
    return { icd10Code, description };
  }

  /** category -> validated R4 category list (domain has no column; audit echo only). */
  private parseAllergyCategories(category: unknown): string[] {
    if (!Array.isArray(category) || category.length === 0) {
      throw new BadRequestException(
        'category is required (a non-empty array; one of: ' + ALLERGY_CATEGORIES.join(', ') + ')',
      );
    }
    const out: string[] = [];
    for (const c of category) {
      if (typeof c !== 'string' || !ALLERGY_CATEGORIES.includes(c)) {
        throw new BadRequestException(
          'category must contain only: ' + ALLERGY_CATEGORIES.join(', '),
        );
      }
      if (!out.includes(c)) out.push(c);
    }
    return out;
  }

  /** code -> domain allergen free text (the read mapper emits code.text only). */
  private parseAllergyCode(code: unknown): string {
    if (typeof code !== 'object' || code === null) {
      throw new BadRequestException('code is required (CodeableConcept)');
    }
    const c = code as Record<string, unknown>;
    if (typeof c.text === 'string' && c.text.trim()) {
      return c.text.trim();
    }
    const codings = c.coding;
    if (Array.isArray(codings)) {
      for (const coding of codings) {
        if (typeof coding !== 'object' || coding === null) continue;
        const display = (coding as Record<string, unknown>).display;
        if (typeof display === 'string' && display.trim()) {
          return display.trim();
        }
      }
    }
    throw new BadRequestException('code.text (or code.coding[].display) is required as the allergen name');
  }

  /** criticality -> domain severity (documented mapping; default MODERATE). */
  private parseAllergySeverity(criticality: unknown): string {
    if (criticality === undefined || criticality === null) return 'MODERATE';
    if (typeof criticality !== 'string' || !ALLERGY_CRITICALITIES.includes(criticality)) {
      throw new BadRequestException(
        'criticality must be one of: ' + ALLERGY_CRITICALITIES.join(', '),
      );
    }
    return ALLERGY_CRITICALITY_TO_SEVERITY[criticality];
  }

  /** note[] -> domain reaction free text (joined); null when absent/empty. */
  private parseAllergyNotes(note: unknown): string | null {
    if (note === undefined || note === null) return null;
    if (!Array.isArray(note)) {
      throw new BadRequestException('note must be an array of Annotation objects');
    }
    const texts: string[] = [];
    for (const n of note) {
      if (typeof n !== 'object' || n === null) {
        throw new BadRequestException('note entries must be objects with a text');
      }
      const t = (n as Record<string, unknown>).text;
      if (t === undefined || t === null) continue;
      if (typeof t !== 'string' || !t.trim()) {
        throw new BadRequestException('note.text must be a non-empty string');
      }
      texts.push(t.trim());
    }
    return texts.length > 0 ? texts.join('; ') : null;
  }

  /** A local 'Patient/<id>' reference (same form as the Observation slice). */
  private parsePatientReference(value: unknown, label: string): string {
    if (typeof value !== 'object' || value === null) {
      throw new BadRequestException(label + ' is required (a Patient reference)');
    }
    const reference = (value as Record<string, unknown>).reference;
    if (typeof reference !== 'string' || !/^Patient\/[A-Za-z0-9_-]+$/.test(reference)) {
      throw new BadRequestException(label + ".reference must be of the form 'Patient/<id>'");
    }
    return reference.slice('Patient/'.length);
  }

  /** recordedDate -> created_at / noted_at; undefined when absent. */
  private parseRecordedDate(body: Record<string, unknown>): Date | undefined {
    const raw = body.recordedDate;
    if (raw === undefined || raw === null) return undefined;
    if (typeof raw !== 'string') {
      throw new BadRequestException('recordedDate must be an ISO datetime string');
    }
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException('recordedDate is not a valid datetime: ' + raw);
    }
    return d;
  }

  // ── MedicationRequest / ServiceRequest write-slice parsers ────────────
  // Same validation philosophy as the other write slices: every accepted field
  // is type- and value-checked, and anything the slice cannot represent is
  // rejected with 400 rather than silently dropped or coerced.

  private parseMedicationRequestInput(input: unknown): MedicationRequestWriteInput {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new BadRequestException('Body must be a FHIR MedicationRequest JSON object');
    }
    const body = input as Record<string, unknown>;

    if (body.resourceType !== 'MedicationRequest') {
      throw new BadRequestException("resourceType must be 'MedicationRequest'");
    }

    // status: required; only 'draft' is creatable — finalized/cancelled are
    // lifecycle states owned by the prescription module's workflows.
    if (body.status === undefined || body.status === null) {
      throw new BadRequestException('status is required');
    }
    if (body.status !== 'draft') {
      throw new BadRequestException(
        "status must be 'draft' (this create-only slice creates DRAFT prescriptions; 'active'/'cancelled'/'on-hold'/'entered-in-error'/'stopped' are lifecycle states that cannot be created here)",
      );
    }

    // intent: required; only 'order' (the domain creates orders and the read
    // mapper always emits 'order').
    if (body.intent === undefined || body.intent === null) {
      throw new BadRequestException('intent is required');
    }
    if (body.intent !== 'order') {
      throw new BadRequestException("intent must be 'order' (the domain prescription model represents orders only)");
    }

    const medicationName = this.parseMedicationName(body.medicationCodeableConcept);
    const patientId = this.parsePatientReference(body.subject, 'subject');
    this.assertRequesterIsAuthenticatedUser(body.requester);
    const dosage = this.parseDosageInstruction(body.dosageInstruction);
    const authoredOn = this.parseAuthoredOn(body);

    return {
      patientId,
      medicationName,
      dosage: dosage.dosage,
      frequency: dosage.frequency,
      durationDays: dosage.durationDays,
      authoredOn,
    };
  }

  private parseServiceRequestInput(input: unknown): ServiceRequestWriteInput {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new BadRequestException('Body must be a FHIR ServiceRequest JSON object');
    }
    const body = input as Record<string, unknown>;

    if (body.resourceType !== 'ServiceRequest') {
      throw new BadRequestException("resourceType must be 'ServiceRequest'");
    }

    // status: required; only 'active' is creatable — the domain creates orders
    // in the ORDERED state (which the read mapper reports as 'active'); the
    // other lifecycle states cannot be created.
    if (body.status === undefined || body.status === null) {
      throw new BadRequestException('status is required');
    }
    if (body.status !== 'active') {
      throw new BadRequestException(
        "status must be 'active' (this create-only slice creates orders in the domain ORDERED state; 'draft'/'on-hold'/'cancelled'/'completed'/'entered-in-error'/'revoked'/'stopped' cannot be created here)",
      );
    }

    // intent: required; only 'order' (the domain creates orders).
    if (body.intent === undefined || body.intent === null) {
      throw new BadRequestException('intent is required');
    }
    if (body.intent !== 'order') {
      throw new BadRequestException("intent must be 'order' (the domain laboratory-order model represents orders only)");
    }

    const patientId = this.parsePatientReference(body.subject, 'subject');
    this.assertRequesterIsAuthenticatedUser(body.requester);
    const notes = this.parseServiceRequestCode(body.code);
    const authoredOn = this.parseAuthoredOn(body);

    return { patientId, notes, authoredOn };
  }

  /** medicationCodeableConcept -> domain medication_name (text, else coding display). */
  private parseMedicationName(concept: unknown): string {
    if (typeof concept !== 'object' || concept === null) {
      throw new BadRequestException('medicationCodeableConcept is required (CodeableConcept)');
    }
    const c = concept as Record<string, unknown>;
    if (typeof c.text === 'string' && c.text.trim()) {
      return c.text.trim();
    }
    const codings = c.coding;
    if (Array.isArray(codings)) {
      for (const coding of codings) {
        if (typeof coding !== 'object' || coding === null) continue;
        const display = (coding as Record<string, unknown>).display;
        if (typeof display === 'string' && display.trim()) {
          return display.trim();
        }
      }
    }
    throw new BadRequestException('medicationCodeableConcept.text (or coding[].display) is required as the medication name');
  }

  /**
   * dosageInstruction -> domain dosage + frequency + duration_days. The domain
   * prescription item requires all three columns, so the slice requires a
   * single entry with text + timing.repeat; multiple entries have no domain
   * target within one MedicationRequest and are rejected.
   */
  private parseDosageInstruction(di: unknown): { dosage: string; frequency: string; durationDays: number } {
    if (!Array.isArray(di) || di.length === 0) {
      throw new BadRequestException('dosageInstruction is required (the domain prescription item requires dosage, frequency and duration)');
    }
    if (di.length > 1) {
      throw new BadRequestException('this FHIR slice supports exactly one dosageInstruction entry (one MedicationRequest maps to one prescription item)');
    }
    const entry = di[0];
    if (typeof entry !== 'object' || entry === null) {
      throw new BadRequestException('dosageInstruction entries must be objects');
    }
    const e = entry as Record<string, unknown>;
    if (typeof e.text !== 'string' || !e.text.trim()) {
      throw new BadRequestException('dosageInstruction[0].text is required (the domain dosage column is free text)');
    }
    const dosage = e.text.trim();

    if (typeof e.timing !== 'object' || e.timing === null) {
      throw new BadRequestException('dosageInstruction[0].timing is required (the domain requires frequency and duration; send timing.repeat with frequency/period/periodUnit)');
    }
    const timing = e.timing as Record<string, unknown>;
    if (typeof timing.repeat !== 'object' || timing.repeat === null) {
      throw new BadRequestException('dosageInstruction[0].timing.repeat is required (the domain requires frequency and duration)');
    }
    const repeat = timing.repeat as Record<string, unknown>;

    const times = repeat.frequency;
    if (typeof times !== 'number' || !Number.isFinite(times) || times <= 0) {
      throw new BadRequestException('dosageInstruction[0].timing.repeat.frequency must be a positive number (times per period)');
    }
    const period = repeat.period;
    if (typeof period !== 'number' || !Number.isInteger(period) || period <= 0) {
      throw new BadRequestException('dosageInstruction[0].timing.repeat.period must be a positive whole number (the domain duration_days column is an integer)');
    }
    if (repeat.periodUnit !== 'd') {
      throw new BadRequestException("dosageInstruction[0].timing.repeat.periodUnit must be 'd' (this slice supports daily dosing intervals only; no unit conversion is performed)");
    }
    // Deterministic composition of the R4 repeat schedule into the domain's
    // free-text frequency column (periodUnit is 'd', so period is in days).
    const frequency = period === 1
      ? times + ' x per day'
      : times + ' x every ' + period + ' days';
    return { dosage, frequency, durationDays: period };
  }

  /** code -> lab_orders.notes free text (the read mapper emits code.text). */
  private parseServiceRequestCode(code: unknown): string | null {
    if (code === undefined || code === null) return null;
    if (typeof code !== 'object' || code === null) {
      throw new BadRequestException('code must be a CodeableConcept object');
    }
    const c = code as Record<string, unknown>;
    if (typeof c.text === 'string' && c.text.trim()) {
      return c.text.trim();
    }
    const codings = c.coding;
    if (Array.isArray(codings)) {
      for (const coding of codings) {
        if (typeof coding !== 'object' || coding === null) continue;
        const display = (coding as Record<string, unknown>).display;
        if (typeof display === 'string' && display.trim()) {
          return display.trim();
        }
      }
    }
    throw new BadRequestException('code.text (or code.coding[].display) is required when code is present');
  }

  /** authoredOn -> created_at; undefined when absent. */
  private parseAuthoredOn(body: Record<string, unknown>): Date | undefined {
    const raw = body.authoredOn;
    if (raw === undefined || raw === null) return undefined;
    if (typeof raw !== 'string') {
      throw new BadRequestException('authoredOn must be an ISO datetime string');
    }
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException('authoredOn is not a valid datetime: ' + raw);
    }
    return d;
  }

  /**
   * requester: the prescribing/ordering clinician is attributed from the
   * authenticated session (like the domain create paths). An inbound requester
   * reference must therefore name the authenticated user; any other reference
   * is rejected rather than silently overridden.
   */
  private assertRequesterIsAuthenticatedUser(requester: unknown): void {
    if (requester === undefined || requester === null) return;
    if (typeof requester !== 'object' || requester === null) {
      throw new BadRequestException('requester must be a Practitioner reference');
    }
    const reference = (requester as Record<string, unknown>).reference;
    if (typeof reference !== 'string' || !/^Practitioner\/[A-Za-z0-9_-]+$/.test(reference)) {
      throw new BadRequestException("requester.reference must be of the form 'Practitioner/<id>'");
    }
    const userId = TenantContext.getUserId();
    if (reference.slice('Practitioner/'.length) !== userId) {
      throw new BadRequestException('requester must be the authenticated user (the prescribing/ordering clinician is attributed from the session)');
    }
  }
}