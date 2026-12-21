import {
  Controller, Get, Post, Delete, Param, Query, Res, UseInterceptors,
  UploadedFiles, Body, HttpCode, HttpStatus, ParseUUIDPipe, BadRequestException,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { DocumentService } from './document.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { DocumentCategory, UserRole } from '@prisma/client';
import { UploadDocumentDto } from './dto/upload-document.dto.js';
import { DocumentResponseDto } from './dto/document-response.dto.js';

const VALID_MIME = [
  'image/jpeg',
  'image/png',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];
const MAX_SIZE = 10 * 1024 * 1024; // 10 MB

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('documents')
export class DocumentController {
  constructor(private readonly documentService: DocumentService) {}

  @Post()
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  @UseInterceptors(FilesInterceptor('files', 20, {
    limits: { fileSize: MAX_SIZE },
    fileFilter: (_req, file, cb) => {
      if (VALID_MIME.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error(`Invalid file type: ${file.mimetype}. Allowed: JPEG, PNG, PDF, DOC, DOCX`), false);
      }
    },
  }))
  async upload(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser() user: any,
    @UploadedFiles() files: any[],
    @Body() body: UploadDocumentDto,
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No files uploaded');
    }

    const patientId = body.patient_id;
    const category = (body.category as DocumentCategory) || DocumentCategory.OTHER;

    const results: DocumentResponseDto[] = [];
    for (const file of files) {
      const doc = await this.documentService.uploadDocument(
        tenantId,
        patientId,
        file,
        category,
        userId,
        user,
      );

      results.push({
        id: doc.id,
        file_name: doc.file_name,
        mime_type: doc.file_type,
        file_size: doc.size_bytes,
        category: doc.category,
        patient_id: doc.patient_id,
        uploaded_at: doc.created_at,
        url: `/documents/${doc.id}/download`,
      });
    }

    return results;
  }

  @Get()
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF, UserRole.SUPER_ADMIN, UserRole.PATIENT)
  async findByPatient(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Query('patient_id', new ParseUUIDPipe({ optional: true })) patientId?: string,
  ) {
    return this.documentService.findPatientDocuments(tenantId, patientId ?? "", user);
  }

  @Get(':id')
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF, UserRole.SUPER_ADMIN, UserRole.PATIENT)
  async findOne(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.documentService.findDocument(tenantId, id, user);
  }

  @Get(':id/download')
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF, UserRole.SUPER_ADMIN, UserRole.PATIENT)
  async download(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res({ passthrough: false }) res: Response,
  ) {
    const file = await this.documentService.downloadDocument(tenantId, id, user);
    res.set({
      'Content-Type': file.mimeType,
      'Content-Disposition': `inline; filename="${encodeURIComponent(file.fileName)}"`,
      'Content-Length': file.buffer.length,
    });
    res.send(file.buffer);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER)
  async delete(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.documentService.deleteDocument(tenantId, id);
  }
}
