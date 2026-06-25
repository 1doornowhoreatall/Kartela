import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrescriptionService } from './prescription.service.js';
import { PrescriptionController } from './prescription.controller.js';
import { PrescriptionPdfService } from './prescription-pdf.service.js';
import { SIGNATURE_PROVIDER, createSignatureProvider } from './providers/signature.provider.js';
import { NotificationModule } from '../notification/notification.module.js';
import { PdfBrandingModule } from '../pdf-branding/pdf-branding.module.js';

@Module({
  imports: [ConfigModule, NotificationModule, PdfBrandingModule],
  controllers: [PrescriptionController],
  providers: [
    PrescriptionService,
    PrescriptionPdfService,
    {
      provide: SIGNATURE_PROVIDER,
      useFactory: createSignatureProvider,
      inject: [ConfigService],
    },
  ],
  exports: [PrescriptionService, PrescriptionPdfService],
})
export class PrescriptionModule {}
