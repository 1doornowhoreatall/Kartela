/**
 * Seeds obviously-synthetic clinical demo data for the "Klinika Kristal" demo tenant.
 * Run standalone:  npm run seed:clinical --prefix backend
 * (usually runs automatically via scripts/seed-demo-accounts.ts)
 *
 * All data is synthetic (example.test emails, DEMO national ids, fake phones).
 * Idempotent: every row uses a deterministic id and is upserted by id, so re-running
 * the seeder updates in place instead of duplicating.
 *
 * NOTE: DB immutability triggers (signed SOAP notes, finalized prescriptions,
 * validated lab results) only block UPDATE/DELETE of finalized rows in the app flow.
 * Seeding INSERTs finalized states directly, which is allowed.
 */
import { PrismaClient, AppointmentStatus, LabOrderStatus, InvoiceStatus, PaymentMethod } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as path from 'node:path';
import * as fs from 'node:fs';

const TENANT_ID = 'c11eb4cd-9f76-4d2a-8d1c-dfdf42b0a123';

// Demo user ids created by seed-demo-accounts.ts
const DOCTOR_ID = 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a001';       // Ilir Krasniqi (DOCTOR)
const RECEPTIONIST_ID = 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a002';  // Valbona Hoxha
const NURSE_ID = 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a003';         // Anila Shehu
const ACCOUNTANT_ID = 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a004';    // Besnik Duka
const LAB_ID = 'd11eb4cd-9f76-4d2a-8d1c-dfdf42b0a006';           // Erjon Berisha

/** Deterministic uuid: 8-4-4-4-12 hex, namespaced per entity so ids never collide. */
function uid(ns: string, n: number): string {
  const tail = ns + n.toString(16).padStart(10, '0');
  return `a11eb4cd-9f76-4d2a-8d1c-${tail}`;
}

const daysAgo = (d: number, hour?: number): Date => {
  const base = new Date(Date.now() - d * 86400000);
  if (hour !== undefined) base.setHours(hour, 0, 0, 0);
  return base;
};

export interface ClinicalSeedCounts {
  patients: number;
  appointments: number;
  soapNotes: number;
  diagnoses: number;
  prescriptions: number;
  prescriptionItems: number;
  labOrders: number;
  labResults: number;
  vitalSigns: number;
  medicalInfos: number;
  allergies: number;
  invoices: number;
  invoiceItems: number;
  payments: number;
}

