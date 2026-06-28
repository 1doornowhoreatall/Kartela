import { Module } from '@nestjs/common';
import { PaymentPlanController } from './payment-plan.controller.js';
import { PaymentPlanService } from './payment-plan.service.js';

@Module({
  controllers: [PaymentPlanController],
  providers: [PaymentPlanService],
  exports: [PaymentPlanService],
})
export class PaymentPlanModule {}
