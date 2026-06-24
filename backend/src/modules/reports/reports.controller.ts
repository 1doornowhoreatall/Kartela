import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { ReportsService } from './reports.service.js';
import { RequireFeature } from '../../common/decorators/require-feature.decorator.js';

@UseInterceptors(TenantInterceptor)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('dashboard')
  @Roles(
    UserRole.CLINIC_OWNER,
    UserRole.DOCTOR,
    UserRole.ACCOUNTANT,
    UserRole.NURSE,
    UserRole.RECEPTIONIST,
    UserRole.LABORATORY_STAFF,
    UserRole.PATIENT,
  )
  dashboard(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
  ) {
    return this.reportsService.dashboard(tenantId, user);
  }

  @Get('analytics/trends')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT, UserRole.DOCTOR)
  async analyticsTrends(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Query('days') days?: string,
  ) {
    const periodDays = Math.min(Math.max(parseInt(days || '30', 10) || 30, 7), 90);
    return this.reportsService.analyticsTrends(tenantId, user, periodDays);
  }

  @Get('clinic')
  @RequireFeature('reports')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  clinic(@CurrentUser('tenant_id') tenantId: string) {
    return this.reportsService.clinic(tenantId);
  }
}
