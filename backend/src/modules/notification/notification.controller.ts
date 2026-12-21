import { Controller, Get, Patch, Param, Query, UseInterceptors, ParseUUIDPipe } from '@nestjs/common';
import { NotificationService } from './notification.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';
import { PaginationDto } from '../../common/dto/pagination.dto.js';
import { paginationFromQuery } from '../../common/utils/query-params.js';

@UseInterceptors(TenantInterceptor)
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF, UserRole.SUPER_ADMIN, UserRole.PATIENT)
  async findAll(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Query('unread') unread?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const unreadOnly = unread === 'true';
    const pagination = paginationFromQuery(page, limit, 50);
    return this.notificationService.findAll(tenantId, userId, unreadOnly, pagination.page, pagination.limit);
  }

  @Get('count')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF, UserRole.SUPER_ADMIN, UserRole.PATIENT)
  async getUnreadCount(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.notificationService.getUnreadCount(tenantId, userId);
  }

  @Patch('read-all')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF, UserRole.SUPER_ADMIN, UserRole.PATIENT)
  async markAllAsRead(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.notificationService.markAllAsRead(tenantId, userId);
  }

  @Patch(':id/read')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF, UserRole.SUPER_ADMIN, UserRole.PATIENT)
  async markAsRead(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notificationService.markAsRead(tenantId, id, userId);
  }
}
