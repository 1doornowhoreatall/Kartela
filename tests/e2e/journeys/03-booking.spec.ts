/**
 * Journey 3 — BOOKING: book an appointment for a patient and see it on the
 * calendar.
 *
 * The patient for this journey is created through the API (keeps the journey
 * focused on booking); the booking itself happens in the UI.
 */
import { expect, test } from '@playwright/test';
import type { APIRequestContext, APIResponse, Playwright } from '@playwright/test';
import { API_ORIGIN, AUTH_STATE_PATH, unwrap } from '../helpers/env';

const RUN = Date.now().toString(36);

/** Isolated API context carrying the persisted clinic-owner session. */
function authenticatedApi(playwright: Playwright): Promise<APIRequestContext> {
  return playwright.request.newContext({ baseURL: API_ORIGIN, storageState: AUTH_STATE_PATH });
}

test.describe('Journey 3 — BOOKING: book + calendar', () => {
  test('books an appointment for a patient and finds it on the calendar', async ({ page, playwright }) => {
    const api = await authenticatedApi(playwright);
    try {
      // Fresh patient for this journey.
      const patRes = await api.post('/api/v1/patients', {
        data: { full_name: `Zephyr ${RUN}`, date_of_birth: '1992-01-05', gender: 'Female' },
      });
      expect(patRes.ok(), `patient create failed: ${await patRes.text()}`).toBeTruthy();
      const patient = unwrap<{ id: string }>(await patRes.json());

      // Pick a bookable provider (DOCTOR, falling back to CLINIC_OWNER).
      const usersRes = await api.get('/api/v1/users');
      expect(usersRes.ok(), `users fetch failed: ${await usersRes.text()}`).toBeTruthy();
      const usersPayload = unwrap<unknown>(await usersRes.json());
      const users = (Array.isArray(usersPayload) ? usersPayload : (usersPayload as { data?: Array<{ id: string; role: string }> })?.data ?? []) as Array<{ id: string; role: string }>;
      const doctor = users.find((u) => u.role === 'DOCTOR') ?? users.find((u) => u.role === 'CLINIC_OWNER');
      expect(doctor, 'no doctor/owner available to book with').toBeTruthy();

      // The backend rejects bookings outside the doctor's weekly schedule
      // ("Doctor does not work on this day"). Seed a full-week schedule for the
      // chosen provider so the UI booking can succeed on any weekday.
      const schedRes = await api.post('/api/v1/availability/schedule', {
        data: {
          doctor_id: doctor!.id,
          schedules: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
            day_of_week: day,
            start_time: '00:00',
            end_time: '23:59',
            is_active: true,
          })),
        },
      });
      expect(schedRes.ok(), `availability setup failed: ${await schedRes.text()}`).toBeTruthy();
      // Book through the UI.
      await page.goto('/dashboard/appointments/new');
      const patientSelect = page.locator('select[name="patient_id"]');
      await expect(patientSelect).toBeVisible({ timeout: 20_000 });
      await expect.poll(async () => patientSelect.locator('option').count(), { timeout: 20_000 }).toBeGreaterThan(1);
      await patientSelect.selectOption(patient.id);

      const doctorSelect = page.locator('select[name="doctor_id"]');
      await expect.poll(async () => doctorSelect.locator('option').count(), { timeout: 20_000 }).toBeGreaterThan(1);
      await doctorSelect.selectOption(doctor!.id);

      // Pick a day inside the CURRENT calendar month (the month view shows it)
      // and a late time slot, derived from the run id so repeated runs do not
      // clash with each other or with seeded appointments. If the doctor
      // already has an overlapping appointment, retry on a neighbouring day.
      const now = new Date();
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      let hash = 7;
      for (const ch of RUN) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
      const pad = (n: number) => String(n).padStart(2, '0');
      const dateFor = (offset: number) => {
        const day = Math.min(Math.max(1 + (hash % 27) + offset, 1), Math.min(28, daysInMonth));
        return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(day)}`;
      };
      const candidateDates = [dateFor(0), dateFor(1), dateFor(-1)];
      // 23:00 + 30min stays inside the seeded 00:00-23:59 working window.
      await page.locator('input[name="time"]').fill('23:00');
      await page.locator('input[name="reason"]').fill(`E2E booking journey ${RUN}`);

      let bookedRes: APIResponse | undefined;
      for (const date of candidateDates) {
        await page.locator('input[name="date"]').fill(date);
        const bookedResponse = page.waitForResponse(
          (res) => res.url().includes('/api/v1/appointments') && res.request().method() === 'POST',
          { timeout: 20_000 },
        );
        await page.getByRole('button', { name: /^book$/i }).click();
        const res = await bookedResponse;
        if (res.ok()) {
          bookedRes = res;
          break;
        }
        const body = await res.text();
        if (!(res.status() === 400 && /overlap/i.test(body))) {
          throw new Error(`booking POST failed (${res.status()}): ${body}`);
        }
        // Overlapping slot on this day: fall through to the next candidate.
      }
      expect(bookedRes, 'booking never succeeded on any candidate day').toBeTruthy();
      const booked = unwrap<{ id: string }>(await bookedRes!.json());
      expect(booked?.id, 'appointment was not created').toBeTruthy();

      // The app redirects to the calendar after booking.
      await expect(page).toHaveURL(/\/dashboard\/calendar/, { timeout: 20_000 });

      // The appointment is visible on the calendar (month view shows today).
      await expect(page.getByText(/Zephyr/).first()).toBeVisible({ timeout: 20_000 });

      // And it persisted with the BOOKED status.
      const apptsRes = await api.get('/api/v1/appointments');
      expect(apptsRes.ok()).toBeTruthy();
      const apptsPayload = unwrap<unknown>(await apptsRes.json());
      const appointments = (Array.isArray(apptsPayload) ? apptsPayload : (apptsPayload as { data?: Array<{ id: string; status: string }> })?.data ?? []) as Array<{ id: string; status: string }>;
      const appointment = appointments.find((a) => a.id === booked.id);
      expect(appointment, 'booked appointment not found in /appointments').toBeTruthy();
      expect(appointment!.status).toBe('BOOKED');
    } finally {
      await api.dispose();
    }
  });
});