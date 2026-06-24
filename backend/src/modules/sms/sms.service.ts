import { Injectable, Logger, BadRequestException, HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SmsStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SmsProvider } from './sms.provider.js';
import { SendSmsDto } from './dto/send-sms.dto.js';
import { SendBulkSmsDto } from './dto/send-bulk-sms.dto.js';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly provider: SmsProvider,
  ) {}

  async sendSms(tenantId: string, dto: SendSmsDto) {
    try {
      this.logger.log(`Sending SMS to ${dto.phone} for tenant ${tenantId}`);

      const log = await this.prisma.runWithoutRls((tx) =>
        tx.smsLog.create({
          data: {
            tenant_id: tenantId,
            phone: dto.phone,
            message: dto.message,
            status: SmsStatus.PENDING,
            provider: this.config.get<string>('SMS_PROVIDER', 'stub'),
          },
        }),
      );

      const result = await this.provider.send(dto.phone, dto.message);

      const status = result.success ? SmsStatus.SENT : SmsStatus.FAILED;

      await this.prisma.runWithoutRls((tx) =>
        tx.smsLog.update({
          where: { id: log.id },
          data: {
            status,
            external_id: result.external_id ?? undefined,
            error: result.error ?? undefined,
          },
        }),
      );

      this.logger.log(`SMS ${status} to ${dto.phone} (log: ${log.id})`);

      return { id: log.id, status, external_id: result.external_id };
    } catch (error) {
      this.logger.error(`Failed to send SMS to ${dto.phone}`, error);
      throw new HttpException('Failed to send SMS', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async sendBulkSms(tenantId: string, dto: SendBulkSmsDto) {
    try {
      this.logger.log(`Sending bulk SMS to ${dto.recipients.length} recipients for tenant ${tenantId}`);

      const results = await Promise.allSettled(
        dto.recipients.map((recipient) => this.sendSms(tenantId, recipient)),
      );

      return {
        total: results.length,
        sent: results.filter((r) => r.status === 'fulfilled' && r.value.status === SmsStatus.SENT).length,
        failed: results.filter((r) => r.status === 'rejected' || (r.status === 'fulfilled' && r.value.status === SmsStatus.FAILED)).length,
      };
    } catch (error) {
      this.logger.error('Failed to send bulk SMS', error);
      throw new HttpException('Failed to send bulk SMS', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async sendAppointmentReminder(
    tenantId: string,
    appointmentId: string,
    phone: string,
    patientName: string,
    appointmentDate: Date,
  ) {
    try {
      const dateStr = appointmentDate.toLocaleDateString('sq-AL', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      const message = `Përshëndetje ${patientName}! Ju kujtojmë se keni një takim më ${dateStr} në Kartela.al. Për anulim, kontaktoni klinikën. Faleminderit!`;

      const result = await this.sendSms(tenantId, { phone, message });

      // Use runWithTenant for proper RLS scoping instead of runWithoutRls
      await this.prisma.runWithTenant(tenantId, (tx) =>
        tx.appointment.update({
          where: { id: appointmentId },
          data: { sms_sent: true },
        }),
      );

      return result;
    } catch (error) {
      this.logger.error('Failed to send appointment reminder SMS', error);
      throw new HttpException('Failed to send appointment reminder', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async sendLabResultReady(
    tenantId: string,
    phone: string,
    patientName: string,
    labType: string,
  ) {
    try {
      const message = `Përshëndetje ${patientName}! Rezultatet e ${labType} janë gati në Kartela.al. Ju lutem kyçuni për të parë detajet. Faleminderit!`;
      return this.sendSms(tenantId, { phone, message });
    } catch (error) {
      this.logger.error('Failed to send lab result ready SMS', error);
      throw new HttpException('Failed to send lab result notification', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async sendPrescriptionReady(
    tenantId: string,
    phone: string,
    patientName: string,
  ) {
    try {
      const message = `Përshëndetje ${patientName}! Receta juaj është gati në Kartela.al. Ju lutem vizitoni klinikën për të marrë medikamentet. Faleminderit!`;
      return this.sendSms(tenantId, { phone, message });
    } catch (error) {
      this.logger.error('Failed to send prescription ready SMS', error);
      throw new HttpException('Failed to send prescription notification', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async getSmsLogs(tenantId: string, page = 1, limit = 20) {
    try {
      const skip = (page - 1) * limit;

      const [data, total] = await this.prisma.runWithoutRls((tx) =>
        Promise.all([
          tx.smsLog.findMany({
            where: { tenant_id: tenantId },
            orderBy: { created_at: 'desc' },
            skip,
            take: limit,
          }),
          tx.smsLog.count({ where: { tenant_id: tenantId } }),
        ]),
      );

      return {
        data,
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      this.logger.error('Failed to get SMS logs', error);
      throw new HttpException('Failed to retrieve SMS logs', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async getSmsStats(tenantId: string) {
    try {
      const stats = await this.prisma.runWithoutRls((tx) =>
        tx.smsLog.groupBy({
          by: ['status'],
          where: { tenant_id: tenantId },
          _count: { status: true },
        }),
      );

      return {
        total: stats.reduce((sum, s) => sum + s._count.status, 0),
        by_status: Object.fromEntries(stats.map((s) => [s.status, s._count.status])),
      };
    } catch (error) {
      this.logger.error('Failed to get SMS stats', error);
      throw new HttpException('Failed to retrieve SMS statistics', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
