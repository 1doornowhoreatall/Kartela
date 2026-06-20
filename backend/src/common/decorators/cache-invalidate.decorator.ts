import { SetMetadata } from '@nestjs/common';

export const CACHE_INVALIDATE = 'cache:invalidate';
export const CacheInvalidate = (...patterns: string[]) =>
  SetMetadata(CACHE_INVALIDATE, patterns);
