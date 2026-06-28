import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { NotificationModule } from '../notification/notification.module.js';
import { SmsModule } from '../sms/sms.module.js';
import { RecallService } from './recall.service.js';
import { RecallController } from './recall.controller.js';

@Module({
  imports: [PrismaModule, NotificationModule, SmsModule],
  controllers: [RecallController],
  providers: [RecallService],
  exports: [RecallService],
})
export class RecallModule {}
