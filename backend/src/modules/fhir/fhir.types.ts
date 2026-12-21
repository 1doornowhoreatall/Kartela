// Kartela.al FHIR R4 — lightweight resource types + supported resource registry.
// Read-only interoperability layer (Phase 0 cycle 6). These are intentionally
// minimal shapes (the fields we populate), not a full FHIR spec binding.

export const FHIR_VERSION = '4.0.1';

// Resource types this module can serve, in CapabilityStatement order.
export const SUPPORTED_RESOURCES = [
  'Patient',
  'Practitioner',
  'Organization',
  'Appointment',
  'Encounter',
  'Condition',
  'AllergyIntolerance',
  'Observation',
  'MedicationRequest',
  'ServiceRequest',
  'DiagnosticReport',
  'DocumentReference',
] as const;

export type SupportedResource = (typeof SUPPORTED_RESOURCES)[number];

// Resource types this module can CREATE (narrow create-only write slices;
// no update/delete/versioning). The CapabilityStatement advertises create for these.
export const WRITABLE_RESOURCES: readonly SupportedResource[] = [
  'Observation',
  'Condition',
  'AllergyIntolerance',
  'MedicationRequest',
  'ServiceRequest',
];

export interface FhirReference {
  reference: string;
  display?: string;
  type?: string;
}

export interface FhirCoding {
  system?: string;
  code?: string;
  display?: string;
}

export interface FhirCodeableConcept {
  text?: string;
  coding?: FhirCoding[];
}

export interface FhirResource {
  resourceType: string;
  id: string;
  [key: string]: unknown;
}

// ── FHIR write slice: Observation create ─────────────────────────────────────
// Normalized, validated form of an inbound FHIR Observation body, ready to be
// written onto the domain VitalSign model. One inbound Observation maps to
// exactly one vital field of one new vital_signs row (narrow slice: only the
// seven vital LOINC codes the domain can represent are accepted; anything
// else is rejected with 400, never silently dropped).
export interface ObservationWriteInput {
  /** Domain patient id resolved from subject.reference ('Patient/<id>') within the current tenant. */
  patientId: string;
  /** Domain column on vital_signs to populate (e.g. 'heart_rate'). */
  field: string;
  /** Validated numeric value for the field (whole numbers where the column is Int). */
  value: number;
  /** recorded_at: effectiveDateTime (or effectivePeriod.start), else now. */
  recordedAt: Date;
  /** Echoed for auditing: LOINC code, display name, and UCUM unit of the accepted code. */
  loinc: string;
  display: string;
  unit: string;
}

// ── FHIR write slice: Condition create ─────────────────────────────────────
// Normalized, validated form of an inbound FHIR Condition body, ready to be
// written onto the domain Diagnosis model. A Diagnosis must belong to a SOAP
// note, so the write path follows the EmrService.createSoap convention: a
// container appointment + DRAFT SOAP note are created for the subject and the
// diagnosis is attached to that note (see FhirService.createCondition).
export interface ConditionWriteInput {
  /** Domain patient id resolved from subject.reference ('Patient/<id>') within the current tenant. */
  patientId: string;
  /** Validated ICD-10 code from code.coding (system http://hl7.org/fhir/sid/icd-10). */
  icd10Code: string;
  /** Domain description (code.text, else the ICD-10 coding display). */
  description: string;
  /** Upper-cased clinical status: ACTIVE | REMISSION | RESOLVED | INACTIVE. */
  status: string;
  /** created_at override from inbound recordedDate; undefined keeps the DB default (now). */
  recordedAt?: Date;
}

// ── FHIR write slice: AllergyIntolerance create ────────────────────────────
// Normalized, validated form of an inbound FHIR AllergyIntolerance body,
// ready to be written onto the domain Allergy model.
export interface AllergyIntoleranceWriteInput {
  /** Domain patient id resolved from patient/subject.reference within the current tenant. */
  patientId: string;
  /** Domain allergen free text (code.text, else code.coding[].display). */
  allergen: string;
  /** Domain severity: MILD | MODERATE | SEVERE (default MODERATE; mapped from criticality). */
  severity: string;
  /** Domain reaction free text joined from note[]; null when absent. */
  reaction: string | null;
  /** noted_at: recordedDate, else now. */
  notedAt: Date;
  /**
  * Validated R4 categories (food | medication | environment | biologic). The
  * domain Allergy model has no category column (the READ mapper infers it from
  * the allergen name), so this is echoed to the audit log only.
  */
  categories: string[];
}

