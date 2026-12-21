/**
 * Journey 4 — CONSULT/SOAP: create a SOAP note, sign it, verify immutability.
 *
 * NOTE: the frontend currently has no sign control — the signing endpoint
 * (POST /emr/soap/:id/sign) is API-only (see tests/e2e/README.md). So this
 * journey creates the note through the SOAP editor UI, then signs it through
 * the API with the same authenticated session and verifies the signed state
 * plus the immutability guarantee (signed notes reject edits with 409).
 */
import { expect, test } from '@playwright/test';
import type { APIRequestContext, Playwright } from '@playwright/test';
import { API_ORIGIN, AUTH_STATE_PATH, unwrap } from '../helpers/env';

const RUN = Date.now().toString(36);

function authenticatedApi(playwright: Playwright): Promise<APIRequestContext> {
  return playwright.request.newContext({ baseURL: API_ORIGIN, storageState: AUTH_STATE_PATH });
}

test.describe('Journey 4 — SOAP: create, sign, immutability', () => {
  test('creates a SOAP note in the UI, signs it and blocks post-sign edits', async ({ page, playwright }) => {
    const api = await authenticatedApi(playwright);
    try {
      // Fresh patient for this journey.
      const patRes = await api.post('/api/v1/patients', {
        data: { full_name: `Selin ${RUN}`, date_of_birth: '1988-09-30', gender: 'Female' },
      });
      expect(patRes.ok(), `patient create failed: ${await patRes.text()}`).toBeTruthy();
      const patient = unwrap<{ id: string }>(await patRes.json());

      // Fill the SOAP editor in the UI.
      await page.goto(`/dashboard/patients/${patient.id}/soap`);
      await page.getByPlaceholder(/Chief complaints/).fill(`Headache for 3 days (${RUN})`);
      await page.getByPlaceholder(/Physical exam findings/).fill('Temp 36.8 C, BP 120/80, no focal deficits');
      await page.getByPlaceholder(/Assessment summary/).fill('Tension-type headache, no red flags');
      await page.getByPlaceholder(/Clinical care instructions/).fill('Rest, hydration, follow-up in 7 days');
      // The submit button label is patient_file.save_emr = "Save EMR"
      // (soap.save_emr "SAVE EMR CARD" is not used by this page).
      await page.getByRole('button', { name: /^save emr$/i }).click();

      // A successful save redirects back to the patient record.
      await expect(page).toHaveURL(new RegExp(`/dashboard/patients/${patient.id}$`), { timeout: 30_000 });

      // The note persisted as DRAFT.
      const listRes = await api.get(`/api/v1/emr/soap/patient/${patient.id}`);
      expect(listRes.ok(), `soap list failed: ${await listRes.text()}`).toBeTruthy();
      const notes = unwrap<Array<{ id: string; status: string; subjective?: string }>>(await listRes.json());
      const note = notes.find((n) => n.subjective?.includes(RUN)) ?? notes[0];
      expect(note, 'SOAP note was not persisted').toBeTruthy();
      expect(note!.status).toBe('DRAFT');

      // Sign it (API-only until the UI exposes a sign control).
      const signRes = await api.post(`/api/v1/emr/soap/${note!.id}/sign`);
      expect(signRes.ok(), `sign failed: ${await signRes.text()}`).toBeTruthy();

      // Signed state is reflected by the API.
      const signedRes = await api.get(`/api/v1/emr/soap/${note!.id}`);
      expect(signedRes.ok()).toBeTruthy();
      const signed = unwrap<{ id: string; status: string }>(await signedRes.json());
      expect(signed.status).toBe('SIGNED');

      // Immutability: editing a signed note is rejected (409 Conflict).
      const patchRes = await api.patch(`/api/v1/emr/soap/${note!.id}`, {
        data: { subjective: 'tampered after signing' },
      });
      expect(patchRes.status(), `expected 409 for signed-note edit, got ${patchRes.status()}: ${await patchRes.text()}`).toBe(409);
    } finally {
      await api.dispose();
    }
  });
});