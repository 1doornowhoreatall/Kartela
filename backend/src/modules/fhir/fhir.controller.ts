// Kartela.al FHIR R4 — REST controller (Phase 0 cycle 6; Observation/Condition/
// AllergyIntolerance/MedicationRequest/ServiceRequest write slices).
//
// Emits RAW FHIR (application/fhir+json), bypassing the app's response envelope
// via @RawResponse(). Tenant-scoped + authenticated like every module; restricted
// to clinical staff roles (FHIR search is tenant-wide, so PATIENT is excluded).
// Reads are unchanged; the create-only writes (POST /fhir/Observation,
// POST /fhir/Condition, POST /fhir/AllergyIntolerance, POST /fhir/MedicationRequest,
// POST /fhir/ServiceRequest) are gated to the same clinical-staff roles as the
// domain's vitals-write endpoint.

import { Controller, Get, Post, Param, Query, Body, Header, UseInterceptors, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { RawResponse } from '../../common/decorators/raw-response.decorator';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { FhirService } from './fhir.service.js';
import { SUPPORTED_RESOURCES, SupportedResource, FHIR_VERSION, WRITABLE_RESOURCES } from './fhir.types.js';

@Controller('fhir')
@UseInterceptors(TenantInterceptor)
@RawResponse()
export class FhirController {
  constructor(private readonly fhirService: FhirService) {}

  private assertSupported(resourceType: string): SupportedResource {
    if ((SUPPORTED_RESOURCES as readonly string[]).includes(resourceType)) {
      return resourceType as SupportedResource;
    }
    throw new NotFoundException('Unsupported FHIR resource type: ' + resourceType);
  }

  /** CapabilityStatement describing this FHIR endpoint. */
  @Get('metadata')
  @Header('Content-Type', 'application/fhir+json')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF)
  metadata() {
    return {
      resourceType: 'CapabilityStatement',
      id: 'kartela-fhir',
      url: BASE_URL + '/metadata',
      name: 'KartelaEMRFhirServer',
      status: 'active',
      date: new Date().toISOString().slice(0, 10),
      kind: 'instance',
      fhirVersion: FHIR_VERSION,
      format: ['json'],
      rest: [
        {
          mode: 'server',
          resource: SUPPORTED_RESOURCES.map((type) => ({
            type,
            // Only the narrow create-only write slices advertise create
            // (no update/delete/versioning in this phase).
            interaction: (WRITABLE_RESOURCES as readonly string[]).includes(type)
              ? [{ code: 'read-only' }, { code: 'create' }]
              : [{ code: 'read-only' }],
          })),
        },
      ],
    };
  }

  /** Search/list a resource type for the current tenant. */
  @Get(':resourceType')
  @Header('Content-Type', 'application/fhir+json')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF)
  async search(
    @Param('resourceType') resourceType: string,
    @Query('limit') limit?: string,
  ) {
    const rt = this.assertSupported(resourceType);
    const parsedLimit = limit ? parseInt(limit, 10) : undefined;
    const data = await this.fhirService.search(rt, Number.isFinite(parsedLimit) ? parsedLimit : 50);
    return {
      resourceType: 'Bundle',
      type: 'searchset',
      total: data.length,
      entry: data.map((resource) => ({ resource })),
    };
  }

  /** Read a single resource by id (tenant-scoped). */
  @Get(':resourceType/:id')
  @Header('Content-Type', 'application/fhir+json')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF)
  async read(@Param('resourceType') resourceType: string, @Param('id') id: string) {
    const rt = this.assertSupported(resourceType);
    return this.fhirService.read(rt, id);
  }

  /**
   * Create a FHIR Observation (narrow write slice).
   *
   * Maps ONE inbound FHIR Observation onto the domain VitalSign model (field
   * mapping + validation: FhirService.createObservation) and returns the
   * created resource re-mapped through the read mapper. Gating matches the
   * domain's vitals-write endpoint (POST /patients/:id/vitals): clinical staff
   * only — stricter than the read roles above (reception/lab staff stay
   * read-only). Writes are tenant-scoped and audited (FHIR_OBSERVATION_CREATE).
   */
  @Post('Observation')
  @Header('Content-Type', 'application/fhir+json')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async createObservation(@Body() body: unknown) {
    return this.fhirService.createObservation(body);
  }

  /**
   * Create a FHIR Condition (narrow write slice).
   *
   * Maps ONE inbound FHIR Condition onto the domain Diagnosis model (field
   * mapping + validation: FhirService.createCondition; a container SOAP note
   * is created following the EmrService.createSoap convention) and returns the
   * created resource re-mapped through the read mapper. Gating matches the
   * Observation write slice. Writes are tenant-scoped and audited
   * (FHIR_CONDITION_CREATE).
   */
  @Post('Condition')
  @Header('Content-Type', 'application/fhir+json')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async createCondition(@Body() body: unknown) {
    return this.fhirService.createCondition(body);
  }

  /**
   * Create a FHIR AllergyIntolerance (narrow write slice).
   *
   * Maps ONE inbound FHIR AllergyIntolerance onto the domain Allergy model
   * (field mapping + validation: FhirService.createAllergyIntolerance) and
   * returns the created resource re-mapped through the read mapper. Gating
   * matches the Observation write slice. Writes are tenant-scoped and audited
   * (FHIR_ALLERGY_CREATE).
   */
  @Post('AllergyIntolerance')
  @Header('Content-Type', 'application/fhir+json')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async createAllergyIntolerance(@Body() body: unknown) {
    return this.fhirService.createAllergyIntolerance(body);
  }

  /**
   * Create a FHIR MedicationRequest (narrow write slice).
   *
   * Maps ONE inbound FHIR MedicationRequest onto the domain Prescription +
   * PrescriptionItem models (one DRAFT prescription with one item; field
   * mapping + validation: FhirService.createMedicationRequest) and returns the
   * created resource re-mapped through the read mapper. Gating matches the
   * Observation write slice. Writes are tenant-scoped and audited
   * (FHIR_MEDICATIONREQUEST_CREATE).
   */
  @Post('MedicationRequest')
  @Header('Content-Type', 'application/fhir+json')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async createMedicationRequest(@Body() body: unknown) {
    return this.fhirService.createMedicationRequest(body);
  }

  /**
   * Create a FHIR ServiceRequest (narrow write slice).
   *
   * Maps ONE inbound FHIR ServiceRequest onto the domain LabOrder model (field
   * mapping + validation: FhirService.createServiceRequest) and returns the
   * created resource re-mapped through the read mapper. Gating matches the
   * Observation write slice. Writes are tenant-scoped and audited
   * (FHIR_SERVICEREQUEST_CREATE).
   */
  @Post('ServiceRequest')
  @Header('Content-Type', 'application/fhir+json')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async createServiceRequest(@Body() body: unknown) {
    return this.fhirService.createServiceRequest(body);
  }
}

const BASE_URL = process.env.FHIR_BASE_URL || '/api/v1/fhir';