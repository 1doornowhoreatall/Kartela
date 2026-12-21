import { Controller, Post, Body, UseInterceptors } from '@nestjs/common';
import { PatientMergeService } from './patient-merge.service.js';
import { MergePatientsDto } from './dto/merge-patients.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { UserRole } from '@prisma/client';

/**
 * Patient MERGE endpoint (cycle 10) - the write operation completing cycle 8's read-only
 * duplicate detection (GET /patients/duplicates).
 *
 * POST /patients/merge re-points every relation of the SOURCE (duplicate) patient record
 * onto the TARGET (correct) record and marks the source retired via merged_into_patient_id.
 * The source is never deleted. Gated to CLINIC_OWNER only.
 *
 * Tenant scoping: TenantInterceptor + prisma.runWithTenant RLS transaction inside the
 * service, plus explicit tenant_id filters as defense in depth.
 *
 * Registered BEFORE PatientController in PatientModule (route-order convention shared with
 * PatientDuplicateController).
 */
@UseInterceptors(TenantInterceptor)
@Controller('patients')
export class PatientMergeController {
  constructor(private readonly patientMergeService: PatientMergeService) {}

  @Post('merge')
  @Permissions('patients.merge')
  async merge(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: MergePatientsDto,
  ) {
    return this.patientMergeService.mergePatients(
      tenantId,
      dto.source_patient_id,
      dto.target_patient_id,
      userId,
      dto.reason,
    );
  }
}
