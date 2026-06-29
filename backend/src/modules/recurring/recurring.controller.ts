import { Controller, Get, Post, Param, Body, UseInterceptors, UseGuards } from '@nestjs/common';
import { RecurringService } from './recurring.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';
import { GenericRateLimitGuard } from '../../common/guards/generic-rate-limit.guard.js';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@UseGuards(GenericRateLimitGuard)
@Controller('recurring')
export class RecurringController {
  constructor(private readonly recurringService: RecurringService) {}

  @Post()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.RECEPTIONIST)
  async create(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: any,
  ) {
    return this.recurringService.create(tenantId, body as any, user?.id);
  }

  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.SUPER_ADMIN)
  async findAll(@CurrentUser('tenant_id') tenantId: string) {
    return this.recurringService.findAll(tenantId);
  }

  @Get(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.SUPER_ADMIN)
  async findOne(@CurrentUser('tenant_id') tenantId: string, @Param('id') id: string) {
    return this.recurringService.findOne(tenantId, id);
  }

  @Post(':id/deactivate')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR)
  async deactivate(@CurrentUser('tenant_id') tenantId: string, @Param('id') id: string) {
    return this.recurringService.deactivate(tenantId, id);
  }

  @Post('generate-upcoming')
  @Roles(UserRole.SUPER_ADMIN)
  async generateUpcoming() {
    return this.recurringService.generateUpcoming();
  }
}
