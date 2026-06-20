import { Injectable, ServiceUnavailableException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RedisService } from '../../redis/redis.service.js';

@Injectable()
export class HealthService {
  private readonly logger = new Logger('Health');

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async ready() {
    const checks: Record<string, string> = {};

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = 'ok';
    } catch {
      checks.database = 'unavailable';
    }

    try {
      const redisHealthy = await this.redis.isHealthy();
      checks.redis = redisHealthy ? 'ok' : 'unavailable';
    } catch {
      checks.redis = 'unavailable';
    }

    const allHealthy = Object.values(checks).every((v) => v === 'ok');

    if (!allHealthy) {
      this.logger.warn(`Health check failed: ${JSON.stringify(checks)}`);
      throw new ServiceUnavailableException({
        status: 'error',
        checks,
        timestamp: new Date().toISOString(),
      });
    }

    return {
      status: 'ok',
      checks,
      timestamp: new Date().toISOString(),
    };
  }
}
