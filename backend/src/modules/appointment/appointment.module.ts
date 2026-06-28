import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AppointmentService } from './appointment.service.js';
import { AppointmentReminderService } from './appointment-reminder.service.js';
import { AppointmentController } from './appointment.controller.js';
import { AvailabilityModule } from '../availability/availability.module.js';
import { NotificationModule } from '../notification/notification.module.js';
import { EmailModule } from '../email/email.module.js';
import { SmsModule } from '../sms/sms.module.js';

@Module({
  imports: [PrismaModule, AvailabilityModule, NotificationModule, EmailModule, SmsModule],
  controllers: [AppointmentController],
  providers: [AppointmentService, AppointmentReminderService],
  exports: [AppointmentService, AppointmentReminderService],
})
export class AppointmentModule {}
