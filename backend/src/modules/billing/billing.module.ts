import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BillingService } from './billing.service.js';
import { BillingController } from './billing.controller.js';
import { InvoicePdfService } from './invoice-pdf.service.js';
import { FISCALIZATION_PROVIDER, createFiscalizationProvider } from './providers/fiscalization.provider.js';

@Module({
  imports: [ConfigModule],
  controllers: [BillingController],
  providers: [
    BillingService,
    InvoicePdfService,
    {
      provide: FISCALIZATION_PROVIDER,
      useFactory: createFiscalizationProvider,
      inject: [ConfigService],
    },
  ],
  exports: [BillingService, InvoicePdfService],
})
export class BillingModule {}
