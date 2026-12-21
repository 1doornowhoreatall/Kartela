# Kartela.al — Performance Baseline (Phase 0, cycle 6)

**Date:** 2026-12-21 (cycles 6–8) · **Scope:** baseline tooling + first real measured baseline · **Status:** ✅ **baseline captured** — the rate-limit blocker is resolved (limits are now env-configurable; the perf runner raises them for the throwaway stack only) · ✅ **release-gate thresholds wired** (k6 run fails on regression — see "Release gate" below) · ✅ **CI perf gate wired** (`.github/workflows/perf-gate.yml` — see "CI performance gate" below). Production defaults are unchanged (30 reads / 5 writes per minute).

This addresses the Phase 0 finding that the platform had **no performance testing**. The tooling is in place, verified, and has now produced real per-endpoint numbers (below).

## Resolved: rate limits no longer cap the load test

Earlier cycles found that the app's `GenericRateLimitGuard` (**30 reads/min + 5 writes/min** per IP, hardcoded) — plus the app-level `express-rate-limit` middleware (**200 req/15 min** general, **15/15 min** auth) — rejected the overwhelming majority of load-test requests with **429**, so naive runs measured rate-limit rejection latency, **not** endpoint performance. An early cycle-6 run that reported "15,639 requests, p99 8.0 ms" was in fact ~99% 429s — those numbers were artifacts and are **withdrawn**.

The fix (cycle 8):

1. **`GenericRateLimitGuard` limits are now environment-configurable** (`backend/src/common/guards/generic-rate-limit.guard.ts`):
   - `RATE_LIMIT_READS_PER_MIN` — default **30** (unchanged)
   - `RATE_LIMIT_WRITES_PER_MIN` — default **5** (unchanged)
   - `RATE_LIMIT_GENERIC_WINDOW_MS` — default **60000** (unchanged; distinct name on purpose so it cannot collide with the app-level `RATE_LIMIT_WINDOW_MS`)
   - Unset/empty/invalid values fall back to the defaults, so **production behavior is byte-identical unless explicitly overridden**. The limiting logic itself is untouched. Verified: compiled guard allows exactly 30 reads / 5 writes per window with no env set, and honors `RATE_LIMIT_READS_PER_MIN=3` when set.
2. **`scripts/perf-baseline.sh` raises all limits for the throwaway perf stack only** (`RATE_LIMIT_READS_PER_MIN` / `RATE_LIMIT_WRITES_PER_MIN` / `RATE_LIMIT_GENERAL_MAX` / `RATE_LIMIT_AUTH_MAX` → large values). Production is unaffected — the exports live in the runner's environment and the backend process it starts.

## Measured baseline (2026-12-21)

**Stack:** local throwaway — `postgres:16-alpine` (port 5440) + `redis:7-alpine` (6381) + backend `NODE_ENV=production` on :4100, migrations applied, demo data seeded (`clinic_owner@kartela.al`, PRO plan, seeded patients/appointments/invoices). **Rate limits raised** (see above) — both runs recorded **0 rejections of any kind** (0× 429, 0× 401/403, 0× 5xx).

### Run 1 — k6 v2.4.0 (`tests/perf/baseline.js`), 10 VUs, 30s

Load shape: 10 constant VUs; each iteration = 1× `GET /health/ready` + 3× authenticated GET, then 1s sleep. **1045 requests, 0 failures** (`http_req_failed` rate 0.0000). Aggregate p50/p95: **28.9 / 124.2 ms**.

| Endpoint | n | p50 | p95 | avg |
|----------|---|-----|-----|-----|
| `GET /health/ready` | 261 | 6.2 ms | 25.3 ms | 11.9 ms |
| `GET /patients?limit=20` | 261 | 27.8 ms | 108.6 ms | 41.8 ms |
| `GET /appointments` | 261 | 47.3 ms | 134.5 ms | 54.9 ms |
| `GET /billing/invoices?limit=20` | 261 | 55.2 ms | 146.2 ms | 66.0 ms |

> k6 2.4.0's JSON summary only computes p(90)/p(95) — it does not expose p(99) even when referenced from thresholds — so per-endpoint **p99 comes from Run 2** (raw client samples). Full raw metrics: `tests/perf/results.json`.

### Run 2 — Node smoke loader (`tests/perf/smoke-load.mjs`), 10 concurrent workers, 30s, no delay

Load shape: 10 workers, each looping the 4 paths back-to-back with no inter-request delay (higher sustained concurrency than Run 1). **2716 requests, 100% 2xx, 0× 429**. Aggregate 2xx p50/p95/p99: **111.0 / 179.6 / 199.3 ms**.

