// Kartela.al FHIR R4 — read-only REST controller (Phase 0 cycle 6).
//
// Emits RAW FHIR (application/fhir+json), bypassing the app's response envelope
// via @RawResponse(). Tenant-scoped + authenticated like every module; restricted
// to clinical staff roles (FHIR search is tenant-wide, so PATIENT is excluded).

import { Controller, Get, Param, Query, Header, UseInterceptors, NotFoundException } from '@nestjs/common';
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
            interaction: [{ code: 'read-only' }],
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
}

const BASE_URL = process.env.FHIR_BASE_URL || '/api/v1/fhir';
