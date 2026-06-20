import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis, { RedisOptions } from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Redis');
  private client: Redis | null = null;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const redisUrl = this.configService.get<string>('redis.url', '');
    const redisHost = this.configService.get<string>('redis.host', '');
    const redisPassword = this.configService.get<string>('redis.password', '');
    const redisPort = this.configService.get<number>('redis.port', 6379);

    const options: RedisOptions = {
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      retryStrategy: (times) => {
        if (times > 3) return null;
        return Math.min(times * 200, 2000);
      },
    };

    try {
      if (redisHost) {
        this.client = new Redis({
          ...options,
          host: redisHost,
          port: redisPort,
          password: redisPassword || undefined,
        });
      } else if (redisUrl) {
        this.client = new Redis(redisUrl, options);
      } else {
        this.logger.warn('Redis is not configured - caching disabled');
        return;
      }

      this.client.on('connect', () => this.logger.log('Connected to Redis'));
      this.client.on('error', (err) => this.logger.warn(`Redis connection error: ${err.message}`));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'unknown error';
      this.logger.warn(`Redis is unavailable - caching disabled: ${message}`);
    }
  }

  onModuleDestroy() {
    if (this.client) {
      this.client.disconnect();
    }
  }

  async isHealthy(): Promise<boolean> {
    if (!this.client) return false;
    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }

  getClient(): Redis | null {
    return this.client;
  }
}
