import { Controller, Get, Post, Query, UseInterceptors, UseGuards } from '@nestjs/common';
import { AuditService } from './audit.service.js';
import { AuditRetentionService } from './audit-retention.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { UserRole } from '@prisma/client';
import { IsOptional, IsString, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';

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

export class PurgeDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  retention_days?: number;
}

@UseInterceptors(TenantInterceptor)
@Controller('audit')
export class AuditController {
  constructor(
    private readonly auditService: AuditService,
    private readonly retentionService: AuditRetentionService,
  ) {}

  @Get()
  @Permissions('audit.read')
  async getAuditLogs(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Query() query?: AuditQueryDto,
  ): Promise<PaginatedResponse<any>> {
    return this.auditService.findTenantAuditLogs(tenantId, user, query);
  }

  @Get('retention/stats')
  @Permissions('audit.read')
  async getRetentionStats() {
    return this.retentionService.getStats();
  }

  @Post('retention/purge')
  @Permissions('audit.purge')
  async purgeOldLogs(@Query() query?: PurgeDto) {
    return this.retentionService.purgeOldLogs(query?.retention_days);
  }
}
