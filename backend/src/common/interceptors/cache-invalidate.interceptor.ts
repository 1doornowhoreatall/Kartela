import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { RedisService } from '../../redis/redis.service';

@Injectable()
export class CacheInvalidateInterceptor implements NestInterceptor {
  private readonly logger = new Logger('CacheInvalidate');

  constructor(private readonly redis: RedisService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const patterns: string[] =
      Reflect.getMetadata('cache:invalidate', context.getHandler()) || [];

    if (patterns.length === 0) {
      return next.handle();
    }

    const client = this.redis.getClient();
    if (!client) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const tenantId = request.user?.tenant_id || request.headers?.['x-tenant-id'] || 'anon';

    return next.handle().pipe(
      tap(async () => {
        for (const pattern of patterns) {
          try {
            const fullPattern = pattern.includes('*')
              ? `cache:${tenantId}:${pattern.replace(/\{tenantId\}/g, tenantId)}`
              : `cache:${tenantId}:${pattern}`;

            // Use SCAN instead of KEYS for production safety (O(N) vs O(1) per iteration)
            const keys: string[] = [];
            let cursor = '0';
            do {
              const [nextCursor, scanKeys] = await client.scan(cursor, 'MATCH', fullPattern, 'COUNT', 100);
              cursor = nextCursor;
              keys.push(...scanKeys);
            } while (cursor !== '0');

            if (keys.length > 0) {
              // Delete in batches of 100 to avoid blocking Redis
              const batchSize = 100;
              for (let i = 0; i < keys.length; i += batchSize) {
                const batch = keys.slice(i, i + batchSize);
                await client.del(...batch);
              }
              this.logger.log(`Invalidated ${keys.length} cache keys for pattern: ${fullPattern}`);
            }
          } catch (err) {
            this.logger.warn(`Cache invalidation error: ${(err as Error).message}`);
          }
        }
      }),
    );
  }
}
