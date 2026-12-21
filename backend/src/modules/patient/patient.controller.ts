import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseInterceptors, NotFoundException, ParseUUIDPipe, Res } from '@nestjs/common';
import { Response } from 'express';
import { PatientService } from './patient.service.js';
import { PatientPdfService } from './patient-pdf.service.js';
import { GdprService } from './gdpr.service.js';
import { CreatePatientDto } from './dto/create-patient.dto.js';
import { UpdatePatientDto } from './dto/update-patient.dto.js';
import { CreateVitalSignDto } from './dto/vital-signs.dto.js';
import { UpdateMedicalInfoDto } from './dto/medical-info.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { UserRole } from '@prisma/client';

/**
 * Parse an optional query-string integer with a fallback and inclusive bounds.
 * Malformed/missing values fall back; out-of-range values are clamped, so stray
 * or hostile page/limit params can never reach Prisma as NaN/absurd values.
 */
function parseBoundedInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(raw ?? '', 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(parsed, min), max);
}

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('patients')
export class PatientController {
  constructor(
    private readonly patientService: PatientService,
    private readonly patientPdfService: PatientPdfService,
    private readonly gdprService: GdprService,
  ) {}

  @Post()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async create(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreatePatientDto,
  ) {
    return this.patientService.create(tenantId, dto, userId);
  }

  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF, UserRole.SUPER_ADMIN, UserRole.PATIENT)
  async findAll(
    @CurrentUser() user: any,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<PaginatedResponse<any>> {
    // Bind each query param explicitly. A whole-object @Query() binding is
    // validated against PaginationDto by the global ValidationPipe (whitelist +
    // forbidNonWhitelisted), which rejects `search` (not a DTO property) with
    // 400 "property search should not exist". Stray/unknown params are ignored
    // and malformed page/limit fall back to safe, bounded defaults.
    const trimmedSearch =
      typeof search === 'string' && search.trim().length > 0 ? search.trim() : undefined;
    const pagination: PaginationDto = {
      page: parseBoundedInt(page, 1, 1, 10000),
      limit: parseBoundedInt(limit, 20, 1, 100),
    };
    return this.patientService.findAll(user.tenant_id, trimmedSearch, pagination, user);
  }

  @Get(':id/timeline')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF, UserRole.SUPER_ADMIN, UserRole.PATIENT)
  async timeline(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.patientService.timeline(user.tenant_id, id, user);
  }

  @Get(':id/summary.pdf')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async downloadClinicalSummaryPdf(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query('format') format: string,
    @Res() res: Response,
  ) {
    const isThermal = format === 'thermal';
    const pdfBuffer = isThermal
      ? await this.patientPdfService.generateClinicalSummaryThermalPdf(user.tenant_id, id, user)
      : await this.patientPdfService.generateClinicalSummaryPdf(user.tenant_id, id, user);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': isThermal
        ? `attachment; filename="kartela-${id.slice(0, 8)}-80mm.pdf"`
        : `attachment; filename="kartela-${id.slice(0, 8)}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });
    res.end(pdfBuffer);
  }

  @Get(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF, UserRole.SUPER_ADMIN, UserRole.PATIENT)
  async findOne(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.patientService.findOne(user.tenant_id, id, user);
  }

  @Patch(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async update(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdatePatientDto,
  ) {
    return this.patientService.update(tenantId, id, dto, userId);
  }

  @Patch(':id/medical-info')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async updateMedicalInfo(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateMedicalInfoDto,
  ) {
    return this.patientService.updateMedicalInfo(tenantId, id, dto, userId);
  }

  @Post(':id/vitals')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async addVitalSigns(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateVitalSignDto,
  ) {
    return this.patientService.addVitalSigns(tenantId, id, dto, userId);
  }

  @Get(':id/visits')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async getVisits(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.patientService.getVisits(user.tenant_id, id, user);
  }

  @Get(':id/export')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.SUPER_ADMIN, UserRole.PATIENT)
  async exportPatientData(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    // PATIENT role can only export their own data
    if (user.role === UserRole.PATIENT && user.patient_id && user.patient_id !== id) {
      throw new NotFoundException('Patient not found');
    }
    const data = await this.gdprService.exportPatientData(user.tenant_id, id);
    if (!data) {
      throw new NotFoundException('Patient not found');
    }
    return data;
  }

  @Delete(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN)
  async deletePatientData(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const result = await this.gdprService.deletePatientData(tenantId, id);
    if (!result) {
      throw new NotFoundException('Patient not found');
    }
    return result;
  }
}
