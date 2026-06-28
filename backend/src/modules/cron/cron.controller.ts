import { Controller, Post, HttpCode, HttpStatus, Headers, UnauthorizedException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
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
  private readonly cronSecret: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly reminderService: AppointmentReminderService,
    private readonly retentionService: AuditRetentionService,
    private readonly recallService: RecallService,
  ) {
    this.cronSecret = this.configService.get<string>('CRON_SECRET', 'internal-cron-secret');
  }

  private verifySecret(signature?: string) {
    if (!signature || signature !== this.cronSecret) {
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
    // Body parsed manually for flexibility
  ) {
    this.verifySecret(secret);
    this.logger.log('Cron: audit log purge triggered');
    const result = await this.retentionService.purgeOldLogs();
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
