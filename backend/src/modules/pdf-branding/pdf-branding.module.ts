import { Module } from '@nestjs/common';
import { BrandingHelperService } from './branding-helper.service.js';
import { PdfFormatHelperService } from './pdf-format-helper.service.js';

@Module({
  providers: [BrandingHelperService, PdfFormatHelperService],
  exports: [BrandingHelperService, PdfFormatHelperService],
})
export class PdfBrandingModule {}
