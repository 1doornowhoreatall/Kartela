import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { NotificationService } from './notification.service.js';
import { NotificationController } from './notification.controller.js';
import { NotificationSchedulerService } from './notification-scheduler.service.js';
import { NotificationPreferenceService } from './notification-preference.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [NotificationController],
  providers: [NotificationService, NotificationSchedulerService, NotificationPreferenceService],
  exports: [NotificationService, NotificationPreferenceService],
})
export class NotificationModule {}
