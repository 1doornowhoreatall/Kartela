import { Controller, Get, Post, Patch, Delete, Body, Param, UseInterceptors, ParseUUIDPipe } from '@nestjs/common';
import { AllergyService } from './allergy.service.js';
import { CreateAllergyDto, UpdateAllergyDto } from './dto/allergy.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

/**
 * Structured Allergy CRUD (Phase 0 audit follow-up).
 *
 * Tenant scoping is provided by TenantInterceptor + prisma.client (PostgreSQL
 * RLS). Auditing is written explicitly by AllergyService (CREATE/UPDATE/
 * DELETE_ALLERGY) because the shared AuditInterceptor maps every
 * DELETE /patients/... URL to DELETE_PATIENT and would mislabel these routes.
 */
@UseInterceptors(TenantInterceptor)
@Controller('patients')
export class AllergyController {
  constructor(private readonly allergyService: AllergyService) {}

  @Get(':patientId/allergies')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async findAll(
    @CurrentUser() user: any,
    @Param('patientId', new ParseUUIDPipe()) patientId: string,
  ) {
    // PATIENT role: service restricts to the user's own patient_id
    return this.allergyService.findAll(user.tenant_id, patientId, user);
  }

  @Post(':patientId/allergies')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async create(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('patientId', new ParseUUIDPipe()) patientId: string,
    @Body() dto: CreateAllergyDto,
  ) {
    return this.allergyService.create(tenantId, patientId, dto, userId);
  }

  @Patch('allergies/:id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async update(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAllergyDto,
  ) {
    return this.allergyService.update(tenantId, id, dto, userId);
  }

  @Delete('allergies/:id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async remove(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.allergyService.remove(tenantId, id, userId);
  }
}
