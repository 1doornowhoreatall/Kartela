import { Module } from '@nestjs/common';
import { PokpayService } from './pokpay.service.js';

@Module({
  providers: [PokpayService],
  exports: [PokpayService],
})
export class PokpayModule {}
