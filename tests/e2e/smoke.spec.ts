import { expect, test } from '@playwright/test';

const apiURL = process.env.PLAYWRIGHT_API_URL || 'https://api.kartela.al/api/v1';

test.describe('Kartela public smoke checks', () => {
  test('public entry loads and exposes an authentication path', async ({ page }) => {
    await page.goto('/');
    // Regression: hydrate() calls /auth/me; a 401 there used to trigger the
    // global api-client interceptor and bounce anonymous visitors to /login.
    await expect(page).toHaveURL(/\/$/);
    await expect(page).toHaveTitle(/Kartela|EMR|Healthcare/i);
    await expect(page.getByRole('heading', { name: /kartela|medical|records|sign in|hyr/i }).first()).toBeVisible();
  });

  test('login page loads and rejects invalid credentials gracefully', async ({ page }) => {
    await page.goto('/login?returnTo=%2Fdashboard');
    const email = page.getByRole('textbox', { name: /email/i });
    const password = page.locator('input[type="password"]').first();
    await expect(email).toBeVisible();
    await expect(password).toBeVisible();
    await email.fill('not-a-real-user@example.com');
    await password.fill('WrongPassword123!');
    await page.getByRole('button', { name: /sign in|login|hyr/i }).click();
    await expect(page.getByText(/failed|invalid|authentication|gabim|pasakt|unauthorized/i)).toBeVisible();
  });

  test('admin login page loads', async ({ page }) => {
    await page.goto('/admin/login');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.getByRole('button', { name: /sign in|login|hyr/i })).toBeVisible();
  });
});

test.describe('API health', () => {
  test('readiness endpoint is healthy', async ({ request }) => {
    const res = await request.get(`${apiURL}/health/ready`);
    expect(res.ok()).toBeTruthy();
    const body = await res.text();
    expect(body).toMatch(/ok|database|redis/i);
  });
});
