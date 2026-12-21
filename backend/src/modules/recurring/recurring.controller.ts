import { Controller, Get, Post, Param, Body, UseInterceptors, UseGuards } from '@nestjs/common';
import { RecurringService } from './recurring.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { UserRole } from '@prisma/client';
import { GenericRateLimitGuard } from '../../common/guards/generic-rate-limit.guard.js';
import { RequireFeature } from '../../common/decorators/require-feature.decorator.js';

@RequireFeature('appointments')
@UseInterceptors(TenantInterceptor, AuditInterceptor)
@UseGuards(GenericRateLimitGuard)
@Controller('recurring')
export class RecurringController {
  constructor(private readonly recurringService: RecurringService) {}

  @Post()
  @Permissions('recurring.write')
  async create(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: any,
  ) {
    return this.recurringService.create(tenantId, body as any, user?.id);
  }

  @Get()
  @Permissions('recurring.read')
  async findAll(@CurrentUser('tenant_id') tenantId: string) {
    return this.recurringService.findAll(tenantId);
  }

  @Get(':id')
  @Permissions('recurring.read')
  async findOne(@CurrentUser('tenant_id') tenantId: string, @Param('id') id: string) {
    return this.recurringService.findOne(tenantId, id);
  }

  @Post(':id/deactivate')
  @Permissions('recurring.write')
  async deactivate(@CurrentUser('tenant_id') tenantId: string, @Param('id') id: string) {
    return this.recurringService.deactivate(tenantId, id);
  }

  @Post('generate-upcoming')
  @Permissions('recurring.generate')
  async generateUpcoming() {
    return this.recurringService.generateUpcoming();
  }
}
