import { Controller, Get, Patch, Body, UseInterceptors } from '@nestjs/common';
import { TenantService } from './tenant.service.js';
import { UpdateTenantDto } from './dto/update-tenant.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('tenant')
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF, UserRole.PATIENT)
  async getProfile(@CurrentUser('tenant_id') tenantId: string) {
    return this.tenantService.findOne(tenantId);
  }

  @Patch()
  @Roles(UserRole.CLINIC_OWNER)
  async updateProfile(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: UpdateTenantDto,
  ) {
    return this.tenantService.update(tenantId, dto);
  }
}
