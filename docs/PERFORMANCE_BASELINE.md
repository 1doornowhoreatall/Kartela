# Kartela.al — Performance Baseline (Phase 0, cycle 6)

**Date:** 2026-12-21 · **Scope:** first measured baseline · **Status:** health-endpoint baseline captured; authenticated-path baseline pending a working seeded login.

This addresses the Phase 0 finding that the platform had **no performance testing**. It establishes a repeatable baseline so regressions can be caught before production.

## What was measured

| Endpoint | Auth | VUs | Duration | Requests | p50 | p95 | p99 | Notes |
|----------|------|-----|----------|----------|-----|-----|-----|-------|
| `GET /api/v1/health/ready` | none | 3 | 10s | **15,639** | **1.6 ms** | **3.7 ms** | **8.0 ms** | Node smoke loader; 0 failures |

The authenticated read paths (`/patients`, `/appointments`, `/billing/invoices`) are wired into the k6 script but were **not** measured in this run: the smoke loader's login returned HTTP 400 because it posted `{email}` while the login DTO expects `{identifier}`. **Fixed** in `tests/perf/baseline.js` and `tests/perf/smoke-load.mjs` (now send `identifier`); the authenticated baseline should be captured on the next run once the demo seed provides a known login.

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
