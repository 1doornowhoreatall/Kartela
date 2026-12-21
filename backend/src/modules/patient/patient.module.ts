import { Module } from '@nestjs/common';
import { PatientService } from './patient.service.js';
import { PatientPdfService } from './patient-pdf.service.js';
import { GdprService } from './gdpr.service.js';
import { PatientController } from './patient.controller.js';
import { AllergyService } from './allergy.service.js';
import { AllergyController } from './allergy.controller.js';
import { PatientDuplicateService } from './patient-duplicate.service.js';
import { PatientDuplicateController } from './patient-duplicate.controller.js';
import { PatientMergeService } from './patient-merge.service.js';
import { PatientMergeController } from './patient-merge.controller.js';
import { PdfBrandingModule } from '../pdf-branding/pdf-branding.module.js';

@Module({
  imports: [PdfBrandingModule],
  // PatientDuplicateController MUST precede PatientController so that
  // GET /patients/duplicates is matched before GET /patients/:id.
  // PatientMergeController precedes PatientController for the same reason
  // (POST /patients/merge must not be swallowed by any /patients/:id route).
  controllers: [PatientMergeController, PatientDuplicateController, PatientController, AllergyController],
  providers: [PatientMergeService, PatientDuplicateService, PatientService, PatientPdfService, GdprService, AllergyService],
  exports: [PatientService, PatientPdfService, GdprService, AllergyService],
})
export class PatientModule {}
