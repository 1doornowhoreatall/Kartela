import { CanActivate, ExecutionContext, Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { Request } from 'express';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const RATE_LIMITS = new Map<string, RateLimitEntry>();

/**
 * Shared in-memory rate limiter for public/unprotected endpoints.
 * Limits: 5 requests per minute per IP for POST/PUT/DELETE (write)
 *         30 requests per IP for GET (read)
 *
 * Usage: @UseGuards(GenericRateLimitGuard) on a controller or route.
 */
@Injectable()
export class GenericRateLimitGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const ip = req.ip || req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || 'unknown';
    const isWrite = req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE';
    const key = `generic:${ip}:${isWrite ? 'write' : 'read'}`;
    const now = Date.now();

    const limit = isWrite
      ? { max: 5, windowMs: 60_000 }    // 5 writes per minute
      : { max: 30, windowMs: 60_000 };  // 30 reads per minute

    const entry = RATE_LIMITS.get(key);

    if (!entry || now > entry.resetAt) {
      RATE_LIMITS.set(key, { count: 1, resetAt: now + limit.windowMs });
      return true;
    }

    if (entry.count >= limit.max) {
      throw new HttpException(
        { statusCode: 429, message: 'Shumë kërkesë. Ju lutem provoni përsëri pas në minute.', error: 'Too Many Requests' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    entry.count++;
    return true;
  }
}
