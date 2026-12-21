// Kartela.al FHIR R4 — pure domain->FHIR mappers (Phase 0 cycle 6).
//
// Each mapper is a pure function (domain row -> FHIR resource object) so it is
// unit-testable without a database. Only data that genuinely exists in the
// domain model is mapped; FHIR elements with no clean source are omitted (noted
// inline). Conservative choices are made where the spec is ambiguous.
//
// NOTE: string concatenation is used (not template literals) deliberately.

import {
  FhirResource, FhirReference, FhirCodeableConcept,
  PatientRow, UserRow, TenantRow, AppointmentRow, DiagnosisRow, AllergyRow, VitalSignRow,
  PrescriptionItemRow, LabOrderRow, LabResultRow, DocumentRow,
} from './fhir.types.js';

const iso = (d: Date | string): string => (d instanceof Date ? d.toISOString() : new Date(d).toISOString());
const ymd = (d: Date | string): string => iso(d).slice(0, 10);

// ── Helpers ────────────────────────────────────────────────────────────────

/** Split a full name into FHIR family/given. Western order: last token = family. */
export function splitName(fullName: string): { family: string; given: string[]; text: string } {
  const tokens = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { family: '', given: [], text: '' };
  if (tokens.length === 1) return { family: tokens[0], given: [], text: tokens[0] };
  const family = tokens[tokens.length - 1];
  const given = tokens.slice(0, -1);
  return { family, given, text: tokens.join(' ') };
}

/** Map a domain gender string to FHIR administrative-gender. */
export function mapGender(gender: string | null | undefined): 'male' | 'female' | 'unknown' {
  const g = (gender || '').toLowerCase();
  if (g.includes('female') || g === 'f' || g === 'gr2') return 'female';
  if (g.includes('male') || g === 'm' || g === '1') return 'male';
  return 'unknown';
}

const APPOINTMENT_STATUS: Record<string, string> = {
  BOOKED: 'booked',
  CHECKED_IN: 'arrived',
  IN_CONSULTATION: 'in-progress',
  COMPLETED: 'fulfilled',
  CANCELLED: 'cancelled',
  NO_SHOW: 'noshow',
};

const ENCOUNTER_STATUS: Record<string, string> = {
  BOOKED: 'planned',
  CHECKED_IN: 'arrived',
  IN_CONSULTATION: 'in-progress',
  COMPLETED: 'finished',
  CANCELLED: 'cancelled',
  // No direct FHIR EncounterStatus for a no-show; 'finished' is the closest
  // terminal state. Noted as a conservative choice.
  NO_SHOW: 'finished',
};

const CRITICALITY: Record<string, 'low' | 'high'> = {
  MILD: 'low',
  MODERATE: 'low',
  SEVERE: 'high',
  FATAL: 'high',
};

// ── Patient ────────────────────────────────────────────────────────────────

export function mapPatient(p: PatientRow): FhirResource {
  const name = splitName(p.full_name);
  const resource: FhirResource = {
    resourceType: 'Patient',
    id: p.id,
    name: [{ family: name.family, given: name.given, text: name.text }],
    gender: mapGender(p.gender),
    birthDate: ymd(p.date_of_birth),
  };
  const identifier: Array<{ use?: string; type?: FhirCodeableConcept; system: string; value: string }> = [];
  if (p.national_id) {
    identifier.push({
      use: 'official',
      type: { text: 'National ID', coding: [{ system: 'http://hl7.org/fhir/sid/us-ssn', display: 'National unique identifier' }] },
      system: 'http://kartela.al/national-id',
      value: p.national_id,
    });
  }
  if (p.passport_number) {
    identifier.push({ use: 'official', type: { text: 'Passport' }, system: 'http://kartela.al/passport', value: p.passport_number });
  }
  if (identifier.length) resource.identifier = identifier;
  const telecom: Array<{ system: string; value: string; use?: string }> = [];
  if (p.phone) telecom.push({ system: 'phone', value: p.phone, use: 'home' });
  if (p.email) telecom.push({ system: 'email', value: p.email });
  if (telecom.length) resource.telecom = telecom;
  return resource;
}

// ── Practitioner ───────────────────────────────────────────────────────────

