import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BillingService } from './billing.service.js';
import { BillingController } from './billing.controller.js';
import { InvoicePdfService } from './invoice-pdf.service.js';
import { ThermalReceiptService } from './thermal-receipt.service.js';
import { FISCALIZATION_PROVIDER, createFiscalizationProvider } from './providers/fiscalization.provider.js';
import { NotificationModule } from '../notification/notification.module.js';
import { EmailModule } from '../email/email.module.js';
import { PdfBrandingModule } from '../pdf-branding/pdf-branding.module.js';

@Module({
  imports: [ConfigModule, NotificationModule, EmailModule, PdfBrandingModule],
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
