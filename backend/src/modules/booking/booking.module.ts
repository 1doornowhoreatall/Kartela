import { Module } from '@nestjs/common';
import { BookingController } from './booking.controller.js';
import { BookingService } from './booking.service.js';
import { BookingRateLimitGuard } from './booking-rate-limit.guard.js';
import { Reflector } from '@nestjs/core';

@Module({
  controllers: [BookingController],
  providers: [BookingService, BookingRateLimitGuard, Reflector],
  exports: [BookingService],
})
export class BookingModule {}
