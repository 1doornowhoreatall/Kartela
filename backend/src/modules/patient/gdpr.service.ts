import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class GdprService {
  constructor(private readonly prisma: PrismaService) {}

  async exportPatientData(tenantId: string, patientId: string) {
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
      include: {
        medical_info: true,
        appointments: {
          where: { tenant_id: tenantId },
          orderBy: { scheduled_at: 'desc' },
        },
        vital_signs: {
          where: { tenant_id: tenantId },
          orderBy: { recorded_at: 'desc' },
        },
        soap_notes: {
          where: { tenant_id: tenantId },
          orderBy: { created_at: 'desc' },
          include: {
            diagnoses: true,
            doctor: { select: { first_name: true, last_name: true } },
          },
        },
        prescriptions: {
          where: { tenant_id: tenantId },
          orderBy: { created_at: 'desc' },
          include: { items: true },
        },
        lab_orders: {
          where: { tenant_id: tenantId },
          orderBy: { created_at: 'desc' },
          include: { results: true },
        },
        invoices: {
          where: { tenant_id: tenantId },
          orderBy: { created_at: 'desc' },
          include: { items: true, payments: true },
        },
        documents: {
          where: { tenant_id: tenantId },
          orderBy: { created_at: 'desc' },
        },
        imaging_orders: {
          where: { tenant_id: tenantId },
          orderBy: { created_at: 'desc' },
        },
      },
    });

    if (!patient) {
      return null;
    }

    return {
      exported_at: new Date().toISOString(),
      exported_by_tenant: tenantId,
      patient: {
        personal_data: {
          full_name: patient.full_name,
          date_of_birth: patient.date_of_birth,
          gender: patient.gender,
          national_id: patient.national_id,
          passport_number: patient.passport_number,
          phone: patient.phone,
          email: patient.email,
          address: patient.address,
          insurance_provider: patient.insurance_provider,
          insurance_policy_number: patient.insurance_policy_number,
          emergency_contact: {
            name: patient.emergency_name,
            phone: patient.emergency_phone,
            relation: patient.emergency_relation,
          },
        },
        medical_info: patient.medical_info
          ? {
              allergies: patient.medical_info.allergies,
              chronic_diseases: patient.medical_info.chronic_diseases,
              surgeries: patient.medical_info.surgeries,
              vaccinations: patient.medical_info.vaccinations,
              medications: patient.medical_info.medications,
              family_history: patient.medical_info.family_history,
            }
          : null,
        clinical_records: {
          appointments: patient.appointments,
          vital_signs: patient.vital_signs,
          soap_notes: patient.soap_notes,
          prescriptions: patient.prescriptions,
          lab_orders: patient.lab_orders,
          imaging_orders: patient.imaging_orders,
        },
        financial_records: {
          invoices: patient.invoices,
        },
        documents: patient.documents,
      },
    };
  }

  async deletePatientData(tenantId: string, patientId: string) {
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
    });

    if (!patient) {
      return null;
    }

    const deletedAt = new Date();

    // Keep the tenant predicate on the destructive write so a stale ID cannot cross scopes.
    const result = await this.prisma.client.patient.deleteMany({
      where: { tenant_id: tenantId, id: patientId },
    });

    if (result.count === 0) {
      return null;
    }

    return {
      deleted_at: deletedAt.toISOString(),
      patient_id: patientId,
      tenant_id: tenantId,
    };
  }
}