// ── FHIR write slice: MedicationRequest create ─────────────────────────────
// Normalized, validated form of an inbound FHIR MedicationRequest body, ready
// to be written onto the domain Prescription + PrescriptionItem models: one
// DRAFT prescription with exactly one item (the READ mapper maps each
// prescription ITEM to one MedicationRequest, so one inbound resource maps to
// one item — see FhirService.createMedicationRequest).
export interface MedicationRequestWriteInput {
  /** Domain patient id resolved from subject.reference ('Patient/<id>') within the current tenant. */
  patientId: string;
  /** prescription_items.medication_name (medicationCodeableConcept text, else coding display). */
  medicationName: string;
  /** prescription_items.dosage (dosageInstruction[0].text free text). */
  dosage: string;
  /** prescription_items.frequency (composed from dosageInstruction[0].timing.repeat). */
  frequency: string;
  /** prescription_items.duration_days (timing.repeat.period; periodUnit must be 'd'). */
  durationDays: number;
  /** created_at override from inbound authoredOn; undefined keeps the DB default (now). */
  authoredOn?: Date;
}

// ── FHIR write slice: ServiceRequest create ────────────────────────────────
// Normalized, validated form of an inbound FHIR ServiceRequest body, ready to
// be written onto the domain LabOrder model (see FhirService.createServiceRequest).
export interface ServiceRequestWriteInput {
  /** Domain patient id resolved from subject.reference ('Patient/<id>') within the current tenant. */
  patientId: string;
  /** lab_orders.notes from code.text (else the first coding display); null when absent. */
  notes: string | null;
  /** created_at override from inbound authoredOn; undefined keeps the DB default (now). */
  authoredOn?: Date;
}

// Domain row shapes consumed by the mappers (kept loose; Prisma rows).
export interface PatientRow {
  id: string;
  full_name: string;
  date_of_birth: Date | string;
  gender: string;
  national_id?: string | null;
  passport_number?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface UserRow {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string | null;
  role: string;
  is_active: boolean;
}

export interface TenantRow {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  is_active: boolean;
}

export interface AppointmentRow {
  id: string;
  patient_id: string;
  doctor_id: string;
  scheduled_at: Date | string;
  duration_minutes: number;
  status: string;
  reason?: string | null;
}

export interface DiagnosisRow {
  id: string;
  icd10_code: string;
  description: string;
  status: string;
  created_at: Date | string;
  soap_note?: { patient_id: string } | null;
}

export interface AllergyRow {
  id: string;
  patient_id: string;
  allergen: string;
  severity: string;
  reaction?: string | null;
  noted_at: Date | string;
}

export interface VitalSignRow {
  id: string;
  patient_id: string;
  recorded_at: Date | string;
  weight_kg?: number | null;
  height_cm?: number | null;
  systolic_bp?: number | null;
  diastolic_bp?: number | null;
  heart_rate?: number | null;
  body_temp_c?: number | null;
  oxygen_saturation?: number | null;
}

export interface PrescriptionItemRow {
  id: string;
  medication_name: string;
  active_ingredient?: string | null;
  dosage: string;
  frequency: string;
  duration_days: number;
  instructions?: string | null;
  prescription?: {
    id: string;
    patient_id: string;
    doctor_id: string;
    prescription_status: string;
    is_cancelled: boolean;
    created_at: Date | string;
  } | null;
}

export interface LabOrderRow {
  id: string;
  patient_id: string;
  ordered_by_id: string;
  status: string;
  notes?: string | null;
  created_at: Date | string;
}

export interface LabResultRow {
  id: string;
  test_name: string;
  value: string;
  unit?: string | null;
  reference_range?: string | null;
  vleresim?: string | null;
  validated_at?: Date | string | null;
  created_at: Date | string;
  lab_order?: LabOrderRow | null;
}

export interface DocumentRow {
  id: string;
  patient_id: string;
  file_name: string;
  file_url: string;
  file_type: string;
  category: string;
  created_at: Date | string;
}