export function mapPractitioner(u: UserRow): FhirResource {
  const name = splitName(u.first_name + ' ' + u.last_name);
  return {
    resourceType: 'Practitioner',
    id: u.id,
    identifier: [{ system: 'http://kartela.al/practitioner', value: u.id }],
    name: [{ family: name.family, given: name.given, text: name.text }],
    telecom: [
      ...(u.email ? [{ system: 'email', value: u.email }] : []),
      ...(u.phone ? [{ system: 'phone', value: u.phone }] : []),
    ],
    active: u.is_active,
    qualification: [{ identifier: [{ system: 'http://kartela.al/role', value: u.role }], code: { text: u.role } }],
  };
}

// ── Organization ───────────────────────────────────────────────────────────

export function mapOrganization(t: TenantRow): FhirResource {
  const resource: FhirResource = {
    resourceType: 'Organization',
    id: t.id,
    name: t.name,
    active: t.is_active,
  };
  const telecom: Array<{ system: string; value: string }> = [];
  if (t.email) telecom.push({ system: 'email', value: t.email });
  if (t.phone) telecom.push({ system: 'phone', value: t.phone });
  if (telecom.length) resource.telecom = telecom;
  if (t.address) resource.address = [{ use: 'work', text: t.address, type: 'physical' }];
  return resource;
}

// ── Appointment ────────────────────────────────────────────────────────────

export function mapAppointment(a: AppointmentRow): FhirResource {
  const start = new Date(a.scheduled_at);
  const end = new Date(start.getTime() + (a.duration_minutes || 0) * 60000);
  const participants: FhirReference[] = [
    { reference: 'Patient/' + a.patient_id },
    { reference: 'Practitioner/' + a.doctor_id },
  ];
  const resource: FhirResource = {
    resourceType: 'Appointment',
    id: a.id,
    status: APPOINTMENT_STATUS[a.status] || 'booked',
    start: iso(start),
    end: iso(end),
    minutesDuration: a.duration_minutes,
    participant: participants.map((p) => ({ ...p, status: 'accepted' })),
  };
  if (a.reason) resource.description = a.reason;
  return resource;
}

// ── Encounter ──────────────────────────────────────────────────────────────
// Mapped from Appointment (the domain has no separate Encounter entity): each
// scheduled visit is one ambulatory encounter.

export function mapEncounter(a: AppointmentRow): FhirResource {
  const start = new Date(a.scheduled_at);
  const end = new Date(start.getTime() + (a.duration_minutes || 0) * 60000);
  const resource: FhirResource = {
    resourceType: 'Encounter',
    id: a.id,
    status: ENCOUNTER_STATUS[a.status] || 'finished',
    class: { system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode', code: 'AMB', display: 'ambulatory' },
    subject: { reference: 'Patient/' + a.patient_id },
    participant: [{ individual: { reference: 'Practitioner/' + a.doctor_id } }],
    period: { start: iso(start), end: iso(end) },
  };
  if (a.reason) resource.type = [{ text: a.reason }];
  return resource;
}

// ── Condition ──────────────────────────────────────────────────────────────

const CONDITION_STATUS: Record<string, string> = {
  ACTIVE: 'active',
  RESOLVED: 'resolved',
  CHRONIC: 'active', // FHIR Condition has no chronic state; active + note below.
};

export function mapCondition(d: DiagnosisRow): FhirResource {
  const patientId = d.soap_note?.patient_id;
  const resource: FhirResource = {
    resourceType: 'Condition',
    id: d.id,
    clinicalStatus: {
      coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: CONDITION_STATUS[d.status] || 'active', display: CONDITION_STATUS[d.status] || 'active' }],
    },
    // No domain source distinguishes confirmed vs entered-in-error; recorded
    // diagnoses are treated as confirmed.
    verificationStatus: {
      coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-ver-status', code: 'confirmed', display: 'confirmed' }],
    },
    code: {
      text: d.description,
      coding: [{ system: 'http://hl7.org/fhir/sid/icd-10', code: d.icd10_code, display: d.description }],
    },
    recordedDate: ymd(d.created_at),
  };
  if (patientId) resource.subject = { reference: 'Patient/' + patientId };
  return resource;
}

// ── AllergyIntolerance ─────────────────────────────────────────────────────

// Conservative heuristic for the required category element: drug-name-shaped
// allergens map to 'medication', everything else to 'environment'. A production
// deployment should resolve this from a coded terminology (RxNorm/ATC).
const DRUG_PATTERN = /(cillin|mycin|floxin|oxacin|zolam|sartan|pril|statin|zep|tidine|azole|cillin|acill|foxin|lol|olol|dipine|bamate|line|cyclin|thricin|onid|one|in)$/i;

