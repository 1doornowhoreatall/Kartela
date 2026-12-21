import { Controller, Get, UseInterceptors } from '@nestjs/common';
import { PatientDuplicateService } from './patient-duplicate.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

/**
 * READ-ONLY duplicate patient detection (cycle-8 carryover).
 *
 * GET /patients/duplicates returns groups of likely duplicate patient records
 * within the current tenant (same national_id, same phone, or same normalized
 * full_name + date_of_birth). Detection only: nothing is merged or mutated —
 * merging is deferred to a later schema cycle.
 *
 * NOTE: this controller must be registered BEFORE PatientController in
 * PatientModule so that GET /patients/duplicates is not swallowed by the
 * PatientController's GET /patients/:id route (ParseUUIDPipe would reject
 * 'duplicates' as a non-UUID).
 *
 * Tenant scoping is provided by TenantInterceptor + prisma.client (PostgreSQL
 * RLS) plus an explicit tenant_id filter in the service. No AuditInterceptor:
 * this is a read-only diagnostic endpoint and the shared interceptor's URL
 * mapping does not cover it.
 */
@UseInterceptors(TenantInterceptor)
@Controller('patients')
export class PatientDuplicateController {
  constructor(private readonly patientDuplicateService: PatientDuplicateService) {}

  @Get('duplicates')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async findDuplicates(@CurrentUser('tenant_id') tenantId: string) {
    return this.patientDuplicateService.findDuplicates(tenantId);
  }
}