| Endpoint | n (2xx) | p50 | p95 | p99 | avg |
|----------|---------|-----|-----|-----|-----|
| `GET /health/ready` | 679 | 50.9 ms | 67.0 ms | **72.9 ms** | 50.8 ms |
| `GET /patients?limit=20` | 679 | 96.9 ms | 114.4 ms | **125.1 ms** | 97.8 ms |
| `GET /appointments` | 679 | 132.4 ms | 155.4 ms | **180.6 ms** | 131.9 ms |
| `GET /billing/invoices?limit=20` | 679 | 162.7 ms | 196.8 ms | **211.0 ms** | 165.8 ms |

Run 2 latencies are higher than Run 1 because it sustains ~2.6× the request rate (no think-time) — both shapes are recorded so regressions can be compared like-for-like.

## Release gate (thresholds)

The k6 baseline run is a **release gate**: `tests/perf/baseline.js` carries k6
thresholds derived from the measured numbers above. When any threshold is
breached, k6 exits **non-zero**, `scripts/perf-baseline.sh` propagates that
exit (logging `RELEASE GATE FAILED`), and the local/CI run fails.

### Thresholds

| Gate | Threshold | Measured value (source run) | Margin |
|------|-----------|------------------------------|--------|
| Failures | `http_req_failed: count==0` | 0 failures in both recorded runs | zero-failure expectation |
| Aggregate (backstop) | `http_req_duration p(95)<300, p(99)<500` | Run 1 agg p95 124.2 ms; Run 2 agg p99 199.3 ms | ~2.4x / ~2.5x |
| `/health/ready` | `p(95)<35, p(99)<95` | p95 25.3 ms (Run 1); p99 72.9 ms (Run 2) | ~1.3x / ~1.3x |
| `/patients` | `p(95)<145, p(99)<165` | p95 108.6 ms (Run 1); p99 125.1 ms (Run 2) | ~1.3x / ~1.3x |
| `/appointments` | `p(95)<175, p(99)<235` | p95 134.5 ms (Run 1); p99 180.6 ms (Run 2) | ~1.3x / ~1.3x |
| `/billing/invoices` | `p(95)<195, p(99)<275` | p95 146.2 ms (Run 1); p99 211.0 ms (Run 2) | ~1.3x / ~1.3x |

Mechanism: every measured request is tagged `endpoint:<canonical path>`
(query string stripped) and the per-endpoint gates key on
`http_req_duration{endpoint:...}`. The per-endpoint `Trend`/`Counter` metrics
remain the first-class per-endpoint breakdown (summary on stdout +
`tests/perf/results.json`). The old loose sanity gates (`rate<0.05`,
`p(95)<1500`, `p(99)<5000`) were replaced by the gate above.

### Margin rationale

- **~30% headroom over the measured p95** (rounded up to the nearest 5 ms):
  absorbs normal run-to-run noise on a dev machine (container scheduling,
  JIT warm-up, OS jitter) while still catching real regressions — a 30%+
  p95 slowdown on any gated endpoint fails the run.
- **p99 gates come from Run 2** because k6 2.4's summary does not expose
  p99 and Run 1 never recorded one. Run 2 sustained ~2.6x the request rate
  (no think-time), so its p99s are higher than a gate run's p99s would be —
  the p99 gates are therefore **conservative** (unlikely to false-positive,
  still bounded).
- The **aggregate** p95/p99 gates are deliberately loose (~2.4-2.5x): a
  backstop for shape-wide degradation, not the primary gate.
- `count==0` on failures keeps the measured "0 rejections" expectation: any
  4xx/5xx under the raised-limit perf stack fails the run.

### How a breach fails a run

- **`scripts/perf-baseline.sh`:** k6 exits non-zero on any breached
  threshold; the script logs `RELEASE GATE FAILED` and exits non-zero
  (stack teardown still runs via the EXIT trap). The Node smoke fallback
  has **no gate** — it is observational only; install k6 for gating
  (`winget install -e --id GrafanaLabs.k6`).
- **Direct k6 runs:** `k6 run tests/perf/baseline.js` exits non-zero on any
  breached threshold; k6's summary marks each breached threshold `FAIL`.
- **CI (`.github/workflows/perf-gate.yml`):** the k6 step has no
  `continue-on-error`, so the same non-zero exit turns the workflow run red
  (see "CI performance gate" below).

### Re-baselining when the numbers legitimately shift

1. Re-run the baseline with the recorded shape:
   `PERF_VUS=10 PERF_DURATION=30s bash scripts/perf-baseline.sh`.
2. Confirm the shift is legitimate (intentional feature, dataset/hardware
   change, dependency bump) — not a regression under investigation.
3. Record the new per-endpoint numbers in this document.
4. Update the thresholds in `tests/perf/baseline.js` in the **same commit**
   (same ~30% margin rule) so the gate and the documented baseline never
   drift apart.

