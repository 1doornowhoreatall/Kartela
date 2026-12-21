import { Module } from '@nestjs/common';
import { PatientService } from './patient.service.js';
import { PatientPdfService } from './patient-pdf.service.js';
import { GdprService } from './gdpr.service.js';
import { PatientController } from './patient.controller.js';
import { AllergyService } from './allergy.service.js';
import { AllergyController } from './allergy.controller.js';
import { PdfBrandingModule } from '../pdf-branding/pdf-branding.module.js';

@Module({
  imports: [PdfBrandingModule],
  controllers: [PatientController, AllergyController],
  providers: [PatientService, PatientPdfService, GdprService, AllergyService],
  exports: [PatientService, PatientPdfService, GdprService, AllergyService],
})
export class PatientModule {}
