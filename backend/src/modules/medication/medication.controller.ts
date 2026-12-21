import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseInterceptors, ParseUUIDPipe } from '@nestjs/common';
import { MedicationService } from './medication.service.js';
import { CreateMedicationDto } from './dto/create-medication.dto.js';
import { UpdateMedicationDto } from './dto/update-medication.dto.js';
import { QueryMedicationsDto } from './dto/query-medications.dto.js';
import { QueryMedicationHistoryDto } from './dto/medication-history-query.dto.js';
import { CreateMedicationAdministrationDto } from './dto/create-medication-administration.dto.js';
import { QueryMedicationAdministrationsDto } from './dto/query-medication-administrations.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { UserRole } from '@prisma/client';

/**
 * Tenant-scoped medication catalog (formulary) endpoints.
 *
 * Tenant scoping is provided by TenantInterceptor + prisma.client (PostgreSQL RLS).
 * Auditing is written explicitly by MedicationService (CREATE/UPDATE/DELETE_MEDICATION),
 * following the AllergyService pattern — the shared AuditInterceptor has no mapping
 * for /medications and the service-level entries carry precise old/new values.
 *
 * DELETE is a SOFT delete (is_active = false) restricted to CLINIC_OWNER; doctors and
 * owners may create/edit entries.
 */
@UseInterceptors(TenantInterceptor)
@Controller('medications')
export class MedicationController {
  constructor(private readonly medicationService: MedicationService) {}

  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF)
  async findAll(
    @CurrentUser('tenant_id') tenantId: string,
    @Query() query: QueryMedicationsDto,
  ): Promise<PaginatedResponse<any>> {
    return this.medicationService.findAll(tenantId, {
      search: query.search,
      includeInactive: query.include_inactive === 'true',
      page: query.page,
      limit: query.limit,
    });
  }


  /**
   * Medication dispensing / pharmacy workflow (cycle 9). Declared BEFORE the single-
   * segment @Get(':id') so 'administrations' never collides with the catalog :id route.
   * No PHARMACIST role exists in this schema (UserRole enum) — dispensing is allowed
   * for CLINIC_OWNER, DOCTOR and NURSE; add the role + mapping here when it lands.
   */
  @Get('administrations')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF)
  async listAdministrations(
    @CurrentUser('tenant_id') tenantId: string,
    @Query() query: QueryMedicationAdministrationsDto,
  ): Promise<PaginatedResponse<any>> {
    return this.medicationService.listAdministrations(tenantId, {
      patient_id: query.patient_id,
      dispensed_by: query.dispensed_by,
      page: query.page,
      limit: query.limit,
    });
  }

  /**
   * Dispensing history for one patient (cycle 9). Staff roles see any patient in their
   * tenant; a PATIENT-role user is restricted to their own record (enforced in the
   * service, same convention as the medication history timeline).
   */
  @Get('administrations/:patientId')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.PATIENT)
  async getAdministrationHistory(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('patientId', new ParseUUIDPipe()) patientId: string,
    @CurrentUser('role') role: string,
    @CurrentUser('patient_id') patientIdOfUser: string | null,
  ) {
    return this.medicationService.getAdministrationHistory(tenantId, patientId, {
      role,
      patient_id: patientIdOfUser,
    });
  }

  /**
   * Record a dispensing event (cycle 9). Audited as DISPENSE_MEDICATION by the service.
   */
  @Post('administrations')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async dispenseMedication(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateMedicationAdministrationDto,
  ) {
    return this.medicationService.dispenseMedication(tenantId, dto, userId);
  }
  @Get(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF)
  async findOne(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.medicationService.findOne(tenantId, id);
  }

  @Post()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR)
  async create(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateMedicationDto,
  ) {
    return this.medicationService.create(tenantId, dto, userId);
  }

  @Patch(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR)
  async update(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateMedicationDto,
  ) {
    return this.medicationService.update(tenantId, id, dto, userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINIC_OWNER)
  async deactivate(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.medicationService.deactivate(tenantId, id, userId);
  }

  /**
   * READ-ONLY patient medication history timeline (cycle 8). Staff roles see any
   * patient in their tenant; a PATIENT-role user is restricted to their own record
   * (enforced in the service). Two-segment route, so it never collides with :id.
   */
  @Get('history/:patientId')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.PATIENT)
  async getHistory(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('patientId', new ParseUUIDPipe()) patientId: string,
    @CurrentUser('role') role: string,
    @CurrentUser('patient_id') patientIdOfUser: string | null,
    @Query() query: QueryMedicationHistoryDto,
  ) {
    return this.medicationService.getPatientHistory(
      tenantId,
      patientId,
      { role, patient_id: patientIdOfUser },
      query.status,
    );
  }
}