### Tooling fixes needed to get here (cycle 8)

- **k6 v2 cookie shape:** k6 ≥ 2.x returns `res.cookies.<name>` as an **array of cookie objects**, not a string. The old extraction produced a truthy non-string token → every authenticated request sent `Bearer [object Object]` → 885× **401**. `baseline.js` now handles string/array/object shapes.
- **Missing `plans` rows:** `SubscriptionGuard` 403s any `@RequireFeature` route (e.g. `/billing/*`) when the tenant's plan row doesn't exist, and the demo seed creates none → `/billing/invoices` was unreachable (403 "Subscription plan not found") regardless of rate limits. `perf-baseline.sh` now upserts a demo **PRO** plan (all features enabled) into the throwaway DB. Worth deciding separately whether the product seed should create plan rows too. *(Superseded in cycle 9: `backend/scripts/seed-demo-accounts.ts` now seeds the full plan catalog — FREE/BASIC/PRO/PREMIUM/ENTERPRISE, all features enabled — so `npm run seed` alone is sufficient; the CI perf gate relies on the seed, and the runner-side upsert remains as an idempotent belt-and-braces.)*
- **k6 install:** `winget install -e --id GrafanaLabs.k6` (note: the id is `GrafanaLabs.k6`, not `Grafana.k6`). v2.4.0 installed at `C:\Program Files\k6\k6.exe`.

## CI performance gate (GitHub Actions)

The k6 baseline is wired into CI as a **separate workflow** —
`.github/workflows/perf-gate.yml` — so it never slows down or blocks PR CI
(`ci-cd.yml`), which stays the fast gate for every pull request.

### Trigger choice

Perf runs are heavy (full dependency install + backend build + seed + a 30s
load run ≈ 8–15 min of runner time), so they deliberately do **not** run on
every PR. The workflow triggers on:

| Trigger | When | Why |
|---------|------|-----|
| `push` to `main` | every merge to the release branch | catches latency regressions that landed on main |
| `workflow_dispatch` | manual, from the Actions tab | run the gate on demand / verify a re-baseline on any branch |
| `schedule` — `0 3 * * 0` (Sundays 03:00 UTC) | weekly | catches drift on a quiet branch; GitHub only runs scheduled workflows from the default branch |

### What the job does

1. Starts **service containers** `postgres:16-alpine` + `redis:7-alpine`
   (same health-checked configuration as the CI backend job) — no
   docker-in-docker.
2. Installs root deps (prisma CLI) and backend deps (`npm ci`, npm-cached),
   generates the Prisma client, applies migrations
   (`npx prisma migrate deploy --schema=prisma/schema.prisma`) and seeds demo
   data (`npm run seed --prefix backend`). The seed creates the **PRO plan
   row**, so SubscriptionGuard-gated paths (`/billing/*`) don't 403.
3. Builds and starts the backend (`node backend/dist/main.js`, port 4000)
   with the **rate limits raised** via `RATE_LIMIT_READS_PER_MIN` /
   `RATE_LIMIT_WRITES_PER_MIN` / `RATE_LIMIT_GENERAL_MAX` /
   `RATE_LIMIT_AUTH_MAX` job env vars — the same overrides
   `scripts/perf-baseline.sh` applies locally. They affect only this job's
   backend process; production defaults are unchanged.
4. Installs **k6 v2.4.0** (pinned via the `K6_VERSION` env var) by extracting
   the official `grafana/k6` release tarball for `linux-amd64`.
5. Runs the gate: `BASE_URL=http://localhost:4000/api/v1 k6 run
   tests/perf/baseline.js`.

### How a breach fails

k6 exits **non-zero** when any threshold in `tests/perf/baseline.js` is
breached (or the run errors). The step propagates that exit code — there is
no `continue-on-error` and no `|| true` — so the job (and the workflow run)
fails. On failure the job also tails the backend log for diagnostics; the
per-endpoint metrics (`tests/perf/results.json`, written by the script's
`handleSummary`) are uploaded as the `perf-gate-results` artifact on every
run, pass or fail.

### Running it manually / re-baselining in CI

- **Manual run:** Actions tab → *Kartela Perf Gate (k6)* → **Run workflow**
  (`workflow_dispatch` works on any branch, including a PR branch).
- **Re-baselining:** same rule as locally — record the new numbers in this
document and update the thresholds in `tests/perf/baseline.js` in the **same
commit** (~30% margin rule), then verify with a manual dispatch run before
merging to main. The CI gate measures on GitHub-hosted runners, which are
slower than the dev-machine baseline host: if a gate fails only in CI, first
check whether the breach is real (compare against the CI artifact numbers)
before relaxing a threshold — a legitimate platform shift needs a documented
re-baseline, not a silent threshold bump.