export function mapAllergyIntolerance(a: AllergyRow): FhirResource {
  const isDrug = DRUG_PATTERN.test(a.allergen || '');
  return {
    resourceType: 'AllergyIntolerance',
    id: a.id,
    code: { text: a.allergen },
    category: [isDrug ? 'medication' : 'environment'],
    criticality: CRITICALITY[(a.severity || '').toUpperCase()] || 'low',
    patient: { reference: 'Patient/' + a.patient_id },
    recordedDate: ymd(a.noted_at),
    verificationStatus: 'confirmed',
    ...(a.reaction ? { note: [{ text: a.reaction }] } : {}),
  };
}

// ── Observation (from VitalSign) ───────────────────────────────────────────

const VITAL_LOINC: Record<string, { code: string; display: string; unit: string }> = {
  heart_rate: { code: '8867-4', display: 'Heart rate', unit: '/min' },
  systolic_bp: { code: '8480-6', display: 'Systolic blood pressure', unit: 'mm[Hg]' },
  diastolic_bp: { code: '8462-4', display: 'Diastolic blood pressure', unit: 'mm[Hg]' },
  body_temp_c: { code: '8310-5', display: 'Body temperature', unit: 'degC' },
  oxygen_saturation: { code: '2708-6', display: 'Oxygen saturation', unit: '%' },
  weight_kg: { code: '29463-7', display: 'Body weight', unit: 'kg' },
  height_cm: { code: '8302-2', display: 'Body height', unit: 'cm' },
};

// ── Observation write registry (FHIR write slice) ───────────────────────────
//
// Reverse index of VITAL_LOINC used by the write path (POST /fhir/Observation):
// LOINC code -> domain vital field + the column's numeric kind. The domain
// VitalSign model can represent exactly these seven vitals, so an inbound
// Observation whose code is not one of them is rejected (400) rather than
// silently dropped. 'integer' mirrors the Int columns (heart_rate,
// systolic_bp, diastolic_bp, oxygen_saturation): values for those must be
// whole numbers, matching the read mapper's valueQuantity round-trip.
export interface VitalFieldSpec {
  /** Domain column on vital_signs. */
  field: string;
  /** LOINC code as it appears in FHIR code.coding. */
  loinc: string;
  /** Human-readable name (same display as VITAL_LOINC). */
  display: string;
  /** Expected UCUM unit; an inbound unit/code that differs is rejected. */
  unit: string;
  /** True when the domain column is Int (value must be a whole number). */
  integer: boolean;
}

const INTEGER_VITAL_FIELDS = new Set(['heart_rate', 'systolic_bp', 'diastolic_bp', 'oxygen_saturation']);

export const VITAL_FIELD_BY_LOINC: Record<string, VitalFieldSpec> = {};
for (const [field, loinc] of Object.entries(VITAL_LOINC)) {
  VITAL_FIELD_BY_LOINC[loinc.code] = {
    field,
    loinc: loinc.code,
    display: loinc.display,
    unit: loinc.unit,
    integer: INTEGER_VITAL_FIELDS.has(field),
  };
}

// ── MedicationRequest (from PrescriptionItem) ─────────────────────────────
//
// FHIR MedicationRequest is per-medication, so each prescription ITEM maps to
// one MedicationRequest (id = item id). Dosage instructions are assembled from
// the item's dosage/frequency/duration/instructions free text.

const MEDREQ_STATUS: Record<string, string> = {
  DRAFT: 'draft',
  FINALIZED: 'active',
  CANCELLED: 'cancelled',
};

