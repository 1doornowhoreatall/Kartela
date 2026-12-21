import { Controller, Get, Put, Body, UseInterceptors } from '@nestjs/common';
import { NotificationPreferenceService } from './notification-preference.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { UserRole } from '@prisma/client';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('notifications/preferences')
export class NotificationPreferenceController {
  constructor(private readonly prefService: NotificationPreferenceService) {}

  @Get()
  @Permissions('account.self')
  async getPreferences(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.prefService.getPreferences(tenantId, userId);
  }

  @Put()
  @Permissions('account.self')
  async updatePreferences(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() body: any,
  ) {
    return this.prefService.updatePreferences(tenantId, userId, body);
  }
}
