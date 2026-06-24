import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationType, NotificationChannel } from '@prisma/client';

@Injectable()
export class NotificationSchedulerService {
  private readonly logger = new Logger(NotificationSchedulerService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Sends appointment reminder notifications to users 24 hours before their appointment.
   * ONLY sends via channels the user has enabled in their notification preferences.
   * Runs every hour at minute 0.
   */
  @Cron('0 * * * *')
  async sendAppointmentReminders() {
    this.logger.log('Running appointment reminder job...');

    const now = new Date();
    const reminderWindowStart = new Date(now.getTime() + 23 * 60 * 60 * 1000);
    const reminderWindowEnd = new Date(now.getTime() + 25 * 60 * 60 * 1000);

    try {
      const appointments = await this.prisma.client.appointment.findMany({
        where: {
          scheduled_at: { gte: reminderWindowStart, lte: reminderWindowEnd },
          status: 'BOOKED',
        },
        include: {
          patient: { select: { full_name: true, phone: true, email: true } },
          doctor: { select: { id: true, first_name: true, last_name: true, phone: true, email: true } },
          tenant: { select: { id: true, name: true } },
        },
      });

      this.logger.log(`Found ${appointments.length} appointments for reminder`);

      for (const appt of appointments) {
        await this.sendNotificationForUser(appt.tenant.id, appt.doctor.id, {
          type: NotificationType.APPOINTMENT_REMINDER,
          title: 'Kujtesë Takimi',
          titleEn: 'Appointment Reminder',
          message: `Pacienti ${appt.patient.full_name} ka takim nesër. Ora: ${new Date(appt.scheduled_at).toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' })}. Arsyeja: ${appt.reason || 'Nuk është specifikuar'}.`,
          messageEn: `Patient ${appt.patient.full_name} has an appointment tomorrow at ${new Date(appt.scheduled_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}. Reason: ${appt.reason || 'Not specified'}.`,
          metadata: { appointment_id: appt.id, patient_id: appt.patient_id },
          patientPhone: appt.patient.phone,
          patientEmail: appt.patient.email,
        });
      }
    } catch (error) {
      this.logger.error('Failed to send appointment reminders', error);
    }
  }

  /** Daily summary at 8 AM */
  @Cron('0 8 * * *')
  async sendDailySummary() {
    this.logger.log('Running daily summary job...');

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    const tomorrowEnd = new Date(tomorrow.getTime() + 24 * 60 * 60 * 1000);

    try {
      const appointments = await this.prisma.client.appointment.findMany({
        where: { scheduled_at: { gte: tomorrow, lt: tomorrowEnd }, status: 'BOOKED' },
        include: {
          patient: { select: { full_name: true } },
          doctor: { select: { id: true, first_name: true, last_name: true } },
          tenant: { select: { id: true, name: true } },
        },
      });

      const byDoctor = new Map<string, typeof appointments>();
      for (const appt of appointments) {
        const list = byDoctor.get(appt.doctor.id) ?? [];
        list.push(appt);
        byDoctor.set(appt.doctor.id, list);
      }

      for (const [doctorId, doctorAppts] of byDoctor) {
        const tenantId = doctorAppts[0].tenant.id;
        const count = doctorAppts.length;
        await this.sendNotificationForUser(tenantId, doctorId, {
          type: NotificationType.APPOINTMENT_REMINDER,
          title: 'Përmbledhje Ditore',
          titleEn: 'Daily Summary',
          message: `Keni ${count} takime të planifikuara nesër (${doctorAppts[0].tenant.name}).`,
          messageEn: `You have ${count} appointments scheduled for tomorrow (${doctorAppts[0].tenant.name}).`,
          metadata: { appointment_count: count, date: tomorrow.toISOString().split('T')[0] },
        });
      }
    } catch (error) {
      this.logger.error('Failed to send daily summary', error);
    }
  }

  /** Cleanup old read notifications (>30 days) */
  @Cron('0 2 * * *')
  async cleanupOldNotifications() {
    this.logger.log('Running notification cleanup job...');
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    try {
      const result = await this.prisma.client.notification.deleteMany({
        where: { is_read: true, created_at: { lt: cutoff } },
      });
      this.logger.log(`Cleaned up ${result.count} old read notifications`);
    } catch (error) {
      this.logger.error('Failed to cleanup old notifications', error);
    }
  }

  /**
   * Core method: checks user notification preferences before sending.
   * Uses flat boolean fields from NotificationPreference model.
   */
  private async sendNotificationForUser(
    tenantId: string,
    userId: string,
    data: {
      type: NotificationType;
      title: string;
      titleEn: string;
      message: string;
      messageEn: string;
      metadata?: Record<string, unknown>;
      patientPhone?: string | null;
      patientEmail?: string | null;
    },
  ) {
    try {
      // 1. Fetch user preferences (flat schema)
      const prefs = await this.prisma.client.notificationPreference.findUnique({
        where: { user_id: userId },
      });

      // 2. Determine if this notification type is enabled
      const typeEnabled = prefs?.appointment_reminder ?? true;
      if (!typeEnabled) {
        this.logger.debug(`User ${userId} has ${data.type} disabled, skipping`);
        return;
      }

      // 3. Determine which channels to use
      const channel = prefs?.channel ?? NotificationChannel.IN_APP;
      const enabled = prefs?.enabled ?? true;
      if (!enabled) {
        this.logger.debug(`User ${userId} has all notifications disabled, skipping`);
        return;
      }

      // 4. Send via the user's preferred channel
      switch (channel) {
        case NotificationChannel.EMAIL:
          if (data.patientEmail) {
            await this.sendEmailNotification(tenantId, userId, data);
          }
          break;
        case NotificationChannel.SMS:
          if (data.patientPhone) {
            await this.sendSmsNotification(tenantId, data.patientPhone!, data.message);
          }
          break;
        default:
          await this.createInAppNotification(tenantId, userId, data);
          break;
      }
    } catch (error) {
      this.logger.error(`Failed to send notification for user ${userId}`, error);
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
      metadata?: Record<string, unknown>;
    },
  ) {
    await this.prisma.client.notification.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        type: data.type,
        channel: NotificationChannel.IN_APP,
        title: data.title,
        message: data.message,
        metadata: (data.metadata ?? undefined) as any,
      },
    });
  }

  private async sendEmailNotification(
    tenantId: string,
    userId: string,
    data: {
      message: string;
      messageEn: string;
      metadata?: Record<string, unknown>;
    },
  ) {
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    if (!user?.email) return;

    await this.prisma.client.notification.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        type: NotificationType.APPOINTMENT_REMINDER,
        channel: NotificationChannel.EMAIL,
        title: 'Njoftim nga Kartela.al',
        message: data.message,
        metadata: (data.metadata ?? undefined) as any,
      },
    });
    this.logger.log(`Email notification queued for ${user.email}`);
  }

  private async sendSmsNotification(tenantId: string, phone: string, message: string) {
    await this.prisma.client.notification.create({
      data: {
        tenant_id: tenantId,
        user_id: null,
        type: NotificationType.APPOINTMENT_REMINDER,
        channel: NotificationChannel.SMS,
        title: 'Kujtesë SMS',
        message,
        metadata: { phone } as any,
      },
    });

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
