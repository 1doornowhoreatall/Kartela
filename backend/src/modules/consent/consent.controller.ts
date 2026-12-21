import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { ConsentService } from './consent.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UseInterceptors } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { GenericRateLimitGuard } from '../../common/guards/generic-rate-limit.guard.js';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@UseGuards(GenericRateLimitGuard)
@Controller('consent')
export class ConsentController {
  constructor(private readonly consentService: ConsentService) {}

  /**
   * POST /consent/sign
   * Save a captured digital signature for a patient consent form.
   */
  @Post('sign')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER, UserRole.NURSE, UserRole.RECEPTIONIST)
  async sign(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() body: {
      patient_id: string;
      signature_data: string;
      consent_type?: string;
      appointment_id?: string;
    },
    req?: any,
  ) {
    if (!body.patient_id) {
      throw new BadRequestException('patient_id kërkohet');
    }
    if (!body.signature_data) {
      throw new BadRequestException('signature_data kërkohet');
    }

    const ipAddress = req?.ip || req?.socket?.remoteAddress || null;

    return this.consentService.sign(
      tenantId,
      body.patient_id,
      body.signature_data,
      body.consent_type || 'GENERAL',
      body.appointment_id || undefined,
      ipAddress,
    );
  }

  /**
   * GET /consent/patient/:patientId
   * List all consent signatures for a patient.
   */
  @Get('patient/:patientId')
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async findByPatient(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Param('patientId', new ParseUUIDPipe()) patientId: string,
  ) {
    return this.consentService.findByPatient(tenantId, patientId, user);
  }
}
