import { CanActivate, ExecutionContext, Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { Request } from 'express';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const RATE_LIMITS = new Map<string, RateLimitEntry>();

/**
 * Parse a positive-integer environment override. Falls back to the supplied
 * default when the variable is unset, empty, or invalid, so environments
 * that do not set it keep the original hardcoded limits exactly.
 */
function positiveIntFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

// The limits below are environment-configurable (e.g. to raise them in a
// throwaway load-test stack) but the DEFAULTS ARE IDENTICAL to the original
// hardcoded values, so production behavior is unchanged unless a variable is
// explicitly set. Rate-limit window has its own variable name to avoid
// colliding with the app-level express-rate-limit RATE_LIMIT_WINDOW_MS.
//   RATE_LIMIT_READS_PER_MIN     default 30    (GET per IP per window)
//   RATE_LIMIT_WRITES_PER_MIN    default 5     (POST/PUT/DELETE per IP per window)
//   RATE_LIMIT_GENERIC_WINDOW_MS default 60000 (window length, ms)
const READ_MAX_PER_WINDOW = positiveIntFromEnv('RATE_LIMIT_READS_PER_MIN', 30);
const WRITE_MAX_PER_WINDOW = positiveIntFromEnv('RATE_LIMIT_WRITES_PER_MIN', 5);
const WINDOW_MS = positiveIntFromEnv('RATE_LIMIT_GENERIC_WINDOW_MS', 60_000);

/**
 * Shared in-memory rate limiter for public/unprotected endpoints.
 * Limits (defaults; overridable via RATE_LIMIT_READS_PER_MIN /
 * RATE_LIMIT_WRITES_PER_MIN / RATE_LIMIT_GENERIC_WINDOW_MS, see above):
 * 5 writes per minute per IP for POST/PUT/DELETE (write),
 * 30 reads per minute per IP for GET (read).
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
      ? { max: WRITE_MAX_PER_WINDOW, windowMs: WINDOW_MS }  // default: 5 writes / minute
      : { max: READ_MAX_PER_WINDOW, windowMs: WINDOW_MS };  // default: 30 reads / minute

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