export async function seedClinicalData(prisma: PrismaClient): Promise<ClinicalSeedCounts> {
  const counts: ClinicalSeedCounts = {
    patients: 0, appointments: 0, soapNotes: 0, diagnoses: 0,
    prescriptions: 0, prescriptionItems: 0, labOrders: 0, labResults: 0,
    vitalSigns: 0, medicalInfos: 0, allergies: 0,
    invoices: 0, invoiceItems: 0, payments: 0,
  };

  // ---------------------------------------------------------------- patients
  const patients = [
    { i: 1, full_name: 'Arben Demoçi', date_of_birth: '1985-03-14', gender: 'male', phone: '+355690000001', email: 'arben.demo@example.test', insurance: 'FSDKSH' },
    { i: 2, full_name: 'Besa Demoaj', date_of_birth: '1992-11-02', gender: 'female', phone: '+355690000002', email: 'besa.demo@example.test', insurance: 'FSDKSH' },
    { i: 3, full_name: 'Cleto Demollari', date_of_birth: '1978-06-25', gender: 'male', phone: '+355690000003', email: 'cleto.demo@example.test', insurance: 'Sigurime Demo AL' },
    { i: 4, full_name: 'Drema Demaj', date_of_birth: '2001-01-09', gender: 'female', phone: '+355690000004', email: 'drema.demo@example.test', insurance: null },
    { i: 5, full_name: 'Endrit Demo', date_of_birth: '1965-09-30', gender: 'male', phone: '+355690000005', email: 'endrit.demo@example.test', insurance: 'FSDKSH' },
    { i: 6, full_name: 'Flora Demiri', date_of_birth: '1999-05-17', gender: 'female', phone: '+355690000006', email: 'flora.demo@example.test', insurance: null },
    { i: 7, full_name: 'Gëzim Demaj', date_of_birth: '1955-12-01', gender: 'male', phone: '+355690000007', email: 'gezim.demo@example.test', insurance: 'FSDKSH' },
    { i: 8, full_name: 'Helna Demaj', date_of_birth: '1988-08-08', gender: 'female', phone: '+355690000008', email: 'helna.demo@example.test', insurance: 'Sigurime Demo AL' },
    { i: 9, full_name: 'Ilir Demo', date_of_birth: '2010-04-21', gender: 'male', phone: '+355690000009', email: 'ilir.demo@example.test', insurance: 'FSDKSH' },
    { i: 10, full_name: 'Jeta Demaj', date_of_birth: '1970-02-13', gender: 'female', phone: '+355690000010', email: 'jeta.demo@example.test', insurance: null },
  ];

  const patientId = (i: number) => uid('01', i);

  for (const p of patients) {
    await prisma.patient.upsert({
      where: { id: patientId(p.i) },
      update: {
        full_name: p.full_name,
        date_of_birth: new Date(p.date_of_birth),
        gender: p.gender,
        national_id: `DEMO0000${p.i}`,
        phone: p.phone,
        email: p.email,
        address: `Rruga Demo Nr. ${p.i}, Tirana, Albania`,
        insurance_provider: p.insurance,
        insurance_policy_number: p.insurance ? `POL-DEMO-${1000 + p.i}` : null,
      },
      create: {
        id: patientId(p.i),
        tenant_id: TENANT_ID,
        full_name: p.full_name,
        date_of_birth: new Date(p.date_of_birth),
        gender: p.gender,
        national_id: `DEMO0000${p.i}`,
        phone: p.phone,
        email: p.email,
        address: `Rruga Demo Nr. ${p.i}, Tirana, Albania`,
        insurance_provider: p.insurance,
        insurance_policy_number: p.insurance ? `POL-DEMO-${1000 + p.i}` : null,
        emergency_name: `Kusar Demo ${p.i}`,
        emergency_phone: `+3556911111${String(p.i).padStart(2, '0')}`,
        emergency_relation: 'family',
        created_by: RECEPTIONIST_ID,
      },
    });
    counts.patients++;
  }

  // ---------------------------------------------------------------- appointments
  const appointments: Array<{
    i: number; patient: number; status: AppointmentStatus; dayOffset: number; hour: number;
    reason: string; duration?: number;
  }> = [
    { i: 1, patient: 1, status: AppointmentStatus.COMPLETED, dayOffset: 60, hour: 9, reason: 'kontroll i përgjithshëm' },
    { i: 2, patient: 2, status: AppointmentStatus.COMPLETED, dayOffset: 55, hour: 10, reason: 'dhimbje koke' },
    { i: 3, patient: 3, status: AppointmentStatus.COMPLETED, dayOffset: 45, hour: 11, reason: 'kontroll sheqeri' },
    { i: 4, patient: 4, status: AppointmentStatus.COMPLETED, dayOffset: 30, hour: 9, reason: 'kontestim gripi' },
    { i: 5, patient: 5, status: AppointmentStatus.COMPLETED, dayOffset: 21, hour: 14, reason: 'kontroll i hipertensionit' },
    { i: 6, patient: 6, status: AppointmentStatus.COMPLETED, dayOffset: 14, hour: 10, reason: 'kontroll i përgjithshëm' },
    { i: 7, patient: 7, status: AppointmentStatus.COMPLETED, dayOffset: 7, hour: 9, reason: 'vështirësi në frymëmarrje' },
    { i: 8, patient: 8, status: AppointmentStatus.CANCELLED, dayOffset: 12, hour: 15, reason: 'kontroll rutinë' },
    { i: 9, patient: 9, status: AppointmentStatus.NO_SHOW, dayOffset: 10, hour: 11, reason: 'vizitë e përgjithshme' },
    { i: 10, patient: 10, status: AppointmentStatus.CANCELLED, dayOffset: 5, hour: 13, reason: 'kontroll pas interventionit' },
    { i: 11, patient: 1, status: AppointmentStatus.BOOKED, dayOffset: -3, hour: 9, reason: 'vizitë e kontrollit pas trajtimit' },
    { i: 12, patient: 3, status: AppointmentStatus.BOOKED, dayOffset: -5, hour: 10, reason: 'marrje gjaku për kontroll' },
    { i: 13, patient: 5, status: AppointmentStatus.BOOKED, dayOffset: -7, hour: 11, reason: 'kontroll i tensionit' },
    { i: 14, patient: 6, status: AppointmentStatus.BOOKED, dayOffset: -10, hour: 15, reason: 'vizitë ndihmëse' },
  ];

  const appointmentId = (i: number) => uid('02', i);

  for (const a of appointments) {
    const scheduled = daysAgo(a.dayOffset, a.hour);
    await prisma.appointment.upsert({
      where: { id: appointmentId(a.i) },
      update: {
        scheduled_at: scheduled,
        status: a.status,
        reason: a.reason,
        duration_minutes: a.duration ?? 30,
      },
      create: {
        id: appointmentId(a.i),
        tenant_id: TENANT_ID,
        patient_id: patientId(a.patient),
        doctor_id: DOCTOR_ID,
        scheduled_at: scheduled,
        duration_minutes: a.duration ?? 30,
        status: a.status,
        reason: a.reason,
        created_by: RECEPTIONIST_ID,
      },
    });
    counts.appointments++;
  }

  // ---------------------------------------------------------------- SOAP notes + diagnoses
  const soapNotes = [
    {
      i: 1, appointment: 1, patient: 1,
      subjective: 'Pacienti rapporton lodhje të lehtë dhe dhimbje goje të rastësishme.',
      objective: 'GP 120/80, HR 72, T 36.6. Faringe e kuqe pa ekzudat.',
      assessment: 'Faringjit viral akut.',
      plan: 'Hidraturë, pushim, analgjetik sipas nevojës. Kontroll në 7 ditë.',
      status: 'SIGNED', signedDaysAgo: 59,
      diagnoses: [
        { icd10: 'J02.9', description: 'Faringjit akut, sipas shkaktarit të panjohur', severity: 'MILD', status: 'ACTIVE' },
      ],
    },
    {
      i: 2, appointment: 2, patient: 2,
      subjective: 'Dhimbje koke tension-type prej 2 javësh, përkeqësohet me stres.',
      objective: 'Neurologjik normal, pa shenja fikale.',
      assessment: 'Kefalgji tension-type.',
      plan: 'Paracetamol sipas nevojës, higjene gjumi, ushtrime relaksi.',
      status: 'SIGNED', signedDaysAgo: 54,
      diagnoses: [
        { icd10: 'G44.2', description: 'Kefalgji tension-type', severity: 'MILD', status: 'ACTIVE' },
      ],
    },
    {
      i: 3, appointment: 3, patient: 3,
      subjective: 'Kontroll rutinë për diabet tip 2; ndihet mirë.',
      objective: 'GP 135/85, BMI 27.3. I mirë orientuar.',
      assessment: 'Diabet tip 2 i kompenduar; presion i kufizuar.',
      plan: 'Vazhdoj metforminë, dietë, ushtrime; HbA1c pas 3 muajsh.',
      status: 'SIGNED', signedDaysAgo: 44,
      diagnoses: [
        { icd10: 'E11.9', description: 'Diabet tip 2 pa komplikacione', severity: 'MODERATE', status: 'CHRONIC' },
        { icd10: 'I10', description: 'Hipertensioni esencial', severity: 'MILD', status: 'ACTIVE' },
      ],
    },
    {
      i: 4, appointment: 4, patient: 4,
      subjective: 'Grip prej 3 ditësh, temperaturë 38.2, kollë e thatë.',
      objective: 'T 38.1, plisët normalë, OK sat 97%.',
      assessment: 'Sindrom viral i ngjashëm me grip.',
      plan: 'Antipiretikë, lëngje të bollshme, pushim në shtëpi.',
      status: 'DRAFT', signedDaysAgo: null,
      diagnoses: [
        { icd10: 'J11.1', description: 'Influenzë me virus të identifikuar', severity: 'MILD', status: 'ACTIVE' },
      ],
    },
  ];

  const soapNoteId = (i: number) => uid('03', i);

  for (const n of soapNotes) {
    const signed = n.status === 'SIGNED';
    await prisma.sOAPNote.upsert({
      where: { id: soapNoteId(n.i) },
      update: {},
      create: {
        id: soapNoteId(n.i),
        tenant_id: TENANT_ID,
        patient_id: patientId(n.patient),
        appointment_id: appointmentId(n.appointment),
        doctor_id: DOCTOR_ID,
        subjective: n.subjective,
        objective: n.objective,
        assessment: n.assessment,
        plan: n.plan,
        status: n.status,
        signed_by: signed ? DOCTOR_ID : null,
        signed_at: signed && n.signedDaysAgo != null ? daysAgo(n.signedDaysAgo) : null,
        created_by: DOCTOR_ID,
      },
    }).catch((err) => {
      // Signed rows are immutable at the DB level; on re-seed skip rather than fail.
      if (signed) return;
      throw err;
    });
    counts.soapNotes++;

    for (const [d, diag] of n.diagnoses.entries()) {
      const diagId = uid('04', n.i * 10 + d + 1);
      await prisma.diagnosis.upsert({
        where: { id: diagId },
        update: signed ? {} : {
          icd10_code: diag.icd10,
          description: diag.description,
          severity: diag.severity,
          status: diag.status,
        },
        create: {
          id: diagId,
          tenant_id: TENANT_ID,
          soap_note_id: soapNoteId(n.i),
          icd10_code: diag.icd10,
          description: diag.description,
          severity: diag.severity,
          status: diag.status,
          created_by: DOCTOR_ID,
        },
      }).catch((err) => {
        if (signed) return;
        throw err;
      });
      counts.diagnoses++;
    }
  }

  // ---------------------------------------------------------------- prescriptions + items
  const prescriptions = [
    {
      i: 1, patient: 1, soap: 1, number: 'RX-DEMO-0001', status: 'FINALIZED', finalizedDaysAgo: 59,
      items: [
        { medication_name: 'Paracetamoli Demo', active_ingredient: 'paracetamol', dosage: '500 mg', frequency: '1 tablejë 3 herë në ditë', duration_days: 5, instructions: 'Pas ushqimit' },
      ],
    },
    {
      i: 2, patient: 3, soap: 3, number: 'RX-DEMO-0002', status: 'FINALIZED', finalizedDaysAgo: 44,
      items: [
        { medication_name: 'Metformina Demo', active_ingredient: 'metformin', dosage: '1000 mg', frequency: '2 herë në ditë', duration_days: 90, instructions: 'Me mëngjes dhe darkë' },
        { medication_name: 'Ramipril Demo', active_ingredient: 'ramipril', dosage: '5 mg', frequency: '1 herë në ditë', duration_days: 90, instructions: 'Mëngjes' },
      ],
    },
    {
      i: 3, patient: 2, soap: 2, number: 'RX-DEMO-0003', status: 'DRAFT', finalizedDaysAgo: null,
      items: [
        { medication_name: 'Ibuprofen Demo', active_ingredient: 'ibuprofen', dosage: '400 mg', frequency: 'sipas nevojës, max 3 herë në ditë', duration_days: 3, instructions: null },
      ],
    },
  ];

  const prescriptionId = (i: number) => uid('05', i);

  for (const rx of prescriptions) {
    const finalized = rx.status === 'FINALIZED';
    await prisma.prescription.upsert({
      where: { id: prescriptionId(rx.i) },
      update: {},
      create: {
        id: prescriptionId(rx.i),
        tenant_id: TENANT_ID,
        patient_id: patientId(rx.patient),
        soap_note_id: soapNoteId(rx.soap),
        doctor_id: DOCTOR_ID,
        prescription_number: rx.number,
        prescription_status: rx.status,
        digital_signature: finalized ? `DEMO-SIGNATURE-${rx.i}` : null,
        signed_at: finalized && rx.finalizedDaysAgo != null ? daysAgo(rx.finalizedDaysAgo) : null,
        created_by: DOCTOR_ID,
      },
    }).catch((err) => {
      if (finalized) return;
      throw err;
    });
    counts.prescriptions++;

    for (const [idx, item] of rx.items.entries()) {
      const itemId = uid('06', rx.i * 10 + idx + 1);
      await prisma.prescriptionItem.upsert({
        where: { id: itemId },
        update: {},
        create: {
          id: itemId,
          tenant_id: TENANT_ID,
          prescription_id: prescriptionId(rx.i),
          medication_name: item.medication_name,
          active_ingredient: item.active_ingredient,
          dosage: item.dosage,
          frequency: item.frequency,
          duration_days: item.duration_days,
          instructions: item.instructions,
        },
      }).catch((err) => {
        if (finalized) return;
        throw err;
      });
      counts.prescriptionItems++;
    }
  }

  // ---------------------------------------------------------------- lab orders + results
  const labOrders = [
    {
      i: 1, patient: 3, appointment: 3, status: LabOrderStatus.COMPLETED, completedDaysAgo: 44,
      results: [
        { test_name: 'Glicemia në ajër', value: '6.8', unit: 'mmol/L', reference_range: '4.0-5.9', vleresim: 'I lartë', validated: true },
        { test_name: 'HbA1c', value: '7.1', unit: '%', reference_range: '4.0-5.6', vleresim: 'I lartë', validated: true },
      ],
    },
    {
      i: 2, patient: 5, appointment: null, status: LabOrderStatus.COMPLETED, completedDaysAgo: 19,
      results: [
        { test_name: 'Kolesteroli total', value: '5.1', unit: 'mmol/L', reference_range: '< 5.0', vleresim: 'Normal', validated: true },
      ],
    },
    {
      i: 3, patient: 1, appointment: 12, status: LabOrderStatus.ORDERED, completedDaysAgo: null,
      results: [],
    },
  ];

  const labOrderId = (i: number) => uid('07', i);
  const labResultId = (i: number, r: number) => uid('08', i * 10 + r);

  for (const lo of labOrders) {
    await prisma.labOrder.upsert({
      where: { id: labOrderId(lo.i) },
      update: {},
      create: {
        id: labOrderId(lo.i),
        tenant_id: TENANT_ID,
        patient_id: patientId(lo.patient),
        appointment_id: lo.appointment != null ? appointmentId(lo.appointment) : null,
        ordered_by_id: DOCTOR_ID,
        status: lo.status,
        sample_collected_at: lo.completedDaysAgo != null ? daysAgo(lo.completedDaysAgo + 1) : null,
        completed_at: lo.completedDaysAgo != null ? daysAgo(lo.completedDaysAgo) : null,
        created_by: DOCTOR_ID,
      },
    });
    counts.labOrders++;

    for (const [r, res] of lo.results.entries()) {
      await prisma.labResult.upsert({
        where: { id: labResultId(lo.i, r + 1) },
        update: {},
        create: {
          id: labResultId(lo.i, r + 1),
          tenant_id: TENANT_ID,
          lab_order_id: labOrderId(lo.i),
          test_name: res.test_name,
          value: res.value,
          unit: res.unit,
          reference_range: res.reference_range,
          vleresim: res.vleresim,
          validated_at: res.validated && lo.completedDaysAgo != null ? daysAgo(lo.completedDaysAgo) : null,
          validated_by: res.validated ? LAB_ID : null,
          created_by: LAB_ID,
        },
      });
      counts.labResults++;
    }
  }

  // ---------------------------------------------------------------- vital signs
  const vitalSigns = [
    { i: 1, patient: 1, weight_kg: 82.5, height_cm: 178, systolic_bp: 121, diastolic_bp: 79, heart_rate: 72, body_temp_c: 36.6, oxygen_saturation: 98 },
    { i: 2, patient: 3, weight_kg: 91.0, height_cm: 172, systolic_bp: 138, diastolic_bp: 86, heart_rate: 80, body_temp_c: 36.8, oxygen_saturation: 97 },
    { i: 3, patient: 5, weight_kg: 76.2, height_cm: 170, systolic_bp: 145, diastolic_bp: 92, heart_rate: 76, body_temp_c: 36.5, oxygen_saturation: 96 },
    { i: 4, patient: 7, weight_kg: 68.4, height_cm: 165, systolic_bp: 128, diastolic_bp: 82, heart_rate: 68, body_temp_c: 36.4, oxygen_saturation: 98 },
    { i: 5, patient: 10, weight_kg: 88.9, height_cm: 160, systolic_bp: 132, diastolic_bp: 84, heart_rate: 74, body_temp_c: 36.7, oxygen_saturation: 97 },
  ];

  for (const v of vitalSigns) {
    await prisma.vitalSign.upsert({
      where: { id: uid('09', v.i) },
      update: {},
      create: {
        id: uid('09', v.i),
        tenant_id: TENANT_ID,
        patient_id: patientId(v.patient),
        recorded_at: daysAgo(30 + v.i),
        weight_kg: v.weight_kg,
        height_cm: v.height_cm,
        systolic_bp: v.systolic_bp,
        diastolic_bp: v.diastolic_bp,
        heart_rate: v.heart_rate,
        body_temp_c: v.body_temp_c,
        oxygen_saturation: v.oxygen_saturation,
        created_by: NURSE_ID,
      },
    });
    counts.vitalSigns++;
  }

  // ---------------------------------------------------------------- medical info + allergies
  const medicalInfos = [
    {
      i: 1, patient: 3,
      allergies: ['Penicilinë'], chronic_diseases: ['Diabet tip 2', 'Hipertension'],
      surgeries: ['Apendektomi 2005'], vaccinations: ['Hepatit B', 'Grip sezonal'],
      family_history: 'Diabet në familje (babai)', medications: ['Metforminë 1000 mg'],
    },
    {
      i: 2, patient: 7,
      allergies: [], chronic_diseases: ['Hipertension'],
      surgeries: [], vaccinations: ['Pneumokok'],
      family_history: null, medications: ['Ramipril 5 mg'],
    },
  ];

  for (const m of medicalInfos) {
    await prisma.medicalInfo.upsert({
      where: { id: uid('0a', m.i) },
      update: {},
      create: {
        id: uid('0a', m.i),
        tenant_id: TENANT_ID,
        patient_id: patientId(m.patient),
        allergies: m.allergies,
        chronic_diseases: m.chronic_diseases,
        surgeries: m.surgeries,
        vaccinations: m.vaccinations,
        family_history: m.family_history,
        medications: m.medications,
        created_by: NURSE_ID,
      },
    });
    counts.medicalInfos++;
  }

  const allergies = [
    { i: 1, patient: 3, allergen: 'Penicilinë', severity: 'SEVERE', reaction: 'Anafilaksi', notedDaysAgo: 200 },
    { i: 2, patient: 5, allergen: 'Qumësht', severity: 'MILD', reaction: 'Reaksion gastrointestinal', notedDaysAgo: 150 },
  ];

  for (const al of allergies) {
    await prisma.allergy.upsert({
      where: { id: uid('0b', al.i) },
      update: {},
      create: {
        id: uid('0b', al.i),
        tenant_id: TENANT_ID,
        patient_id: patientId(al.patient),
        allergen: al.allergen,
        severity: al.severity,
        reaction: al.reaction,
        noted_at: daysAgo(al.notedDaysAgo),
        created_by: NURSE_ID,
      },
    });
    counts.allergies++;
  }

  // ---------------------------------------------------------------- invoices + items + payments
  const invoices = [
    {
      i: 1, patient: 1, appointment: 1, status: InvoiceStatus.PAID, number: 'INV-DEMO-0001', issuedDaysAgo: 60, paidDaysAgo: 58,
      items: [
        { service_name: 'Konsultë e përgjithshme', quantity: 1, unit_price: 3000, vat_rate: 0.20 },
        { service_name: 'Kontroll i tensionit', quantity: 1, unit_price: 500, vat_rate: 0.20 },
      ],
      payment: { method: PaymentMethod.CASH },
    },
    {
      i: 2, patient: 3, appointment: 3, status: InvoiceStatus.PAID, number: 'INV-DEMO-0002', issuedDaysAgo: 45, paidDaysAgo: 44,
      items: [
        { service_name: 'Konsultë e përgjithshme', quantity: 1, unit_price: 3000, vat_rate: 0.20 },
        { service_name: 'Analizë glicemie', quantity: 1, unit_price: 800, vat_rate: 0.20 },
      ],
      payment: { method: PaymentMethod.CARD },
    },
    {
      i: 3, patient: 5, appointment: 5, status: InvoiceStatus.ISSUED, number: 'INV-DEMO-0003', issuedDaysAgo: 21, paidDaysAgo: null,
      items: [
        { service_name: 'Konsultë kardiologjike', quantity: 1, unit_price: 5000, vat_rate: 0.20 },
      ],
      payment: null,
    },
    {
      i: 4, patient: 8, appointment: 8, status: InvoiceStatus.DRAFT, number: 'INV-DEMO-0004', issuedDaysAgo: 12, paidDaysAgo: null,
      items: [
        { service_name: 'Konsultë e planifikuar', quantity: 1, unit_price: 3000, vat_rate: 0.20 },
      ],
      payment: null,
    },
    {
      i: 5, patient: 10, appointment: 10, status: InvoiceStatus.CANCELLED, number: 'INV-DEMO-0005', issuedDaysAgo: 5, paidDaysAgo: null,
      items: [
        { service_name: 'Konsultë e anuluar', quantity: 1, unit_price: 3000, vat_rate: 0.20 },
      ],
      payment: null,
    },
  ];

  const invoiceId = (i: number) => uid('0c', i);
  const invoiceItemId = (inv: number, idx: number) => uid('0d', inv * 10 + idx + 1);
  const paymentId = (inv: number) => uid('0e', inv);
  const round2 = (x: number) => Math.round(x * 100) / 100;

  for (const inv of invoices) {
    const total = inv.items.reduce((sum, it) => sum + it.unit_price * it.quantity, 0);
    const vat = inv.items.reduce((sum, it) => sum + it.unit_price * it.quantity * it.vat_rate, 0);
    await prisma.invoice.upsert({
      where: { id: invoiceId(inv.i) },
      update: {},
      create: {
        id: invoiceId(inv.i),
        tenant_id: TENANT_ID,
        patient_id: patientId(inv.patient),
        appointment_id: appointmentId(inv.appointment),
        status: inv.status,
        total_amount: round2(total),
        vat_amount: round2(vat),
        grand_total: round2(total + vat),
        invoice_number: inv.number,
        fiscal_code: inv.status === InvoiceStatus.PAID || inv.status === InvoiceStatus.ISSUED ? `FISK-DEMO-${inv.i}` : null,
        payment_due_date: daysAgo(inv.issuedDaysAgo - 14),
        created_by: ACCOUNTANT_ID,
      },
    });
    counts.invoices++;

    for (const [idx, it] of inv.items.entries()) {
      await prisma.invoiceItem.upsert({
        where: { id: invoiceItemId(inv.i, idx) },
        update: {},
        create: {
          id: invoiceItemId(inv.i, idx),
          tenant_id: TENANT_ID,
          invoice_id: invoiceId(inv.i),
          service_name: it.service_name,
          quantity: it.quantity,
          unit_price: it.unit_price,
          vat_rate: it.vat_rate,
          total: round2(it.unit_price * it.quantity),
        },
      });
      counts.invoiceItems++;
    }

    if (inv.payment) {
      await prisma.payment.upsert({
        where: { id: paymentId(inv.i) },
        update: {},
        create: {
          id: paymentId(inv.i),
          tenant_id: TENANT_ID,
          invoice_id: invoiceId(inv.i),
          amount: round2(total + vat),
          payment_method: inv.payment.method,
          transaction_ref: `TXN-DEMO-${inv.i}`,
          paid_at: inv.paidDaysAgo != null ? daysAgo(inv.paidDaysAgo) : new Date(),
          created_by: ACCOUNTANT_ID,
        },
      });
      counts.payments++;
    }
  }

  return counts;
}

// ------------------------------------------------------------------ standalone runner

function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    const dq = String.fromCharCode(34);
    const sq = String.fromCharCode(39);
    if (
      (value.startsWith(dq) && value.endsWith(dq)) ||
      (value.startsWith(sq) && value.endsWith(sq))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

async function main() {
  loadEnv();
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Copy backend/.env.example to backend/.env first.');
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter } as any);
  try {
    const counts = await seedClinicalData(prisma);
    printCounts(counts);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

export function printCounts(c: ClinicalSeedCounts) {
  console.log('\nDemo clinical data seeded (synthetic):');
  for (const [k, v] of Object.entries(c)) console.log(`  ${k.padEnd(20)} ${v}`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Clinical seed failed:', err?.message || String(err));
    process.exit(1);
  });
}
