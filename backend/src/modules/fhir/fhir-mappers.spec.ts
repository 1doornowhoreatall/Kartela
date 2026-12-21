import {
  splitName, mapGender, mapPatient, mapPractitioner, mapOrganization,
  mapAppointment, mapEncounter, mapCondition, mapAllergyIntolerance, mapObservationsFromVital,
  mapMedicationRequest, mapServiceRequest, mapDiagnosticReport, mapDocumentReference,
} from './fhir-mappers';

describe('FHIR mappers', () => {
  describe('splitName', () => {
    it('splits western-order names into family + given', () => {
      expect(splitName('Artan Berisha')).toEqual({ family: 'Berisha', given: ['Artan'], text: 'Artan Berisha' });
    });
    it('handles multi-word given names', () => {
      const r = splitName('Maria Gjenet Holaj');
      expect(r.family).toBe('Holaj');
      expect(r.given).toEqual(['Maria', 'Gjenet']);
    });
    it('handles a single token', () => {
      expect(splitName('X').family).toBe('X');
      expect(splitName('X').given).toEqual([]);
    });
    it('handles empty input', () => {
      expect(splitName('')).toEqual({ family: '', given: [], text: '' });
    });
  });

  describe('mapGender', () => {
    it('maps female before male (female contains male)', () => {
      expect(mapGender('FEMALE')).toBe('female');
      expect(mapGender('female')).toBe('female');
    });
    it('maps male', () => {
      expect(mapGender('MALE')).toBe('male');
      expect(mapGender('m')).toBe('male');
    });
    it('defaults to unknown', () => {
      expect(mapGender('UNKNOWN')).toBe('unknown');
      expect(mapGender(null)).toBe('unknown');
      expect(mapGender(undefined)).toBe('unknown');
    });
  });

  describe('mapPatient', () => {
    const patient = {
      id: 'p1', full_name: 'Artan Berisha', date_of_birth: new Date('1980-03-15'),
      gender: 'MALE', national_id: 'I12345678A', passport_number: null,
      phone: '+355690000000', email: 'artan@example.test',
    };
    it('maps core fields', () => {
      const fhir = mapPatient(patient) as any;
      expect(fhir.resourceType).toBe('Patient');
      expect(fhir.id).toBe('p1');
      expect(fhir.name[0]).toMatchObject({ family: 'Berisha', given: ['Artan'] });
      expect(fhir.gender).toBe('male');
      expect(fhir.birthDate).toBe('1980-03-15');
    });
    it('includes national id identifier and telecom', () => {
      const fhir = mapPatient(patient) as any;
      expect(fhir.identifier).toEqual(expect.arrayContaining([
        expect.objectContaining({ system: 'http://kartela.al/national-id', value: 'I12345678A' }),
      ]));
      expect(fhir.telecom).toEqual(expect.arrayContaining([
        expect.objectContaining({ system: 'email', value: 'artan@example.test' }),
      ]));
    });
    it('omits identifier when no national_id/passport', () => {
      const fhir = mapPatient({ ...patient, national_id: null, passport_number: null }) as any;
      expect(fhir.identifier).toBeUndefined();
    });
  });

  describe('mapPractitioner', () => {
    it('maps a clinician user', () => {
      const fhir = mapPractitioner({
        id: 'u1', first_name: 'Endri', last_name: 'Krasniqi', email: 'e@example.test',
        phone: null, role: 'DOCTOR', is_active: true,
      }) as any;
      expect(fhir.resourceType).toBe('Practitioner');
      expect(fhir.name[0]).toMatchObject({ family: 'Krasniqi', given: ['Endri'] });
      expect(fhir.active).toBe(true);
      expect(fhir.qualification[0].code.text).toBe('DOCTOR');
    });
  });

  describe('mapOrganization', () => {
    it('maps the tenant as an organization', () => {
      const fhir = mapOrganization({
        id: 't1', name: 'Klinika Kristal', email: 'k@example.test', phone: '+355', address: 'Rruga e Durresit', is_active: true,
      }) as any;
      expect(fhir.resourceType).toBe('Organization');
      expect(fhir.name).toBe('Klinika Kristal');
      expect(fhir.address[0].text).toBe('Rruga e Durresit');
      expect(fhir.active).toBe(true);
    });
  });

  describe('mapAppointment', () => {
    it('maps status, duration-derived end time, and participants', () => {
      const fhir = mapAppointment({
        id: 'a1', patient_id: 'p1', doctor_id: 'u1',
        scheduled_at: new Date('2026-12-21T10:00:00Z'), duration_minutes: 30,
        status: 'BOOKED', reason: 'Checkup',
      }) as any;
      expect(fhir.resourceType).toBe('Appointment');
      expect(fhir.status).toBe('booked');
      expect(fhir.start).toBe('2026-12-21T10:00:00.000Z');
      expect(fhir.end).toBe('2026-12-21T10:30:00.000Z');
      expect(fhir.minutesDuration).toBe(30);
      expect(fhir.description).toBe('Checkup');
      expect(fhir.participant.map((x: any) => x.reference)).toEqual(['Patient/p1', 'Practitioner/u1']);
    });
    it('maps all domain statuses', () => {
      const base = { id: 'a', patient_id: 'p', doctor_id: 'd', scheduled_at: new Date(), duration_minutes: 30, reason: null };
      expect((mapAppointment({ ...base, status: 'COMPLETED' }) as any).status).toBe('fulfilled');
      expect((mapAppointment({ ...base, status: 'NO_SHOW' }) as any).status).toBe('noshow');
      expect((mapAppointment({ ...base, status: 'CHECKED_IN' }) as any).status).toBe('arrived');
    });
  });

  describe('mapEncounter', () => {
    it('maps an appointment to an ambulatory encounter', () => {
      const fhir = mapEncounter({
        id: 'a1', patient_id: 'p1', doctor_id: 'u1',
        scheduled_at: new Date('2026-12-21T10:00:00Z'), duration_minutes: 30,
        status: 'COMPLETED', reason: 'Follow-up',
      }) as any;
      expect(fhir.resourceType).toBe('Encounter');
      expect(fhir.status).toBe('finished');
      expect(fhir.class.code).toBe('AMB');
      expect(fhir.subject.reference).toBe('Patient/p1');
      expect(fhir.participant[0].individual.reference).toBe('Practitioner/u1');
    });
  });

  describe('mapCondition', () => {
    it('maps a diagnosis with ICD-10 coding and clinical status', () => {
      const fhir = mapCondition({
        id: 'd1', icd10_code: 'J02.9', description: 'Acute pharyngitis', status: 'ACTIVE',
        created_at: new Date('2026-12-01T00:00:00Z'), soap_note: { patient_id: 'p1' },
      }) as any;
      expect(fhir.resourceType).toBe('Condition');
      expect(fhir.clinicalStatus.coding[0].code).toBe('active');
      expect(fhir.code.coding[0]).toMatchObject({ system: 'http://hl7.org/fhir/sid/icd-10', code: 'J02.9' });
      expect(fhir.subject.reference).toBe('Patient/p1');
      expect(fhir.recordedDate).toBe('2026-12-01');
    });
    it('maps RESOLVED to resolved clinical status', () => {
      const fhir = mapCondition({
        id: 'd2', icd10_code: 'I10', description: 'Hypertension', status: 'RESOLVED',
        created_at: new Date(), soap_note: { patient_id: 'p1' },
      }) as any;
      expect(fhir.clinicalStatus.coding[0].code).toBe('resolved');
    });
  });

  describe('mapAllergyIntolerance', () => {
    it('classifies drug-shaped allergens as medication and maps criticality', () => {
      const fhir = mapAllergyIntolerance({
        id: 'al1', patient_id: 'p1', allergen: 'Amoxicillin', severity: 'SEVERE', reaction: 'Anaphylaxis', noted_at: new Date('2026-01-05T00:00:00Z'),
      }) as any;
      expect(fhir.resourceType).toBe('AllergyIntolerance');
      expect(fhir.category).toEqual(['medication']);
      expect(fhir.criticality).toBe('high');
      expect(fhir.note[0].text).toBe('Anaphylaxis');
    });
    it('classifies non-drug allergens as environment', () => {
      const fhir = mapAllergyIntolerance({
        id: 'al2', patient_id: 'p1', allergen: 'Latex', severity: 'MILD', reaction: null, noted_at: new Date(),
      }) as any;
      expect(fhir.category).toEqual(['environment']);
      expect(fhir.criticality).toBe('low');
    });
  });

  describe('mapObservationsFromVital', () => {
    it('emits one LOINC-coded observation per recorded vital', () => {
      const obs = mapObservationsFromVital({
        id: 'v1', patient_id: 'p1', recorded_at: new Date('2026-12-20T08:00:00Z'),
        heart_rate: 72, systolic_bp: 120, diastolic_bp: 80, body_temp_c: 36.6,
        oxygen_saturation: 98, weight_kg: 70.5, height_cm: null,
      });
      expect(obs).toHaveLength(6);
      const hr = obs.find((o) => o.id === 'v1-heart_rate') as any;
      expect(hr.code.coding[0]).toMatchObject({ system: 'http://loinc.org', code: '8867-4' });
      expect(hr.valueQuantity).toMatchObject({ value: 72, unit: '/min' });
      expect(hr.status).toBe('final');
      expect(hr.subject.reference).toBe('Patient/p1');
      expect(hr.category[0].coding[0].code).toBe('vital-signs');
    });
    it('skips null vitals', () => {
      const obs = mapObservationsFromVital({
        id: 'v2', patient_id: 'p1', recorded_at: new Date(), weight_kg: 80,
      });
      expect(obs).toHaveLength(1);
      expect(obs[0].id).toBe('v2-weight_kg');
    });
  });

  describe('mapMedicationRequest', () => {
    const item = {
      id: 'pi1', medication_name: 'Amoxicillin', active_ingredient: 'Amoxicillin',
      dosage: '500mg', frequency: '3x daily', duration_days: 7, instructions: 'After meals',
      prescription: {
        id: 'rx1', patient_id: 'p1', doctor_id: 'u1',
        prescription_status: 'FINALIZED', is_cancelled: false, created_at: new Date('2026-12-01T00:00:00Z'),
      },
    };
    it('maps a finalized prescription item to an active order', () => {
      const fhir = mapMedicationRequest(item) as any;
      expect(fhir.resourceType).toBe('MedicationRequest');
      expect(fhir.id).toBe('pi1');
      expect(fhir.status).toBe('active');
      expect(fhir.intent).toBe('order');
      expect(fhir.medicationCodeableConcept.text).toBe('Amoxicillin');
      expect(fhir.dosageInstruction[0].text).toContain('500mg');
      expect(fhir.dosageInstruction[0].text).toContain('3x daily');
      expect(fhir.subject.reference).toBe('Patient/p1');
      expect(fhir.requester.reference).toBe('Practitioner/u1');
    });
    it('maps a cancelled prescription to cancelled status', () => {
      const fhir = mapMedicationRequest({ ...item, prescription: { ...item.prescription, is_cancelled: true } }) as any;
      expect(fhir.status).toBe('cancelled');
    });
    it('maps a draft prescription to draft status', () => {
      const fhir = mapMedicationRequest({ ...item, prescription: { ...item.prescription, prescription_status: 'DRAFT' } }) as any;
      expect(fhir.status).toBe('draft');
    });
  });

  describe('mapServiceRequest', () => {
    it('maps a lab order with status and references', () => {
      const fhir = mapServiceRequest({
        id: 'lo1', patient_id: 'p1', ordered_by_id: 'u1', status: 'COMPLETED', notes: 'CBC panel', created_at: new Date('2026-12-02T00:00:00Z'),
      }) as any;
      expect(fhir.resourceType).toBe('ServiceRequest');
      expect(fhir.status).toBe('completed');
      expect(fhir.intent).toBe('order');
      expect(fhir.code.text).toBe('CBC panel');
      expect(fhir.subject.reference).toBe('Patient/p1');
      expect(fhir.requester.reference).toBe('Practitioner/u1');
    });
    it('falls back to a generic code when notes are absent', () => {
      const fhir = mapServiceRequest({ id: 'lo2', patient_id: 'p1', ordered_by_id: 'u1', status: 'ORDERED', notes: null, created_at: new Date() }) as any;
      expect(fhir.code.text).toBe('Laboratory order');
      expect(fhir.status).toBe('active');
    });
  });

  describe('mapDiagnosticReport', () => {
    it('maps a validated lab result to a final report', () => {
      const fhir = mapDiagnosticReport({
        id: 'lr1', test_name: 'Hemoglobin', value: '14', unit: 'g/dL', reference_range: '13-17',
        validated_at: new Date('2026-12-03T00:00:00Z'), created_at: new Date('2026-12-03T00:00:00Z'),
        lab_order: { id: 'lo1', patient_id: 'p1', ordered_by_id: 'u1', status: 'COMPLETED', created_at: new Date() },
      }) as any;
      expect(fhir.resourceType).toBe('DiagnosticReport');
      expect(fhir.status).toBe('final');
      expect(fhir.code.text).toBe('Hemoglobin');
      expect(fhir.subject.reference).toBe('Patient/p1');
      expect(fhir.performer[0].reference).toBe('Practitioner/u1');
      expect(fhir.note[0].text).toContain('13-17');
    });
    it('maps an unvalidated result to preliminary', () => {
      const fhir = mapDiagnosticReport({ id: 'lr2', test_name: 'X', value: '1', validated_at: null, created_at: new Date(), lab_order: null }) as any;
      expect(fhir.status).toBe('preliminary');
      expect(fhir.subject).toBeUndefined();
    });
  });

  describe('mapDocumentReference', () => {
    it('maps a document with category and attachment', () => {
      const fhir = mapDocumentReference({
        id: 'doc1', patient_id: 'p1', file_name: 'consent.pdf', file_url: '/uploads/consent.pdf',
        file_type: 'application/pdf', category: 'CONSENT_FORM', created_at: new Date('2026-12-04T00:00:00Z'),
      }) as any;
      expect(fhir.resourceType).toBe('DocumentReference');
      expect(fhir.status).toBe('current');
      expect(fhir.type.text).toBe('Consent form');
      expect(fhir.subject.reference).toBe('Patient/p1');
      expect(fhir.content[0].attachment.title).toBe('consent.pdf');
      expect(fhir.content[0].attachment.contentType).toBe('application/pdf');
    });
  });
});
