import { Module } from '@nestjs/common';
import { EmrService } from './emr.service.js';
import { EmrController } from './emr.controller.js';
import { EmrPdfService } from './emr-pdf.service.js';
import { PdfBrandingModule } from '../pdf-branding/pdf-branding.module.js';

@Module({
  imports: [PdfBrandingModule],
  controllers: [EmrController],
  providers: [EmrService, EmrPdfService],
  exports: [EmrService, EmrPdfService],
})
export class EmrModule {}
