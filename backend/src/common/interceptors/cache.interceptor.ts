import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { RedisService } from '../../redis/redis.service';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class CacheInterceptor implements NestInterceptor {
  private readonly logger = new Logger('Cache');
  private readonly defaultTtl: number;

  constructor(
    private readonly redis: RedisService,
    private readonly config: ConfigService,
  ) {
    this.defaultTtl = config.get<number>('redis.cacheTtlMs', 300000);
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    if (request.method !== 'GET') {
      return next.handle();
    }

    const client = this.redis.getClient();
    if (!client) {
      return next.handle();
    }

    const cacheKey = this.buildCacheKey(request);
    const ttlOverride = Reflect.getMetadata('cache:ttl', context.getHandler());
    const ttl = ttlOverride || this.defaultTtl;

    return new Observable((subscriber) => {
      (async () => {
        try {
          const cached = await client.get(cacheKey);
          if (cached) {
            this.logger.log(`Cache HIT: ${cacheKey}`);
            subscriber.next(JSON.parse(cached));
            subscriber.complete();
            return;
          }
        } catch (err) {
          this.logger.warn(`Cache read error for ${cacheKey}: ${(err as Error).message}`);
        }

        next.handle().pipe(
          tap({
            next: async (data) => {
              try {
                await client.set(cacheKey, JSON.stringify(data), 'PX', ttl);
                this.logger.log(`Cache SET: ${cacheKey} (TTL: ${ttl}ms)`);
              } catch (err) {
                this.logger.warn(`Cache write error for ${cacheKey}: ${(err as Error).message}`);
              }
              subscriber.next(data);
              subscriber.complete();
            },
            error: (err) => {
              subscriber.error(err);
            },
          }),
        ).subscribe();
      })();
    });
  }

  private buildCacheKey(request: any): string {
    const tenantId = request.user?.tenant_id || request.headers?.['x-tenant-id'] || 'anon';
    // Use route path only (without query parameters) to prevent cache flooding
    const routePath = request.route?.path || request.path || request.url;
    return `cache:${tenantId}:${routePath}`;
  }
}
