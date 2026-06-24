import { Controller, Get, Patch, Param, Query, Body, UseInterceptors, ParseUUIDPipe } from '@nestjs/common';
import { NotificationService } from './notification.service.js';
import { NotificationPreferenceService } from './notification-preference.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';
import { PaginationDto } from '../../common/dto/pagination.dto.js';
import { UpdateNotificationPreferenceDto } from './dto/update-notification-preference.dto.js';

@UseInterceptors(TenantInterceptor)
@Controller('notifications')
export class NotificationController {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly preferenceService: NotificationPreferenceService,
  ) {}

  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async findAll(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Query('unread') unread?: string,
    @Query() pagination?: PaginationDto,
  ) {
    const unreadOnly = unread === 'true';
    return this.notificationService.findAll(tenantId, userId, unreadOnly, pagination?.page, pagination?.limit);
  }

  @Get('count')
  @Get('stats')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async getUnreadCount(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.notificationService.getUnreadCount(tenantId, userId);
  }

  @Patch('read-all')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async markAllAsRead(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.notificationService.markAllAsRead(tenantId, userId);
  }

  @Patch(':id/read')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async markAsRead(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notificationService.markAsRead(tenantId, id);
  }

  // Notification preferences
  @Get('preferences')
  @Get('current-user/preferences')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async getPreferences(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.preferenceService.getOrCreate(tenantId, userId);
  }

  @Patch('preferences')
  @Patch('current-user/preferences')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async updatePreferences(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateNotificationPreferenceDto,
  ) {
    return this.preferenceService.upsert(tenantId, userId, dto);
  }
}
