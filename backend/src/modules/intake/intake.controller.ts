import { Controller, Get, Post, Param, Body, Query, UseInterceptors, UseGuards } from '@nestjs/common';
import { IntakeService } from './intake.service.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';
import { GenericRateLimitGuard } from '../../common/guards/generic-rate-limit.guard.js';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@UseGuards(GenericRateLimitGuard)
@Controller('intake')
export class IntakeController {
  constructor(private readonly intakeService: IntakeService) {}

  @Post()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async create(
    @CurrentUser("tenant_id") tenantId: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: any,
  ) {
    return this.intakeService.create(tenantId, body as any, user?.id);
  }

  @Post(':id/submit')
  async submit(
    @CurrentUser("tenant_id") tenantId: string,
    @Param('id') id: string,
    @Body() body: { form_data: Record<string, unknown> },
  ) {
    return this.intakeService.submit(tenantId, id, body.form_data);
  }

  @Post(':id/review')
  @Roles(UserRole.DOCTOR, UserRole.CLINIC_OWNER)
  async review(
    @CurrentUser("tenant_id") tenantId: string,
    @Param('id') id: string,
    @CurrentUser() user: any,
  ) {
    return this.intakeService.review(tenantId, id, user?.id);
  }

  @Get('patient/:patientId')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.SUPER_ADMIN)
  async findByPatient(
    @CurrentUser("tenant_id") tenantId: string,
    @Param('patientId') patientId: string,
  ) {
    return this.intakeService.findByPatient(tenantId, patientId);
  }

  @Get('appointment/:appointmentId')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.SUPER_ADMIN)
  async findByAppointment(
    @CurrentUser("tenant_id") tenantId: string,
    @Param('appointmentId') appointmentId: string,
  ) {
    return this.intakeService.findByAppointment(tenantId, appointmentId);
  }

  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.SUPER_ADMIN)
  async findAll(
    @CurrentUser("tenant_id") tenantId: string,
    @Query('status') status?: string,
  ) {
    return this.intakeService.findAll(tenantId, status);
  }
}
