import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseInterceptors } from '@nestjs/common';
import { ClinicalTemplateService } from './clinical-template.service.js';
import { CreateClinicalTemplateDto } from './dto/create-clinical-template.dto.js';
import { UpdateClinicalTemplateDto } from './dto/update-clinical-template.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

/**
 * Configurable clinical templates (master-spec section 8, Phase-4 foundation).
 * Template definitions are tenant-scoped, specialty-specific and versioned.
 *
 * Roles:
 *  - create / update (PATCH): CLINIC_OWNER, DOCTOR
 *  - read (list / get):       CLINIC_OWNER, DOCTOR, NURSE
 *  - soft deactivate (DELETE): CLINIC_OWNER only
 *
 * Auditing is written authoritatively by ClinicalTemplateService with the
 * precise actions CREATE_CLINICAL_TEMPLATE / UPDATE_CLINICAL_TEMPLATE /
 * DEACTIVATE_CLINICAL_TEMPLATE (the generic AuditInterceptor URL mapping does
 * not cover /emr/clinical-templates, so no duplicate rows are produced).
 */
@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('emr/clinical-templates')
export class ClinicalTemplateController {
  constructor(private readonly clinicalTemplateService: ClinicalTemplateService) {}

  /** Create a template (content structure validated by the service; 400 on malformed). */
  @Post()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR)
  async create(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateClinicalTemplateDto,
  ) {
    return this.clinicalTemplateService.create(tenantId, userId, dto);
  }

  /** List the tenant's templates (?specialty= filter; active by default, ?include_inactive=true for all). */
  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async list(
    @CurrentUser('tenant_id') tenantId: string,
    @Query('specialty') specialty?: string,
    @Query('include_inactive') includeInactive?: string,
  ) {
    return this.clinicalTemplateService.list(tenantId, {
      specialty,
      includeInactive: includeInactive === 'true',
    });
  }

  /** Get one template (404 when missing or belonging to another tenant). */
  @Get(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async get(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.clinicalTemplateService.get(tenantId, id);
  }

  /** Update a template; content changes bump `version` automatically. */
  @Patch(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR)
  async update(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateClinicalTemplateDto,
  ) {
    return this.clinicalTemplateService.update(tenantId, id, userId, dto);
  }

  /** SOFT deactivate (is_active = false) — never hard-deletes. */
  @Delete(':id')
  @Roles(UserRole.CLINIC_OWNER)
  async deactivate(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.clinicalTemplateService.deactivate(tenantId, id, userId);
  }
}
