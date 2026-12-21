import { Module } from '@nestjs/common';
import { EmrService } from './emr.service.js';
import { EmrController } from './emr.controller.js';
import { EmrPdfService } from './emr-pdf.service.js';
import { OdontogramService } from './odontogram.service.js';
import { OdontogramController } from './odontogram.controller.js';
import { PdfBrandingModule } from '../pdf-branding/pdf-branding.module.js';

@Module({
  imports: [PdfBrandingModule],
  controllers: [EmrController, OdontogramController],
  providers: [EmrService, EmrPdfService, OdontogramService],
  exports: [EmrService, EmrPdfService, OdontogramService],
})
export class EmrModule {}
