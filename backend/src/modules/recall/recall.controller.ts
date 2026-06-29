import { Controller, Get, Post, Body, UseInterceptors, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { RecallService, RecallSendResult } from './recall.service.js';
import { SendRecallReminderDto } from './dto/send-recall-reminder.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';
import { GenericRateLimitGuard } from '../../common/guards/generic-rate-limit.guard.js';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@UseGuards(GenericRateLimitGuard)
@Controller('recall')
export class RecallController {
  constructor(private readonly recallService: RecallService) {}

  /**
   * GET /api/v1/recall/due
   * List patients due for recall (last completed appointment > recall_days ago).
   */
  @Get('due')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.SUPER_ADMIN, UserRole.NURSE)
  async getDuePatients(@CurrentUser('tenant_id') tenantId: string) {
    return this.recallService.findDueForRecall(tenantId);
  }

  /**
   * POST /api/v1/recall/send
   * Send recall reminders to specific patients.
   * Creates in-app notifications and optionally SMS.
   */
  @Post('send')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  async sendReminders(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: SendRecallReminderDto,
  ): Promise<{ results: RecallSendResult[]; total: number; sent: number; failed: number }> {
    const results = await this.recallService.sendReminders(tenantId, dto);
    return {
      results,
      total: results.length,
      sent: results.filter((r) => r.status === 'SENT').length,
      failed: results.filter((r) => r.status === 'FAILED').length,
    };
  }
}
