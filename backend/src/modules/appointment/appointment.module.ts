import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AppointmentService } from './appointment.service.js';
import { AppointmentController } from './appointment.controller.js';
import { AvailabilityModule } from '../availability/availability.module.js';
import { NotificationModule } from '../notification/notification.module.js';
import { EmailModule } from '../email/email.module.js';

@Module({
  imports: [PrismaModule, AvailabilityModule, NotificationModule, EmailModule],
  controllers: [AppointmentController],
  providers: [AppointmentService],
  exports: [AppointmentService],
})
export class AppointmentModule {}
