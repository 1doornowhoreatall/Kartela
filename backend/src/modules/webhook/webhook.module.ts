import { Module } from '@nestjs/common';
import { WebhookController } from './webhook.controller.js';
import { SubscriptionModule } from '../subscription/subscription.module.js';

@Module({
  imports: [SubscriptionModule],
  controllers: [WebhookController],
})
export class WebhookModule {}
