import { UserRole } from '@prisma/client';
import { ForbiddenException } from '@nestjs/common';

const ROLE_RANK: Record<UserRole, number> = {
  [UserRole.SUPER_ADMIN]: 100,
  [UserRole.CLINIC_OWNER]: 80,
  [UserRole.DOCTOR]: 60,
  [UserRole.NURSE]: 50,
  [UserRole.RECEPTIONIST]: 40,
  [UserRole.LABORATORY_STAFF]: 40,
  [UserRole.ACCOUNTANT]: 40,
  [UserRole.PATIENT]: 20,
};

export function getRoleRank(role: UserRole): number {
  return ROLE_RANK[role] ?? 0;
}

/**
 * Throws if the actor is not allowed to assign `targetRole` to another user.
 *
 * Rules:
 * - An actor can only assign roles at or below their own rank.
 * - Only SUPER_ADMIN may assign the SUPER_ADMIN role within a tenant.
 * - PATIENT role cannot be assigned through staff management.
 */
export function assertCanAssignRole(actorRole: UserRole, targetRole: UserRole): void {
  if (targetRole === UserRole.PATIENT) {
    throw new ForbiddenException('Patient accounts cannot be created through staff management.');
  }

  if (
    (targetRole === UserRole.SUPER_ADMIN || targetRole === UserRole.CLINIC_OWNER) &&
    actorRole !== UserRole.SUPER_ADMIN
  ) {
    throw new ForbiddenException(`Only a Super Admin can assign the ${targetRole} role.`);
  }

  const actorRank = getRoleRank(actorRole);
  const targetRank = getRoleRank(targetRole);

  if (targetRank > actorRank) {
    throw new ForbiddenException(`A ${actorRole} cannot assign the ${targetRole} role.`);
  }
}

/**
 * Throws if the actor may not edit, deactivate or delete an existing user with
 * `targetRole`. This must be checked on EVERY staff mutation, not only when the
 * role is being changed — otherwise a Clinic Owner could reset a Super Admin's
 * password or deactivate them without ever changing their role.
 *
 * Rules:
 * - CLINIC_OWNER and SUPER_ADMIN accounts can only be managed by SUPER_ADMIN.
 * - Nobody can manage a user who outranks them.
 */
export function assertCanManageUser(actorRole: UserRole, targetRole: UserRole): void {
  if (
    (targetRole === UserRole.SUPER_ADMIN || targetRole === UserRole.CLINIC_OWNER) &&
    actorRole !== UserRole.SUPER_ADMIN
  ) {
    throw new ForbiddenException(`Only a Super Admin can manage a ${targetRole} account.`);
  }
  if (getRoleRank(targetRole) > getRoleRank(actorRole)) {
    throw new ForbiddenException('You cannot modify a user with a higher role than your own.');
  }
}

/**
 * Throws if the actor is not allowed to change an existing user's role.
 *
 * Rules:
 * - Only CLINIC_OWNER and SUPER_ADMIN may change roles.
 * - The same assignment rules apply to the new role.
 * - An actor cannot change the role of a user whose current role outranks them.
 */
export function assertCanChangeRole(
  actorRole: UserRole,
  targetCurrentRole: UserRole,
  targetNewRole?: UserRole,
): void {
  if (!targetNewRole) {
    return;
  }

  if (actorRole !== UserRole.CLINIC_OWNER && actorRole !== UserRole.SUPER_ADMIN) {
    throw new ForbiddenException('Only a Clinic Owner or Super Admin can change user roles.');
  }

  assertCanManageUser(actorRole, targetCurrentRole);

  assertCanAssignRole(actorRole, targetNewRole);
}
