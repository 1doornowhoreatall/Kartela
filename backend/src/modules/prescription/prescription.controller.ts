import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseInterceptors, HttpCode, HttpStatus, ParseUUIDPipe, Res } from '@nestjs/common';
import { Response } from 'express';
import { PrescriptionService } from './prescription.service.js';
import { PrescriptionSafetyService } from './prescription-safety.service.js';
import { PrescriptionPdfService } from './prescription-pdf.service.js';
import { CreatePrescriptionDto } from './dto/create-prescription.dto.js';
import { UpdatePrescriptionDto } from './dto/update-prescription.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { paginationFromQuery } from '../../common/utils/query-params.js';
import { UserRole } from '@prisma/client';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('prescriptions')
export class PrescriptionController {
  constructor(
    private readonly prescriptionService: PrescriptionService,
    private readonly prescriptionPdfService: PrescriptionPdfService,
    private readonly safetyService: PrescriptionSafetyService,
  ) {}

  @Post()
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER)
  async createPrescription(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') doctorId: string,
    @Body() dto: CreatePrescriptionDto,
  ) {
    return this.prescriptionService.createPrescription(tenantId, doctorId, dto);
  }

  @Post('check-safety')
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER)
  @HttpCode(HttpStatus.OK)
  async checkPrescriptionSafety(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: CreatePrescriptionDto,
  ) {
    return this.safetyService.checkPrescriptionSafety(
      tenantId,
      dto.patient_id,
      dto.items,
    );
  }

  @Get()
  @Roles(UserRole.DOCTOR, UserRole.NURSE, UserRole.CLINIC_OWNER, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async findTenantPrescriptions(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Query('patient_id') patientId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<PaginatedResponse<any>> {
    return this.prescriptionService.findTenantPrescriptions(
      tenantId,
      paginationFromQuery(page, limit),
      user,
      patientId,
    );
  }

  @Get(':id')
  @Roles(UserRole.DOCTOR, UserRole.NURSE, UserRole.CLINIC_OWNER, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async findOnePrescription(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.prescriptionService.findOnePrescription(tenantId, id, user);
  }

  @Get(':id/pdf')
  @Roles(UserRole.DOCTOR, UserRole.NURSE, UserRole.CLINIC_OWNER, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async downloadPrescriptionPdf(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res() res: Response,
  ) {
    const pdfBuffer = await this.prescriptionPdfService.generatePrescriptionPdf(tenantId, id, user);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="recete-${id.slice(0, 8)}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });
    res.end(pdfBuffer);
  }

  @Post(':id/finalize')
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER)
  @HttpCode(HttpStatus.OK)
  async finalizePrescription(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.prescriptionService.finalizePrescription(tenantId, id, userId);
  }

  @Get(':id/audits')
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER)
  async getPrescriptionAudits(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.prescriptionService.getPrescriptionAudits(tenantId, id);
  }

  @Patch(':id')
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER)
  async updatePrescription(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdatePrescriptionDto,
  ) {
    return this.prescriptionService.updatePrescription(tenantId, id, dto, userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER)
  async deletePrescription(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.prescriptionService.deletePrescription(tenantId, id);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER)
  async cancelPrescription(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.prescriptionService.cancelPrescription(tenantId, id);
  }
}
