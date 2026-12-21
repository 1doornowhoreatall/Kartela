# E2E CI Gate — Playwright clinical journeys in GitHub Actions

Workflow: [.github/workflows/e2e-gate.yml](../.github/workflows/e2e-gate.yml) — runs the
**existing** core-journey E2E specs (`tests/e2e/journeys/01-auth` … `05-invoice`) plus the
API auth `setup` project as a regression gate. The harness
(`tests/e2e/run-local.mjs`, `tests/e2e/helpers/env.ts`, `tests/e2e/setup/auth.setup.ts`)
and `playwright.config.ts` are reused as-is — nothing was rewritten for CI.

## Triggers

| Trigger | When | Why |
|---|---|---|
| `push` to `main` | every merge to the release branch | gate releases on real clinical journeys |
| `workflow_dispatch` | manual | re-verification / debugging |
| `schedule` | weekly, Sun 03:30 UTC (offset from the 03:00 perf gate) | catches drift on a quiet branch |

E2E in CI is **heavy**, so it deliberately does **not** run on pull requests.
(GitHub only runs `schedule` workflows from the default branch.)

## What the job does

1. Starts throwaway service containers: `postgres:16-alpine` + `redis:7-alpine`
   (same health-check config as the perf gate).
2. `npm ci` for root + backend + frontend, `prisma generate`,
   `prisma migrate deploy`, demo seed (creates `clinic_owner@kartela.al`,
   the credentials the journeys log in with).
3. Builds + starts the **backend on :4000** and waits for
   `/api/v1/health/ready`.
4. Builds + starts the **Next.js frontend on :3017** (`next build` +
   `next start`) and waits for `/login`.
5. `npx playwright install --with-deps chromium`, then
   `node tests/e2e/run-local.mjs` (which runs
   `playwright test --project=setup --project=journeys`).
6. On failure: dumps backend/frontend logs; `if: always()` uploads the
   Playwright HTML report (`playwright-report/`) and traces/screenshots
   (`test-results/`) as artifact `e2e-gate-playwright-report` (14-day retention).

## Port / CSP alignment (the real local gotcha)

- `frontend/src/middleware.ts` builds a CSP whose `connect-src` allows only
  `self`, **`http://localhost:4000`**, `https://api.kartela.al`, Google and
  Jitsi. The browser therefore may only call the API at **`localhost:4000`** —
  the CI backend runs there (`PORT: 4000`).
- The frontend runs on **:3017** (the harness default in
  `tests/e2e/run-local.mjs`), and `FRONTEND_ORIGIN=http://localhost:3017` is
  passed to the backend so its CORS allowlist covers the page origin.
- `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1` is set in the job env
  **before** `next build` — Next.js inlines `NEXT_PUBLIC_*` at build time
  (`frontend/src/lib/api-client.ts`), so a runtime-only value would not reach
  the client bundle.
- `NODE_ENV=development` mirrors the proven local stack
  (`scripts/e2e-local-stack.ps1`): auth cookies stay non-`Secure` and the
  backend CORS allowlist additionally accepts `localhost:3000` /
  `127.0.0.1:3000`.
- Rate limits are raised (`RATE_LIMIT_*`) for this job only, same overrides
  the local stack uses; production defaults are untouched.

## How a failure fails the job

The gate step is a plain `run: node tests/e2e/run-local.mjs` with **no
continue-on-error and no shell-true fallback**. Playwright exits non-zero if any
journey (or the auth setup) fails after retries, which fails the job and marks
the run red. Backend/frontend readiness loops also `exit 1` if the stack never
comes up. Note: `playwright.config.ts` sets `retries: 2` under CI, so a
genuinely flaky journey may pass on retry — the job still fails when the
journey fails all attempts.

## Runtime / cost

- Typical job: **~15-25 min** on `ubuntu-latest` (3x `npm ci`, Next.js build,
  backend build, browser install, 5 journeys). Job cap: 45 min
  (`timeout-minutes`).
- Runs at most: 1 per push to `main` + weekly + manual dispatches.
  `concurrency` cancels an in-progress run when a new push lands.
- Uses standard GitHub-hosted runner minutes; no external services.

## Running the same journeys locally

See [tests/e2e/README.md](../tests/e2e/README.md). Quick path on Windows:

```powershell
pwsh -File scripts/e2e-local-stack.ps1   # PG/Redis containers, migrate, seed, backend :4000, frontend :3017
npm run test:e2e:local                    # playwright setup + journeys
pwsh -File scripts/e2e-local-stack.ps1 -Down
```

CI uses the same env contract (`PLAYWRIGHT_BASE_URL`, `PLAYWRIGHT_API_URL`),
so a local run reproduces the gate almost exactly.