export function mapMedicationRequest(item: PrescriptionItemRow): FhirResource {
  const rx = item.prescription;
  const status = rx ? (rx.is_cancelled ? 'cancelled' : MEDREQ_STATUS[rx.prescription_status] || 'active') : 'draft';
  const dosageText = [item.dosage, item.frequency, item.duration_days ? item.duration_days + ' days' : null, item.instructions]
    .filter(Boolean)
    .join(' - ');
  const resource: FhirResource = {
    resourceType: 'MedicationRequest',
    id: item.id,
    status,
    intent: 'order',
    medicationCodeableConcept: {
      text: item.medication_name,
      ...(item.active_ingredient ? { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v3-PartChange', display: item.active_ingredient }] } : {}),
    },
    dosageInstruction: [{ text: dosageText }],
    ...(rx ? { authoredOn: iso(rx.created_at) } : {}),
  };
  if (rx) {
    resource.subject = { reference: 'Patient/' + rx.patient_id };
    resource.requester = { reference: 'Practitioner/' + rx.doctor_id };
  }
  return resource;
}

// ── ServiceRequest (from LabOrder) ─────────────────────────────────────────
//
// LabOrder has no structured test code (tests live on the LabResults, exposed
// as DiagnosticReport/Observation). ServiceRequest.code is required, so we use
// the order notes or a generic label and note the limitation.

const SERVICEREQ_STATUS: Record<string, string> = {
  ORDERED: 'active',
  SAMPLE_COLLECTED: 'active',
  PROCESSING: 'active',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

export function mapServiceRequest(o: LabOrderRow): FhirResource {
  return {
    resourceType: 'ServiceRequest',
    id: o.id,
    status: SERVICEREQ_STATUS[o.status] || 'active',
    intent: 'order',
    code: { text: o.notes || 'Laboratory order' },
    subject: { reference: 'Patient/' + o.patient_id },
    requester: { reference: 'Practitioner/' + o.ordered_by_id },
    authoredOn: ymd(o.created_at),
  };
}

// ── DiagnosticReport (from LabResult) ──────────────────────────────────────

export function mapDiagnosticReport(r: LabResultRow): FhirResource {
  const order = r.lab_order;
  const resource: FhirResource = {
    resourceType: 'DiagnosticReport',
    id: r.id,
    status: r.validated_at ? 'final' : 'preliminary',
    code: { text: r.test_name },
    effectiveDateTime: iso(r.created_at),
    issued: iso(r.created_at),
  };
  if (order) {
    resource.subject = { reference: 'Patient/' + order.patient_id };
    if (order.ordered_by_id) resource.performer = [{ reference: 'Practitioner/' + order.ordered_by_id }];
  }
  if (r.reference_range) resource.note = [{ text: 'Reference range: ' + r.reference_range }];
  return resource;
}

// ── DocumentReference (from Document) ──────────────────────────────────────

const DOC_CATEGORY: Record<string, string> = {
  CONSENT_FORM: 'Consent form',
  MEDICAL_CERTIFICATE: 'Medical certificate',
  PATIENT_SCAN: 'Patient scan',
  REFERRAL_LETTER: 'Referral letter',
  OTHER: 'Document',
};

export function mapDocumentReference(d: DocumentRow): FhirResource {
  return {
    resourceType: 'DocumentReference',
    id: d.id,
    status: 'current',
    docStatus: 'final',
    type: { text: DOC_CATEGORY[d.category] || 'Document' },
    category: [{ text: DOC_CATEGORY[d.category] || 'Document' }],
    subject: { reference: 'Patient/' + d.patient_id },
    created: iso(d.created_at),
    // NOTE: file_url is the stored document reference; actual retrieval goes
    // through the document module's authorized download endpoint (secure,
    // short-lived). This URL is a pointer, not public access.
    content: [{
      attachment: {
        title: d.file_name,
        contentType: d.file_type,
        url: d.file_url,
        creation: iso(d.created_at),
      },
    }],
  };
}

/** One VitalSign row -> one Observation per recorded vital. */
export function mapObservationsFromVital(v: VitalSignRow): FhirResource[] {
  const out: FhirResource[] = [];
  for (const key of Object.keys(VITAL_LOINC)) {
    const value = (v as unknown as Record<string, number | null | undefined>)[key];
    if (value === null || value === undefined) continue;
    const loinc = VITAL_LOINC[key];
    out.push({
      resourceType: 'Observation',
      id: v.id + '-' + key,
      status: 'final',
      category: [{
        coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'vital-signs', display: 'Vital Signs' }],
      }],
      code: { text: loinc.display, coding: [{ system: 'http://loinc.org', code: loinc.code, display: loinc.display }] },
      subject: { reference: 'Patient/' + v.patient_id },
      effectiveDateTime: iso(v.recorded_at),
      valueQuantity: { value, unit: loinc.unit, system: 'http://unitsofmeasure.org', code: loinc.unit },
    });
  }
  return out;
}
