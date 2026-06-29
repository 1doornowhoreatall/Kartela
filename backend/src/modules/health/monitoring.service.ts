import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface PerformanceMetrics {
  database: {
    connection_count: number;
    avg_query_time_ms: number;
    slow_queries: number;
    db_size_mb: number;
    table_counts: Record<string, number>;
  };
  application: {
    uptime_seconds: number;
    memory_mb: number;
    cpu_usage: number;
  };
  api: {
    total_requests_last_hour: number;
    avg_response_time_ms: number;
    error_rate: number;
    endpoint_stats: Array<{ endpoint: string; count: number; avg_ms: number }>;
  };
}

@Injectable()
export class MonitoringService {
  private readonly logger = new Logger(MonitoringService.name);
  private requestStats: Array<{ endpoint: string; duration: number; status: number; timestamp: Date }> = [];
  private readonly startTime = Date.now();

  constructor(private readonly prisma: PrismaService) {}

  recordRequest(endpoint: string, duration: number, status: number) {
    this.requestStats.push({ endpoint, duration, status, timestamp: new Date() });
    const oneHourAgo = Date.now() - 3600000;
    this.requestStats = this.requestStats.filter(r => r.timestamp.getTime() > oneHourAgo);
  }

  async getMetrics(): Promise<PerformanceMetrics> {
    const dbStart = Date.now();

    // Use runWithoutRls since monitoring is @Public() (no tenant context)
    const [connResult, sizeResult, tableResult] = await this.prisma.runWithoutRls(async () => {
      const conn = await this.prisma.client.$queryRaw<Array<{ count: bigint }>>`
        SELECT count(*) as count FROM pg_stat_activity WHERE datname = current_database()
      `;
      const size = await this.prisma.client.$queryRaw<Array<{ size_mb: number }>>`
        SELECT pg_database_size(current_database()) / 1024 / 1024 as size_mb
      `;
      const tables = await this.prisma.client.$queryRaw<
        Array<{ table: string; count: bigint }>
      >`
        SELECT relname as table, n_live_tup::bigint as count
        FROM pg_stat_user_tables ORDER BY n_live_tup DESC LIMIT 10
      `;
      return [conn, size, tables] as const;
    });

    const dbQueryTime = Date.now() - dbStart;
    const mem = process.memoryUsage();
    const oneHourAgo = Date.now() - 3600000;
    const recentReqs = this.requestStats.filter(r => r.timestamp.getTime() > oneHourAgo);
    const totalRequests = recentReqs.length;
    const errorRequests = recentReqs.filter(r => r.status >= 400).length;
    const avgResponseTime = totalRequests > 0
      ? recentReqs.reduce((s, r) => s + r.duration, 0) / totalRequests
      : 0;

    const endpointMap = new Map<string, { count: number; total_ms: number }>();
    for (const r of recentReqs) {
      const existing = endpointMap.get(r.endpoint) || { count: 0, total_ms: 0 };
      existing.count++;
      existing.total_ms += r.duration;
      endpointMap.set(r.endpoint, existing);
    }
    const endpointStats = Array.from(endpointMap.entries())
      .map(([endpoint, stats]) => ({ endpoint, count: stats.count, avg_ms: Math.round(stats.total_ms / stats.count) }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      database: {
        connection_count: Number(connResult[0]?.count || 0),
        avg_query_time_ms: dbQueryTime,
        slow_queries: recentReqs.filter(r => r.duration > 1000).length,
        db_size_mb: Math.round(Number(sizeResult[0]?.size_mb || 0) * 100) / 100,
        table_counts: Object.fromEntries(tableResult.map(t => [t.table, Number(t.count)])),
      },
      application: {
        uptime_seconds: Math.round((Date.now() - this.startTime) / 1000),
        memory_mb: Math.round(mem.heapUsed / 1024 / 1024),
        cpu_usage: Math.round((mem.heapUsed / mem.heapTotal) * 100),
      },
      api: {
        total_requests_last_hour: totalRequests,
        avg_response_time_ms: Math.round(avgResponseTime),
        error_rate: totalRequests > 0 ? Math.round((errorRequests / totalRequests) * 1000) / 10 : 0,
        endpoint_stats: endpointStats,
      },
    };
  }
}
