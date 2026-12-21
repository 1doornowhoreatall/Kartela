// Kartela.al FHIR R4 — read-only service (Phase 0 cycle 6).
//
// Queries the tenant-scoped Prisma client (this.prisma.client.*) and maps domain
// rows to FHIR resources via the pure mappers. Every query is tenant_id-predicated
// (defense in depth on top of RLS). Read-only: no create/update/delete.

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantContext } from '../../common/context/tenant-context.js';
import {
  mapPatient, mapPractitioner, mapOrganization, mapAppointment, mapEncounter,
  mapCondition, mapAllergyIntolerance, mapObservationsFromVital,
  mapMedicationRequest, mapServiceRequest, mapDiagnosticReport, mapDocumentReference,
} from './fhir-mappers.js';
import { FhirResource, SupportedResource } from './fhir.types.js';

@Injectable()
export class FhirService {
  constructor(private readonly prisma: PrismaService) {}

  private tenantId(): string {
    const t = TenantContext.getTenantId();
    if (!t) {
      // Fail closed: no tenant context means we must not leak across tenants.
      throw new NotFoundException('Tenant context unavailable');
    }
    return t;
  }

  /** List/search a resource type for the current tenant. */
  async search(resourceType: SupportedResource, limit = 50): Promise<FhirResource[]> {
    const tenantId = this.tenantId();
    const take = Math.min(Math.max(limit, 1), 200);

    switch (resourceType) {
      case 'Patient': {
        const rows = await this.prisma.client.patient.findMany({ where: { tenant_id: tenantId }, take });
        return rows.map(mapPatient);
      }
      case 'Practitioner': {
        // Clinicians only (doctors + nurses); reception/accounting are not practitioners.
        const rows = await this.prisma.client.user.findMany({
          where: { tenant_id: tenantId, role: { in: ['DOCTOR', 'NURSE'] } },
          take,
        });
        return rows.map(mapPractitioner);
      }
      case 'Organization': {
        // The current tenant IS the organization.
        const rows = await this.prisma.client.tenant.findMany({ where: { id: tenantId }, take: 1 });
        return rows.map(mapOrganization);
      }
      case 'Appointment': {
        const rows = await this.prisma.client.appointment.findMany({ where: { tenant_id: tenantId }, take });
        return rows.map(mapAppointment);
      }
      case 'Encounter': {
        const rows = await this.prisma.client.appointment.findMany({ where: { tenant_id: tenantId }, take });
        return rows.map(mapEncounter);
      }
      case 'Condition': {
        const rows = await this.prisma.client.diagnosis.findMany({
          where: { tenant_id: tenantId },
          include: { soap_note: { select: { patient_id: true } } },
          take,
        });
        return rows.map(mapCondition);
      }
      case 'AllergyIntolerance': {
        const rows = await this.prisma.client.allergy.findMany({ where: { tenant_id: tenantId }, take });
        return rows.map(mapAllergyIntolerance);
      }
      case 'Observation': {
        const rows = await this.prisma.client.vitalSign.findMany({ where: { tenant_id: tenantId }, take });
        return rows.flatMap(mapObservationsFromVital);
      }
      case 'MedicationRequest': {
        const rows = await this.prisma.client.prescriptionItem.findMany({
          where: { tenant_id: tenantId },
          include: { prescription: true },
          take,
        });
        return rows.map(mapMedicationRequest);
      }
      case 'ServiceRequest': {
        const rows = await this.prisma.client.labOrder.findMany({ where: { tenant_id: tenantId }, take });
        return rows.map(mapServiceRequest);
      }
      case 'DiagnosticReport': {
        const rows = await this.prisma.client.labResult.findMany({
          where: { tenant_id: tenantId },
          include: { lab_order: true },
          take,
        });
        return rows.map(mapDiagnosticReport);
      }
      case 'DocumentReference': {
        const rows = await this.prisma.client.document.findMany({ where: { tenant_id: tenantId }, take });
        return rows.map(mapDocumentReference);
      }
      default:
        throw new NotFoundException('Unsupported resource type: ' + String(resourceType));
    }
  }

  /** Read a single resource by id (tenant-scoped). */
  async read(resourceType: SupportedResource, id: string): Promise<FhirResource> {
    const tenantId = this.tenantId();
    let resource: FhirResource | null = null;

    switch (resourceType) {
      case 'Patient': {
        const row = await this.prisma.client.patient.findFirst({ where: { id, tenant_id: tenantId } });
        resource = row ? mapPatient(row) : null;
        break;
      }
      case 'Practitioner': {
        const row = await this.prisma.client.user.findFirst({
          where: { id, tenant_id: tenantId, role: { in: ['DOCTOR', 'NURSE'] } },
        });
        resource = row ? mapPractitioner(row) : null;
        break;
      }
      case 'Organization': {
        const row = await this.prisma.client.tenant.findFirst({ where: { id: tenantId } });
        resource = row ? mapOrganization(row) : null;
        break;
      }
      case 'Appointment': {
        const row = await this.prisma.client.appointment.findFirst({ where: { id, tenant_id: tenantId } });
        resource = row ? mapAppointment(row) : null;
        break;
      }
      case 'Encounter': {
        const row = await this.prisma.client.appointment.findFirst({ where: { id, tenant_id: tenantId } });
        resource = row ? mapEncounter(row) : null;
        break;
      }
      case 'Condition': {
        const row = await this.prisma.client.diagnosis.findFirst({
          where: { id, tenant_id: tenantId },
          include: { soap_note: { select: { patient_id: true } } },
        });
        resource = row ? mapCondition(row) : null;
        break;
      }
      case 'AllergyIntolerance': {
        const row = await this.prisma.client.allergy.findFirst({ where: { id, tenant_id: tenantId } });
        resource = row ? mapAllergyIntolerance(row) : null;
        break;
      }
      case 'Observation': {
        // Observation ids are "<vitalSignId>-<vital>"; look up by the vital id prefix.
        const vitalId = id.includes('-') ? id.slice(0, id.lastIndexOf('-')) : id;
        const row = await this.prisma.client.vitalSign.findFirst({ where: { id: vitalId, tenant_id: tenantId } });
        if (row) {
          const obs = mapObservationsFromVital(row);
          resource = obs.find((o) => o.id === id) || obs[0] || null;
        }
        break;
      }
      case 'MedicationRequest': {
        const row = await this.prisma.client.prescriptionItem.findFirst({
          where: { id, tenant_id: tenantId },
          include: { prescription: true },
        });
        resource = row ? mapMedicationRequest(row) : null;
        break;
      }
      case 'ServiceRequest': {
        const row = await this.prisma.client.labOrder.findFirst({ where: { id, tenant_id: tenantId } });
        resource = row ? mapServiceRequest(row) : null;
        break;
      }
      case 'DiagnosticReport': {
        const row = await this.prisma.client.labResult.findFirst({
          where: { id, tenant_id: tenantId },
          include: { lab_order: true },
        });
        resource = row ? mapDiagnosticReport(row) : null;
        break;
      }
      case 'DocumentReference': {
        const row = await this.prisma.client.document.findFirst({ where: { id, tenant_id: tenantId } });
        resource = row ? mapDocumentReference(row) : null;
        break;
      }
      default:
        throw new NotFoundException('Unsupported resource type: ' + String(resourceType));
    }

    if (!resource) {
      throw new NotFoundException(resourceType + ' not found: ' + id);
    }
    return resource;
  }
}
