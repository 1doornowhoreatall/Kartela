import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FhirService } from './fhir.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { TenantContext } from '../../common/context/tenant-context';

// Specs for the Condition + AllergyIntolerance FHIR write slices:
// FhirService.createCondition / FhirService.createAllergyIntolerance.
// Prisma and AuditService are mocked exactly like the existing FHIR specs;
// TenantContext is spied for tenant/user scoping.
describe('FhirService.createCondition (FHIR write slice)', () => {
  let service: FhirService;
  let mockPrisma: any;
  let auditLog: jest.Mock;
  const TENANT = 'tenant-uuid-1';
  const USER = 'user-uuid-1';

  const baseCondition: any = {
    resourceType: 'Condition',
    clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: 'active' }] },
    code: {
      text: 'Essential hypertension',
      coding: [{ system: 'http://hl7.org/fhir/sid/icd-10', code: 'I10', display: 'Essential hypertension' }],
    },
    subject: { reference: 'Patient/p1' },
  };

  beforeEach(async () => {
    auditLog = jest.fn().mockResolvedValue(undefined);
    mockPrisma = {
      client: {
        patient: { findFirst: jest.fn().mockResolvedValue({ id: 'p1' }) },
        appointment: { create: jest.fn().mockResolvedValue({ id: 'appt-1' }) },
        sOAPNote: { create: jest.fn().mockResolvedValue({ id: 'soap-1' }) },
        diagnosis: {
          create: jest.fn().mockImplementation(async ({ data }: any) => ({
            id: 'diag-1',
            created_at: new Date('2026-12-21T10:00:00.000Z'),
            ...data,
          })),
        },
        allergy: {
          create: jest.fn().mockImplementation(async ({ data }: any) => ({ id: 'al-1', ...data })),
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

  it('maps a valid Condition onto a tenant-scoped SOAP-note + diagnosis chain', async () => {
    const result: any = await service.createCondition(baseCondition);

    expect(mockPrisma.client.appointment.create).toHaveBeenCalledTimes(1);
    const appt = mockPrisma.client.appointment.create.mock.calls[0][0].data;
    expect(appt.tenant_id).toBe(TENANT);
    expect(appt.patient_id).toBe('p1');
    expect(appt.doctor_id).toBe(USER);
    expect(appt.status).toBe('COMPLETED');
    expect(appt.reason).toBe('Direct Clinical Consultation');

    expect(mockPrisma.client.sOAPNote.create).toHaveBeenCalledTimes(1);
    const note = mockPrisma.client.sOAPNote.create.mock.calls[0][0].data;
    expect(note.tenant_id).toBe(TENANT);
    expect(note.appointment_id).toBe('appt-1');
    expect(note.doctor_id).toBe(USER);

    expect(mockPrisma.client.diagnosis.create).toHaveBeenCalledTimes(1);
    const data = mockPrisma.client.diagnosis.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe(TENANT);
    expect(data.soap_note_id).toBe('soap-1');
    expect(data.icd10_code).toBe('I10');
    expect(data.description).toBe('Essential hypertension');
    expect(data.status).toBe('ACTIVE');
    expect(data.created_by).toBe(USER);

    expect(result.resourceType).toBe('Condition');
    expect(result.id).toBe('diag-1');
    expect(result.subject.reference).toBe('Patient/p1');
    expect(result.clinicalStatus.coding[0]).toMatchObject({ code: 'active' });
    expect(result.code.coding[0]).toMatchObject({ system: 'http://hl7.org/fhir/sid/icd-10', code: 'I10' });
    expect(result.recordedDate).toBe('2026-12-21');
  });

  it('accepts a plain status alias and stores REMISSION', async () => {
    const body = { ...baseCondition };
    delete body.clinicalStatus;
    body.status = 'remission';
    await service.createCondition(body);
    const data = mockPrisma.client.diagnosis.create.mock.calls[0][0].data;
    expect(data.status).toBe('REMISSION');
  });

  it('accepts clinicalStatus as a bare code.text when no coding is present', async () => {
    await service.createCondition({ ...baseCondition, clinicalStatus: { text: 'resolved' } });
    const data = mockPrisma.client.diagnosis.create.mock.calls[0][0].data;
    expect(data.status).toBe('RESOLVED');
  });

  it('maps recordedDate onto created_at', async () => {
    await service.createCondition({ ...baseCondition, recordedDate: '2026-12-01' });
    const data = mockPrisma.client.diagnosis.create.mock.calls[0][0].data;
    expect(data.created_at.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });

  it('ignores a client-supplied id (the server assigns the row id)', async () => {
    const result: any = await service.createCondition({ ...baseCondition, id: 'evil-id' });
    expect(result.id).toBe('diag-1');
  });

  it('resolves the subject Patient within the current tenant (404 when unknown or cross-tenant)', async () => {
    await service.createCondition(baseCondition);
    expect(mockPrisma.client.patient.findFirst).toHaveBeenCalledWith({
      where: { id: 'p1', tenant_id: TENANT },
      select: { id: true },
    });

    // A patient id owned by ANOTHER tenant is simply not found (no existence leak).
    mockPrisma.client.patient.findFirst.mockResolvedValue(null);
    mockPrisma.client.appointment.create.mockClear();
    mockPrisma.client.sOAPNote.create.mockClear();
    mockPrisma.client.diagnosis.create.mockClear();
    await expect(
      service.createCondition({ ...baseCondition, subject: { reference: 'Patient/other-tenant-patient' } }),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrisma.client.appointment.create).not.toHaveBeenCalled();
    expect(mockPrisma.client.diagnosis.create).not.toHaveBeenCalled();
  });

  it('audits the write as FHIR_CONDITION_CREATE on diagnoses', async () => {
    await service.createCondition(baseCondition);
    expect(auditLog).toHaveBeenCalledTimes(1);
    const entry = auditLog.mock.calls[0][0];
    expect(entry).toMatchObject({
      tenantId: TENANT,
      userId: USER,
      action: 'FHIR_CONDITION_CREATE',
      targetTable: 'diagnoses',
      targetId: 'diag-1',
    });
    expect(entry.newValue).toMatchObject({
      patient_id: 'p1',
      icd10_code: 'I10',
      status: 'ACTIVE',
      soap_note_id: 'soap-1',
      appointment_id: 'appt-1',
    });
  });

  it('rejects without a user context (the domain SOAP note requires a doctor)', async () => {
    jest.spyOn(TenantContext, 'getUserId').mockReturnValue(undefined);
    await expect(service.createCondition(baseCondition)).rejects.toThrow(BadRequestException);
    expect(mockPrisma.client.diagnosis.create).not.toHaveBeenCalled();
    expect(auditLog).not.toHaveBeenCalled();
  });

  describe('rejects malformed input with 400', () => {
    const badBodies: Array<[string, any]> = [
      ['null body', null],
      ['array body', []],
      ['wrong resourceType', { ...baseCondition, resourceType: 'Observation' }],
      ['missing status', (() => { const b = { ...baseCondition }; delete b.clinicalStatus; return b; })()],
      ['status outside the accepted set', { ...baseCondition, clinicalStatus: { coding: [{ code: 'bogus' }] } }],
      ['plain status outside the accepted set', { ...baseCondition, status: 'entered-in-error' }],
      ['clinicalStatus/status disagreement', { ...baseCondition, status: 'resolved' }],
      ['missing code', (() => { const b = { ...baseCondition }; delete b.code; return b; })()],
      ['empty coding', { ...baseCondition, code: { coding: [] } }],
      ['non-ICD-10 system', { ...baseCondition, code: { coding: [{ system: 'http://example.org', code: 'I10' }] } }],
      ['no description source', { ...baseCondition, code: { coding: [{ system: 'http://hl7.org/fhir/sid/icd-10', code: 'I10' }] } }],
      ['missing subject', (() => { const b = { ...baseCondition }; delete b.subject; return b; })()],
      ['subject of another type', { ...baseCondition, subject: { reference: 'Device/dev-1' } }],
      ['absolute subject URL', { ...baseCondition, subject: { reference: 'https://example.com/Patient/p1' } }],
      ['invalid recordedDate', { ...baseCondition, recordedDate: 'not-a-date' }],
      ['unconfirmed verificationStatus', { ...baseCondition, verificationStatus: { coding: [{ code: 'unconfirmed' }] } }],
    ];

    it.each(badBodies)('rejects %s', async (_label, body) => {
      await expect(service.createCondition(body)).rejects.toThrow(BadRequestException);
      expect(mockPrisma.client.diagnosis.create).not.toHaveBeenCalled();
      expect(auditLog).not.toHaveBeenCalled();
    });
  });

  it('fails closed when there is no tenant context', async () => {
    jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(undefined);
    await expect(service.createCondition(baseCondition)).rejects.toThrow(NotFoundException);
    expect(mockPrisma.client.diagnosis.create).not.toHaveBeenCalled();
  });
});

describe('FhirService.createAllergyIntolerance (FHIR write slice)', () => {
  let service: FhirService;
  let mockPrisma: any;
  let auditLog: jest.Mock;
  const TENANT = 'tenant-uuid-1';
  const USER = 'user-uuid-1';

  const baseAllergy: any = {
    resourceType: 'AllergyIntolerance',
    clinicalStatus: { coding: [{ code: 'active' }] },
    category: ['medication'],
    code: { text: 'Penicillin' },
    patient: { reference: 'Patient/p1' },
  };

  beforeEach(async () => {
    auditLog = jest.fn().mockResolvedValue(undefined);
    mockPrisma = {
      client: {
        patient: { findFirst: jest.fn().mockResolvedValue({ id: 'p1' }) },
        appointment: { create: jest.fn().mockResolvedValue({ id: 'appt-1' }) },
        sOAPNote: { create: jest.fn().mockResolvedValue({ id: 'soap-1' }) },
        diagnosis: {
          create: jest.fn().mockImplementation(async ({ data }: any) => ({ id: 'diag-1', created_at: new Date(), ...data })),
        },
        allergy: {
          create: jest.fn().mockImplementation(async ({ data }: any) => ({ id: 'al-1', ...data })),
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

  it('maps a valid AllergyIntolerance onto a tenant-scoped allergies row', async () => {
    const result: any = await service.createAllergyIntolerance(baseAllergy);

    expect(mockPrisma.client.allergy.create).toHaveBeenCalledTimes(1);
    const data = mockPrisma.client.allergy.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe(TENANT);
    expect(data.patient_id).toBe('p1');
    expect(data.allergen).toBe('Penicillin');
    expect(data.severity).toBe('MODERATE');
    expect(data.reaction).toBeNull();
    expect(data.noted_at).toBeInstanceOf(Date);
    expect(data.created_by).toBe(USER);

    expect(result.resourceType).toBe('AllergyIntolerance');
    expect(result.id).toBe('al-1');
    expect(result.patient.reference).toBe('Patient/p1');
    expect(result.code.text).toBe('Penicillin');
    expect(result.category).toEqual(['medication']);
  });

  it('takes the allergen from code.coding[].display when code.text is absent', async () => {
    await service.createAllergyIntolerance({
      ...baseAllergy,
      code: { coding: [{ system: 'http://www.whocc.no/atc', code: 'J01CA04', display: 'Amoxicillin' }] },
    });
    const data = mockPrisma.client.allergy.create.mock.calls[0][0].data;
    expect(data.allergen).toBe('Amoxicillin');
  });

  it('accepts a plain status alias and the subject reference alias', async () => {
    const body = { ...baseAllergy };
    delete body.clinicalStatus;
    delete body.patient;
    body.status = 'active';
    body.subject = { reference: 'Patient/p1' };
    await service.createAllergyIntolerance(body);
    const data = mockPrisma.client.allergy.create.mock.calls[0][0].data;
    expect(data.patient_id).toBe('p1');
  });

  it('maps criticality low/high/unable-to-assess onto MILD/SEVERE/MODERATE', async () => {
    await service.createAllergyIntolerance({ ...baseAllergy, criticality: 'low' });
    expect(mockPrisma.client.allergy.create.mock.calls[0][0].data.severity).toBe('MILD');
    mockPrisma.client.allergy.create.mockClear();
    await service.createAllergyIntolerance({ ...baseAllergy, criticality: 'high' });
    expect(mockPrisma.client.allergy.create.mock.calls[0][0].data.severity).toBe('SEVERE');
    mockPrisma.client.allergy.create.mockClear();
    await service.createAllergyIntolerance({ ...baseAllergy, criticality: 'unable-to-assess' });
    expect(mockPrisma.client.allergy.create.mock.calls[0][0].data.severity).toBe('MODERATE');
  });

  it('rejects an invalid criticality', async () => {
    await expect(service.createAllergyIntolerance({ ...baseAllergy, criticality: 'fatal' })).rejects.toThrow(BadRequestException);
    expect(mockPrisma.client.allergy.create).not.toHaveBeenCalled();
  });

  it('maps note[] text onto the domain reaction column', async () => {
    await service.createAllergyIntolerance({ ...baseAllergy, note: [{ text: 'Rash' }, { text: 'GI upset' }] });
    const data = mockPrisma.client.allergy.create.mock.calls[0][0].data;
    expect(data.reaction).toBe('Rash; GI upset');
  });

  it('maps recordedDate onto noted_at', async () => {
    await service.createAllergyIntolerance({ ...baseAllergy, recordedDate: '2026-12-20T08:00:00.000Z' });
    const data = mockPrisma.client.allergy.create.mock.calls[0][0].data;
    expect(data.noted_at.toISOString()).toBe('2026-12-20T08:00:00.000Z');
  });

  it('ignores a client-supplied id (the server assigns the row id)', async () => {
    const result: any = await service.createAllergyIntolerance({ ...baseAllergy, id: 'evil-id' });
    expect(result.id).toBe('al-1');
  });

  it('resolves the patient within the current tenant (404 when unknown or cross-tenant)', async () => {
    await service.createAllergyIntolerance(baseAllergy);
    expect(mockPrisma.client.patient.findFirst).toHaveBeenCalledWith({
      where: { id: 'p1', tenant_id: TENANT },
      select: { id: true },
    });

    mockPrisma.client.patient.findFirst.mockResolvedValue(null);
    mockPrisma.client.allergy.create.mockClear();
    await expect(
      service.createAllergyIntolerance({ ...baseAllergy, patient: { reference: 'Patient/other-tenant-patient' } }),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrisma.client.allergy.create).not.toHaveBeenCalled();
  });

  it('audits the write as FHIR_ALLERGY_CREATE on allergies', async () => {
    await service.createAllergyIntolerance(baseAllergy);
    expect(auditLog).toHaveBeenCalledTimes(1);
    const entry = auditLog.mock.calls[0][0];
    expect(entry).toMatchObject({
      tenantId: TENANT,
      userId: USER,
      action: 'FHIR_ALLERGY_CREATE',
      targetTable: 'allergies',
      targetId: 'al-1',
    });
    expect(entry.newValue).toMatchObject({
      patient_id: 'p1',
      allergen: 'Penicillin',
      severity: 'MODERATE',
      categories: ['medication'],
    });
  });

  it('maps a duplicate allergen (unique constraint P2002) to 400', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '7.8.0',
    });
    mockPrisma.client.allergy.create.mockRejectedValue(p2002);
    await expect(service.createAllergyIntolerance(baseAllergy)).rejects.toThrow(BadRequestException);
    expect(auditLog).not.toHaveBeenCalled();
  });

  it('stamps created_by as null when no user context is available', async () => {
    jest.spyOn(TenantContext, 'getUserId').mockReturnValue(undefined);
    await service.createAllergyIntolerance(baseAllergy);
    const data = mockPrisma.client.allergy.create.mock.calls[0][0].data;
    expect(data.created_by).toBeNull();
  });

  describe('rejects malformed input with 400', () => {
    const badBodies: Array<[string, any]> = [
      ['null body', null],
      ['array body', []],
      ['wrong resourceType', { ...baseAllergy, resourceType: 'Condition' }],
      ['missing status', (() => { const b = { ...baseAllergy }; delete b.clinicalStatus; return b; })()],
      ['status outside the accepted set', { ...baseAllergy, clinicalStatus: { coding: [{ code: 'bogus' }] } }],
      ['inactive status (no domain column)', { ...baseAllergy, status: 'inactive' }],
      ['entered-in-error status (no domain column)', { ...baseAllergy, status: 'entered-in-error' }],
      ['missing category', (() => { const b = { ...baseAllergy }; delete b.category; return b; })()],
      ['empty category', { ...baseAllergy, category: [] }],
      ['unknown category code', { ...baseAllergy, category: ['allergen'] }],
      ['non-string category', { ...baseAllergy, category: [{ code: 'food' }] }],
      ['missing code', (() => { const b = { ...baseAllergy }; delete b.code; return b; })()],
      ['code without name', { ...baseAllergy, code: { coding: [{ system: 'http://example.org', code: 'x' }] } }],
      ['missing patient', (() => { const b = { ...baseAllergy }; delete b.patient; return b; })()],
      ['patient of another type', { ...baseAllergy, patient: { reference: 'Group/g1' } }],
      ['absolute patient URL', { ...baseAllergy, patient: { reference: 'https://example.com/Patient/p1' } }],
      ['structured reaction element', { ...baseAllergy, reaction: [{ manifestation: [{ text: 'Rash' }] }] }],
      ['invalid recordedDate', { ...baseAllergy, recordedDate: 'not-a-date' }],
      ['unconfirmed verificationStatus', { ...baseAllergy, verificationStatus: { coding: [{ code: 'unconfirmed' }] } }],
      ['note entry with empty text', { ...baseAllergy, note: [{ text: '' }] }],
    ];

    it.each(badBodies)('rejects %s', async (_label, body) => {
      await expect(service.createAllergyIntolerance(body)).rejects.toThrow(BadRequestException);
      expect(mockPrisma.client.allergy.create).not.toHaveBeenCalled();
      expect(auditLog).not.toHaveBeenCalled();
    });
  });

  it('fails closed when there is no tenant context', async () => {
    jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(undefined);
    await expect(service.createAllergyIntolerance(baseAllergy)).rejects.toThrow(NotFoundException);
    expect(mockPrisma.client.allergy.create).not.toHaveBeenCalled();
  });
});