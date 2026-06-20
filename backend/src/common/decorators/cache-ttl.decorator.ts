import { SetMetadata } from '@nestjs/common';

export const CACHE_TTL = 'cache:ttl';
export const CacheTTL = (ttlMs: number) => SetMetadata(CACHE_TTL, ttlMs);
