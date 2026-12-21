// Shared TypeScript interfaces for Kartela EMR
// Central type definitions — eliminates 'any' proliferation

// API Response Envelope
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta: {
    timestamp: string;
    requestId?: string;
  };
}

// Paginated data returned inside ApiResponse.data
export interface PaginatedData<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// After api-client interceptor unwraps ApiResponse.data
export type UnwrappedResponse<T> = T;
export type UnwrappedPaginated<T> = PaginatedData<T>;

// === Domain Models ===

export interface Patient {
  id: string;
  tenant_id: string;
  full_name: string;
  date_of_birth: string;
  gender: string;
  national_id?: string;
  passport_number?: string;
  phone?: string;
  email?: string;
  address?: string;
  insurance_provider?: string;
  insurance_policy_number?: string;
  emergency_name?: string;
  emergency_phone?: string;
  emergency_relation?: string;
  created_at: string;
  updated_at: string;
  created_by?: string;
  updated_by?: string;
  medical_info?: MedicalInfo;
}

export interface MedicalInfo {
  id: string;
  patient_id: string;
  allergies: string[];
  chronic_diseases: string[];
  surgeries: string[];
  vaccinations: string[];
  family_history?: string;
  medications: string[];
}

export interface Appointment {
  id: string;
  tenant_id: string;
  patient_id: string;
  doctor_id: string;
  scheduled_at: string;
  duration_minutes: number;
  status: AppointmentStatus;
  reason?: string;
  notes?: string;
  sms_sent: boolean;
  email_sent: boolean;
  created_at: string;
  patient?: Pick<Patient, 'id' | 'full_name'>;
  doctor?: Pick<User, 'id' | 'first_name' | 'last_name'>;
}

export type AppointmentStatus = 'BOOKED' | 'CHECKED_IN' | 'IN_CONSULTATION' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

export interface Prescription {
  id: string;
  tenant_id: string;
  patient_id: string;
  soap_note_id?: string;
  doctor_id: string;
  digital_signature?: string;
  signed_at?: string;
  is_cancelled: boolean;
  created_at: string;
  items: PrescriptionItem[];
  patient?: Pick<Patient, 'id' | 'full_name' | 'date_of_birth' | 'gender'>;
  doctor?: Pick<User, 'first_name' | 'last_name'>;
}

export interface PrescriptionItem {
  id: string;
  prescription_id: string;
  medication_name: string;
  active_ingredient?: string;
  dosage: string;
  frequency: string;
  duration_days: number;
  instructions?: string;
}

export interface LabOrder {
  id: string;
  tenant_id: string;
  patient_id: string;
  appointment_id?: string;
  ordered_by_id: string;
  status: LabOrderStatus;
  notes?: string;
  created_at: string;
  results: LabResult[];
  patient?: Pick<Patient, 'id' | 'full_name'>;
  ordered_by?: Pick<User, 'first_name' | 'last_name'>;
}

export type LabOrderStatus = 'ORDERED' | 'SAMPLE_COLLECTED' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';

export interface LabResult {
  id: string;
  lab_order_id: string;
  test_name: string;
  value: string;
  unit?: string;
  reference_range?: string;
  is_abnormal: boolean;
  pdf_url?: string;
  created_at: string;
}

export interface Invoice {
  id: string;
  tenant_id: string;
  patient_id: string;
  appointment_id?: string;
  status: InvoiceStatus;
  total_amount: number;
  vat_amount: number;
  grand_total: number;
  fiscal_code?: string;
  fiscal_url?: string;
  invoice_number?: string;
  payment_due_date: string;
  created_at: string;
  items: InvoiceItem[];
  payments: Payment[];
  patient?: Pick<Patient, 'id' | 'full_name'>;
}

export type InvoiceStatus = 'DRAFT' | 'ISSUED' | 'PAID' | 'CANCELLED' | 'OVERDUE';

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  service_name: string;
  quantity: number;
  unit_price: number;
  vat_rate: number;
  total: number;
}

export interface Payment {
  id: string;
  invoice_id: string;
  amount: number;
  payment_method: PaymentMethod;
  transaction_ref?: string;
  paid_at: string;
}

