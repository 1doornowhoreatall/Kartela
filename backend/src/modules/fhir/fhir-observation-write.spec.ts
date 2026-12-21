import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FhirService } from './fhir.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { TenantContext } from '../../common/context/tenant-context';

// Specs for the narrow FHIR write slice: POST /fhir/Observation ->
// FhirService.createObservation. Prisma and AuditService are mocked exactly
// like the existing FHIR specs; TenantContext is spied for tenant/user scoping.
describe('FhirService.createObservation (FHIR write slice)', () => {
  let service: FhirService;
  let mockPrisma: any;
  let auditLog: jest.Mock;
  const TENANT = 'tenant-uuid-1';
  const USER = 'user-uuid-1';

  const baseObservation: any = {
    resourceType: 'Observation',
    status: 'final',
    code: { coding: [{ system: 'http://loinc.org', code: '8867-4', display: 'Heart rate' }] },
    subject: { reference: 'Patient/p1' },
    valueQuantity: { value: 72, unit: '/min', system: 'http://unitsofmeasure.org', code: '/min' },
  };

  const VITAL_KEYS = ['weight_kg', 'height_cm', 'systolic_bp', 'diastolic_bp', 'heart_rate', 'body_temp_c', 'oxygen_saturation'];

  function makeCreatedRow(data: any) {
    const row: any = {
      id: 'v-new1',
      patient_id: data.patient_id,
      recorded_at: data.recorded_at,
      weight_kg: null, height_cm: null, systolic_bp: null, diastolic_bp: null,
      heart_rate: null, body_temp_c: null, oxygen_saturation: null,
    };
    for (const key of VITAL_KEYS) {
      if (data[key] !== undefined) row[key] = data[key];
    }
    return row;
  }

  beforeEach(async () => {
    auditLog = jest.fn().mockResolvedValue(undefined);
    mockPrisma = {
      client: {
        patient: { findFirst: jest.fn().mockResolvedValue({ id: 'p1' }) },
        vitalSign: {
          create: jest.fn().mockImplementation(async ({ data }: any) => makeCreatedRow(data)),
        },
      },
    };
    jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(TENANT);
    jest.spyOn(TenantContext, 'getUserId').mockReturnValue(USER);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FhirService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: { log: auditLog } },
      ],
    }).compile();
    service = module.get<FhirService>(FhirService);
  });

  afterEach(() => jest.restoreAllMocks());

  it('maps a valid valueQuantity Observation onto a tenant-scoped vital_signs row', async () => {
    const result = await service.createObservation(baseObservation);

    expect(mockPrisma.client.vitalSign.create).toHaveBeenCalledTimes(1);
    const data = mockPrisma.client.vitalSign.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe(TENANT);
    expect(data.patient_id).toBe('p1');
    expect(data.heart_rate).toBe(72);
    expect(data.recorded_at).toBeInstanceOf(Date);
    expect(data.created_by).toBe(USER);
    expect(data.updated_by).toBe(USER);
    // Exactly one vital field is written; nothing else is touched.
    const vitalFieldsWritten = VITAL_KEYS.filter((k) => data[k] !== undefined);
    expect(vitalFieldsWritten).toEqual(['heart_rate']);
  });

  it('returns the created resource re-mapped by the READ mapper (valid FHIR Observation)', async () => {
    const result: any = await service.createObservation(baseObservation);
    expect(result.resourceType).toBe('Observation');
    expect(result.id).toBe('v-new1-heart_rate');
    expect(result.status).toBe('final');
    expect(result.subject.reference).toBe('Patient/p1');
    expect(typeof result.effectiveDateTime).toBe('string');
    expect(result.code.coding[0]).toMatchObject({ system: 'http://loinc.org', code: '8867-4' });
    expect(result.valueQuantity).toMatchObject({ value: 72, unit: '/min' });
  });

  it('resolves the subject Patient within the current tenant (404 when unknown or cross-tenant)', async () => {
    await service.createObservation(baseObservation);
    expect(mockPrisma.client.patient.findFirst).toHaveBeenCalledWith({
      where: { id: 'p1', tenant_id: TENANT },
      select: { id: true },
    });

    // A patient id owned by ANOTHER tenant is simply not found (no existence leak).
    mockPrisma.client.patient.findFirst.mockResolvedValue(null);
    mockPrisma.client.vitalSign.create.mockClear();
    await expect(
      service.createObservation({ ...baseObservation, subject: { reference: 'Patient/other-tenant-patient' } }),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrisma.client.vitalSign.create).not.toHaveBeenCalled();
  });

  it('audits the write as FHIR_OBSERVATION_CREATE on vital_signs', async () => {
    await service.createObservation(baseObservation);
    expect(auditLog).toHaveBeenCalledTimes(1);
    const entry = auditLog.mock.calls[0][0];
    expect(entry).toMatchObject({
      tenantId: TENANT,
      userId: USER,
      action: 'FHIR_OBSERVATION_CREATE',
      targetTable: 'vital_signs',
      targetId: 'v-new1',
    });
    expect(entry.newValue).toMatchObject({
      patient_id: 'p1',
      loinc: '8867-4',
      field: 'heart_rate',
      value: 72,
      unit: '/min',
    });
  });

  it('maps valueInteger + effectiveDateTime (systolic_bp, Int column)', async () => {
    await service.createObservation({
      resourceType: 'Observation',
      status: 'final',
      code: { coding: [{ system: 'http://loinc.org', code: '8480-6' }] },
      subject: { reference: 'Patient/p1' },
      valueInteger: 120,
      effectiveDateTime: '2026-12-21T09:30:00.000Z',
    });
    const data = mockPrisma.client.vitalSign.create.mock.calls[0][0].data;
    expect(data.systolic_bp).toBe(120);
    expect(data.recorded_at.toISOString()).toBe('2026-12-21T09:30:00.000Z');
  });

  it('accepts a float value for a float column (body_temp_c)', async () => {
    await service.createObservation({
      ...baseObservation,
      code: { coding: [{ system: 'http://loinc.org', code: '8310-5' }] },
      valueQuantity: { value: 36.6, unit: 'degC' },
    });
    expect(mockPrisma.client.vitalSign.create.mock.calls[0][0].data.body_temp_c).toBe(36.6);
  });

  it('uses effectivePeriod.start as a fallback for recorded_at', async () => {
    await service.createObservation({
      ...baseObservation,
      effectivePeriod: { start: '2026-12-20T07:15:00.000Z', end: '2026-12-20T07:16:00.000Z' },
    });
    const data = mockPrisma.client.vitalSign.create.mock.calls[0][0].data;
    expect(data.recorded_at.toISOString()).toBe('2026-12-20T07:15:00.000Z');
  });

  it('ignores a client-supplied id (the server assigns the row id)', async () => {
    const result: any = await service.createObservation({ ...baseObservation, id: 'evil-id' });
    expect(result.id).toBe('v-new1-heart_rate');
  });

  describe('rejects malformed input with 400', () => {
    const badBodies: Array<[string, any]> = [
      ['null body', null],
      ['array body', []],
      ['wrong resourceType', { ...baseObservation, resourceType: 'Patient' }],
      ['missing status', (() => { const b = { ...baseObservation }; delete b.status; return b; })()],
      ['non-final status', { ...baseObservation, status: 'preliminary' }],
      ['component present', { ...baseObservation, component: [{ code: { text: 'x' }, valueQuantity: { value: 1 } }] }],
      ['missing code', (() => { const b = { ...baseObservation }; delete b.code; return b; })()],
      ['empty coding', { ...baseObservation, code: { coding: [] } }],
      ['non-LOINC system', { ...baseObservation, code: { coding: [{ system: 'http://example.org', code: '8867-4' }] } }],
      ['unsupported LOINC code', { ...baseObservation, code: { coding: [{ system: 'http://loinc.org', code: '1234-5' }] } }],
      ['missing value[x]', (() => { const b = { ...baseObservation }; delete b.valueQuantity; return b; })()],
      ['two value[x]', { ...baseObservation, valueInteger: 72 }],
      ['valueString has no domain target', { ...baseObservation, valueString: 'normal' }],
      ['non-integer for Int column', { ...baseObservation, valueQuantity: { value: 72.5, unit: '/min' } }],
      ['unit mismatch for the code', { ...baseObservation, valueQuantity: { value: 72, unit: 'kg' } }],
      ['non-UCUM system', { ...baseObservation, valueQuantity: { value: 72, unit: '/min', system: 'http://example.org' } }],
      ['missing subject', (() => { const b = { ...baseObservation }; delete b.subject; return b; })()],
      ['subject of another type', { ...baseObservation, subject: { reference: 'Device/dev-1' } }],
      ['absolute subject URL', { ...baseObservation, subject: { reference: 'https://example.com/Patient/p1' } }],
      ['invalid effectiveDateTime', { ...baseObservation, effectiveDateTime: 'not-a-date' }],
    ];

    it.each(badBodies)('rejects %s', async (_label, body) => {
      await expect(service.createObservation(body)).rejects.toThrow(BadRequestException);
      expect(mockPrisma.client.vitalSign.create).not.toHaveBeenCalled();
      expect(auditLog).not.toHaveBeenCalled();
    });
  });

  it('fails closed when there is no tenant context', async () => {
    jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(undefined);
    await expect(service.createObservation(baseObservation)).rejects.toThrow(NotFoundException);
    expect(mockPrisma.client.vitalSign.create).not.toHaveBeenCalled();
  });

  it('stamps created_by/updated_by as null when no user context is available', async () => {
    jest.spyOn(TenantContext, 'getUserId').mockReturnValue(undefined);
    await service.createObservation(baseObservation);
    const data = mockPrisma.client.vitalSign.create.mock.calls[0][0].data;
    expect(data.created_by).toBeNull();
    expect(data.updated_by).toBeNull();
  });
});
