import { Module } from '@nestjs/common';
import { CronController } from './cron.controller.js';
import { AppointmentModule } from '../appointment/appointment.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { RecallModule } from '../recall/recall.module.js';

@Module({
  imports: [AppointmentModule, AuditModule, RecallModule],
  controllers: [CronController],
})
export class CronModule {}
