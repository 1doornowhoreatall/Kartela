import { Injectable, NotFoundException, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { DocumentCategory } from '@prisma/client';
import { assertPlanLimit } from '../../common/utils/plan-limits.js';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';

const UPLOAD_DIR = process.env.LOCAL_UPLOAD_DIR || '/app/uploads';
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

@Injectable()
export class DocumentService {
  private readonly logger = new Logger(DocumentService.name);

  constructor(private readonly prisma: PrismaService) {
    if (!fs.existsSync(UPLOAD_DIR)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    }
  }

  private validateFilePath(fileUrl: string): string {
    const resolved = path.resolve(UPLOAD_DIR, fileUrl);
    const uploadDirResolved = path.resolve(UPLOAD_DIR);
    if (!resolved.startsWith(uploadDirResolved + path.sep) && resolved !== uploadDirResolved) {
      throw new BadRequestException('Invalid file path');
    }
    return resolved;
  }

  async uploadDocument(
    tenantId: string,
    patientId: string,
    file: any,
    category: DocumentCategory,
    userId: string,
    user?: { role: string; patient_id?: string | null },
  ) {
    // Validate MIME type
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        `File type '${file.mimetype}' is not allowed. Allowed types: ${ALLOWED_MIME_TYPES.join(', ')}`
      );
    }

    // Validate file size (10MB max)
    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException(
        `File size ${(file.size / 1024 / 1024).toFixed(2)}MB exceeds the 10MB limit`
      );
    }

    // Patients can only upload documents for themselves
    if (user?.role === 'PATIENT') {
      if (!user.patient_id) {
        throw new BadRequestException('Patient profile not linked');
      }
      patientId = user.patient_id;
    }

    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
    });
    if (!patient) throw new NotFoundException('Patient not found');

    // Enforce the tenant's plan storage limit (max_storage_mb), mirroring the
    // max_users/max_patients enforcement via assertPlanLimit. size_bytes is
    // stored per document, so sum them and reject an upload whose projected
    // total would exceed the plan limit (checked before any disk write).
    const storageAgg = await this.prisma.client.document.aggregate({
      where: { tenant_id: tenantId },
      _sum: { size_bytes: true },
    });
    const currentStorageMb = Number(storageAgg._sum.size_bytes ?? 0) / (1024 * 1024);
    await assertPlanLimit(
      this.prisma,
      tenantId,
      'max_storage_mb',
      currentStorageMb,
      file.size / (1024 * 1024),
    );

    const ext = path.extname(file.originalname);
    const storedName = `${crypto.randomUUID()}${ext}`;
    const relativePath = `${tenantId}/${patientId}/${storedName}`;
    const fullPath = path.join(UPLOAD_DIR, relativePath);

    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(fullPath, file.buffer);

    const doc = await this.prisma.client.document.create({
      data: {
        tenant_id: tenantId,
        patient_id: patientId,
        file_name: file.originalname,
        file_url: relativePath,
        file_type: file.mimetype,
        size_bytes: file.size,
        category,
        created_by: userId,
      },
    });

    this.logger.log(`Uploaded: ${file.originalname} (${file.size} bytes)`);
    return doc;
  }

  async getDocument(tenantId: string, id: string) {
    const doc = await this.prisma.client.document.findFirst({
      where: { id, tenant_id: tenantId },
      select: {
        id: true,
        file_name: true,
        file_type: true,
        size_bytes: true,
        category: true,
        patient_id: true,
        created_at: true,
        file_url: true,
      },
    });
    if (!doc) throw new NotFoundException('Document not found');

    return {
      id: doc.id,
      file_name: doc.file_name,
      mime_type: doc.file_type,
      file_size: doc.size_bytes,
      category: doc.category,
      patient_id: doc.patient_id,
      uploaded_at: doc.created_at,
      url: `/documents/${doc.id}/download`,
    };
  }

  async getPatientDocuments(tenantId: string, patientId: string, user?: { role: string; patient_id?: string | null }) {
    // Patients can only view their own documents
    if (user?.role === 'PATIENT') {
      if (!user.patient_id) {
        throw new BadRequestException('Patient profile not linked');
      }
      patientId = user.patient_id;
    }

    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
    });
    if (!patient) throw new NotFoundException('Patient not found');

    const docs = await this.prisma.client.document.findMany({
      where: { patient_id: patientId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        file_name: true,
        file_type: true,
        size_bytes: true,
        category: true,
        patient_id: true,
        created_at: true,
        file_url: true,
      },
    });

    return docs.map((doc) => ({
      id: doc.id,
      file_name: doc.file_name,
      mime_type: doc.file_type,
      file_size: doc.size_bytes,
      category: doc.category,
      patient_id: doc.patient_id,
      uploaded_at: doc.created_at,
      url: `/documents/${doc.id}/download`,
    }));
  }

  async findPatientDocuments(tenantId: string, patientId: string, user?: { role: string; patient_id?: string | null }) {
    // Patients can only view their own documents
    if (user?.role === 'PATIENT') {
      if (!user.patient_id) {
        throw new BadRequestException('Patient profile not linked');
      }
      patientId = user.patient_id;
    }

    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
    });
    if (!patient) throw new NotFoundException('Patient not found');

    return this.prisma.client.document.findMany({
      where: { patient_id: patientId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        file_name: true,
        file_type: true,
        size_bytes: true,
        category: true,
        created_at: true,
        created_by: true,
      },
    });
  }

  async findDocument(tenantId: string, id: string, user?: { role: string; patient_id?: string | null }) {
    const doc = await this.prisma.client.document.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!doc) throw new NotFoundException('Document not found');

    if (user?.role === 'PATIENT' && (!user?.patient_id || doc.patient_id !== user.patient_id)) {
      throw new NotFoundException('Document not found');
    }

    return doc;
  }

  async downloadDocument(tenantId: string, id: string, user?: { role: string; patient_id?: string | null }): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
    const doc = await this.findDocument(tenantId, id, user);
    const fullPath = this.validateFilePath(doc.file_url);
    if (!fs.existsSync(fullPath)) throw new NotFoundException('File not found on disk');

    return {
      buffer: fs.readFileSync(fullPath),
      fileName: doc.file_name,
      mimeType: doc.file_type,
    };
  }

  async deleteDocument(tenantId: string, id: string) {
    const doc = await this.findDocument(tenantId, id);

    const fullPath = this.validateFilePath(doc.file_url);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }

    const result = await this.prisma.client.document.deleteMany({
      where: { id, tenant_id: tenantId },
    });

    if (result.count === 0) {
      throw new NotFoundException('Document not found');
    }

    return { success: true };
  }
}
