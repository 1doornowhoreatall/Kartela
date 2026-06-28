import { Controller, Get, Post, Query, Res, UseInterceptors, Header } from '@nestjs/common';
import { Response } from 'express';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { ReportsService } from './reports.service.js';
import { ReportsExportService } from './reports-export.service.js';

@UseInterceptors(TenantInterceptor)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService, private readonly reportsExportService: ReportsExportService) {}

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
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  clinic(
    @CurrentUser('tenant_id') tenantId: string,
    @Query('range') range?: string,
  ) {
    if (range) {
      return this.reportsService.getEnhancedClinicMetrics(tenantId, range);
    }
    return this.reportsService.clinic(tenantId);
  }

  /** Export invoices as CSV */
  @Get('export/invoices')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async exportInvoices(
    @CurrentUser('tenant_id') tenantId: string,
    @Res() res: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const csv = await this.reportsExportService.exportInvoicesCsv(tenantId, from, to);
    res.setHeader('Content-Disposition', `attachment; filename="invoices_${tenantId}_${Date.now()}.csv"`);
    res.send(csv);
  }

  /** Export patients as CSV */
  @Get('export/patients')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async exportPatients(
    @CurrentUser('tenant_id') tenantId: string,
    @Res() res: Response,
  ) {
    const csv = await this.reportsExportService.exportPatientsCsv(tenantId);
    res.setHeader('Content-Disposition', `attachment; filename="patients_${tenantId}_${Date.now()}.csv"`);
    res.send(csv);
  }
}
