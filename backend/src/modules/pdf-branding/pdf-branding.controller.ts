import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  UseInterceptors,
  UploadedFile,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { PdfBrandingService } from './pdf-branding.service.js';
import { UpdatePdfBrandingDto, UploadBrandingFileDto } from './pdf-branding.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

@ApiTags('PDF Branding')
@ApiBearerAuth()
@Controller('pdf-branding')
export class PdfBrandingController {
  constructor(private readonly pdfBrandingService: PdfBrandingService) {}

  @Get()
  @Roles(
    UserRole.CLINIC_OWNER,
    UserRole.DOCTOR,
    UserRole.NURSE,
    UserRole.RECEPTIONIST,
    UserRole.ACCOUNTANT,
  )
  @UseInterceptors(TenantInterceptor, AuditInterceptor)
  @ApiOperation({ summary: 'Get PDF branding for current tenant' })
  async getBranding(@CurrentUser('tenant_id') tenantId: string) {
    return this.pdfBrandingService.getBranding(tenantId);
  }

  @Patch()
  @Roles(UserRole.CLINIC_OWNER)
  @UseInterceptors(TenantInterceptor, AuditInterceptor)
  @ApiOperation({ summary: 'Update PDF branding settings' })
  async updateBranding(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: UpdatePdfBrandingDto,
  ) {
    return this.pdfBrandingService.updateBranding(tenantId, dto);
  }

  @Post('upload')
  @Roles(UserRole.CLINIC_OWNER)
  @ApiOperation({ summary: 'Upload logo or stamp file for branding' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
      if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new BadRequestException('Invalid file type. Allowed: JPEG, PNG, GIF, WebP, SVG'), false);
      }
    },
  }))
  async uploadFile(
    @CurrentUser('tenant_id') tenantId: string,
    @UploadedFile() file: any,
    @Body() dto: UploadBrandingFileDto,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    // In production, you would upload to S3/GCS/storage service
    // For now, we'll use a file URL approach
    // The file is stored temporarily and we return a URL
    // You can integrate with your storage provider here

    // Example: Generate a URL for the uploaded file
    // In production, replace this with actual cloud storage (S3, GCS, etc.)
    const fileUrl = `/uploads/branding/${file.filename}`;

    return this.pdfBrandingService.uploadFile(tenantId, dto.file_type, fileUrl);
  }

  @Post('upload-url')
  @Roles(UserRole.CLINIC_OWNER)
  @UseInterceptors(TenantInterceptor, AuditInterceptor)
  @ApiOperation({ summary: 'Set logo or stamp URL directly' })
  async uploadUrl(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() body: { file_type: 'logo' | 'stamp'; url: string },
  ) {
    return this.pdfBrandingService.uploadFile(tenantId, body.file_type, body.url);
  }
}