export type PaymentMethod = 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'INSURANCE';

export interface User {
  id: string;
  tenant_id: string;
  email: string;
  username?: string;
  first_name: string;
  last_name: string;
  phone?: string;
  role: UserRole;
  is_active: boolean;
  mfa_enabled: boolean;
  created_at: string;
}

export type UserRole = 'SUPER_ADMIN' | 'CLINIC_OWNER' | 'DOCTOR' | 'NURSE' | 'RECEPTIONIST' | 'LABORATORY_STAFF' | 'ACCOUNTANT' | 'PATIENT';

export interface Notification {
  id: string;
  tenant_id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface SOAPNote {
  id: string;
  tenant_id: string;
  patient_id: string;
  appointment_id: string;
  doctor_id: string;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  follow_up_date?: string;
  created_at: string;
  diagnoses?: Diagnosis[];
  doctor?: Pick<User, 'first_name' | 'last_name'>;
}

export interface Diagnosis {
  id: string;
  soap_note_id: string;
  icd10_code: string;
  description: string;
  severity?: string;
  status: string;
}

export interface VitalSign {
  id: string;
  patient_id: string;
  recorded_at: string;
  weight_kg?: number;
  height_cm?: number;
  systolic_bp?: number;
  diastolic_bp?: number;
  heart_rate?: number;
  body_temp_c?: number;
  oxygen_saturation?: number;
}

export interface AuditLog {
  id: string;
  tenant_id: string;
  user_id?: string;
  action: string;
  target_table?: string;
  target_id?: string;
  old_value?: unknown;
  new_value?: unknown;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
  user?: Pick<User, 'first_name' | 'last_name' | 'email'>;
}

// Safety alerts from prescription safety service
export interface SafetyAlert {
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  type: 'DRUG_ALLERGY' | 'DRUG_INTERACTION' | 'DOSAGE_WARNING' | 'DUPLICATE_THERAPY';
  message: string;
  details: string;
  override_allowed: boolean;
}

export interface SafetyCheckResult {
  safe: boolean;
  alerts: SafetyAlert[];
  blocking_alerts: SafetyAlert[];
}

// === Patient duplicates & merge (GET /patients/duplicates + POST /patients/merge) ===

/** Criterion that caused two patient records to be flagged as likely duplicates. */
export type DuplicateCriterion = 'national_id' | 'phone' | 'name_and_dob';

/** Minimal, PHI-masked patient summary included in a duplicate group. */
export interface DuplicatePatientSummary {
  id: string;
  full_name: string;
  /** ISO date string (Date serialized over the wire). */
  date_of_birth: string;
  /** Masked national ID (last 4 characters visible) or null. */
  national_id: string | null;
  /** Masked phone number or null. */
  phone: string | null;
  /** ISO date string. */
  created_at: string;
}

/** A group of patient records that likely represent the same person. */
export interface DuplicateGroup {
  criterion: DuplicateCriterion;
  /** Matched value (masked for national_id/phone; normalized name + DOB otherwise). */
  match_key: string;
  patients: DuplicatePatientSummary[];
  /** Id of the record suggested as the merge survivor (earliest created_at). */
  suggested_primary_id: string;
}

/** Read-only duplicate detection report for one tenant. */
export interface DuplicateReport {
  generated_at: string;
  total_groups: number;
  groups: DuplicateGroup[];
}

/** Per-relation count of rows re-pointed from the source to the target patient. */
export interface MergeRepointCounts {
  [relation: string]: number;
}

/** Summary returned by POST /patients/merge. */
export interface MergePatientsResult {
  source_id: string;
  target_id: string;
  merged: boolean;
  /** Rows re-pointed per relation (allergies included; medical_infos see medical_info_action). */
  repointed: MergeRepointCounts;
  /** Source allergies deleted because the target already had the same allergen. */
  allergies_removed: number;
  medical_info_action: 'repointed' | 'merged_into_target' | 'none';
  national_id_action: 'kept' | 'moved_to_target' | 'cleared' | 'not_applicable';
}
