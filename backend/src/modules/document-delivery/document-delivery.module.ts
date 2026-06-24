import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { DocumentDeliveryService } from './document-delivery.service.js';
import { DocumentDeliveryController } from './document-delivery.controller.js';
import { EmailModule } from '../email/email.module.js';
import { SmsModule } from '../sms/sms.module.js';
import { BillingModule } from '../billing/billing.module.js';
import { EmrModule } from '../emr/emr.module.js';

@Module({
  imports: [PrismaModule, EmailModule, SmsModule, BillingModule, EmrModule],
  controllers: [DocumentDeliveryController],
  providers: [DocumentDeliveryService],
  exports: [DocumentDeliveryService],
})
export class DocumentDeliveryModule {}
