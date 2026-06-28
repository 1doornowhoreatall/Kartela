import { Controller, Get, Post, Param, Body, UseInterceptors } from '@nestjs/common';
import { PaymentPlanService } from './payment-plan.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('payment-plans')
export class PaymentPlanController {
  constructor(private readonly paymentPlanService: PaymentPlanService) {}

  @Post()
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  async create(
    @CurrentUser("tenant_id") tenantId: string,
    @Body() body: any,
    @CurrentUser() user: any,
  ) {
    return this.paymentPlanService.create(tenantId, body, user?.id);
  }

  @Get(':id')
  async findOne(@CurrentUser("tenant_id") tenantId: string, @Param('id') id: string) {
    return this.paymentPlanService.findOne(tenantId, id);
  }

  @Get('invoice/:invoiceId')
  async findByInvoice(@CurrentUser("tenant_id") tenantId: string, @Param('invoiceId') invoiceId: string) {
    return this.paymentPlanService.findByInvoice(tenantId, invoiceId);
  }

  @Get('overdue/list')
  async findOverdue(@CurrentUser("tenant_id") tenantId: string) {
    return this.paymentPlanService.findOverdue(tenantId);
  }

  @Post(':id/pay/:installmentId')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT, UserRole.RECEPTIONIST)
  async recordPayment(
    @CurrentUser("tenant_id") tenantId: string,
    @Param('id') id: string,
    @Param('installmentId') installmentId: string,
  ) {
    return this.paymentPlanService.recordPayment(tenantId, id, installmentId);
  }

  @Post(':id/cancel')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  async cancel(@CurrentUser("tenant_id") tenantId: string, @Param('id') id: string) {
    return this.paymentPlanService.cancel(tenantId, id);
  }
}
