import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

/**
 * Retention policy for audit logs.
 *
 * GDPR / Albanian DPA: medical audit logs should be retained for a defined
 * period then archived or purged. Default retention is 365 days.
 *
 * This service purges audit logs older than the retention window.
 * It is designed to be called by a cron job (see scripts/audit-retention.sh)
 * or manually via an admin API endpoint.
 */
@Injectable()
export class AuditRetentionService {
  private readonly logger = new Logger(AuditRetentionService.name);
  private readonly DEFAULT_RETENTION_DAYS = 365;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Purge audit logs older than the retention period.
   * Runs in batches to avoid long-running transactions.
   *
   * @param retentionDays - number of days to retain (default 365)
   * @param batchSize - number of records to delete per batch (default 5000)
   * @returns summary of purged records
   */
  async purgeOldLogs(retentionDays?: number, batchSize = 5000): Promise<{
    retention_days: number;
    purged_count: number;
    cutoff_date: string;
  }> {
    const days = retentionDays ?? this.DEFAULT_RETENTION_DAYS;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    this.logger.log(`Starting audit log purge: cutoff=${cutoff.toISOString()}, retention=${days}d, batch=${batchSize}`);

    let totalPurged = 0;
    let batchPurged: number;

    do {
      // Use runWithoutRls because this is a cross-tenant maintenance operation
      // Find IDs first, then delete by ID (Prisma deleteMany doesn't support `take`)
      batchPurged = await this.prisma.runWithoutRls<number>(async (tx) => {
        const logs = await tx.auditLog.findMany({
          where: { created_at: { lt: cutoff } },
          select: { id: true },
          take: batchSize,
        });
        if (logs.length === 0) return 0;
        const result = await tx.auditLog.deleteMany({
          where: { id: { in: logs.map((l) => l.id) } },
        });
        return result.count;
      });
      totalPurged += batchPurged;
      this.logger.debug(`Purged batch: ${batchPurged} records (total: ${totalPurged})`);
    } while (batchPurged > 0);

    this.logger.log(`Audit log purge complete: ${totalPurged} records purged (cutoff: ${cutoff.toISOString()})`);

    return {
      retention_days: days,
      purged_count: totalPurged,
      cutoff_date: cutoff.toISOString(),
    };
  }

  /**
   * Get retention statistics for monitoring.
   */
  async getStats(): Promise<{
    total_logs: number;
    oldest_log_date: string | null;
    logs_older_than_retention: number;
    estimated_purge_count: number;
    retention_days: number;
  }> {
    const retentionDays = this.DEFAULT_RETENTION_DAYS;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - retentionDays);

    const [totalLogs, oldestLog, olderThanRetention] = await Promise.all([
      this.prisma.runWithoutRls((tx) => tx.auditLog.count()),
      this.prisma.runWithoutRls((tx) =>
        tx.auditLog.findFirst({
          orderBy: { created_at: 'asc' },
          select: { created_at: true },
        }),
      ),
      this.prisma.runWithoutRls((tx) =>
        tx.auditLog.count({
          where: { created_at: { lt: cutoff } },
        }),
      ),
    ]);

    return {
      total_logs: totalLogs,
      oldest_log_date: oldestLog?.created_at?.toISOString() ?? null,
      logs_older_than_retention: olderThanRetention,
      estimated_purge_count: olderThanRetention,
      retention_days: retentionDays,
    };
  }
}
