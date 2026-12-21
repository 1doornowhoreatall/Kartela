/**
 * Journey 1 — AUTH: reach the dashboard.
 *
 * Covers both session paths:
 *  - an existing API-obtained session (storageState from setup/auth.setup.ts)
 *  - signing in through the login form like a human would
 */
import { expect, test } from '@playwright/test';
import { OWNER_EMAIL, OWNER_PASSWORD } from '../helpers/env';

test.describe('Journey 1 — AUTH: session + dashboard', () => {
  test('an authenticated session reaches the clinic dashboard', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/dashboard\/?$/);
    // Sidebar navigation hydrates for the clinic owner once /auth/me resolves.
    await expect(page.getByRole('link', { name: 'Patients', exact: true }).first()).toBeVisible({ timeout: 20_000 });
    // Seeded demo user identity is shown in the shell.
    await expect(page.getByText(/Adriatik Hoxha/).first()).toBeVisible();
  });

  test('signing in through the login form lands on the dashboard', async ({ page, context }) => {
    // Drop the injected session so the form login is genuinely exercised.
    await context.clearCookies();
    await page.goto('/login?returnTo=%2Fdashboard');
    await page.locator('#login-identifier').fill(OWNER_EMAIL);
    await page.locator('#login-password').fill(OWNER_PASSWORD);
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
    await expect(page.getByRole('link', { name: 'Patients', exact: true }).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/Adriatik Hoxha/).first()).toBeVisible();
  });
});
