import { Injectable, Logger, NotFoundException, BadRequestException, HttpException, HttpStatus } from '@nestjs/common';
import { AppointmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationService } from '../notification/notification.service.js';
import { SmsService } from '../sms/sms.service.js';
import { SendRecallReminderDto } from './dto/send-recall-reminder.dto.js';

export interface RecallPatient {
  patient_id: string;
  patient_name: string;
  patient_phone: string | null;
  patient_email: string | null;
  last_appointment_id: string;
  last_appointment_date: Date;
  days_since_last: number;
  doctor_id: string;
  doctor_name: string;
  recall_threshold: number;
}

export interface RecallSendResult {
  patient_id: string;
  patient_name: string;
  channel: string;
  status: 'SENT' | 'FAILED' | 'SUPPRESSED';
  error?: string;
}

@Injectable()
export class RecallService {
  private readonly logger = new Logger(RecallService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
    private readonly sms: SmsService,
  ) {}

  /**
   * Find all patients across all tenants who are due for recall.
   * A patient is due if their last COMPLETED appointment was more than
   * `recall_days` (tenant config) ago.
   */
  async findDueForRecall(tenantId: string): Promise<RecallPatient[]> {
    try {
      // Get tenant's recall_days config
      const tenant = await this.prisma.runWithoutRls((tx) =>
        tx.tenant.findUnique({
          where: { id: tenantId },
          select: { recall_days: true, name: true },
        }),
      );

      if (!tenant) {
        throw new NotFoundException('Tenant not found');
      }

      const recallDays = tenant.recall_days ?? 90;
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - recallDays);

      // Find patients whose last completed appointment is older than cutoff
      // Group by patient_id, get the max scheduled_at for completed appointments
      const patients = await this.prisma.runWithoutRls((tx) =>
        tx.$queryRaw<any[]>`
          SELECT
            p.id AS patient_id,
            p.full_name AS patient_name,
            p.phone AS patient_phone,
            p.email AS patient_email,
            la.id AS last_appointment_id,
            la.scheduled_at AS last_appointment_date,
            la.doctor_id AS doctor_id,
            EXTRACT(DAY FROM NOW() - la.scheduled_at)::int AS days_since_last,
            ${recallDays}::int AS recall_threshold,
            u.first_name || ' ' || u.last_name AS doctor_name
          FROM patients p
          CROSS JOIN LATERAL (
            SELECT a.id, a.scheduled_at, a.doctor_id
            FROM appointments a
            WHERE a.patient_id = p.id
              AND a.tenant_id = ${tenantId}
              AND a.status = 'COMPLETED'
            ORDER BY a.scheduled_at DESC
            LIMIT 1
          ) la
          LEFT JOIN users u ON u.id = la.doctor_id
          WHERE p.tenant_id = ${tenantId}
            AND la.scheduled_at <= ${cutoffDate}
          ORDER BY la.scheduled_at ASC
          LIMIT 500
        `,
      );

      return patients;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to find patients due for recall (tenant=${tenantId})`, error);
      throw new HttpException('Failed to retrieve recall list', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * Cron sweep: scan all tenants and auto-create notification records
   * for patients due for recall. Returns summary per tenant.
   */
  async processRecallSweep(): Promise<{ tenants_processed: number; notifications_created: number; errors: number }> {
    const tenants = await this.prisma.runWithoutRls((tx) =>
      tx.tenant.findMany({
        where: { is_active: true },
        select: { id: true, name: true, recall_days: true },
      }),
    );

    this.logger.log(`Recall sweep: processing ${tenants.length} tenants`);

    let totalNotifications = 0;
    let totalErrors = 0;

    for (const tenant of tenants) {
      try {
        const recallDays = tenant.recall_days ?? 90;
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - recallDays);

        // Find patients due for recall
        const duePatients = await this.prisma.runWithoutRls((tx) =>
          tx.$queryRaw<any[]>`
            SELECT
              p.id AS patient_id,
              p.full_name AS patient_name,
              la.id AS last_appointment_id,
              la.scheduled_at AS last_appointment_date,
              la.doctor_id AS doctor_id,
              EXTRACT(DAY FROM NOW() - la.scheduled_at)::int AS days_since_last
            FROM patients p
            CROSS JOIN LATERAL (
              SELECT a.id, a.scheduled_at, a.doctor_id
              FROM appointments a
              WHERE a.patient_id = p.id
                AND a.tenant_id = ${tenant.id}
                AND a.status = 'COMPLETED'
              ORDER BY a.scheduled_at DESC
              LIMIT 1
            ) la
            WHERE p.tenant_id = ${tenant.id}
              AND la.scheduled_at <= ${cutoffDate}
            LIMIT 200
          `,
        );

        for (const patient of duePatients) {
          try {
            // Check if a recall was already sent in the last 7 days to avoid spam
            const recentRecall = await this.prisma.runWithoutRls((tx) =>
              tx.recallLog.findFirst({
                where: {
                  tenant_id: tenant.id,
                  patient_id: patient.patient_id,
                  created_at: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
                },
              }),
            );

            if (recentRecall) continue;

            // Create in-app notification for clinic staff (receptionist/clinic_owner)
            const staffUsers = await this.prisma.runWithoutRls((tx) =>
              tx.user.findMany({
                where: {
                  tenant_id: tenant.id,
                  role: { in: ['CLINIC_OWNER', 'RECEPTIONIST'] },
                  is_active: true,
                },
                select: { id: true },
                take: 5,
              }),
            );

            for (const staff of staffUsers) {
              await this.notifications.create(tenant.id, {
                user_id: staff.id,
                type: 'APPOINTMENT_REMINDER',
                title: 'Pacient për rikujtim',
                message: `${patient.patient_name} ka kaluar ${patient.days_since_last} ditë që vizitën e fundit. Kërkohet kontroll.`,
                metadata: {
                  patient_id: patient.patient_id,
                  last_appointment_id: patient.last_appointment_id,
                  days_since_last: patient.days_since_last,
                  recall_type: 'AUTO_SWEEP',
                },
              });
            }

            // Log the recall
            await this.prisma.runWithoutRls((tx) =>
              tx.recallLog.create({
                data: {
                  tenant_id: tenant.id,
                  patient_id: patient.patient_id,
                  doctor_id: patient.doctor_id,
                  last_appointment_id: patient.last_appointment_id,
                  last_appointment_date: patient.last_appointment_date,
                  days_since_last: patient.days_since_last,
                  recall_threshold: recallDays,
                  channel: 'IN_APP',
                  status: 'SENT',
                },
              }),
            );

            totalNotifications++;
          } catch (err) {
            this.logger.error(`Failed to process recall for patient ${patient.patient_id}: ${err instanceof Error ? err.message : 'unknown'}`);
            totalErrors++;
          }
        }
      } catch (err) {
        this.logger.error(`Failed recall sweep for tenant ${tenant.id}: ${err instanceof Error ? err.message : 'unknown'}`);
        totalErrors++;
      }
    }

    this.logger.log(`Recall sweep complete: ${totalNotifications} notifications, ${totalErrors} errors`);
    return {
      tenants_processed: tenants.length,
      notifications_created: totalNotifications,
      errors: totalErrors,
    };
  }

  /**
   * Send recall reminders to specific patients.
   * Creates in-app notifications and optionally SMS.
   */
  async sendReminders(tenantId: string, dto: SendRecallReminderDto): Promise<RecallSendResult[]> {
    const channel = dto.channel ?? 'IN_APP';
    const results: RecallSendResult[] = [];

    const patients = await this.findDueForRecall(tenantId);
    const targetPatients = patients.filter((p) => dto.patient_ids.includes(p.patient_id));

    for (const patient of targetPatients) {
      try {
        let status: 'SENT' | 'FAILED' | 'SUPPRESSED' = 'SENT';
        let errorMsg: string | undefined;

        // In-app notification to patient's linked user account
        if (channel === 'IN_APP' || channel === 'BOTH') {
          const linkedUser = await this.prisma.runWithoutRls((tx) =>
            tx.user.findFirst({
              where: { patient_id: patient.patient_id, tenant_id: tenantId, is_active: true },
              select: { id: true },
            }),
          );

          if (linkedUser) {
            await this.notifications.create(tenantId, {
              user_id: linkedUser.id,
              type: 'APPOINTMENT_REMINDER',
              title: 'Kujtesë për kontroll',
              message: `Përshëndetje! Ka kaluar ${patient.days_since_last} ditë që vizitën tuaj të fundit. Ju lutemi rezervoni një takim për kontroll.`,
              metadata: {
                patient_id: patient.patient_id,
                days_since_last: patient.days_since_last,
                recall_type: 'MANUAL',
              },
            });
          }
        }

        // SMS if requested and patient has phone
        if ((channel === 'SMS' || channel === 'BOTH') && patient.patient_phone) {
          try {
            await this.sms.sendSms(tenantId, {
              phone: patient.patient_phone,
              message: `Kartela.al: Përshëndetje! Ka kaluar ${patient.days_since_last} ditë që vizitën tuaj të fundit në klinikën tonë. Ju lutemi rezervoni një kontroll. Faleminderit!`,
            });
          } catch (smsErr) {
            errorMsg = `SMS failed: ${smsErr instanceof Error ? smsErr.message : 'unknown'}`;
            this.logger.warn(`SMS recall failed for patient ${patient.patient_id}: ${errorMsg}`);
          }
        } else if ((channel === 'SMS' || channel === 'BOTH') && !patient.patient_phone) {
          errorMsg = 'No phone number available';
        }

        // Log the recall
        await this.prisma.runWithoutRls((tx) =>
          tx.recallLog.create({
            data: {
              tenant_id: tenantId,
              patient_id: patient.patient_id,
              doctor_id: patient.doctor_id,
              last_appointment_id: patient.last_appointment_id,
              last_appointment_date: patient.last_appointment_date,
              days_since_last: patient.days_since_last,
              recall_threshold: patient.recall_threshold,
              channel,
              status,
              error: errorMsg,
            },
          }),
        );

        results.push({
          patient_id: patient.patient_id,
          patient_name: patient.patient_name,
          channel,
          status,
          error: errorMsg,
        });
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'unknown';
        this.logger.error(`Failed to send recall to patient ${patient.patient_id}: ${errorMsg}`);
        results.push({
          patient_id: patient.patient_id,
          patient_name: patient.patient_name,
          channel,
          status: 'FAILED',
          error: errorMsg,
        });
      }
    }

    return results;
  }
}
