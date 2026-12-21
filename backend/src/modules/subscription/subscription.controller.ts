import { Controller, Get, Post, Body, Param, UseInterceptors, HttpCode, HttpStatus, ParseUUIDPipe, BadRequestException } from '@nestjs/common';
import { SubscriptionService } from './subscription.service.js';
import { CreateSubscriptionDto } from './dto/create-subscription.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { UserRole } from '@prisma/client';
import { Public } from '../../common/decorators/public.decorator.js';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('subscription')
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  @Public()
  @Get('plans')
  async findAllPlans() {
    return this.subscriptionService.findAllPlans();
  }

  @Get()
  @Permissions('subscription.read')
  async findTenantSubscription(@CurrentUser('tenant_id') tenantId: string) {
    return this.subscriptionService.findTenantSubscription(tenantId);
  }

  @Get('usage')
  @Permissions('subscription.read')
  async findTenantUsage(@CurrentUser('tenant_id') tenantId: string) {
    return this.subscriptionService.findTenantUsage(tenantId);
  }

  @Post()
  @Permissions('subscription.manage')
  async createSubscription(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: CreateSubscriptionDto,
  ) {
    return this.subscriptionService.createSubscription(tenantId, dto);
  }

  @Post(':id/pay')
  @Permissions('subscription.manage')
  async initiatePayment(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) subscriptionId: string,
  ) {
    return this.subscriptionService.initiatePayment(tenantId, subscriptionId);
  }

  @Post(':id/confirm')
  @HttpCode(HttpStatus.OK)
  @Permissions('subscription.manage')
  async confirmPayment(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) subscriptionId: string,
    @Body('order_id') orderId: string,
  ) {
    return this.subscriptionService.confirmPayment(tenantId, subscriptionId, orderId);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @Permissions('subscription.manage')
  async cancel(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) subscriptionId: string,
  ) {
    return this.subscriptionService.cancelSubscription(tenantId, subscriptionId);
  }

  @Post(':id/upgrade')
  @HttpCode(HttpStatus.OK)
  @Permissions('subscription.manage')
  async upgrade(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) subscriptionId: string,
    @Body('plan_id') planId: string,
    @Body('interval') interval?: string,
  ) {
    // Validate plan_id is a valid UUID
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!planId || !uuidRegex.test(planId)) {
      throw new BadRequestException('plan_id must be a valid UUID');
    }

    // Validate interval if provided
    if (interval && !['monthly', 'yearly'].includes(interval)) {
      throw new BadRequestException('interval must be either "monthly" or "yearly"');
    }

    return this.subscriptionService.upgradeSubscription(tenantId, subscriptionId, planId, interval);
  }
}
