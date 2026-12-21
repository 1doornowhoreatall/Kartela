import { SetMetadata } from '@nestjs/common';
import type { Permission } from '../permissions/permissions.js';

export const PERMISSIONS_KEY = 'permissions';

/**
 * Require ANY of the listed permissions (same semantics as the old @Roles()).
 * Most handlers list exactly one permission; multiple entries are reserved for
 * self-service endpoints where a staff permission and a patient-self permission
 * both legitimately apply (e.g. upload document, export own record).
 */
export const Permissions = (...permissions: Permission[]) => SetMetadata(PERMISSIONS_KEY, permissions);
