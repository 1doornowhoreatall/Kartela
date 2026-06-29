import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { NotificationService } from './notification.service.js';
import { NotificationController } from './notification.controller.js';
import { NotificationPreferenceController } from './notification-preference.controller.js';
import { NotificationPreferenceService } from './notification-preference.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [NotificationController, NotificationPreferenceController],
  providers: [NotificationService, NotificationPreferenceService],
  exports: [NotificationService, NotificationPreferenceService],
})
export class NotificationModule {}
