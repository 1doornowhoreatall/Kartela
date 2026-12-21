/**
 * Journey 5 — INVOICE/BILLING: create an invoice for a patient and
 * fiscalize it. Exercises the seeded subscription plan/feature gating
 * (billing is a @RequireFeature('billing') route; the demo tenant is on the
 * PRO plan seeded by backend/scripts/seed-demo-accounts.ts).
 */
import { expect, test } from '@playwright/test';
import type { APIRequestContext, Playwright } from '@playwright/test';
import { API_ORIGIN, AUTH_STATE_PATH, unwrap } from '../helpers/env';

const RUN = Date.now().toString(36);
const SERVICE_NAME = `E2E consultation ${RUN}`;
const UNIT_PRICE = 1500;

function authenticatedApi(playwright: Playwright): Promise<APIRequestContext> {
  return playwright.request.newContext({ baseURL: API_ORIGIN, storageState: AUTH_STATE_PATH });
}

test.describe('Journey 5 — INVOICE: create + fiscalize', () => {
  test('creates an invoice for a patient and fiscalizes it', async ({ page, playwright }) => {
    const api = await authenticatedApi(playwright);
    try {
      // Fresh patient for this journey.
      const patRes = await api.post('/api/v1/patients', {
        data: { full_name: `Argon ${RUN}`, date_of_birth: '1975-06-21', gender: 'Male', national_id: `E2E${RUN}` },
      });
      expect(patRes.ok(), `patient create failed: ${await patRes.text()}`).toBeTruthy();
      const patient = unwrap<{ id: string }>(await patRes.json());

      // Build the invoice in the billing desk UI.
      await page.goto('/dashboard/billing');
      const patientSelect = page.locator('select').first();
      await expect(patientSelect).toBeVisible({ timeout: 20_000 });
      await expect.poll(async () => patientSelect.locator('option').count(), { timeout: 20_000 }).toBeGreaterThan(1);
      await patientSelect.selectOption(patient.id);

      await page.getByPlaceholder(/Consultation \/ laboratory test/).fill(SERVICE_NAME);
      await page.getByPlaceholder('Price (Lek)').fill(String(UNIT_PRICE));
      await page.getByRole('button', { name: /add item/i }).click();
      await expect(page.getByText(SERVICE_NAME).first()).toBeVisible();

      // Submit + fiscalize (DRAFT -> paid/issued with an NSLF + invoice number).
      const fiscalResponse = page.waitForResponse(
        (res) => res.url().includes('/fiscalize') && res.request().method() === 'POST',
        { timeout: 30_000 },
      );
      await page.getByRole('button', { name: /fiscalize/i }).click();
      const fiscal = await fiscalResponse;
      expect(fiscal.ok(), `fiscalize failed: ${await fiscal.text()}`).toBeTruthy();

      // Success panel in the UI.
      await expect(page.getByText(/FISCALIZIMI STATE: SUCCESSFUL/i)).toBeVisible({ timeout: 20_000 });

      // Server-side state through the API.
      const listRes = await api.get('/api/v1/billing/invoices');
      expect(listRes.ok(), `invoice list failed: ${await listRes.text()}`).toBeTruthy();
      const payload = unwrap<{ data?: unknown[]; items?: unknown[] } | unknown[]>(await listRes.json());
      const invoices = (Array.isArray(payload) ? payload : (payload.data ?? payload.items ?? [])) as Array<{
        id: string;
        patient_id?: string;
        status: string;
        fiscal_code?: string | null;
        invoice_number?: string | null;
        grand_total?: number | string;
      }>;
      const invoice = invoices.find((i) => i.patient_id === patient.id);
      expect(invoice, 'invoice not found for the journey patient').toBeTruthy();
      expect(invoice!.status).not.toBe('DRAFT');
      expect(invoice!.fiscal_code, 'no fiscal (NSLF) code on the invoice').toBeTruthy();
      expect(invoice!.invoice_number, 'no invoice number assigned').toBeTruthy();
    } finally {
      await api.dispose();
    }
  });
});