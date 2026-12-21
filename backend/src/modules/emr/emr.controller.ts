import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseInterceptors, HttpCode, HttpStatus, ParseUUIDPipe, Res } from '@nestjs/common';
import { Response } from 'express';
import { EmrService } from './emr.service.js';
import { EmrPdfService } from './emr-pdf.service.js';
import { CreateSoapDto } from './dto/create-soap.dto.js';
import { UpdateSoapDto } from './dto/update-soap.dto.js';
import { AmendSoapDto } from './dto/amend-soap.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { UserRole } from '@prisma/client';
import { RequireFeature } from '../../common/decorators/require-feature.decorator.js';

@RequireFeature('emr')
@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('emr')
export class EmrController {
  constructor(
    private readonly emrService: EmrService,
    private readonly emrPdfService: EmrPdfService,
  ) {}

  @Post('soap')
  @Permissions('clinical.write')
  async createSoap(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') doctorId: string,
    @Body() dto: CreateSoapDto,
  ) {
    return this.emrService.createSoap(tenantId, doctorId, dto);
  }

  @Get('soap/patient/:patientId')
  @Permissions('clinical.read')
  async findPatientSoapNotes(
    @CurrentUser() user: any,
    @Param('patientId', new ParseUUIDPipe()) patientId: string,
  ) {
    return this.emrService.findPatientSoapNotes(user.tenant_id, patientId, user);
  }

  @Get('soap/:id')
  @Permissions('clinical.read')
  async findSoapNote(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.emrService.findSoapNote(user.tenant_id, id, user);
  }

  @Get('soap/:id/pdf')
  @Permissions('clinical.read')
  async downloadSoapPdf(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res() res: Response,
  ) {
    const pdfBuffer = await this.emrPdfService.generateSoapPdf(user.tenant_id, id, user);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="soap-${id.slice(0, 8)}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });
    res.end(pdfBuffer);
  }

  @Get('soap-suggest')
  @Permissions('clinical.read')
  async getSuggestions(@Query('text') text: string) {
    return this.emrService.generateSuggestions(text || '');
  }

  @Patch('soap/:id')
  @Permissions('clinical.write')
  async updateSoap(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateSoapDto,
  ) {
    return this.emrService.updateSoap(tenantId, id, dto);
  }

  /**
   * Sign (finalize) a DRAFT SOAP note. Mirrors the prescription finalize flow:
   * the note becomes immutable (status='SIGNED'); corrections require an amendment.
   */
  @Post('soap/:id/sign')
  @Permissions('clinical.write')
  async signSoap(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.emrService.signSoap(tenantId, id, userId);
  }

  /**
   * File an append-only amendment against a SOAP note. Changed diagnoses are
   * inserted as NEW diagnosis rows; prior rows and the signed note are untouched.
   */
  @Post('soap/:id/amendments')
  @Permissions('clinical.write')
  async amendSoap(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AmendSoapDto,
  ) {
    return this.emrService.amendSoap(tenantId, id, userId, dto);
  }

  @Get('soap/:id/amendments')
  @Permissions('clinical.read')
  async findSoapAmendments(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.emrService.findSoapAmendments(user.tenant_id, id, user);
  }

  @Delete('soap/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Permissions('clinical.write')
  async deleteSoap(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.emrService.deleteSoap(tenantId, id);
  }

  @Get('appointments')
  @Permissions('appointments.read')
  async findAppointments(@CurrentUser('tenant_id') tenantId: string) {
    return this.emrService.findAppointments(tenantId);
  }
}
