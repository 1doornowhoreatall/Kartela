import { Test, TestingModule } from '@nestjs/testing';
import { ClinicalTemplateService } from './clinical-template.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { validateTemplateContent } from './clinical-template.constants.js';

describe('ClinicalTemplateService', () => {
  let service: ClinicalTemplateService;
  let mockPrisma: any;
  let mockAudit: any;

  const tenantId = 'tenant-uuid-1';
  const userId = 'user-uuid-1';
  const templateId = 'template-uuid-1';

  const validContent = [
    { key: 'chief_complaint', label: 'Chief Complaint', type: 'text', required: true },
    { key: 'pain_score', label: 'Pain Score (0-10)', type: 'number' },
    { key: 'tooth', label: 'Tooth', type: 'select', options: ['11', '16', '26'] },
  ];

  const storedTemplate = {
    id: templateId,
    tenant_id: tenantId,
    specialty: 'DENTISTRY',
    name: 'Dental intake',
    version: 2,
    content: validContent,
    is_active: true,
    created_by: userId,
    created_at: new Date('2026-12-21T10:00:00Z'),
    updated_at: new Date('2026-12-21T10:00:00Z'),
  };

  beforeEach(async () => {
    mockPrisma = {
      client: {
        clinicalTemplate: {
          create: jest.fn(),
          findMany: jest.fn(),
          findFirst: jest.fn(),
          update: jest.fn(),
        },
      },
    };
    mockAudit = { log: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClinicalTemplateService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<ClinicalTemplateService>(ClinicalTemplateService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('persists a tenant-scoped template and audits CREATE_CLINICAL_TEMPLATE', async () => {
      mockPrisma.client.clinicalTemplate.create.mockResolvedValue(storedTemplate);

      const result = await service.create(tenantId, userId, {
        specialty: ' dentistry ',
        name: ' Dental intake ',
        content: validContent,
      });

      expect(result).toBe(storedTemplate);
      expect(mockPrisma.client.clinicalTemplate.create).toHaveBeenCalledWith({
        data: {
          tenant_id: tenantId,
          specialty: 'DENTISTRY',
          name: 'Dental intake',
          content: validContent,
          is_active: true,
          created_by: userId,
        },
      });
      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId,
          userId,
          action: 'CREATE_CLINICAL_TEMPLATE',
          targetTable: 'clinical_templates',
          targetId: templateId,
        }),
      );
    });

    it('honors an explicit is_active=false at creation', async () => {
      mockPrisma.client.clinicalTemplate.create.mockResolvedValue({ ...storedTemplate, is_active: false });

      await service.create(tenantId, userId, {
        specialty: 'GENERAL',
        name: 'Draft',
        content: validContent,
        is_active: false,
      });

      expect(mockPrisma.client.clinicalTemplate.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ is_active: false }),
      });
    });

    it.each([
      ['a non-array', { not: 'an array' }],
      ['an empty array', []],
      ['a section that is not an object', ['nope']],
      ['a section missing key', [{ label: 'X', type: 'text' }]],
      ['a section missing label', [{ key: 'a', type: 'text' }]],
      ['an invalid field type', [{ key: 'a', label: 'A', type: 'checkbox' }]],
      ['a select without options', [{ key: 'a', label: 'A', type: 'select' }]],
      ['options on a non-select type', [{ key: 'a', label: 'A', type: 'text', options: ['x'] }]],
      ['duplicate section keys', [
        { key: 'a', label: 'A', type: 'text' },
        { key: 'a', label: 'B', type: 'text' },
      ]],
      ['an unknown section field', [{ key: 'a', label: 'A', type: 'text', colour: 'red' }]],
      ['a non-string label', [{ key: 'a', label: 42, type: 'text' }]],
      ['a numeric defaultValue on a text field', [{ key: 'a', label: 'A', type: 'text', defaultValue: 5 }]],
      ['a select defaultValue outside options', [
        { key: 'a', label: 'A', type: 'select', options: ['x'], defaultValue: 'y' },
      ]],
    ])('rejects malformed content: %s with 400', async (_label, content) => {
      await expect(
        service.create(tenantId, userId, { specialty: 'GENERAL', name: 'T', content } as any),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.client.clinicalTemplate.create).not.toHaveBeenCalled();
      expect(mockAudit.log).not.toHaveBeenCalled();
    });
  });

  describe('list', () => {
    it('is tenant-scoped and active-only by default', async () => {
      mockPrisma.client.clinicalTemplate.findMany.mockResolvedValue([storedTemplate]);

      const result = await service.list(tenantId);

      expect(result).toHaveLength(1);
      expect(mockPrisma.client.clinicalTemplate.findMany).toHaveBeenCalledWith({
        where: { tenant_id: tenantId, is_active: true },
        orderBy: [{ specialty: 'asc' }, { created_at: 'desc' }],
      });
    });

    it('filters by specialty (case-insensitive) when provided', async () => {
      mockPrisma.client.clinicalTemplate.findMany.mockResolvedValue([]);

      await service.list(tenantId, { specialty: ' dentistry ' });

      expect(mockPrisma.client.clinicalTemplate.findMany).toHaveBeenCalledWith({
        where: { tenant_id: tenantId, is_active: true, specialty: 'DENTISTRY' },
        orderBy: [{ specialty: 'asc' }, { created_at: 'desc' }],
      });
    });

    it('includes deactivated templates when includeInactive is set', async () => {
      mockPrisma.client.clinicalTemplate.findMany.mockResolvedValue([]);

      await service.list(tenantId, { includeInactive: true });

      const where = mockPrisma.client.clinicalTemplate.findMany.mock.calls[0][0].where;
      expect(where).toEqual({ tenant_id: tenantId });
      expect(where.is_active).toBeUndefined();
    });
  });

  describe('get', () => {
    it('returns the tenant template', async () => {
      mockPrisma.client.clinicalTemplate.findFirst.mockResolvedValue(storedTemplate);

      const result = await service.get(tenantId, templateId);

      expect(result).toBe(storedTemplate);
      expect(mockPrisma.client.clinicalTemplate.findFirst).toHaveBeenCalledWith({
        where: { id: templateId, tenant_id: tenantId },
      });
    });

    it('404s when the template belongs to another tenant (cross-tenant probe)', async () => {
      mockPrisma.client.clinicalTemplate.findFirst.mockResolvedValue(null);

      await expect(service.get(tenantId, templateId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('bumps version automatically when content changes and audits old/new', async () => {
      mockPrisma.client.clinicalTemplate.findFirst.mockResolvedValue(storedTemplate);
      const updated = { ...storedTemplate, version: 3, content: [{ key: 'a', label: 'A', type: 'text' }] };
      mockPrisma.client.clinicalTemplate.update.mockResolvedValue(updated);

      const result = await service.update(tenantId, templateId, userId, {
        content: [{ key: 'a', label: 'A', type: 'text' }],
      });

      expect(result.version).toBe(3);
      const updateCall = mockPrisma.client.clinicalTemplate.update.mock.calls[0][0];
      expect(updateCall.where).toEqual({ id: templateId });
      expect(updateCall.data.version).toBe(3);
      expect(updateCall.data.content).toEqual([{ key: 'a', label: 'A', type: 'text' }]);

      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'UPDATE_CLINICAL_TEMPLATE',
          targetTable: 'clinical_templates',
          targetId: templateId,
          oldValue: expect.objectContaining({ version: 2 }),
          newValue: expect.objectContaining({ version: 3 }),
        }),
      );
    });

    it('does NOT bump version when the submitted content is unchanged (key order irrelevant)', async () => {
      mockPrisma.client.clinicalTemplate.findFirst.mockResolvedValue(storedTemplate);
      mockPrisma.client.clinicalTemplate.update.mockResolvedValue(storedTemplate);

      // Same sections, different JSON key order + trimmed label.
      const reordered = [
        { type: 'text', required: true, label: 'Chief Complaint', key: 'chief_complaint' },
        { label: 'Pain Score (0-10)', key: 'pain_score', type: 'number' },
        { options: ['11', '16', '26'], label: 'Tooth', key: 'tooth', type: 'select' },
      ];

      await service.update(tenantId, templateId, userId, { content: reordered });

      const data = mockPrisma.client.clinicalTemplate.update.mock.calls[0][0].data;
      expect(data.version).toBeUndefined();
      expect(data.content).toBeUndefined();
    });

    it('updates metadata-only fields without a version bump', async () => {
      mockPrisma.client.clinicalTemplate.findFirst.mockResolvedValue(storedTemplate);
      mockPrisma.client.clinicalTemplate.update.mockResolvedValue({ ...storedTemplate, name: 'Renamed' });

      await service.update(tenantId, templateId, userId, { name: 'Renamed' });

      const data = mockPrisma.client.clinicalTemplate.update.mock.calls[0][0].data;
      expect(data).toEqual({ name: 'Renamed' });
      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'UPDATE_CLINICAL_TEMPLATE' }),
      );
    });

    it('rejects malformed content on update with 400 (no write)', async () => {
      mockPrisma.client.clinicalTemplate.findFirst.mockResolvedValue(storedTemplate);

      await expect(
        service.update(tenantId, templateId, userId, { content: [{ key: 'a' }] } as any),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.client.clinicalTemplate.update).not.toHaveBeenCalled();
    });

    it('404s cross-tenant and never writes', async () => {
      mockPrisma.client.clinicalTemplate.findFirst.mockResolvedValue(null);

      await expect(
        service.update(tenantId, templateId, userId, { name: 'x' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.clinicalTemplate.update).not.toHaveBeenCalled();
    });
  });

  describe('deactivate (soft delete)', () => {
    it('soft-deactivates via is_active=false, never hard-deletes, and audits', async () => {
      mockPrisma.client.clinicalTemplate.findFirst.mockResolvedValue(storedTemplate);
      mockPrisma.client.clinicalTemplate.update.mockResolvedValue({ ...storedTemplate, is_active: false });

      const result = await service.deactivate(tenantId, templateId, userId);

      expect(result.is_active).toBe(false);
      expect(mockPrisma.client.clinicalTemplate.update).toHaveBeenCalledWith({
        where: { id: templateId },
        data: { is_active: false },
      });
      // No hard delete anywhere in the service surface.
      expect(mockPrisma.client.clinicalTemplate.delete).toBeUndefined();
      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'DEACTIVATE_CLINICAL_TEMPLATE',
          targetTable: 'clinical_templates',
          targetId: templateId,
          oldValue: { is_active: true },
          newValue: { is_active: false },
        }),
      );
    });

    it('400s when the template is already deactivated', async () => {
      mockPrisma.client.clinicalTemplate.findFirst.mockResolvedValue({ ...storedTemplate, is_active: false });

      await expect(service.deactivate(tenantId, templateId, userId)).rejects.toThrow(BadRequestException);
      expect(mockPrisma.client.clinicalTemplate.update).not.toHaveBeenCalled();
      expect(mockAudit.log).not.toHaveBeenCalled();
    });

    it('404s cross-tenant and never writes', async () => {
      mockPrisma.client.clinicalTemplate.findFirst.mockResolvedValue(null);

      await expect(service.deactivate(tenantId, templateId, userId)).rejects.toThrow(NotFoundException);
      expect(mockPrisma.client.clinicalTemplate.update).not.toHaveBeenCalled();
    });
  });

  describe('content structure contract (validateTemplateContent)', () => {
    it('normalizes sections to a fixed key order', () => {
      const normalized = validateTemplateContent([
        { type: 'text', label: ' B ', key: 'k', required: true },
      ]);
      expect(Object.keys(normalized[0])).toEqual(['key', 'label', 'type', 'required']);
      expect(normalized[0].label).toBe('B');
    });

    it('accepts every documented field type', () => {
      expect(() =>
        validateTemplateContent([
          { key: 'a', label: 'A', type: 'text' },
          { key: 'b', label: 'B', type: 'textarea' },
          { key: 'c', label: 'C', type: 'select', options: ['x', 'y'] },
          { key: 'd', label: 'D', type: 'number', defaultValue: 3 },
          { key: 'e', label: 'E', type: 'date', defaultValue: '2026-12-21' },
        ]),
      ).not.toThrow();
    });
  });
});
