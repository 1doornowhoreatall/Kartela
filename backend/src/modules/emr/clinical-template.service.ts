import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CreateClinicalTemplateDto } from './dto/create-clinical-template.dto.js';
import { UpdateClinicalTemplateDto } from './dto/update-clinical-template.dto.js';
import { stableStringify, validateTemplateContent } from './clinical-template.constants.js';

/**
 * Configurable, versioned, specialty-specific clinical templates — master-spec
 * section 8 (Phase-4 foundation) shared encounter architecture. Dentistry
 * (odontogram) and lab already exist as CONCRETE specialty components; this
 * engine lets each clinic define reusable TEMPLATE definitions per specialty
 * that the encounter renderer consumes.
 *
 * Conventions (same as the rest of the EMR module):
 *  - all queries go through prisma.client.* (tenant RLS transaction context);
 *  - every query is additionally filtered by tenant_id — a row from another
 *    tenant 404s rather than leaking existence;
 *  - DELETE is a SOFT deactivate (is_active = false); templates are never
 *    hard-deleted, so historical encounters keep resolvable references;
 *  - content changes BUMP `version` automatically (audit carries old/new).
 */
@Injectable()
export class ClinicalTemplateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Create a template. Content structure is validated (400 on malformed). */
  async create(tenantId: string, userId: string, dto: CreateClinicalTemplateDto) {
    const content = validateTemplateContent(dto.content);
    const specialty = dto.specialty.trim().toUpperCase();

    const template = await this.prisma.client.clinicalTemplate.create({
      data: {
        tenant_id: tenantId,
        specialty,
        name: dto.name.trim(),
        content: content as any, // Prisma InputJsonValue; validated + normalized above
        is_active: dto.is_active ?? true,
        created_by: userId,
      },
    });

    await this.audit.log({
      tenantId,
      userId,
      action: 'CREATE_CLINICAL_TEMPLATE',
      targetTable: 'clinical_templates',
      targetId: template.id,
      newValue: {
        specialty,
        name: template.name,
        version: template.version,
        is_active: template.is_active,
        content,
      },
    });

    return template;
  }

  /**
   * List the tenant's templates. Active by default (?include_inactive=true to
   * include deactivated ones); optional ?specialty= filter (case-insensitive).
   */
  async list(tenantId: string, opts: { specialty?: string; includeInactive?: boolean } = {}) {
    const where: any = { tenant_id: tenantId };
    if (!opts.includeInactive) {
      where.is_active = true;
    }
    if (opts.specialty && opts.specialty.trim() !== '') {
      where.specialty = opts.specialty.trim().toUpperCase();
    }
    return this.prisma.client.clinicalTemplate.findMany({
      where,
      orderBy: [{ specialty: 'asc' }, { created_at: 'desc' }],
    });
  }

  /** Get one template (404 when missing OR belonging to another tenant). */
  async get(tenantId: string, id: string) {
    const template = await this.prisma.client.clinicalTemplate.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!template) {
      throw new NotFoundException(`Clinical template with ID ${id} not found`);
    }
    return template;
  }

  /**
   * Update a template. Every field optional. When `content` is provided AND
   * actually differs from the stored content, `version` is BUMPED automatically
   * (version + 1) — metadata-only edits (name / is_active / specialty) do not.
   */
  async update(tenantId: string, id: string, userId: string, dto: UpdateClinicalTemplateDto) {
    const existing = await this.get(tenantId, id);

    const data: any = {};
    if (dto.specialty !== undefined) {
      data.specialty = dto.specialty.trim().toUpperCase();
    }
    if (dto.name !== undefined) {
      data.name = dto.name.trim();
    }
    if (dto.is_active !== undefined) {
      data.is_active = dto.is_active;
    }

    let contentChanged = false;
    if (dto.content !== undefined) {
      const content = validateTemplateContent(dto.content);
      if (stableStringify(content) !== stableStringify(existing.content)) {
        data.content = content as any;
        data.version = existing.version + 1;
        contentChanged = true;
      }
    }

    const updated = await this.prisma.client.clinicalTemplate.update({
      where: { id: existing.id },
      data,
    });

    await this.audit.log({
      tenantId,
      userId,
      action: 'UPDATE_CLINICAL_TEMPLATE',
      targetTable: 'clinical_templates',
      targetId: existing.id,
      oldValue: {
        specialty: existing.specialty,
        name: existing.name,
        version: existing.version,
        is_active: existing.is_active,
        ...(contentChanged ? { content: existing.content } : {}),
      },
      newValue: {
        specialty: updated.specialty,
        name: updated.name,
        version: updated.version,
        is_active: updated.is_active,
        ...(contentChanged ? { content: updated.content } : {}),
      },
    });

    return updated;
  }

  /**
   * SOFT deactivate (is_active = false). Never hard-deletes — historical
   * encounters keep resolvable template references. 400 when already inactive.
   */
  async deactivate(tenantId: string, id: string, userId: string) {
    const existing = await this.get(tenantId, id);

    if (!existing.is_active) {
      throw new BadRequestException('Clinical template is already deactivated');
    }

    const updated = await this.prisma.client.clinicalTemplate.update({
      where: { id: existing.id },
      data: { is_active: false },
    });

    await this.audit.log({
      tenantId,
      userId,
      action: 'DEACTIVATE_CLINICAL_TEMPLATE',
      targetTable: 'clinical_templates',
      targetId: existing.id,
      oldValue: { is_active: true },
      newValue: { is_active: false },
    });

    return updated;
  }
}
