import { Controller, Get, Put, Body, UseInterceptors } from '@nestjs/common';
import { NotificationPreferenceService } from './notification-preference.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('notifications/preferences')
export class NotificationPreferenceController {
  constructor(private readonly prefService: NotificationPreferenceService) {}

  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.PATIENT)
  async getPreferences(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.prefService.getPreferences(tenantId, userId);
  }

  @Put()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.PATIENT)
  async updatePreferences(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() body: any,
  ) {
    return this.prefService.updatePreferences(tenantId, userId, body);
  }
}
