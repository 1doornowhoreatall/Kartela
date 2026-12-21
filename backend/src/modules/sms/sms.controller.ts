import { Controller, Post, Get, Body, Query, UseInterceptors } from '@nestjs/common';
import { SmsService } from './sms.service.js';
import { SendSmsDto } from './dto/send-sms.dto.js';
import { SendBulkSmsDto } from './dto/send-bulk-sms.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { UserRole } from '@prisma/client';
import { PaginationDto } from '../../common/dto/pagination.dto.js';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('sms')
export class SmsController {
  constructor(private readonly smsService: SmsService) {}

  @Post('send')
  @Permissions('sms.send')
  async sendSms(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: SendSmsDto,
  ) {
    return this.smsService.sendSms(tenantId, dto);
  }

  @Post('send-bulk')
  @Permissions('sms.send')
  async sendBulkSms(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: SendBulkSmsDto,
  ) {
    return this.smsService.sendBulkSms(tenantId, dto);
  }

  @Get('logs')
  @Permissions('sms.read')
  async getSmsLogs(
    @CurrentUser('tenant_id') tenantId: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.smsService.getSmsLogs(tenantId, pagination.page, pagination.limit);
  }

  @Get('stats')
  @Permissions('sms.read')
  async getSmsStats(
    @CurrentUser('tenant_id') tenantId: string,
  ) {
    return this.smsService.getSmsStats(tenantId);
  }
}
