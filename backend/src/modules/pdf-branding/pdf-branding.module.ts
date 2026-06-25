import { Module } from '@nestjs/common';
import { BrandingHelperService } from './branding-helper.service.js';

@Module({
  providers: [BrandingHelperService],
  exports: [BrandingHelperService],
})
export class PdfBrandingModule {}
