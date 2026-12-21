import { Controller, Get, UseInterceptors } from '@nestjs/common';
import { MonitoringService } from './monitoring.service.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

@Controller('monitoring')
export class MonitoringController {
  constructor(private readonly monitoringService: MonitoringService) {}

  @Get('metrics')
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLINIC_OWNER)
  async getMetrics() {
    return this.monitoringService.getMetrics();
  }

  @Get('health-detailed')
  @Roles(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN)
  async getDetailedHealth() {
    const metrics = await this.monitoringService.getMetrics();
    return {
      status: 'ok',
      database: metrics.database,
      application: metrics.application,
      timestamp: new Date().toISOString(),
    };
  }
}
