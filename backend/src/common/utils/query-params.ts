import { PaginationDto } from '../dto/pagination.dto.js';

/**
 * Parse a bounded positive integer from a raw query-string value.
 * Malformed values fall back; out-of-range values are clamped.
 */
export function parseBoundedInt(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Number.parseInt(value ?? '', 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(parsed, min), max);
}

/**
 * Build a PaginationDto from explicitly-bound `page`/`limit` query params.
 * Controllers must bind query params individually (not `@Query() dto`) when the
 * global ValidationPipe uses forbidNonWhitelisted: a whole-object DTO rejects
 * every documented filter that is not part of PaginationDto.
 */
export function paginationFromQuery(
  page?: string,
  limit?: string,
  defaultLimit = 20,
  maxLimit = 100,
): PaginationDto {
  return {
    page: parseBoundedInt(page, 1, 1, 10000),
    limit: parseBoundedInt(limit, defaultLimit, 1, maxLimit),
  };
}
