import { Module } from '@nestjs/common';
import { PdfBrandingService } from './pdf-branding.service.js';
import { PdfBrandingController } from './pdf-branding.controller.js';
import { BrandingHelperService } from './branding-helper.service.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  providers: [PdfBrandingService, BrandingHelperService],
  controllers: [PdfBrandingController],
  exports: [PdfBrandingService, BrandingHelperService],
})
export class PdfBrandingModule {}
