import { Controller, Post, Get, Body, Query, UseInterceptors } from '@nestjs/common';
import { SmsService } from './sms.service.js';
import { SendSmsDto } from './dto/send-sms.dto.js';
import { SendBulkSmsDto } from './dto/send-bulk-sms.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';
import { PaginationDto } from '../../common/dto/pagination.dto.js';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('sms')
export class SmsController {
  constructor(private readonly smsService: SmsService) {}

  @Post('send')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async sendSms(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: SendSmsDto,
  ) {
    return this.smsService.sendSms(tenantId, dto);
  }

  @Post('send-bulk')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async sendBulkSms(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: SendBulkSmsDto,
  ) {
    return this.smsService.sendBulkSms(tenantId, dto);
  }

  @Get('logs')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async getSmsLogs(
    @CurrentUser('tenant_id') tenantId: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.smsService.getSmsLogs(tenantId, pagination.page, pagination.limit);
  }

  @Get('stats')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async getSmsStats(
    @CurrentUser('tenant_id') tenantId: string,
  ) {
    return this.smsService.getSmsStats(tenantId);
  }
}
