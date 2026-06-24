import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BillingService } from './billing.service.js';
import { BillingController } from './billing.controller.js';
import { InvoicePdfService } from './invoice-pdf.service.js';
import { ThermalReceiptService } from './thermal-receipt.service.js';
import { FISCALIZATION_PROVIDER, createFiscalizationProvider } from './providers/fiscalization.provider.js';
import { PdfBrandingModule } from '../pdf-branding/pdf-branding.module.js';

@Module({
  imports: [ConfigModule, PdfBrandingModule],
  controllers: [BillingController],
  providers: [
    BillingService,
    InvoicePdfService,
    ThermalReceiptService,
    {
      provide: FISCALIZATION_PROVIDER,
      useFactory: createFiscalizationProvider,
      inject: [ConfigService],
    },
  ],
  exports: [BillingService, InvoicePdfService, ThermalReceiptService],
})
export class BillingModule {}
