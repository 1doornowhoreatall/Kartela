/**
 * Auth setup (Playwright 'setup' project).
 *
 * Logs in through the API (POST /auth/login) as the seeded clinic owner,
 * captures the HttpOnly accessToken/refreshToken cookies and writes them to a
 * storageState file that the authenticated `journeys` project reuses. This is
 * the standard Playwright auth pattern and mirrors how the app itself
 * authenticates (cookie-based session, see frontend/src/lib/api-client.ts).
 */
import { test as setup, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { API_URL, AUTH_STATE_PATH, OWNER_EMAIL, OWNER_PASSWORD, parseSetCookies } from '../helpers/env';

setup('log in via the API as the seeded clinic owner and persist the session', async ({ request }) => {
  const res = await request.post(`${API_URL}/auth/login`, {
    data: { identifier: OWNER_EMAIL, password: OWNER_PASSWORD },
  });
  if (!res.ok()) {
    throw new Error(`Auth setup: login failed (${res.status()}): ${await res.text()}`);
  }

  const body = await res.json();
  const user = body?.data?.user ?? body?.user;
  expect(user?.email, 'login did not return the expected user').toBe(OWNER_EMAIL);

  const cookies = parseSetCookies(res);
  expect(cookies.some((c) => c.name === 'accessToken'), 'no accessToken cookie was set').toBeTruthy();
  expect(cookies.some((c) => c.name === 'refreshToken'), 'no refreshToken cookie was set').toBeTruthy();

  mkdirSync(dirname(AUTH_STATE_PATH), { recursive: true });
  writeFileSync(AUTH_STATE_PATH, JSON.stringify({ cookies, origins: [] }, null, 2));

  // Sanity-check the session against a protected endpoint. The request context
  // keeps the Set-Cookie jar from the login response, so this exercises the
  // exact cookies the UI will present.
  const me = await request.get(`${API_URL}/auth/me`);
  expect(me.ok(), 'persisted session is not accepted by /auth/me').toBeTruthy();
});
