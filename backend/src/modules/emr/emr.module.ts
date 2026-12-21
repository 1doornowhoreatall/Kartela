import { Module } from '@nestjs/common';
import { EmrService } from './emr.service.js';
import { EmrController } from './emr.controller.js';
import { EmrPdfService } from './emr-pdf.service.js';
import { OdontogramService } from './odontogram.service.js';
import { OdontogramController } from './odontogram.controller.js';
import { ClinicalTemplateService } from './clinical-template.service.js';
import { ClinicalTemplateController } from './clinical-template.controller.js';
import { PdfBrandingModule } from '../pdf-branding/pdf-branding.module.js';

@Module({
  imports: [PdfBrandingModule],
  controllers: [EmrController, OdontogramController, ClinicalTemplateController],
  providers: [EmrService, EmrPdfService, OdontogramService, ClinicalTemplateService],
  exports: [EmrService, EmrPdfService, OdontogramService, ClinicalTemplateService],
})
export class EmrModule {}
