import { Controller, Get, Post, Patch, Delete, Body, Param, UseInterceptors, ParseUUIDPipe } from '@nestjs/common';
import { AllergyService } from './allergy.service.js';
import { CreateAllergyDto, UpdateAllergyDto } from './dto/allergy.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { UserRole } from '@prisma/client';
import { RequireFeature } from '../../common/decorators/require-feature.decorator.js';

/**
 * Structured Allergy CRUD (Phase 0 audit follow-up).
 *
 * Tenant scoping is provided by TenantInterceptor + prisma.client (PostgreSQL
 * RLS). Auditing is written explicitly by AllergyService (CREATE/UPDATE/
 * DELETE_ALLERGY) because the shared AuditInterceptor maps every
 * DELETE /patients/... URL to DELETE_PATIENT and would mislabel these routes.
 */
@RequireFeature('emr')
@UseInterceptors(TenantInterceptor)
@Controller('patients')
export class AllergyController {
  constructor(private readonly allergyService: AllergyService) {}

  @Get(':patientId/allergies')
  @Permissions('allergies.read')
  async findAll(
    @CurrentUser() user: any,
    @Param('patientId', new ParseUUIDPipe()) patientId: string,
  ) {
    // PATIENT role: service restricts to the user's own patient_id
    return this.allergyService.findAll(user.tenant_id, patientId, user);
  }

  @Post(':patientId/allergies')
  @Permissions('allergies.write')
  async create(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('patientId', new ParseUUIDPipe()) patientId: string,
    @Body() dto: CreateAllergyDto,
  ) {
    return this.allergyService.create(tenantId, patientId, dto, userId);
  }

  @Patch('allergies/:id')
  @Permissions('allergies.write')
  async update(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAllergyDto,
  ) {
    return this.allergyService.update(tenantId, id, dto, userId);
  }

  @Delete('allergies/:id')
  @Permissions('allergies.write')
  async remove(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.allergyService.remove(tenantId, id, userId);
  }
}
