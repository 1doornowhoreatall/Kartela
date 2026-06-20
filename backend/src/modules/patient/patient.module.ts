import { Module } from '@nestjs/common';
import { PatientService } from './patient.service.js';
import { GdprService } from './gdpr.service.js';
import { PatientController } from './patient.controller.js';

@Module({
  controllers: [PatientController],
  providers: [PatientService, GdprService],
  exports: [PatientService, GdprService],
})
export class PatientModule {}
