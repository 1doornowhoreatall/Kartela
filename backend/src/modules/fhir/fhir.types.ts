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
] as const;

export type SupportedResource = (typeof SUPPORTED_RESOURCES)[number];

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
