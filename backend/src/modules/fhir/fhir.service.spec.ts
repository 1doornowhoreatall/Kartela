import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { FhirService } from './fhir.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { TenantContext } from '../../common/context/tenant-context';

describe('FhirService', () => {
  let service: FhirService;
  let mockPrisma: any;
  const TENANT = 'tenant-uuid-1';

  const patientRow = {
    id: 'p1', full_name: 'Artan Berisha', date_of_birth: new Date('1980-03-15'),
    gender: 'MALE', national_id: 'I1', passport_number: null, phone: null, email: null,
  };
  const vitalRow = {
    id: 'v1', patient_id: 'p1', recorded_at: new Date('2026-12-20T08:00:00Z'),
    heart_rate: 72, weight_kg: 70, height_cm: null, systolic_bp: null,
    diastolic_bp: null, body_temp_c: null, oxygen_saturation: null,
  };

  beforeEach(async () => {
    mockPrisma = {
      client: {
        patient: { findMany: jest.fn().mockResolvedValue([patientRow]), findFirst: jest.fn().mockResolvedValue(patientRow) },
        user: { findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn().mockResolvedValue(null) },
        tenant: { findMany: jest.fn().mockResolvedValue([{ id: TENANT, name: 'Clinic', email: null, phone: null, address: null, is_active: true }]), findFirst: jest.fn().mockResolvedValue({ id: TENANT, name: 'Clinic', email: null, phone: null, address: null, is_active: true }) },
        appointment: { findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn().mockResolvedValue(null) },
        diagnosis: { findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn().mockResolvedValue(null) },
        allergy: { findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn().mockResolvedValue(null) },
        vitalSign: { findMany: jest.fn().mockResolvedValue([vitalRow]), findFirst: jest.fn().mockResolvedValue(vitalRow) },
        prescriptionItem: {
          findMany: jest.fn().mockResolvedValue([{ id: 'pi1', medication_name: 'Amoxicillin', dosage: '500mg', frequency: '3x', duration_days: 7, prescription: { id: 'rx1', patient_id: 'p1', doctor_id: 'u1', prescription_status: 'FINALIZED', is_cancelled: false, created_at: new Date() } }]),
          findFirst: jest.fn().mockResolvedValue({ id: 'pi1', medication_name: 'Amoxicillin', dosage: '500mg', frequency: '3x', duration_days: 7, prescription: { id: 'rx1', patient_id: 'p1', doctor_id: 'u1', prescription_status: 'FINALIZED', is_cancelled: false, created_at: new Date() } }),
        },
        labOrder: { findMany: jest.fn().mockResolvedValue([{ id: 'lo1', patient_id: 'p1', ordered_by_id: 'u1', status: 'COMPLETED', notes: 'CBC', created_at: new Date() }]), findFirst: jest.fn().mockResolvedValue({ id: 'lo1', patient_id: 'p1', ordered_by_id: 'u1', status: 'COMPLETED', notes: 'CBC', created_at: new Date() }) },
        labResult: { findMany: jest.fn().mockResolvedValue([{ id: 'lr1', test_name: 'Hemoglobin', value: '14', validated_at: new Date(), created_at: new Date(), lab_order: { id: 'lo1', patient_id: 'p1', ordered_by_id: 'u1', status: 'COMPLETED', created_at: new Date() } }]), findFirst: jest.fn().mockResolvedValue({ id: 'lr1', test_name: 'Hemoglobin', value: '14', validated_at: new Date(), created_at: new Date(), lab_order: { id: 'lo1', patient_id: 'p1', ordered_by_id: 'u1', status: 'COMPLETED', created_at: new Date() } }) },
        document: { findMany: jest.fn().mockResolvedValue([{ id: 'doc1', patient_id: 'p1', file_name: 'c.pdf', file_url: '/u/c.pdf', file_type: 'application/pdf', category: 'CONSENT_FORM', created_at: new Date() }]), findFirst: jest.fn().mockResolvedValue({ id: 'doc1', patient_id: 'p1', file_name: 'c.pdf', file_url: '/u/c.pdf', file_type: 'application/pdf', category: 'CONSENT_FORM', created_at: new Date() }) },
      },
    };
    jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(TENANT);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FhirService,
        { provide: PrismaService, useValue: mockPrisma },
        // FHIR write slice: FhirService now also injects AuditService.
        { provide: AuditService, useValue: { log: jest.fn().mockResolvedValue(undefined) } },
      ],
    }).compile();
    service = module.get<FhirService>(FhirService);
  });

  afterEach(() => jest.restoreAllMocks());

  it('maps Patient search results and is tenant-predicated', async () => {
    const result = await service.search('Patient');
    expect(result).toHaveLength(1);
    expect(result[0].resourceType).toBe('Patient');
    expect(mockPrisma.client.patient.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: TENANT } }),
    );
  });

  it('maps Observation from vitals (one per recorded vital)', async () => {
    const result = await service.search('Observation');
    expect(result.length).toBe(2); // heart_rate + weight_kg
    expect(result.every((o) => o.resourceType === 'Observation')).toBe(true);
  });

  it('filters Practitioner to clinicians only', async () => {
    await service.search('Practitioner');
    expect(mockPrisma.client.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: TENANT, role: { in: ['DOCTOR', 'NURSE'] } } }),
    );
  });

  it('Organization returns the current tenant', async () => {
    const result = await service.search('Organization');
    expect(result[0].resourceType).toBe('Organization');
    expect(result[0].name).toBe('Clinic');
  });

  it('read() returns a mapped single resource', async () => {
    const result = await service.read('Patient', 'p1');
    expect(result.resourceType).toBe('Patient');
    expect(result.id).toBe('p1');
  });

  it('read() throws NotFoundException for an unknown id', async () => {
    mockPrisma.client.patient.findFirst.mockResolvedValue(null);
    await expect(service.read('Patient', 'nope')).rejects.toThrow(NotFoundException);
  });

  it('throws NotFoundException for an unsupported resource type', async () => {
    await expect(service.search('Device' as any)).rejects.toThrow(NotFoundException);
    await expect(service.read('Device' as any, 'x')).rejects.toThrow(NotFoundException);
  });

  it('maps MedicationRequest from prescription items (tenant-predicated)', async () => {
    const result = await service.search('MedicationRequest');
    expect(result[0].resourceType).toBe('MedicationRequest');
    expect(mockPrisma.client.prescriptionItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: TENANT } }),
    );
  });

  it('maps ServiceRequest, DiagnosticReport, and DocumentReference', async () => {
    expect((await service.search('ServiceRequest'))[0].resourceType).toBe('ServiceRequest');
    const dr = (await service.search('DiagnosticReport'))[0] as any;
    expect(dr.resourceType).toBe('DiagnosticReport');
    expect(dr.status).toBe('final');
    expect((await service.search('DocumentReference'))[0].resourceType).toBe('DocumentReference');
  });

  it('read() maps a DiagnosticReport by id', async () => {
    const result = await service.read('DiagnosticReport', 'lr1');
    expect(result.resourceType).toBe('DiagnosticReport');
    expect(mockPrisma.client.labResult.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'lr1', tenant_id: TENANT } }),
    );
  });

  it('fails closed when there is no tenant context', async () => {
    jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(undefined);
    await expect(service.search('Patient')).rejects.toThrow(NotFoundException);
    await expect(service.read('Patient', 'p1')).rejects.toThrow(NotFoundException);
  });
});
