import { Body, Controller, Get, Param, ParseUUIDPipe, Put, Query, UseInterceptors } from '@nestjs/common';
import { OdontogramService } from './odontogram.service.js';
import { UpsertOdontogramDto } from './dto/upsert-odontogram.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

/**
 * Dentistry odontogram (tooth chart) — specialty-template endpoints.
 * Reads follow the SOAP-note role convention (PATIENT may view their own
 * chart); writes are limited to CLINIC_OWNER and DOCTOR.
 */
@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('emr/odontogram')
export class OdontogramController {
  constructor(private readonly odontogramService: OdontogramService) {}

  /** The patient's current tooth chart (all 52 FDI teeth; unrecorded teeth come back as recorded=false). */
  @Get(':patientId')
  @Roles(UserRole.DOCTOR, UserRole.NURSE, UserRole.CLINIC_OWNER, UserRole.PATIENT)
  async getChart(
    @CurrentUser() user: any,
    @Param('patientId', new ParseUUIDPipe()) patientId: string,
  ) {
    return this.odontogramService.getChart(user.tenant_id, patientId, user);
  }

  /** Record or update the current condition of one tooth (upsert, FDI tooth number in the path). */
  @Put(':patientId/:toothNumber')
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER)
  async upsertTooth(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('patientId', new ParseUUIDPipe()) patientId: string,
    @Param('toothNumber') toothNumber: string,
    @Body() dto: UpsertOdontogramDto,
  ) {
    return this.odontogramService.upsertTooth(tenantId, userId, patientId, toothNumber, dto);
  }

  /** Append-only change history for the patient's odontogram (newest first; optional ?toothNumber= filter). */
  @Get(':patientId/history')
  @Roles(UserRole.DOCTOR, UserRole.NURSE, UserRole.CLINIC_OWNER, UserRole.PATIENT)
  async getHistory(
    @CurrentUser() user: any,
    @Param('patientId', new ParseUUIDPipe()) patientId: string,
    @Query('toothNumber') toothNumber?: string,
  ) {
    return this.odontogramService.getHistory(user.tenant_id, patientId, user, toothNumber);
  }
}
