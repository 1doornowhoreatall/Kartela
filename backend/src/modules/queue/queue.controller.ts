import { Controller, Get, Post, Patch, Body, Param, Query, UseInterceptors } from '@nestjs/common';
import { QueueService, QueueItem, QueueStats } from './queue.service.js';
import { UpdateQueueStatusDto } from './dto/update-queue.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { UserRole } from '@prisma/client';
import { RequireFeature } from '../../common/decorators/require-feature.decorator.js';

/**
 * Waiting Room Queue Controller.
 * Manages patient flow: check-in → in-consultation → completed.
 */
@RequireFeature('appointments')
@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('queue')
export class QueueController {
  constructor(private readonly queueService: QueueService) {}

  /** Get current waiting room queue for today */
  @Get()
  @Permissions('queue.read')
  async getQueue(
    @CurrentUser('tenant_id') tenantId: string,
    @Query('date') date?: string,
    @Query('doctor_id') doctorId?: string,
  ) {
    return this.queueService.getQueue(tenantId, date, doctorId);
  }

  /** Get queue stats (waiting count, avg wait, etc.) */
  @Get('stats')
  @Permissions('queue.read')
  async getQueueStats(
    @CurrentUser('tenant_id') tenantId: string,
    @Query('date') date?: string,
  ) {
    return this.queueService.getQueueStats(tenantId, date);
  }

  /** Check in a patient (BOOKED → CHECKED_IN) */
  @Post(':id/checkin')
  @Permissions('queue.frontdesk')
  async checkIn(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id') id: string,
  ) {
    return this.queueService.updateStatus(tenantId, id, 'CHECKED_IN');
  }

  /** Start consultation (CHECKED_IN → IN_CONSULTATION) */
  @Post(':id/start')
  @Permissions('queue.consult')
  async startConsultation(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id') id: string,
  ) {
    return this.queueService.updateStatus(tenantId, id, 'IN_CONSULTATION');
  }

  /** Complete appointment (IN_CONSULTATION → COMPLETED) */
  @Post(':id/complete')
  @Permissions('queue.consult')
  async completeAppointment(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id') id: string,
  ) {
    return this.queueService.updateStatus(tenantId, id, 'COMPLETED');
  }

  /** Get waiting room analytics: avg wait time by hour, queue length heatmap */
  @Get('analytics')
  @Permissions('queue.read')
  async getQueueAnalytics(
    @CurrentUser('tenant_id') tenantId: string,
    @Query('date') date?: string,
  ) {
    return this.queueService.getQueueAnalytics(tenantId, date);
  }

  /** Mark as no-show (BOOKED → NO_SHOW) */
  @Post(':id/noshow')
  @Permissions('queue.frontdesk')
  async markNoShow(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id') id: string,
  ) {
    return this.queueService.updateStatus(tenantId, id, 'NO_SHOW');
  }

  /** Update appointment status (generic) */
  @Patch(':id/status')
  @Permissions('queue.frontdesk')
  async updateStatus(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id') id: string,
    @Body() dto: UpdateQueueStatusDto,
  ) {
    return this.queueService.updateStatus(tenantId, id, dto.status, dto.notes);
  }
}
