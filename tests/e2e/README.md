# Kartela E2E — core clinical journeys

Playwright specs automating the core clinical journeys (release criterion of the
phase-0 plan): **login → patient → booking → SOAP note + sign → invoice**.

## Layout

```
tests/e2e/
  smoke.spec.ts          # public entry + API health (existing, unchanged)
  helpers/env.ts         # shared constants, Set-Cookie parser, envelope unwrap
  setup/auth.setup.ts    # 'setup' project: API login -> .auth/clinic-owner.json
  journeys/              # 'journeys' project (authenticated, Desktop Chrome)
    01-auth.spec.ts      # session + dashboard, and UI form login
    02-patient.spec.ts   # create patient -> list (search) -> open record
    03-booking.spec.ts   # book appointment -> visible on calendar, status BOOKED
    04-soap-sign.spec.ts # create SOAP via UI -> sign via API -> 409 on edit
    05-invoice.spec.ts   # build invoice in UI -> fiscalize -> PAID + NSLF
  run-local.mjs          # cross-platform runner for the local stack
  .gitignore             # ignores .local/ (logs) and .auth/ (sessions)
```

## Auth approach

The app authenticates with an HttpOnly `accessToken` cookie (set by
`POST /api/v1/auth/login`; see `backend/src/modules/auth/auth.controller.ts`).
The `setup` project logs in **via the API** as the seeded clinic owner
(`clinic_owner@kartela.al` / `Password123!` from `backend/scripts/seed-demo-accounts.ts`),
parses the `Set-Cookie` headers and writes a Playwright `storageState`
(`tests/e2e/.auth/clinic-owner.json`). The `journeys` project reuses that
storageState for its pages and for isolated API request contexts — the standard
Playwright auth pattern. No password is ever typed except in the one test that
deliberately exercises the login form.

## Running against a local stack

1. Bring the stack up (Windows):

   ```powershell
   pwsh -File scripts/e2e-local-stack.ps1
   ```

   This starts uniquely-named containers (`kartela-e2e-pg` on port 5447,
   `kartela-e2e-redis` on 6387), applies migrations, seeds demo data, starts the
   backend on **:4000** (`NODE_ENV=development`, `APP_DOMAIN=localhost` so the
   auth cookies are scoped to `localhost`; port 4000 is forced by the frontend
   middleware CSP, which hardcodes `http://localhost:4000` as the only allowed
   cross-origin API) and the Next.js dev server on
   **:3017** with `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1`.
   Logs land in `tests/e2e/.local/`. (Linux/macOS: reproduce with the same
   commands as in `scripts/perf-baseline.sh` — docker postgres/redis,
   `prisma migrate deploy`, `npm run seed --prefix backend`, backend env vars as
   in the ps1, `npm run dev --prefix frontend -- -p 3017`.)

2. Run the journeys (from the repo root):

   ```
   npm run test:e2e:local
   ```

   Equivalent to `PLAYWRIGHT_BASE_URL=http://localhost:3017
   PLAYWRIGHT_API_URL=http://localhost:4000/api/v1 npx playwright test
   --project=setup --project=journeys`. Extra args pass through to Playwright,
   e.g. `npm run test:e2e:local -- --grep "Journey 2"`.

3. Tear down:

   ```powershell
   pwsh -File scripts/e2e-local-stack.ps1 -Down
   ```

The public smoke specs (`npm run test:e2e`, `npm run test:e2e:live`) are
unaffected — they run under the original `chromium-desktop`/`mobile-chrome`
projects against `PLAYWRIGHT_BASE_URL` (default `https://kartela.al`).

## Status (cycle 12, 2026-12-21)

All five journey specs + the auth setup pass live against the local stack
(`7 passed` in a parallel run). No journey is skipped/fixme'd.

## Known gaps / notes

- **SOAP signing has no UI.** The backend exposes `POST /emr/soap/:id/sign`
  (DRAFT → SIGNED, immutable afterwards), but the frontend never calls it
  (grep: no `/sign` usage in `frontend/src`). Journey 4 therefore creates the
  note through the SOAP editor UI and signs it through the API with the same
  session, then asserts the signed state and that editing a signed note returns
  **409 Conflict**. When a sign control lands in the UI, move that step there.
- **Register → invite → patient portal** is not automated yet: registration
  creates a bare tenant without clinic-owner onboarding, and the patient portal
  requires a separate patient account flow. The authenticated staff journeys
  above are the priority per the phase-0 test strategy.
- Journey data is namespaced with a per-run suffix (`Date.now().toString(36)`)
  so repeated runs don't collide; nothing is cleaned up (throwaway DB).
- No `data-testid` attributes were added — all selectors use roles, labels,
  `name=` attributes, or placeholders that already exist in the app.
