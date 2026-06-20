import { Controller, Get, UseInterceptors } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { IntegrationsService } from './integrations.service.js';

@UseInterceptors(TenantInterceptor)
@Controller('integrations')
export class IntegrationsController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  @Get('status')
  @Roles(UserRole.CLINIC_OWNER)
  status() {
    return this.integrationsService.status();
  }
}
