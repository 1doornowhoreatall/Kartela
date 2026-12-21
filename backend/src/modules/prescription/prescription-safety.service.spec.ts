import { Test, TestingModule } from '@nestjs/testing';
import { PrescriptionSafetyService, SafetyCheckResult } from './prescription-safety.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

describe('PrescriptionSafetyService', () => {
  let service: PrescriptionSafetyService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      client: {
        medicalInfo: {
          findUnique: jest.fn(),
        },
        allergy: {
          findMany: jest.fn().mockResolvedValue([]),
        },
        medication: {
          findMany: jest.fn().mockResolvedValue([]),
        },
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrescriptionSafetyService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<PrescriptionSafetyService>(PrescriptionSafetyService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('Drug-Allergy Cross-Reference', () => {
    it('should flag CRITICAL alert when prescribing penicillin to allergic patient', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: ['Penicillin'],
        medications: [],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Amoxicillin', dosage: '500mg', frequency: '3x/day', duration_days: 7 },
      ]);

      expect(result.safe).toBe(true); // CRITICAL allergy is override_allowed
      expect(result.alerts.length).toBeGreaterThanOrEqual(1);
      const allergyAlert = result.alerts.find(a => a.type === 'DRUG_ALLERGY');
      expect(allergyAlert).toBeDefined();
      expect(allergyAlert!.severity).toBe('CRITICAL');
      expect(allergyAlert!.override_allowed).toBe(true);
    });

    it('should flag aspirin allergy when prescribing aspirin', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: ['Aspirin'],
        medications: [],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Aspirin', dosage: '100mg', frequency: '1x/day', duration_days: 30 },
      ]);

      const allergyAlert = result.alerts.find(a => a.type === 'DRUG_ALLERGY');
      expect(allergyAlert).toBeDefined();
      expect(allergyAlert!.severity).toBe('CRITICAL');
    });

    it('should flag NSAID allergy when prescribing ibuprofen', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: ['NSAID'],
        medications: [],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Ibuprofen', dosage: '400mg', frequency: '2x/day', duration_days: 5 },
      ]);

      const allergyAlert = result.alerts.find(a => a.type === 'DRUG_ALLERGY');
      expect(allergyAlert).toBeDefined();
    });

    it('should NOT flag when medication is unrelated to allergies', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: ['Penicillin'],
        medications: [],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Paracetamol', dosage: '500mg', frequency: '2x/day', duration_days: 3 },
      ]);

      const allergyAlerts = result.alerts.filter(a => a.type === 'DRUG_ALLERGY');
      expect(allergyAlerts.length).toBe(0);
    });
  });

  describe('Drug-Drug Interactions', () => {
    it('should BLOCK prescription when warfarin + aspirin (CRITICAL, not override_allowed)', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: [],
        medications: ['Warfarin'],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Aspirin', dosage: '100mg', frequency: '1x/day', duration_days: 30 },
      ]);

      expect(result.safe).toBe(false);
      expect(result.blocking_alerts.length).toBeGreaterThanOrEqual(1);
      const interaction = result.alerts.find(a => a.type === 'DRUG_INTERACTION');
      expect(interaction).toBeDefined();
      expect(interaction!.severity).toBe('CRITICAL');
      expect(interaction!.override_allowed).toBe(false);
    });

    it('should warn on warfarin + ibuprofen interaction', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: [],
        medications: ['Warfarin'],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Ibuprofen', dosage: '400mg', frequency: '2x/day', duration_days: 5 },
      ]);

      const interaction = result.alerts.find(a => a.type === 'DRUG_INTERACTION');
      expect(interaction).toBeDefined();
      expect(interaction!.severity).toBe('CRITICAL');
    });

    it('should detect interaction between items in same prescription', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: [],
        medications: [],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Warfarin', dosage: '5mg', frequency: '1x/day', duration_days: 30 },
        { medication_name: 'Aspirin', dosage: '100mg', frequency: '1x/day', duration_days: 30 },
      ]);

      expect(result.safe).toBe(false);
      const interaction = result.alerts.find(a => a.type === 'DRUG_INTERACTION');
      expect(interaction).toBeDefined();
    });

    it('should warn on SSRI + tramadol (HIGH)', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: [],
        medications: ['Fluoxetine'],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Tramadol', dosage: '50mg', frequency: '2x/day', duration_days: 5 },
      ]);

      const interaction = result.alerts.find(a => a.type === 'DRUG_INTERACTION');
      expect(interaction).toBeDefined();
      expect(interaction!.severity).toBe('HIGH');
      expect(interaction!.override_allowed).toBe(true);
    });
  });

  describe('Dosage Validation', () => {
    it('should flag excessive paracetamol dose (>1000mg)', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: [],
        medications: [],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Paracetamol', dosage: '2000mg', frequency: '1x/day', duration_days: 3 },
      ]);

      const dosageAlert = result.alerts.find(a => a.type === 'DOSAGE_WARNING');
      expect(dosageAlert).toBeDefined();
      expect(dosageAlert!.severity).toBe('HIGH');
    });

    it('should flag excessive warfarin dose (>15mg)', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: [],
        medications: [],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Warfarin', dosage: '25mg', frequency: '1x/day', duration_days: 7 },
      ]);

      const dosageAlert = result.alerts.find(a => a.type === 'DOSAGE_WARNING');
      expect(dosageAlert).toBeDefined();
    });

    it('should NOT flag normal dosage', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: [],
        medications: [],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Paracetamol', dosage: '500mg', frequency: '3x/day', duration_days: 5 },
      ]);

      const dosageAlerts = result.alerts.filter(a => a.type === 'DOSAGE_WARNING');
      expect(dosageAlerts.length).toBe(0);
    });

    it('should flag extremely long duration (>365 days)', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: [],
        medications: [],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Omeprazole', dosage: '20mg', frequency: '1x/day', duration_days: 400 },
      ]);

      const durationAlert = result.alerts.find(
        a => a.type === 'DOSAGE_WARNING' && a.message.includes('Kohëzgjatje')
      );
      expect(durationAlert).toBeDefined();
    });
  });

  describe('Duplicate Therapy Detection', () => {
    it('should flag two statins prescribed together', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: [],
        medications: [],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Atorvastatin', dosage: '20mg', frequency: '1x/day', duration_days: 30 },
        { medication_name: 'Simvastatin', dosage: '40mg', frequency: '1x/day', duration_days: 30 },
      ]);

      const dupAlert = result.alerts.find(a => a.type === 'DUPLICATE_THERAPY');
      expect(dupAlert).toBeDefined();
      expect(dupAlert!.severity).toBe('MEDIUM');
    });

    it('should flag statin already on medication list', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: [],
        medications: ['Atorvastatin 20mg'],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Simvastatin', dosage: '40mg', frequency: '1x/day', duration_days: 30 },
      ]);

      const dupAlert = result.alerts.find(a => a.type === 'DUPLICATE_THERAPY');
      expect(dupAlert).toBeDefined();
    });
  });

  describe('Safe Prescriptions', () => {
    it('should return safe=true for a simple, safe prescription', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: [],
        medications: [],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Amoxicillin', dosage: '500mg', frequency: '3x/day', duration_days: 7 },
      ]);

      expect(result.safe).toBe(true);
      expect(result.blocking_alerts.length).toBe(0);
    });

    it('should handle patient with no medical info gracefully', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue(null);

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Paracetamol', dosage: '500mg', frequency: '2x/day', duration_days: 3 },
      ]);

      expect(result.safe).toBe(true);
      expect(result.alerts.length).toBe(0);
    });

    it('should handle empty allergies and medications arrays', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: [],
        medications: [],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Omeprazole', dosage: '20mg', frequency: '1x/day', duration_days: 14 },
      ]);

      expect(result.safe).toBe(true);
    });
  });

  describe('Deduplication', () => {
    it('should deduplicate identical alerts', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: ['Penicillin'],
        medications: [],
        chronic_diseases: [],
      });

      // Two items that both trigger the same allergy
      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Amoxicillin', dosage: '500mg', frequency: '3x/day', duration_days: 7 },
        { medication_name: 'Ampicillin', dosage: '500mg', frequency: '3x/day', duration_days: 7 },
      ]);

      const allergyAlerts = result.alerts.filter(a => a.type === 'DRUG_ALLERGY');
      // Should have 2 different alerts (different medications) not duplicates
      const uniqueMessages = new Set(allergyAlerts.map(a => a.message));
      expect(uniqueMessages.size).toBe(allergyAlerts.length);
    });
  });

  describe('Multiple Safety Issues', () => {
    it('should detect allergy + interaction + dosage in one check', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: ['Aspirin'],
        medications: ['Warfarin'],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Aspirin', dosage: '2000mg', frequency: '1x/day', duration_days: 30 },
      ]);

      // Should have allergy alert
      expect(result.alerts.some(a => a.type === 'DRUG_ALLERGY')).toBe(true);
      // Should have dosage alert
      expect(result.alerts.some(a => a.type === 'DOSAGE_WARNING')).toBe(true);
      // Should have interaction alert (warfarin + aspirin)
      expect(result.alerts.some(a => a.type === 'DRUG_INTERACTION')).toBe(true);
      // Should be blocked (warfarin+aspirin is CRITICAL)
      expect(result.safe).toBe(false);
    });
  });

  describe('Medication catalog matching (medication_id)', () => {
    it('matches allergies against the catalog generic_name when the free-text name is unrelated', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: ['Penicillin'],
        medications: [],
        chronic_diseases: [],
      });
      prisma.client.medication.findMany.mockResolvedValue([
        { id: 'med-1', name: 'Klinika Amoxicillin', generic_name: 'amoxicillin' },
      ]);

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        {
          medication_name: 'Clinic Pack A', // free text alone would NOT match penicillin triggers
          medication_id: 'med-1',
          dosage: '500mg',
          frequency: '3x/day',
          duration_days: 7,
        },
      ]);

      // The catalog reference must be resolved tenant-scoped...
      expect(prisma.client.medication.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 't1', id: { in: ['med-1'] } },
        select: { id: true, name: true, generic_name: true },
      });
      // ...and the catalog generic_name (amoxicillin) triggers the penicillin allergy alert.
      const allergyAlert = result.alerts.find(a => a.type === 'DRUG_ALLERGY');
      expect(allergyAlert).toBeDefined();
      expect(allergyAlert!.severity).toBe('CRITICAL');
    });

    it('matches allergies against the catalog name when generic_name is absent', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: ['Penicillin'],
        medications: [],
        chronic_diseases: [],
      });
      prisma.client.medication.findMany.mockResolvedValue([
        { id: 'med-2', name: 'Augmentin', generic_name: null },
      ]);

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        {
          medication_name: 'Rx line 1',
          medication_id: 'med-2',
          dosage: '625mg',
          frequency: '2x/day',
          duration_days: 7,
        },
      ]);

      expect(result.alerts.some(a => a.type === 'DRUG_ALLERGY')).toBe(true);
    });

    it('does not query the catalog when no item references it', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: ['Penicillin'],
        medications: [],
        chronic_diseases: [],
      });

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        { medication_name: 'Paracetamol', dosage: '500mg', frequency: '2x/day', duration_days: 3 },
      ]);

      expect(prisma.client.medication.findMany).not.toHaveBeenCalled();
      expect(result.alerts.filter(a => a.type === 'DRUG_ALLERGY')).toHaveLength(0);
    });

    it('ignores catalog ids that resolve to nothing in the tenant (no leak, no false alert)', async () => {
      prisma.client.medicalInfo.findUnique.mockResolvedValue({
        allergies: ['Penicillin'],
        medications: [],
        chronic_diseases: [],
      });
      prisma.client.medication.findMany.mockResolvedValue([]); // foreign/missing entry

      const result = await service.checkPrescriptionSafety('t1', 'p1', [
        {
          medication_name: 'Clinic Pack A',
          medication_id: 'foreign-med',
          dosage: '500mg',
          frequency: '3x/day',
          duration_days: 7,
        },
      ]);

      expect(result.alerts.filter(a => a.type === 'DRUG_ALLERGY')).toHaveLength(0);
    });
  });
});
