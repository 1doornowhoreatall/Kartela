// Kartela.al FHIR R4 — REST controller (Phase 0 cycle 6; Observation write slice).
//
// Emits RAW FHIR (application/fhir+json), bypassing the app's response envelope
// via @RawResponse(). Tenant-scoped + authenticated like every module; restricted
// to clinical staff roles (FHIR search is tenant-wide, so PATIENT is excluded).
// Reads are unchanged; the single write (POST /fhir/Observation) is gated to the
// same roles as the domain's vitals-write endpoint (see createObservation).

import { Controller, Get, Post, Param, Query, Body, Header, UseInterceptors, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { RawResponse } from '../../common/decorators/raw-response.decorator';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { FhirService } from './fhir.service.js';
import { SUPPORTED_RESOURCES, SupportedResource, FHIR_VERSION } from './fhir.types.js';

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
            // Observation is the only writable resource (narrow write slice).
            interaction: type === 'Observation'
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
}

const BASE_URL = process.env.FHIR_BASE_URL || '/api/v1/fhir';
