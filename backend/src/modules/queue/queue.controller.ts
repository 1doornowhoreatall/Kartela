import { Controller, Get, Post, Patch, Body, Param, Query, UseInterceptors } from '@nestjs/common';
import { QueueService, QueueItem, QueueStats } from './queue.service.js';
import { UpdateQueueStatusDto } from './dto/update-queue.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

/**
 * Waiting Room Queue Controller.
 * Manages patient flow: check-in → in-consultation → completed.
 */
@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('queue')
export class QueueController {
  constructor(private readonly queueService: QueueService) {}

  /** Get current waiting room queue for today */
  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async getQueue(
    @CurrentUser('tenant_id') tenantId: string,
    @Query('date') date?: string,
    @Query('doctor_id') doctorId?: string,
  ) {
    return this.queueService.getQueue(tenantId, date, doctorId);
  }

  /** Get queue stats (waiting count, avg wait, etc.) */
  @Get('stats')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async getQueueStats(
    @CurrentUser('tenant_id') tenantId: string,
    @Query('date') date?: string,
  ) {
    return this.queueService.getQueueStats(tenantId, date);
  }

  /** Check in a patient (BOOKED → CHECKED_IN) */
  @Post(':id/checkin')
  @Roles(UserRole.CLINIC_OWNER, UserRole.RECEPTIONIST, UserRole.NURSE)
  async checkIn(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id') id: string,
  ) {
    return this.queueService.updateStatus(tenantId, id, 'CHECKED_IN');
  }

  /** Start consultation (CHECKED_IN → IN_CONSULTATION) */
  @Post(':id/start')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async startConsultation(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id') id: string,
  ) {
    return this.queueService.updateStatus(tenantId, id, 'IN_CONSULTATION');
  }

  /** Complete appointment (IN_CONSULTATION → COMPLETED) */
  @Post(':id/complete')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async completeAppointment(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id') id: string,
  ) {
    return this.queueService.updateStatus(tenantId, id, 'COMPLETED');
  }

  /** Get waiting room analytics: avg wait time by hour, queue length heatmap */
  @Get('analytics')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async getQueueAnalytics(
    @CurrentUser('tenant_id') tenantId: string,
    @Query('date') date?: string,
  ) {
    return this.queueService.getQueueAnalytics(tenantId, date);
  }

  /** Mark as no-show (BOOKED → NO_SHOW) */
  @Post(':id/noshow')
  @Roles(UserRole.CLINIC_OWNER, UserRole.RECEPTIONIST, UserRole.NURSE)
  async markNoShow(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id') id: string,
  ) {
    return this.queueService.updateStatus(tenantId, id, 'NO_SHOW');
  }

  /** Update appointment status (generic) */
  @Patch(':id/status')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async updateStatus(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id') id: string,
    @Body() dto: UpdateQueueStatusDto,
  ) {
    return this.queueService.updateStatus(tenantId, id, dto.status, dto.notes);
  }
}