## What was verified (tooling + auth path)

- **Login works end-to-end:** the access token is an HttpOnly `accessToken` cookie (removed from the JSON body); the perf scripts extract it from `Set-Cookie` (k6: `res.cookies.accessToken[0].value`; Node: `headers.getSetCookie()`). Verified: `logged in as clinic_owner@kartela.al` against the seeded demo stack.
- **All target paths reachable with 2xx:** `/health/ready`, `/patients?limit=20`, `/appointments`, `/billing/invoices?limit=20`.

| Path | Auth | Reachable | Notes |
|------|------|-----------|-------|
| `GET /health/ready` | none | ✅ | public readiness probe |
| `GET /patients?limit=20` | clinic_owner | ✅ | tenant-scoped list |
| `GET /appointments` | clinic_owner | ✅ | tenant-scoped list |
| `GET /billing/invoices?limit=20` | clinic_owner | ✅ | tenant-scoped list; requires a `plans` row (SubscriptionGuard) |

## How to run

### Option A — automated local stack (recommended)
```bash
bash scripts/perf-baseline.sh
```
Brings up a **throwaway** stack (uniquely-named containers `kartela-perf-pg` / `kartela-perf-redis` + a perf-only database), applies migrations, seeds demo data + the demo PRO plan, builds + starts the backend **with rate limits raised for the perf stack only**, then runs k6 if installed (else the dependency-free Node smoke loader). Tears everything down on exit. Never touches an existing database.

Tunables: `PERF_VUS`, `PERF_DURATION` (k6), `SMOKE_VUS`, `SMOKE_DURATION_SEC`, `SMOKE_DELAY_MS` (Node), `SKIP_TEARDOWN=1` (leave the stack up).

### Option B — k6 directly (once the backend is running)
```bash
# install k6:  winget install -e --id GrafanaLabs.k6   (or https://k6.io/docs/get-started/installation/)
BASE_URL=http://localhost:4000/api/v1 k6 run tests/perf/baseline.js
```

### Option C — dependency-free smoke load (no k6, backend already running)
```bash
BASE_URL=http://localhost:4000/api/v1 node tests/perf/smoke-load.mjs
```

Note: when pointing at a stack with DEFAULT rate limits, sustained runs will be dominated by 429s (30 reads/min per IP). The scripts' raised limits exist precisely to avoid that; Run 2-style numbers require the overrides.

## Files
- `tests/perf/baseline.js` — k6 scenario: login (setup) + health/ready, patients, appointments, invoices; per-endpoint `Trend`/`Counter` metrics (first-class per-endpoint breakdown); `endpoint` request tag + tag-keyed k6 thresholds = the **release gate** (see "Release gate"); writes `tests/perf/results.json` + a per-endpoint summary.
- `tests/perf/smoke-load.mjs` — Node-built-in-fetch concurrency loader (no k6 required); health + authenticated paths; per-path p50/p95/**p99** over 2xx samples (k6 2.4 summary lacks p99).
- `scripts/perf-baseline.sh` — orchestrates the throwaway stack + runner; raises all rate limits for the perf stack only.
- `.github/workflows/perf-gate.yml` — CI release gate: service-container PG+Redis, migrated/seeded/built backend with raised rate limits, k6 v2.4.0 against `tests/perf/baseline.js`; threshold breach fails the run (see "CI performance gate").

## Observations & follow-ups
- The health/readiness endpoint is fast (p50 ≈ 6 ms under k6 load) — expected, it is a `SELECT 1`-style probe.
- The authenticated clinical read paths scale predictably with the seeded demo data (≈20–100 rows per list): patients p95 ≈ 109 ms, appointments ≈ 135 ms, invoices ≈ 146 ms at 10 VUs with think-time; p99 ≤ 211 ms at ~2.6× higher sustained rate. Watch for: N+1 queries on list endpoints, missing indexes on `tenant_id` + filter columns, and the in-memory aggregation in `billing.getPatientBalances` (loads all tenant invoices into memory — fine at clinic scale, revisit if volume grows).
- Re-run this baseline before each release: the k6 run is now a hard release gate (threshold breach = non-zero exit — see "Release gate"). Record any re-baselined numbers here (or in `tests/perf/results.json`).

## Caveats
- Baseline only: 10 VUs / 30s on a single dev-machine container is **not** a load or stress test. Do not read these as SLOs.
- Measured on the dev host (Windows, Node v22.23.4, k6 v2.4.0) against a local PostgreSQL 16 container; production hardware will differ.
- Demo dataset is small (seeded); per-row costs will differ on real tenant volumes.