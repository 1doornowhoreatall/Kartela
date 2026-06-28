import { Injectable, Logger } from '@nestjs/common';
import { AppointmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationService } from '../notification/notification.service.js';
import { SmsService } from '../sms/sms.service.js';

export interface ReminderResult {
  window: string;
  reminders_sent: number;
  sms_sent: number;
  errors: number;
  appointments_processed: number;
}

/**
 * Appointment Reminder Service
 *
 * Scans for upcoming appointments within configurable time windows
 * and sends notifications (in-app + SMS) to patients.
 *
 * Designed to be triggered by a cron job (see scripts/appointment-reminders.sh)
 * or by a scheduled task. No 3rd-party API keys required for in-app notifications —
 * SMS will gracefully fall back to stub mode if Twilio is not configured.
 */
@Injectable()
export class AppointmentReminderService {
  private readonly logger = new Logger(AppointmentReminderService.name);

  /** Default reminder windows in hours before appointment */
  private readonly REMINDER_WINDOWS_HOURS = [24, 1];

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
    private readonly sms: SmsService,
  ) {}

  /**
   * Process appointment reminders for all tenants.
   * Scans for appointments within each configured reminder window
   * that haven't been notified yet.
   */
  async processReminders(): Promise<ReminderResult[]> {
    const results: ReminderResult[] = [];

    for (const windowHours of this.REMINDER_WINDOWS_HOURS) {
      const result = await this.processWindow(windowHours);
      results.push(result);
    }

    const totalSent = results.reduce((sum, r) => sum + r.reminders_sent, 0);
    this.logger.log(`Reminder sweep complete: ${totalSent} reminders sent across ${results.length} windows`);

    return results;
  }

  /**
   * Process a single reminder window.
   * Finds appointments scheduled exactly `windowHours` from now (±30 min tolerance)
   * that haven't had this reminder sent yet.
   */
  private async processWindow(windowHours: number): Promise<ReminderResult> {
    const now = new Date();
    const windowStart = new Date(now.getTime() + (windowHours - 0.5) * 60 * 60 * 1000);
    const windowEnd = new Date(now.getTime() + (windowHours + 0.5) * 60 * 60 * 1000);

    // Use email_sent field for 24h reminder, sms_sent for 1h reminder
    const notifiedField = windowHours >= 24 ? 'email_sent' : 'sms_sent';

    // Cross-tenant query: find all upcoming appointments in this window
    const appointments = await this.prisma.runWithoutRls((tx) =>
      tx.appointment.findMany({
        where: {
          status: AppointmentStatus.BOOKED,
          scheduled_at: { gte: windowStart, lte: windowEnd },
          [notifiedField]: false,
        },
        include: {
          patient: {
            select: { id: true, full_name: true, phone: true, email: true },
          },
          doctor: {
            select: { id: true, first_name: true, last_name: true, email: true },
          },
          tenant: {
            select: { id: true, name: true },
          },
        },
        take: 200, // Safety limit per sweep
      }),
    );

    this.logger.log(
      `Window ${windowHours}h: ${appointments.length} appointments found ` +
      `(${windowStart.toISOString()} → ${windowEnd.toISOString()})`,
    );

    let remindersSent = 0;
    let smsSent = 0;
    let errors = 0;

    for (const apt of appointments) {
      try {
        // 1. In-app notification to patient (via linked user account)
        const linkedUser = await this.prisma.runWithoutRls((tx) =>
          tx.user.findFirst({
            where: { patient_id: apt.patient_id, is_active: true },
            select: { id: true },
          }),
        );

        if (linkedUser) {
          const hoursLabel = windowHours >= 24 ? 'nesër' : 'brenda 1 ore';
          await this.notifications.create(apt.tenant_id, {
            user_id: linkedUser.id,
            type: 'APPOINTMENT_REMINDER',
            title: 'Kujtesë për takim',
            message: `Ju keni takim ${hoursLabel} me Dr. ${apt.doctor.first_name} ${apt.doctor.last_name} në ${apt.tenant.name}.`,
            metadata: {
              appointment_id: apt.id,
              scheduled_at: apt.scheduled_at.toISOString(),
              window_hours: windowHours,
            },
          });
        }

        // 2. SMS reminder (gracefully degrades to stub if no Twilio configured)
        if (apt.patient.phone) {
          const hoursLabel = windowHours >= 24 ? 'nesër' : 'sot brenda 1 ore';
          const dateTime = apt.scheduled_at.toLocaleString('sq-AL', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
          await this.sms.sendSms(apt.tenant_id, {
            phone: apt.patient.phone,
            message: `Kartela.al: Takim ${hoursLabel} me Dr. ${apt.doctor.last_name} në ${apt.tenant.name} — ${dateTime}.`,
          });
          smsSent++;
        }

        // 3. Mark as notified for this window
        await this.prisma.runWithoutRls((tx) =>
          tx.appointment.update({
            where: { id: apt.id },
            data: {
              ...(windowHours >= 24 ? { email_sent: true } : { sms_sent: true }),
            },
          }),
        );

        remindersSent++;
      } catch (err) {
        this.logger.error(
          `Failed to send reminder for appointment ${apt.id}: ${err instanceof Error ? err.message : 'unknown'}`,
        );
        errors++;
      }
    }

    return {
      window: `${windowHours}h`,
      reminders_sent: remindersSent,
      sms_sent: smsSent,
      errors,
      appointments_processed: appointments.length,
    };
  }
}
