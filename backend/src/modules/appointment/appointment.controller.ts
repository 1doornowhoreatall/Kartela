import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseInterceptors, ParseUUIDPipe, HttpCode, HttpStatus } from '@nestjs/common';
import { AppointmentService } from './appointment.service.js';
import { AppointmentStatus } from '@prisma/client';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';
import { UpdateAppointmentDto } from './dto/update-appointment.dto.js';
import { RescheduleAppointmentDto } from './dto/reschedule-appointment.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { paginationFromQuery } from '../../common/utils/query-params.js';
import { UserRole } from '@prisma/client';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('appointments')
export class AppointmentController {
  constructor(private readonly appointmentService: AppointmentService) {}

  @Post()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async create(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateAppointmentDto,
  ) {
    return this.appointmentService.create(tenantId, dto, userId);
  }

  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async findAll(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('doctorId') doctorId?: string,
    @Query('from') from?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<PaginatedResponse<any>> {
    return this.appointmentService.findAll(
      tenantId,
      from ?? startDate,
      endDate,
      doctorId,
      paginationFromQuery(page, limit),
      user,
    );
  }

  @Get(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async findOne(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.appointmentService.findOne(tenantId, id, user);
  }

  @Patch(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async update(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAppointmentDto,
  ) {
    return this.appointmentService.update(tenantId, id, dto, userId);
  }

  
  /** Change appointment status (state machine with validation) */
  @Post(':id/status')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  @HttpCode(HttpStatus.OK)
  async changeStatus(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { status: AppointmentStatus; notes?: string },
  ) {
    return this.appointmentService.changeStatus(tenantId, id, body.status, userId, body.notes, user.role);
  }

  /** Get full status history for an appointment */
  @Get(':id/history')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async getStatusHistory(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.appointmentService.getStatusHistory(tenantId, id, user);
  }

  /** Get appointment status statistics (for dashboard) */
  @Get('stats/overview')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async getStatusStats(
    @CurrentUser('tenant_id') tenantId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.appointmentService.getStatusStats(tenantId, from, to);
  }

@Post(':id/reschedule')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async reschedule(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RescheduleAppointmentDto,
  ) {
    return this.appointmentService.reschedule(tenantId, id, dto, userId);
  }

  @Delete(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.RECEPTIONIST)
  async remove(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.appointmentService.remove(tenantId, id);
  }
}
