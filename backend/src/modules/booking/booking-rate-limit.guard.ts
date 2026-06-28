import { CanActivate, ExecutionContext, Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const RATE_LIMITS = new Map<string, RateLimitEntry>();

/**
 * Simple in-memory rate limiter for public booking endpoints.
 * Limits: 5 requests per minute per IP for POST (create booking)
 *         30 requests per minute per IP for GET (read slots/doctors)
 */
@Injectable()
export class BookingRateLimitGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const ip = req.ip || req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || 'unknown';
    const isWrite = req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE';
    const key = `booking:${ip}:${isWrite ? 'write' : 'read'}`;
    const now = Date.now();

    const limit = isWrite
      ? { max: 5, windowMs: 60_000 }    // 5 bookings per minute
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
