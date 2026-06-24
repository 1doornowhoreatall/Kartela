import { Controller, Get, Patch, Param, Query, Body, UseInterceptors, ParseUUIDPipe } from '@nestjs/common';
import { NotificationService } from './notification.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';
import { PaginationDto } from '../../common/dto/pagination.dto.js';
import { NotificationPreferencesDto } from './dto/notification-preferences.dto.js';

@UseInterceptors(TenantInterceptor)
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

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

  // --- Notification preferences ---
  @Get('preferences')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async getPreferences(@CurrentUser('id') userId: string) {
    return this.notificationService.getPreferences(userId);
  }

  @Patch('preferences')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async updatePreferences(
    @CurrentUser('id') userId: string,
    @Body() dto: NotificationPreferencesDto,
  ) {
    return this.notificationService.updatePreferences(userId, dto);
  }
}
