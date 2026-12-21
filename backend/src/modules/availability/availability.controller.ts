import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, Query, UseGuards, UseInterceptors, ParseUUIDPipe, HttpCode, HttpStatus,
} from '@nestjs/common';
import { AvailabilityService } from './availability.service.js';
import { SetAvailabilityDto } from './dto/set-availability.dto.js';
import { CreateTimeOffDto } from './dto/create-time-off.dto.js';
import { UpdateTimeOffDto } from './dto/update-time-off.dto.js';
import { GetAvailableSlotsDto } from './dto/get-slots.dto.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { RequireFeature } from '../../common/decorators/require-feature.decorator.js';

@Controller('availability')
@RequireFeature('appointments')
@UseInterceptors(TenantInterceptor, AuditInterceptor)
@UseGuards()
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  // ─── Available Slots ────────────────────────────────────────────────────────

  /**
   * GET /availability/slots?doctor_id=&date=&duration_minutes=
   * Returns list of free ISO datetime slots for a doctor's given day.
   */
  @Get('slots')
  @Permissions('availability.read')
  async getAvailableSlots(
    @CurrentUser('tenant_id') tenantId: string,
    @Query() query: GetAvailableSlotsDto,
  ) {
    const slots = await this.availability.getAvailableSlots(
      tenantId,
      query.doctor_id,
      query.date,
      query.duration_minutes,
    );
    return { data: slots };
  }

  // ─── Weekly Schedule ────────────────────────────────────────────────────────

  /**
   * POST /availability/schedule
   * Set full weekly schedule for a doctor. Pass all 7 days to replace current.
   */
  @Post('schedule')
  @Permissions('availability.write')
  async setWeeklySchedule(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Body() dto: SetAvailabilityDto,
  ) {
    const data = await this.availability.setWeeklySchedule(tenantId, dto, user);
    return { data };
  }

  /**
   * GET /availability/schedule/:doctorId
   * Get weekly schedule for a specific doctor.
   */
  @Get('schedule/:doctorId')
  @Permissions('availability.read')
  async getWeeklySchedule(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('doctorId', ParseUUIDPipe) doctorId: string,
  ) {
    const schedule = await this.availability.getWeeklySchedule(tenantId, doctorId);
    return { data: schedule };
  }

  /**
   * GET /availability/schedules
   * Get weekly schedules for all doctors in the tenant (for calendar display).
   */
  @Get('schedules')
  @Permissions('availability.read')
  async getAllSchedules(@CurrentUser('tenant_id') tenantId: string) {
    const schedules = await this.availability.getAllWeeklySchedules(tenantId);
    return { data: schedules };
  }

  // ─── Time-Off ──────────────────────────────────────────────────────────────

  /**
   * POST /availability/time-off
   * Create a new time-off block (vacation, sick leave, conference, etc.).
   */
  @Post('time-off')
  @Permissions('availability.write')
  async createTimeOff(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser() user: any,
    @Body() dto: CreateTimeOffDto,
  ) {
    const timeOff = await this.availability.createTimeOff(tenantId, dto, userId, user);
    return { data: timeOff };
  }

  /**
   * GET /availability/time-off?doctor_id=
   * List time-off blocks. Optional filter by doctor_id.
   */
  @Get('time-off')
  @Permissions('availability.read')
  async getTimeOffs(
    @CurrentUser('tenant_id') tenantId: string,
    @Query('doctor_id') doctorId?: string,
  ) {
    const timeOffs = await this.availability.getTimeOffs(tenantId, doctorId);
    return { data: timeOffs };
  }

  /**
   * PATCH /availability/time-off/:id
   * Update a time-off block.
   */
  @Patch('time-off/:id')
  @Permissions('availability.write')
  async updateTimeOff(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTimeOffDto,
  ) {
    const updated = await this.availability.updateTimeOff(tenantId, id, dto, user);
    return { data: updated };
  }

  /**
   * DELETE /availability/time-off/:id
   * Delete a time-off block.
   */
  @Delete('time-off/:id')
  @Permissions('availability.write')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteTimeOff(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.availability.deleteTimeOff(tenantId, id, user);
  }
}
