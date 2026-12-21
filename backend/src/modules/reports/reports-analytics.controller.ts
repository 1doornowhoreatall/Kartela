import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ReportsAnalyticsService } from './reports-analytics.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { UserRole } from '@prisma/client';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('reports/analytics')
export class ReportsAnalyticsController {
  constructor(private readonly analyticsService: ReportsAnalyticsService) {}

  @Get('revenue-forecast')
  @Permissions('analytics.read')
  async getRevenueForecast(
    @CurrentUser('tenant_id') tenantId: string,
    @Query('months') months?: string,
  ) {
    return this.analyticsService.getRevenueForecast(tenantId, months ? parseInt(months) : 6);
  }

  @Get('retention')
  @Permissions('analytics.read')
  async getRetentionMetrics(
    @CurrentUser('tenant_id') tenantId: string,
  ) {
    return this.analyticsService.getRetentionMetrics(tenantId);
  }
}
