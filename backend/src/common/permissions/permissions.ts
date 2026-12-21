import { UserRole } from '@prisma/client';

/**
 * Single source of truth for role → permission assignments.
 *
 * Two independent gates apply to every tenant API request:
 *   1. RBAC: the role must hold the permission named by @Permissions(...).
 *   2. Plan: the clinic's active plan feature flags must include the feature
 *      named by @RequireFeature(...) where a controller is gated.
 *
 * Policy (agreed Dec 2026):
 *   - CLINIC_OWNER is business/admin only and cannot open clinical records.
 *   - SUPER_ADMIN is the full tenant break-glass role and holds every permission.
 *   - Non-clinical roles (owner, reception, accountant, lab) get demographics /
 *     identity needed for their workflow, never SOAP, diagnoses or prescriptions.
 *   - Every staff WRITE permission belongs to exactly one staff role
 *     (SUPER_ADMIN excepted as the break-glass role). Shared access to a read
 *     permission is explicit here and tested in permissions.spec.ts.
 *   - PATIENT permissions are self-scoped in the services; the patient portal
 *     permission set is intentionally minimal.
 */
export const PERMISSIONS = [
  // own account / session
  'account.self',
  'portal.self',
  // clinic profile & administration
  'clinic.read',
  'dashboard.read',
  'settings.manage',
  'integrations.read',
  'audit.read',
  'audit.purge',
  'monitoring.read',
  // staff directory
  'staff.read',
  'staff.manage',
  // patients
  'patients.portal.manage',
  'patients.demographics.read',
  'patients.create',
  'patients.update',
  'patients.medical.write',
  'patients.vitals.write',
  'patients.export',
  'patients.delete',
  'patients.merge',
  'patients.duplicates.read',
  // clinical
  'clinical.read',
  'clinical.write',
  'clinical.templates.manage',
  'odontogram.write',
  'allergies.read',
  'allergies.write',
  'medications.read',
  'medications.manage',
  'medications.administer',
  'prescriptions.read',
  'prescriptions.write',
  'prescriptions.audit.read',
  'labs.read',
  'labs.order',
  'labs.process',
  'imaging.read',
  'imaging.order',
  'imaging.process',
  'documents.read',
  'documents.write',
  'documents.delete',
  'documents.upload.self',
  'consent.read',
  'consent.sign',
  'intake.read',
  'intake.create',
  'intake.review',
  // appointments / front desk
  'appointments.read',
  'appointments.write',
  'availability.read',
  'availability.write',
  'queue.read',
  'queue.frontdesk',
  'queue.consult',
  'recall.read',
  'recall.send',
  'recurring.read',
  'recurring.write',
  'recurring.generate',
  'sms.read',
  'sms.send',
  // finance
  'billing.read',
  'billing.manage',
  'billing.reports',
  'payment_plans.read',
  'payment_plans.manage',
  'reports.read',
  'analytics.read',
  'inventory.read',
  'inventory.manage',
  'inventory.movement',
  'subscription.read',
  'subscription.manage',
  // gated / advanced (feature disabled in all current plans)
  'telemedicine.use',
  'ai.use',
  'fhir.read',
  'fhir.write',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ALL_PERMISSIONS: Permission[] = [...PERMISSIONS];

const STAFF_ALL: Permission[] = ALL_PERMISSIONS;

const OWNER: Permission[] = [
  'account.self',
  'clinic.read',
  'dashboard.read',
  'settings.manage',
  'integrations.read',
  'audit.read',
  'staff.read',
  'staff.manage',
  'patients.portal.manage',
  'patients.demographics.read',
  'patients.export',
  'patients.delete',
  'patients.merge',
  'patients.duplicates.read',
  'billing.read',
  'billing.reports',
  'payment_plans.read',
  'reports.read',
  'analytics.read',
  'inventory.read',
  'inventory.manage',
  'subscription.read',
  'subscription.manage',
  'sms.read',
];

const DOCTOR: Permission[] = [
  'account.self',
  'clinic.read',
  'dashboard.read',
  'staff.read',
  'patients.demographics.read',
  'patients.medical.write',
  'clinical.read',
  'clinical.write',
  'clinical.templates.manage',
  'odontogram.write',
  'allergies.read',
  'medications.read',
  'medications.manage',
  'prescriptions.read',
  'prescriptions.write',
  'prescriptions.audit.read',
  'labs.read',
  'labs.order',
  'imaging.read',
  'imaging.order',
  'documents.read',
  'documents.write',
  'documents.delete',
  'consent.read',
  'intake.read',
  'intake.review',
  'appointments.read',
  'availability.read',
  'availability.write',
  'queue.read',
  'queue.consult',
  'recall.read',
  'recurring.read',
  'inventory.read',
  'fhir.read',
  'telemedicine.use',
  'ai.use',
];

const NURSE: Permission[] = [
  'account.self',
  'clinic.read',
  'dashboard.read',
  'staff.read',
  'patients.demographics.read',
  'patients.vitals.write',
  'clinical.read',
  'allergies.read',
  'allergies.write',
  'medications.read',
  'medications.administer',
  'prescriptions.read',
  'labs.read',
  'imaging.read',
  'documents.read',
  'consent.read',
  'intake.read',
  'appointments.read',
  'availability.read',
  'queue.read',
  'recall.read',
  'inventory.read',
  'inventory.movement',
  'fhir.read',
];

const RECEPTIONIST: Permission[] = [
  'account.self',
  'clinic.read',
  'dashboard.read',
  'staff.read',
  'patients.demographics.read',
  'patients.create',
  'patients.update',
  'patients.duplicates.read',
  'appointments.read',
  'appointments.write',
  'availability.read',
  'queue.read',
  'queue.frontdesk',
  'intake.read',
  'intake.create',
  'recall.read',
  'recall.send',
  'recurring.read',
  'recurring.write',
  'consent.read',
  'consent.sign',
  'documents.read',
  'billing.read',
  'sms.read',
  'sms.send',
];

const ACCOUNTANT: Permission[] = [
  'account.self',
  'clinic.read',
  'dashboard.read',
  'patients.demographics.read',
  'billing.read',
  'billing.manage',
  'billing.reports',
  'payment_plans.read',
  'payment_plans.manage',
  'reports.read',
  'analytics.read',
  'inventory.read',
  'subscription.read',
];

const LABORATORY_STAFF: Permission[] = [
  'account.self',
  'clinic.read',
  'dashboard.read',
  'labs.read',
  'labs.process',
  'imaging.read',
  'imaging.process',
];

const PATIENT: Permission[] = [
  'account.self',
  'portal.self',
  'clinic.read',
  'dashboard.read',
  'patients.demographics.read',
  'patients.export',
  'clinical.read',
  'allergies.read',
  'prescriptions.read',
  'labs.read',
  'documents.read',
  'documents.upload.self',
  'consent.read',
  'appointments.read',
  'billing.read',
  'telemedicine.use',
];

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.SUPER_ADMIN]: STAFF_ALL,
  [UserRole.CLINIC_OWNER]: OWNER,
  [UserRole.DOCTOR]: DOCTOR,
  [UserRole.NURSE]: NURSE,
  [UserRole.RECEPTIONIST]: RECEPTIONIST,
  [UserRole.ACCOUNTANT]: ACCOUNTANT,
  [UserRole.LABORATORY_STAFF]: LABORATORY_STAFF,
  [UserRole.PATIENT]: PATIENT,
};

export function getPermissionsForRole(role: UserRole | string | null | undefined): Permission[] {
  if (!role) return [];
  const list = ROLE_PERMISSIONS[role as UserRole];
  return list ? [...list] : [];
}

export function hasPermission(role: UserRole | string | null | undefined, permission: Permission): boolean {
  return getPermissionsForRole(role).includes(permission);
}

/** Permissions granted to more than one non-superadmin role (read-only by policy). */
export function sharedStaffPermissions(): Record<string, UserRole[]> {
  const map: Record<string, UserRole[]> = {};
  for (const p of ALL_PERMISSIONS) {
    const roles = (Object.keys(ROLE_PERMISSIONS) as UserRole[]).filter(
      (r) => r !== UserRole.SUPER_ADMIN && ROLE_PERMISSIONS[r].includes(p),
    );
    if (roles.length > 1) map[p] = roles;
  }
  return map;
}
