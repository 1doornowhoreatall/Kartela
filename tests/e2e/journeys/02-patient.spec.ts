/**
 * Journey 2 — PATIENT: create a patient, see it in the list, open the record.
 */
import { expect, test } from '@playwright/test';

const RUN = Date.now().toString(36);
const PATIENT_NAME = `E2E ${RUN} Berisha`;

test.describe('Journey 2 — PATIENT: create, list, open', () => {
  test('creates a patient via the UI, finds it in the list and opens it', async ({ page }) => {
    await page.goto('/dashboard/patients');
    await page.getByRole('link', { name: /add patient/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/patients\/new/);

    // Step 1 of the registration flow: minimal demographics.
    await page.locator('input[name="full_name"]').fill(PATIENT_NAME);
    await page.locator('input[name="date_of_birth"]').fill('1990-04-17');
    await page.getByRole('button', { name: /create & continue/i }).click();

    // Step 2: creation confirmed inline.
    await expect(page.getByText(/patient created successfully/i)).toBeVisible({ timeout: 20_000 });

    // The new patient appears in the list. (NOTE: the list's search box is
    // broken against this backend — GET /patients?search=... is rejected with
    // 400 "property search should not exist" because the whole-object
    // @Query() binding forbids the extra `search` key. The list is ordered
    // created_at desc, so the fresh patient is at the top of page 1.)
    await page.goto('/dashboard/patients');
    const card = page.getByRole('heading', { name: PATIENT_NAME });
    await expect(card).toBeVisible({ timeout: 20_000 });

    // Opening the card navigates to the patient record.
    await card.click();
    await expect(page).toHaveURL(/\/dashboard\/patients\/[0-9a-f-]{36}/, { timeout: 20_000 });
    await expect(page.getByRole('heading', { name: PATIENT_NAME }).first()).toBeVisible();
  });
});