import { Controller, Get, Post, Body, Param, Query, UseInterceptors, ParseUUIDPipe } from '@nestjs/common';
import { TelemedicineService } from './telemedicine.service.js';
import { CreateTelemedicineSessionDto } from './dto/create-session.dto.js';
import { SendMessageDto } from './dto/send-message.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { RequireFeature } from '../../common/decorators/require-feature.decorator.js';
import { UserRole } from '@prisma/client';
import { PaginationDto } from '../../common/dto/pagination.dto.js';

@RequireFeature('telemedicine')
@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('telemedicine')
export class TelemedicineController {
  constructor(private readonly telemedicineService: TelemedicineService) {}

  @Post()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async createSession(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: CreateTelemedicineSessionDto,
  ) {
    return this.telemedicineService.createSession(tenantId, dto);
  }

  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async getActiveSessions(
    @CurrentUser('tenant_id') tenantId: string,
    @Query() pagination?: PaginationDto,
  ) {
    return this.telemedicineService.getActiveSessions(tenantId, pagination?.page, pagination?.limit);
  }

  @Get('appointment/:appointmentId')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async getSessionByAppointment(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('appointmentId', new ParseUUIDPipe()) appointmentId: string,
  ) {
    return this.telemedicineService.findSessionByAppointment(tenantId, appointmentId);
  }

  @Get('patient/:patientId')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async getPatientSessions(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('patientId', new ParseUUIDPipe()) patientId: string,
    @Query() pagination?: PaginationDto,
  ) {
    return this.telemedicineService.getPatientSessions(tenantId, patientId, pagination?.page, pagination?.limit);
  }

  @Get(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async getSession(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.telemedicineService.findSession(tenantId, id);
  }

  @Post(':id/end')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async endSession(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.telemedicineService.endSession(tenantId, id);
  }

  @Post(':id/messages')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.PATIENT)
  async sendMessage(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser() actor: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.telemedicineService.sendMessage(tenantId, id, userId, dto, actor);
  }

  @Get(':id/messages')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.PATIENT)
  async getMessages(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() actor: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const p = Number.parseInt(page ?? '1', 10);
    const l = Number.parseInt(limit ?? '100', 10);
    return this.telemedicineService.getMessages(
      tenantId,
      id,
      Number.isFinite(p) && p > 0 ? p : 1,
      Number.isFinite(l) && l > 0 && l <= 200 ? l : 100,
      actor,
    );
  }
}
