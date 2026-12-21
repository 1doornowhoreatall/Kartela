/**
 * Shared constants + tiny helpers for the Kartela core-journey E2E specs.
 *
 * The journeys authenticate the way the app does: an HttpOnly `accessToken`
 * cookie obtained from POST /auth/login. `setup/auth.setup.ts` performs that
 * API login once and writes a Playwright storageState that the authenticated
 * `journeys` project reuses (the standard Playwright auth pattern).
 */
import type { APIResponse } from '@playwright/test';
import path from 'node:path';

/** API base the journeys run against (local stack by default). */
// The frontend middleware CSP hardcodes http://localhost:4000 as the only
// cross-origin API the browser may call, so the local backend must run on 4000.
export const API_URL = process.env.PLAYWRIGHT_API_URL || 'http://localhost:4000/api/v1';

/**
 * Origin of the API (e.g. http://localhost:4000). Isolated API request contexts
 * use this as baseURL and address explicit /api/v1/... paths, because
 * APIRequestContext resolves relative URLs per the URL spec (a leading '/'
 * replaces the baseURL path), unlike axios which concatenates strings.
 */
export const API_ORIGIN = API_URL.replace(/\/api\/v1\/?$/, '') || API_URL;

/** Seeded demo credentials (backend/scripts/seed-demo-accounts.ts). */
export const OWNER_EMAIL = process.env.E2E_OWNER_EMAIL || 'clinic_owner@kartela.al';
export const OWNER_PASSWORD = process.env.E2E_OWNER_PASSWORD || 'Password123!';

/** Where setup/auth.setup.ts persists the session for the journeys project. */
export const AUTH_STATE_PATH = path.join(__dirname, '..', '.auth', 'clinic-owner.json');

export interface ParsedCookie {
  name: string;
  value: string;
  domain: string;
  path: string;
  /** Unix epoch seconds; -1 = session cookie (Playwright convention). */
  expires: number;
  httpOnly: boolean;
  secure: boolean;
  sameSite?: 'Strict' | 'Lax' | 'None';
}

/** Parse every Set-Cookie header of a response into storageState cookies. */
export function parseSetCookies(response: APIResponse): ParsedCookie[] {
  const cookies: ParsedCookie[] = [];
  for (const header of response.headersArray()) {
    if (header.name.toLowerCase() !== 'set-cookie') continue;
    const parts = header.value.split(';').map((s) => s.trim());
    const [nameValue, ...attributes] = parts;
    const eq = nameValue.indexOf('=');
    if (eq <= 0) continue;
    const cookie: ParsedCookie = {
      name: nameValue.slice(0, eq),
      value: nameValue.slice(eq + 1),
      domain: '',
      path: '/',
      expires: -1,
      httpOnly: false,
      secure: false,
    };
    for (const attribute of attributes) {
      const attrEq = attribute.indexOf('=');
      const key = (attrEq === -1 ? attribute : attribute.slice(0, attrEq)).toLowerCase();
      const value = attrEq === -1 ? '' : attribute.slice(attrEq + 1);
      switch (key) {
        case 'domain':
          cookie.domain = value.replace(/^\./, '');
          break;
        case 'path':
          cookie.path = value || '/';
          break;
        case 'httponly':
          cookie.httpOnly = true;
          break;
        case 'secure':
          cookie.secure = true;
          break;
        case 'samesite':
          cookie.sameSite = (['Strict', 'Lax', 'None'].includes(value) ? value : 'Lax') as ParsedCookie['sameSite'];
          break;
        case 'expires': {
          const parsed = Date.parse(value);
          if (!Number.isNaN(parsed)) cookie.expires = Math.floor(parsed / 1000);
          break;
        }
        case 'max-age': {
          const seconds = parseInt(value, 10);
          if (!Number.isNaN(seconds)) cookie.expires = Math.floor(Date.now() / 1000) + seconds;
          break;
        }
      }
    }
    cookies.push(cookie);
  }
  return cookies;
}

/** Unwrap the backend's { success, data, meta } response envelope. */
export function unwrap<T>(body: unknown): T {
  if (body && typeof body === 'object' && 'success' in body && 'data' in (body as Record<string, unknown>)) {
    return (body as { data: T }).data;
  }
  return body as T;
}

/** Local YYYY-MM-DD for <input type="date"> defaults. */
export function todayInputDate(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
