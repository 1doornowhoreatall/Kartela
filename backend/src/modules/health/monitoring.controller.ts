import { Controller, Get, UseInterceptors } from '@nestjs/common';
import { MonitoringService } from './monitoring.service.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { UserRole } from '@prisma/client';

@Controller('monitoring')
export class MonitoringController {
  constructor(private readonly monitoringService: MonitoringService) {}

  @Get('metrics')
  @Permissions('monitoring.read')
  async getMetrics() {
    return this.monitoringService.getMetrics();
  }

  @Get('health-detailed')
  @Permissions('monitoring.read')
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
