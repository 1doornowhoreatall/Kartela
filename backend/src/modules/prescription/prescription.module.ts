import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrescriptionService } from './prescription.service.js';
import { PrescriptionController } from './prescription.controller.js';
import { SIGNATURE_PROVIDER, createSignatureProvider } from './providers/signature.provider.js';

@Module({
  imports: [ConfigModule],
  controllers: [PrescriptionController],
  providers: [
    PrescriptionService,
    {
      provide: SIGNATURE_PROVIDER,
      useFactory: createSignatureProvider,
      inject: [ConfigService],
    },
  ],
  exports: [PrescriptionService],
})
export class PrescriptionModule {}
