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

  if (targetRole === UserRole.SUPER_ADMIN && actorRole !== UserRole.SUPER_ADMIN) {
    throw new ForbiddenException('Only a Super Admin can assign the Super Admin role.');
  }

  const actorRank = getRoleRank(actorRole);
  const targetRank = getRoleRank(targetRole);

  if (targetRank > actorRank) {
    throw new ForbiddenException(`A ${actorRole} cannot assign the ${targetRole} role.`);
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

  const actorRank = getRoleRank(actorRole);
  const targetCurrentRank = getRoleRank(targetCurrentRole);

  if (targetCurrentRank > actorRank) {
    throw new ForbiddenException('You cannot modify a user with a higher role than your own.');
  }

  assertCanAssignRole(actorRole, targetNewRole);
}
