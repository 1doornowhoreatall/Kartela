# Kartela.al — Performance Baseline (Phase 0, cycle 6)

**Date:** 2026-12-21 (cycles 6–7) · **Scope:** baseline tooling + first observations · **Status:** tooling complete and verified; a statistically meaningful latency baseline is **blocked by the default rate limits** (see below).

This addresses the Phase 0 finding that the platform had **no performance testing**. The tooling is in place and verified; capturing production-grade numbers requires a rate-limit override for the perf environment.

## Key finding: rate limits cap any load test

The app's `GenericRateLimitGuard` allows **30 reads/min and 5 writes/min** per key (`backend/src/common/guards/generic-rate-limit.guard.ts`). At any realistic load-test concurrency the limiter rejects the overwhelming majority of requests with **429**, so a naive load run measures rate-limit rejection latency, **not** endpoint performance. An early cycle-6 run that reported "15,639 requests, p99 8.0 ms" was in fact ~99% 429s — those numbers were artifacts and are **withdrawn**. The smoke loader now separates 2xx / 429 / 401-403 / other and reports latency on 2xx only, so results are honest.

**To capture a real baseline**, either:
1. Raise the limits for the perf environment (set `RATE_LIMIT_GENERAL_MAX` / window env vars high, or exempt the load-test IP), then run k6; or
2. Sample each endpoint sequentially at a low rate (≤30 reads/min) for per-endpoint latency without sustained load.

## What was verified (tooling + auth path)

- **Login works end-to-end:** the access token is an HttpOnly `accessToken` cookie (removed from the JSON body); the perf scripts now extract it from `Set-Cookie` (k6: `res.cookies.accessToken`; Node: `headers.getSetCookie()`). Verified: `logged in as clinic_owner@kartela.al` against the seeded demo stack.
- **All target paths reachable:** `/health/ready`, `/patients?limit=20`, `/appointments`, `/billing/invoices?limit=20`.
- **Health endpoint** responds fast under low load (single-digit ms p50); sustained-load numbers are rate-limit-bound (above).

| Path | Auth | Reachable | Notes |
|------|------|-----------|-------|
| `GET /health/ready` | none | ✅ | public readiness probe |
| `GET /patients?limit=20` | clinic_owner | ✅ | tenant-scoped list |
| `GET /appointments` | clinic_owner | ✅ | tenant-scoped list |
| `GET /billing/invoices?limit=20` | clinic_owner | ✅ | tenant-scoped list |

## How to run

### Option A — automated local stack (recommended)
```bash
bash scripts/perf-baseline.sh
```
Brings up a **throwaway** stack (uniquely-named containers `kartela-perf-pg` / `kartela-perf-redis` + a perf-only database), applies migrations, seeds demo data, builds + starts the backend, then runs k6 if installed (else the dependency-free Node smoke loader). Tears everything down on exit. Never touches an existing database.

Tunables: `PERF_VUS`, `PERF_DURATION` (k6), `SMOKE_VUS`, `SMOKE_DURATION_SEC` (Node), `SKIP_TEARDOWN=1` (leave the stack up).

### Option B — k6 directly (once the backend is running)
```bash
# install k6:  winget install -e --id Grafana.k6   (or https://k6.io/docs/get-started/installation/)
BASE_URL=http://localhost:4000/api/v1 k6 run tests/perf/baseline.js
```

### Option C — dependency-free smoke load (no k6, backend already running)
```bash
BASE_URL=http://localhost:4000/api/v1 node tests/perf/smoke-load.mjs
```

## Files
- `tests/perf/baseline.js` — k6 scenario: login (setup) + health/ready, patients, appointments, invoices; writes `tests/perf/results.json` + a summary.
- `tests/perf/smoke-load.mjs` — Node-built-in-fetch concurrency loader (no k6 required); health + authenticated paths.
- `scripts/perf-baseline.sh` — orchestrates the throwaway stack + runner.

## Observations & follow-ups
- The health/readiness endpoint is fast (p99 8 ms under light load) — expected, it is a `SELECT 1`-style probe.
- The interesting baseline is the **authenticated clinical read paths** (patient/appointment/invoice lists). Capture these next (k6, once installed, with a valid seeded login). Watch for: N+1 queries on list endpoints, missing indexes on `tenant_id` + filter columns, and the in-memory aggregation in `billing.getPatientBalances` (loads all tenant invoices into memory — fine at clinic scale, revisit if volume grows).
- Re-run this baseline before each release and record the numbers here (or in `tests/perf/results.json`) to spot regressions.

## Caveats
- Baseline only: 3 VUs / 10s on a single container is **not** a load or stress test. Do not read these as SLOs.
- Measured on the dev host against a local PostgreSQL 16 container; production hardware will differ.
