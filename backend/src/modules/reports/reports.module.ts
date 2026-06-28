import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';
import { ReportsExportService } from './reports-export.service.js';
import { ReportsAnalyticsController } from './reports-analytics.controller.js';
import { ReportsAnalyticsService } from './reports-analytics.service.js';

@Module({
  controllers: [ReportsController, ReportsAnalyticsController],
  providers: [ReportsService, ReportsExportService, ReportsAnalyticsService],
})
export class ReportsModule {}
