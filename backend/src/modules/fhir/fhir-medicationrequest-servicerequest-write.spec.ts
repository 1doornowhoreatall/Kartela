import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FhirService } from './fhir.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { TenantContext } from '../../common/context/tenant-context';

// Specs for the MedicationRequest + ServiceRequest FHIR write slices:
// FhirService.createMedicationRequest / FhirService.createServiceRequest.
// Prisma and AuditService are mocked exactly like the existing FHIR write
// specs; TenantContext is spied for tenant/user scoping.
describe('FhirService.createMedicationRequest (FHIR write slice)', () => {
  let service: FhirService;
  let mockPrisma: any;
  let auditLog: jest.Mock;
  const TENANT = 'tenant-uuid-1';
  const USER = 'user-uuid-1';

  const baseMed: any = {
    resourceType: 'MedicationRequest',
    status: 'draft',
    intent: 'order',
    medicationCodeableConcept: { text: 'Ibuprofen 400 mg tablet' },
    subject: { reference: 'Patient/p1' },
    dosageInstruction: [
      { text: '1 tablet by mouth', timing: { repeat: { frequency: 3, period: 1, periodUnit: 'd' } } },
    ],
  };

  beforeEach(async () => {
    auditLog = jest.fn().mockResolvedValue(undefined);
    mockPrisma = {
      client: {
        patient: { findFirst: jest.fn().mockResolvedValue({ id: 'p1' }) },
        prescription: {
          create: jest.fn().mockImplementation(async ({ data }: any) => ({
            id: 'rx-1',
            created_at: new Date('2026-12-21T10:00:00.000Z'),
            ...data,
          })),
        },
        prescriptionItem: {
          create: jest.fn().mockImplementation(async ({ data }: any) => ({
            id: 'item-1',
            created_at: new Date('2026-12-21T10:00:00.000Z'),
            ...data,
          })),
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

  it('maps a valid MedicationRequest onto a tenant-scoped DRAFT prescription + item', async () => {
    const result: any = await service.createMedicationRequest(baseMed);

    expect(mockPrisma.client.prescription.create).toHaveBeenCalledTimes(1);
    const rx = mockPrisma.client.prescription.create.mock.calls[0][0].data;
    expect(rx.tenant_id).toBe(TENANT);
    expect(rx.patient_id).toBe('p1');
    expect(rx.doctor_id).toBe(USER);
    expect(rx.soap_note_id).toBeNull();
    expect(rx.prescription_status).toBe('DRAFT');
    expect(rx.is_cancelled).toBe(false);
    expect(rx.created_by).toBe(USER);

    expect(mockPrisma.client.prescriptionItem.create).toHaveBeenCalledTimes(1);
    const item = mockPrisma.client.prescriptionItem.create.mock.calls[0][0].data;
    expect(item.tenant_id).toBe(TENANT);
    expect(item.prescription_id).toBe('rx-1');
    expect(item.medication_name).toBe('Ibuprofen 400 mg tablet');
    expect(item.active_ingredient).toBeNull();
    expect(item.dosage).toBe('1 tablet by mouth');
    expect(item.frequency).toBe('3 x per day');
    expect(item.duration_days).toBe(1);
    expect(item.instructions).toBeNull();

    expect(result.resourceType).toBe('MedicationRequest');
    expect(result.id).toBe('item-1');
    expect(result.status).toBe('draft');
    expect(result.intent).toBe('order');
    expect(result.subject).toEqual({ reference: 'Patient/p1' });
    expect(result.requester).toEqual({ reference: 'Practitioner/' + USER });
    expect(result.medicationCodeableConcept.text).toBe('Ibuprofen 400 mg tablet');
    expect(result.dosageInstruction[0].text).toBe('1 tablet by mouth - 3 x per day - 1 days');
  });

  it('composes multi-day schedules and maps authoredOn onto created_at', async () => {
    const body = {
      ...baseMed,
      authoredOn: '2026-12-01T08:00:00.000Z',
      dosageInstruction: [
        { text: '2 tablets', timing: { repeat: { frequency: 2, period: 7, periodUnit: 'd' } } },
      ],
    };
    const result: any = await service.createMedicationRequest(body);
    const item = mockPrisma.client.prescriptionItem.create.mock.calls[0][0].data;
    expect(item.frequency).toBe('2 x every 7 days');
    expect(item.duration_days).toBe(7);
    expect(mockPrisma.client.prescription.create.mock.calls[0][0].data.created_at.toISOString()).toBe('2026-12-01T08:00:00.000Z');
    expect(result.authoredOn).toBe('2026-12-01T08:00:00.000Z');
  });

  it('accepts the medication name from coding display and a matching requester', async () => {
    const body = {
      ...baseMed,
      medicationCodeableConcept: { coding: [{ display: 'Amoxicillin 500 mg capsule' }] },
      requester: { reference: 'Practitioner/' + USER },
    };
    await service.createMedicationRequest(body);
    const item = mockPrisma.client.prescriptionItem.create.mock.calls[0][0].data;
    expect(item.medication_name).toBe('Amoxicillin 500 mg capsule');
  });

  it('ignores a client-supplied id (the server assigns the row ids)', async () => {
    const result: any = await service.createMedicationRequest({ ...baseMed, id: 'evil-id' });
    expect(result.id).toBe('item-1');
  });

  it('resolves the subject Patient within the current tenant (404 when unknown or cross-tenant)', async () => {
    await service.createMedicationRequest(baseMed);
    expect(mockPrisma.client.patient.findFirst).toHaveBeenCalledWith({
      where: { id: 'p1', tenant_id: TENANT },
      select: { id: true },
    });

    // A patient id owned by ANOTHER tenant is simply not found (no existence leak).
    mockPrisma.client.patient.findFirst.mockResolvedValue(null);
    auditLog.mockClear();
    mockPrisma.client.prescription.create.mockClear();
    mockPrisma.client.prescriptionItem.create.mockClear();
    await expect(
      service.createMedicationRequest({ ...baseMed, subject: { reference: 'Patient/other-tenant-patient' } }),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrisma.client.prescription.create).not.toHaveBeenCalled();
    expect(mockPrisma.client.prescriptionItem.create).not.toHaveBeenCalled();
    expect(auditLog).not.toHaveBeenCalled();
  });

  it('audits the write as FHIR_MEDICATIONREQUEST_CREATE on prescription_items', async () => {
    await service.createMedicationRequest(baseMed);
    expect(auditLog).toHaveBeenCalledTimes(1);
    const entry = auditLog.mock.calls[0][0];
    expect(entry).toMatchObject({
      tenantId: TENANT,
      userId: USER,
      action: 'FHIR_MEDICATIONREQUEST_CREATE',
      targetTable: 'prescription_items',
      targetId: 'item-1',
    });
    expect(entry.newValue).toMatchObject({
      patient_id: 'p1',
      prescription_id: 'rx-1',
      medication_name: 'Ibuprofen 400 mg tablet',
      dosage: '1 tablet by mouth',
      frequency: '3 x per day',
      duration_days: 1,
    });
  });

  it('rejects without a user context (the domain prescription requires a doctor)', async () => {
    jest.spyOn(TenantContext, 'getUserId').mockReturnValue(undefined);
    await expect(service.createMedicationRequest(baseMed)).rejects.toThrow(BadRequestException);
    expect(mockPrisma.client.prescription.create).not.toHaveBeenCalled();
    expect(auditLog).not.toHaveBeenCalled();
  });

  describe('rejects malformed input with 400', () => {
    const badBodies: Array<[string, any]> = [
      ['null body', null],
      ['array body', []],
      ['wrong resourceType', { ...baseMed, resourceType: 'Condition' }],
      ['missing status', (() => { const b = { ...baseMed }; delete b.status; return b; })()],
      ['status active (lifecycle state)', { ...baseMed, status: 'active' }],
      ['status cancelled (lifecycle state)', { ...baseMed, status: 'cancelled' }],
      ['missing intent', (() => { const b = { ...baseMed }; delete b.intent; return b; })()],
      ['intent outside the accepted set', { ...baseMed, intent: 'plan' }],
      ['missing medicationCodeableConcept', (() => { const b = { ...baseMed }; delete b.medicationCodeableConcept; return b; })()],
      ['medication with no text or display', { ...baseMed, medicationCodeableConcept: { coding: [] } }],
      ['missing subject', (() => { const b = { ...baseMed }; delete b.subject; return b; })()],
      ['subject of another type', { ...baseMed, subject: { reference: 'Device/dev-1' } }],
      ['absolute subject URL', { ...baseMed, subject: { reference: 'https://example.com/Patient/p1' } }],
      ['missing dosageInstruction', (() => { const b = { ...baseMed }; delete b.dosageInstruction; return b; })()],
      ['empty dosageInstruction', { ...baseMed, dosageInstruction: [] }],
      ['multiple dosageInstruction entries', { ...baseMed, dosageInstruction: [...baseMed.dosageInstruction, ...baseMed.dosageInstruction] }],
      ['dosageInstruction entry without text', { ...baseMed, dosageInstruction: [{ timing: { repeat: { frequency: 1, period: 1, periodUnit: 'd' } } }] }],
      ['dosageInstruction entry without timing', { ...baseMed, dosageInstruction: [{ text: '1 tablet' }] }],
      ['timing without repeat', { ...baseMed, dosageInstruction: [{ text: '1 tablet', timing: {} }] }],
      ['repeat frequency zero', { ...baseMed, dosageInstruction: [{ text: '1 tablet', timing: { repeat: { frequency: 0, period: 1, periodUnit: 'd' } } }] }],
      ['repeat frequency not a number', { ...baseMed, dosageInstruction: [{ text: '1 tablet', timing: { repeat: { frequency: 'three', period: 1, periodUnit: 'd' } } }] }],
      ['repeat period not a whole number', { ...baseMed, dosageInstruction: [{ text: '1 tablet', timing: { repeat: { frequency: 1, period: 1.5, periodUnit: 'd' } } }] }],
      ['repeat periodUnit not daily', { ...baseMed, dosageInstruction: [{ text: '1 tablet', timing: { repeat: { frequency: 1, period: 1, periodUnit: 'wk' } } }] }],
      ['invalid authoredOn', { ...baseMed, authoredOn: 'not-a-date' }],
      ['requester of another user', { ...baseMed, requester: { reference: 'Practitioner/other-user' } }],
      ['requester of another type', { ...baseMed, requester: { reference: 'Patient/p1' } }],
    ];

    it.each(badBodies)('rejects %s', async (_label, body) => {
      await expect(service.createMedicationRequest(body)).rejects.toThrow(BadRequestException);
      expect(mockPrisma.client.prescription.create).not.toHaveBeenCalled();
      expect(mockPrisma.client.prescriptionItem.create).not.toHaveBeenCalled();
      expect(auditLog).not.toHaveBeenCalled();
    });
  });

  it('fails closed when there is no tenant context', async () => {
    jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(undefined);
    await expect(service.createMedicationRequest(baseMed)).rejects.toThrow(NotFoundException);
    expect(mockPrisma.client.prescription.create).not.toHaveBeenCalled();
  });
});

describe('FhirService.createServiceRequest (FHIR write slice)', () => {
  let service: FhirService;
  let mockPrisma: any;
  let auditLog: jest.Mock;
  const TENANT = 'tenant-uuid-1';
  const USER = 'user-uuid-1';

  const baseSr: any = {
    resourceType: 'ServiceRequest',
    status: 'active',
    intent: 'order',
    code: { text: 'Complete blood count' },
    subject: { reference: 'Patient/p1' },
  };

  beforeEach(async () => {
    auditLog = jest.fn().mockResolvedValue(undefined);
    mockPrisma = {
      client: {
        patient: { findFirst: jest.fn().mockResolvedValue({ id: 'p1' }) },
        labOrder: {
          create: jest.fn().mockImplementation(async ({ data }: any) => ({
            id: 'lo-1',
            created_at: new Date('2026-12-21T10:00:00.000Z'),
            ...data,
          })),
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

  it('maps a valid ServiceRequest onto a tenant-scoped ORDERED lab order', async () => {
    const result: any = await service.createServiceRequest(baseSr);

    expect(mockPrisma.client.labOrder.create).toHaveBeenCalledTimes(1);
    const data = mockPrisma.client.labOrder.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe(TENANT);
    expect(data.patient_id).toBe('p1');
    expect(data.appointment_id).toBeNull();
    expect(data.ordered_by_id).toBe(USER);
    expect(data.status).toBe('ORDERED');
    expect(data.notes).toBe('Complete blood count');

    expect(result.resourceType).toBe('ServiceRequest');
    expect(result.id).toBe('lo-1');
    expect(result.status).toBe('active');
    expect(result.intent).toBe('order');
    expect(result.code).toEqual({ text: 'Complete blood count' });
    expect(result.subject).toEqual({ reference: 'Patient/p1' });
    expect(result.requester).toEqual({ reference: 'Practitioner/' + USER });
    expect(result.authoredOn).toBe('2026-12-21');
  });

  it('accepts the order notes from coding display and a matching requester', async () => {
    await service.createServiceRequest({
      ...baseSr,
      code: { coding: [{ display: 'Lipid panel' }] },
      requester: { reference: 'Practitioner/' + USER },
    });
    const data = mockPrisma.client.labOrder.create.mock.calls[0][0].data;
    expect(data.notes).toBe('Lipid panel');
  });

  it('leaves notes null when code is absent (reads then emit the generic label)', async () => {
    const body = { ...baseSr };
    delete body.code;
    const result: any = await service.createServiceRequest(body);
    const data = mockPrisma.client.labOrder.create.mock.calls[0][0].data;
    expect(data.notes).toBeNull();
    expect(result.code).toEqual({ text: 'Laboratory order' });
  });

  it('maps authoredOn onto created_at', async () => {
    await service.createServiceRequest({ ...baseSr, authoredOn: '2026-12-01' });
    const data = mockPrisma.client.labOrder.create.mock.calls[0][0].data;
    expect(data.created_at.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });

  it('ignores a client-supplied id (the server assigns the row id)', async () => {
    const result: any = await service.createServiceRequest({ ...baseSr, id: 'evil-id' });
    expect(result.id).toBe('lo-1');
  });

  it('resolves the subject Patient within the current tenant (404 when unknown or cross-tenant)', async () => {
    await service.createServiceRequest(baseSr);
    expect(mockPrisma.client.patient.findFirst).toHaveBeenCalledWith({
      where: { id: 'p1', tenant_id: TENANT },
      select: { id: true },
    });

    // A patient id owned by ANOTHER tenant is simply not found (no existence leak).
    mockPrisma.client.patient.findFirst.mockResolvedValue(null);
    auditLog.mockClear();
    mockPrisma.client.labOrder.create.mockClear();
    await expect(
      service.createServiceRequest({ ...baseSr, subject: { reference: 'Patient/other-tenant-patient' } }),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrisma.client.labOrder.create).not.toHaveBeenCalled();
    expect(auditLog).not.toHaveBeenCalled();
  });

  it('audits the write as FHIR_SERVICEREQUEST_CREATE on lab_orders', async () => {
    await service.createServiceRequest(baseSr);
    expect(auditLog).toHaveBeenCalledTimes(1);
    const entry = auditLog.mock.calls[0][0];
    expect(entry).toMatchObject({
      tenantId: TENANT,
      userId: USER,
      action: 'FHIR_SERVICEREQUEST_CREATE',
      targetTable: 'lab_orders',
      targetId: 'lo-1',
    });
    expect(entry.newValue).toMatchObject({
      patient_id: 'p1',
      notes: 'Complete blood count',
      status: 'ORDERED',
    });
  });

  it('rejects without a user context (the domain order requires an ordering clinician)', async () => {
    jest.spyOn(TenantContext, 'getUserId').mockReturnValue(undefined);
    await expect(service.createServiceRequest(baseSr)).rejects.toThrow(BadRequestException);
    expect(mockPrisma.client.labOrder.create).not.toHaveBeenCalled();
    expect(auditLog).not.toHaveBeenCalled();
  });

  describe('rejects malformed input with 400', () => {
    const badBodies: Array<[string, any]> = [
      ['null body', null],
      ['array body', []],
      ['wrong resourceType', { ...baseSr, resourceType: 'Condition' }],
      ['missing status', (() => { const b = { ...baseSr }; delete b.status; return b; })()],
      ['status draft (lifecycle state)', { ...baseSr, status: 'draft' }],
      ['status completed (lifecycle state)', { ...baseSr, status: 'completed' }],
      ['status cancelled (lifecycle state)', { ...baseSr, status: 'cancelled' }],
      ['missing intent', (() => { const b = { ...baseSr }; delete b.intent; return b; })()],
      ['intent outside the accepted set', { ...baseSr, intent: 'proposal' }],
      ['missing subject', (() => { const b = { ...baseSr }; delete b.subject; return b; })()],
      ['subject of another type', { ...baseSr, subject: { reference: 'Device/dev-1' } }],
      ['absolute subject URL', { ...baseSr, subject: { reference: 'https://example.com/Patient/p1' } }],
      ['code with no text or display', { ...baseSr, code: { coding: [] } }],
      ['invalid authoredOn', { ...baseSr, authoredOn: 'not-a-date' }],
      ['requester of another user', { ...baseSr, requester: { reference: 'Practitioner/other-user' } }],
      ['requester not an object', { ...baseSr, requester: 'Practitioner/user-uuid-1' }],
    ];

    it.each(badBodies)('rejects %s', async (_label, body) => {
      await expect(service.createServiceRequest(body)).rejects.toThrow(BadRequestException);
      expect(mockPrisma.client.labOrder.create).not.toHaveBeenCalled();
      expect(auditLog).not.toHaveBeenCalled();
    });
  });

  it('fails closed when there is no tenant context', async () => {
    jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(undefined);
    await expect(service.createServiceRequest(baseSr)).rejects.toThrow(NotFoundException);
    expect(mockPrisma.client.labOrder.create).not.toHaveBeenCalled();
  });
});
