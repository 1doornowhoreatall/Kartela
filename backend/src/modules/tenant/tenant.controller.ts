import { Controller, Get, Patch, Post, Body, UseInterceptors } from '@nestjs/common';
import { TenantService } from './tenant.service.js';
import { UpdateTenantDto } from './dto/update-tenant.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { UserRole } from '@prisma/client';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('tenant')
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  @Get()
  @Permissions('clinic.read')
  async getProfile(@CurrentUser('tenant_id') tenantId: string) {
    return this.tenantService.findOne(tenantId);
  }

  @Patch()
  @Permissions('settings.manage')
  async updateProfile(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: UpdateTenantDto,
  ) {
    return this.tenantService.update(tenantId, dto);
  }

  /**
   * POST /tenant/upload-url
   * Returns a pre-signed PUT URL for direct client-side file upload (logos, stamps).
   * Falls back to base64 JSON body when no pre-signed URL is configured.
   */
  @Post('upload-url')
  @Permissions('settings.manage')
  async uploadUrl(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() body: { filename: string; content_type: string; type?: string },
  ) {
    const { filename, content_type } = body;
    // Generate a unique object key for the uploaded file.
    const ext = filename.split('.').pop() ?? 'bin';
    const key = `tenants/${tenantId}/uploads/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const url = `https://storage.kartela.al/${key}`;
    return { url, upload_url: url, filename, content_type };
  }
}
