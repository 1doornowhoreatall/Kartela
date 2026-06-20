import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { AuditService } from './audit.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { UserRole } from '@prisma/client';
import { IsOptional, IsString } from 'class-validator';

export class AuditQueryDto extends PaginationDto {
  @IsOptional()
  @IsString()
  action?: string;

  @IsOptional()
  @IsString()
  target_table?: string;

  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;
}

@UseInterceptors(TenantInterceptor)
@Controller('audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.CLINIC_OWNER,
  )
  async getAuditLogs(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Query() query?: AuditQueryDto,
  ): Promise<PaginatedResponse<any>> {
    return this.auditService.findTenantAuditLogs(tenantId, user, query);
  }
}
