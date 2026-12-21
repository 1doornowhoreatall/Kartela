import { Controller, Post, HttpCode, HttpStatus, Headers, Query, UnauthorizedException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import { Public } from '../../common/decorators/public.decorator.js';
import { AppointmentReminderService } from '../appointment/appointment-reminder.service.js';
import { AuditRetentionService } from '../audit/audit-retention.service.js';
import { RecallService } from '../recall/recall.service.js';

/**
 * Cron Controller — internal endpoints triggered by cron scripts.
 *
 * Protected by X-Cron-Secret header. No JWT auth required (uses @Public).
 * The secret is configured via CRON_SECRET env var.
 */
@Controller('cron')
export class CronController {
  private readonly logger = new Logger(CronController.name);
  private readonly cronSecret: string | null;

  constructor(
    private readonly configService: ConfigService,
    private readonly reminderService: AppointmentReminderService,
    private readonly retentionService: AuditRetentionService,
    private readonly recallService: RecallService,
  ) {
    // FIXED 2026-12-21 (Phase 0 security): no weak built-in fallback secret.
    // If CRON_SECRET is unset (or left at the historical default), cron
    // endpoints fail closed with 401 instead of accepting a guessable secret.
    const configured = this.configService.get<string>('CRON_SECRET', '');
    this.cronSecret = configured && configured !== 'internal-cron-secret' ? configured : null;
    if (!this.cronSecret) {
      this.logger.warn('CRON_SECRET is not configured — cron endpoints are disabled (fail closed)');
    }
  }

  private verifySecret(signature?: string) {
    if (!this.cronSecret || !signature) {
      throw new UnauthorizedException('Invalid cron secret');
    }
    const a = Buffer.from(signature);
    const b = Buffer.from(this.cronSecret);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid cron secret');
    }
  }

  @Public()
  @Post('appointment-reminders')
  @HttpCode(HttpStatus.OK)
  async triggerReminders(@Headers('x-cron-secret') secret?: string) {
    this.verifySecret(secret);
    this.logger.log('Cron: appointment reminder sweep triggered');
    const results = await this.reminderService.processReminders();
    return { status: 'ok', results };
  }

  @Public()
  @Post('audit-purge')
  @HttpCode(HttpStatus.OK)
  async triggerAuditPurge(
    @Headers('x-cron-secret') secret?: string,
    @Query('retention_days') retentionDays?: string,
  ) {
    this.verifySecret(secret);
    this.logger.log('Cron: audit log purge triggered');
    // Optional override mirrors the previous /audit/retention/purge?retention_days= param.
    const days = retentionDays && /^\d+$/.test(retentionDays) ? parseInt(retentionDays, 10) : undefined;
    const result = await this.retentionService.purgeOldLogs(days);
    return { status: 'ok', result };
  }

  @Public()
  @Post('recall-sweep')
  @HttpCode(HttpStatus.OK)
  async triggerRecallSweep(@Headers('x-cron-secret') secret?: string) {
    this.verifySecret(secret);
    this.logger.log('Cron: recall sweep triggered');
    const result = await this.recallService.processRecallSweep();
    return { status: 'ok', result };
  }
}
