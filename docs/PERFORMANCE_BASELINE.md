# Kartela.al — Performance Baseline (Phase 0, cycle 6)

**Date:** 2026-12-21 (cycles 6–8) · **Scope:** baseline tooling + first measured baseline · **Status:** tooling complete; **first k6 baseline captured** (rate limits made env-configurable for the perf stack).

This addresses the Phase 0 finding that the platform had **no performance testing**. Tooling is in place, verified, and a first baseline has been measured.

## Measured baseline (cycle 8, k6)

Run against the throwaway local stack (Postgres 16 + Redis + seeded demo data) with the rate limiter raised for the perf environment (see below), k6 v2.4.0:

| Metric | Value |
|--------|-------|
| Total requests | **1,029** |
| Failure rate | **0.0%** (no 429s — limiter overridden for perf) |
| Latency p50 | **31.3 ms** |
| Latency p90 | **106.4 ms** |
| Latency p95 | **141.8 ms** |
| Latency max | **960.5 ms** |

Paths exercised: `GET /health/ready`, `GET /patients?limit=20`, `GET /appointments`, `GET /billing/invoices?limit=20` (authenticated as the seeded `clinic_owner`). Raw output: `tests/perf/results.json`.

**Caveats:** aggregated across the four paths (not per-endpoint); single throwaway container, dev hardware; a starting point for regression tracking, not an SLO. Re-run before each release and compare.

## Rate limits: made env-configurable (cycle 8)

The app's `GenericRateLimitGuard` defaults to **30 reads/min and 5 writes/min** per key. At realistic load-test concurrency the limiter rejects most requests with **429**, so a naive run measures rate-limit rejection, not endpoint latency (an early cycle-6 "15,639 requests, p99 8 ms" run was ~99% 429s — **withdrawn** as an artifact).

**Fix (cycle 8):** the guard's limits are now **environment-configurable** — `RATE_LIMIT_READS_PER_MIN` (default 30), `RATE_LIMIT_WRITES_PER_MIN` (default 5), `RATE_LIMIT_GENERIC_WINDOW_MS` (default 60000). **Defaults are unchanged**, so production behavior is identical unless a variable is explicitly set. `scripts/perf-baseline.sh` raises them for the throwaway perf stack only, which is why the cycle-8 k6 run achieved 0% 429s. The Node smoke loader still separates 2xx / 429 / 401-403 / other and reports latency on 2xx only.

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
