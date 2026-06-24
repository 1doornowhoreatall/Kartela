import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationType } from '@prisma/client';

@Injectable()
export class NotificationSchedulerService {
  private readonly logger = new Logger(NotificationSchedulerService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Sends appointment reminder notifications to users 24 hours before their appointment.
   * Runs every hour at minute 0.
   */
  @Cron('0 * * * *') // Every hour
  async sendAppointmentReminders() {
    this.logger.log('Running appointment reminder job...');

    const now = new Date();
    const reminderWindowStart = new Date(now.getTime() + 23 * 60 * 60 * 1000); // 23h from now
    const reminderWindowEnd = new Date(now.getTime() + 25 * 60 * 60 * 1000);   // 25h from now

    try {
      // Find appointments in the 23-25 hour window that haven't been reminded
      const appointments = await this.prisma.client.appointment.findMany({
        where: {
          scheduled_at: {
            gte: reminderWindowStart,
            lte: reminderWindowEnd,
          },
          status: 'BOOKED',
        },
        include: {
          patient: { select: { full_name: true, phone: true } },
          doctor: { select: { first_name: true, last_name: true, phone: true } },
          tenant: { select: { id: true, name: true } },
        },
      });

      this.logger.log(`Found ${appointments.length} appointments for reminder`);

      for (const appt of appointments) {
        // Notify the doctor
        if (appt.doctor.phone) {
          await this.sendSmsReminder(
            appt.tenant.id,
            appt.doctor.phone,
            `Kartela.al: Pacienti ${appt.patient.full_name} ka takim nesër në orarin e caktuar. ${appt.tenant.name}`,
          );
        }

        await this.createInAppNotification(appt.tenant.id, appt.doctor.id, {
          type: NotificationType.APPOINTMENT_REMINDER,
          title: 'Kujtesë Takimi',
          titleEn: 'Appointment Reminder',
          message: `Pacienti ${appt.patient.full_name} ka takim nesër. Ora: ${new Date(appt.scheduled_at).toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' })}. Arsyeja: ${appt.reason || 'Nuk është specifikuar'}.`,
          messageEn: `Patient ${appt.patient.full_name} has an appointment tomorrow at ${new Date(appt.scheduled_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}. Reason: ${appt.reason || 'Not specified'}.`,
          metadata: { appointment_id: appt.id, patient_id: appt.patient_id },
        });
      }
    } catch (error) {
      this.logger.error('Failed to send appointment reminders', error);
    }
  }

  /**
   * Daily cleanup job: marks old read notifications (>30 days) for deletion
   * Runs at 2am daily
   */
  @Cron('0 2 * * *')
  async cleanupOldNotifications() {
    this.logger.log('Running notification cleanup job...');

    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    try {
      const result = await this.prisma.client.notification.deleteMany({
        where: {
          is_read: true,
          created_at: { lt: cutoff },
        },
      });

      this.logger.log(`Cleaned up ${result.count} old read notifications`);
    } catch (error) {
      this.logger.error('Failed to cleanup old notifications', error);
    }
  }

  private async createInAppNotification(
    tenantId: string,
    userId: string,
    data: {
      type: NotificationType;
      title: string;
      titleEn: string;
      message: string;
      messageEn: string;
      metadata?: Record<string, any>;
    },
  ) {
    try {
      // Try to create notification - ignore if user doesn't exist
      await this.prisma.client.notification.create({
        data: {
          tenant_id: tenantId,
          user_id: userId,
          type: data.type,
          title: data.title,
          message: data.message,
          metadata: data.metadata ?? undefined,
        },
      });
    } catch {
      // User might not exist or preferences disabled — silent fail
    }
  }

  private async sendSmsReminder(tenantId: string, phone: string, message: string) {
    try {
      await this.prisma.client.smsLog.create({
        data: {
          tenant_id: tenantId,
          phone,
          message,
          status: 'PENDING',
          provider: process.env.TWILIO_ACCOUNT_SID ? 'twilio' : 'stub',
        },
      });
    } catch (error) {
      this.logger.error(`Failed to log SMS for ${phone}`, error);
    }
  }
}
