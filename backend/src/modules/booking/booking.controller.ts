import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { BookingService, TimeSlot } from './booking.service.js';
import { CreateBookingDto, CancelBookingDto } from './dto/create-booking.dto.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { BookingRateLimitGuard } from './booking-rate-limit.guard.js';

/**
 * Public Booking Controller — patient self-booking portal.
 * All routes are @Public() — no JWT required.
 * Rate limited: 5 writes/min, 30 reads/min per IP.
 */
@Controller('booking')
@UseGuards(BookingRateLimitGuard)
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  /** Get available time slots for a doctor on a given date */
  @Public()
  @Get('slots')
  async getAvailableSlots(
    @Query('tenant_id') tenantId: string,
    @Query('doctor_id') doctorId: string,
    @Query('date') date: string,
  ) {
    return this.bookingService.getAvailableSlots(tenantId, doctorId, date);
  }

  /** Get all doctors with availability for a given date */
  @Public()
  @Get('doctors')
  async getAvailableDoctors(
    @Query('tenant_id') tenantId: string,
    @Query('date') date?: string,
  ) {
    return this.bookingService.getAvailableDoctors(tenantId, date);
  }

  /** Create a booking (patient self-booking) */
  @Public()
  @Post()
  async createBooking(
    @Query('tenant_id') tenantId: string,
    @Body() dto: CreateBookingDto,
  ) {
    return this.bookingService.createBooking(tenantId, dto);
  }

  /** Cancel a booking */
  @Public()
  @Post(':id/cancel')
  async cancelBooking(
    @Query('tenant_id') tenantId: string,
    @Param('id') id: string,
    @Body() dto: CancelBookingDto,
  ) {
    // SEC-09: dto carries the required HMAC ownership token (cancel_token)
    // plus an optional free-text reason.
    return this.bookingService.cancelBooking(tenantId, id, dto);
  }
}
