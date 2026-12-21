#!/usr/bin/env bash
# =============================================================================
# Kartela.al — performance baseline runner (Phase 0 cycle 6).
#
# Brings up a LOCAL throwaway stack (Postgres 16 + Redis + backend), applies
# migrations, seeds demo data, and runs the performance baseline:
#   - k6 (tests/perf/baseline.js) if k6 is installed, else
#   - a dependency-free Node smoke load (tests/perf/smoke-load.mjs).
#
# It NEVER touches an existing database: uniquely-named perf containers
# (kartela-perf-pg / kartela-perf-redis) + a perf-only database, dropped on exit.
# Safe to re-run. Skip teardown with SKIP_TEARDOWN=1.
#
# RELEASE GATE: when k6 is present, its thresholds in tests/perf/baseline.js
# ARE the release gate - a threshold breach makes k6 exit non-zero and this
# script exits non-zero with "RELEASE GATE FAILED" (CI / local runs fail).
# The Node smoke fallback is observational only (it has no gate) - install k6
# to get gating. See docs/PERFORMANCE_BASELINE.md, "Release gate".
# =============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

PG_CONTAINER=kartela-perf-pg
REDIS_CONTAINER=kartela-perf-redis
PG_PORT="${PERF_PG_PORT:-5440}"
REDIS_PORT="${PERF_REDIS_PORT:-6381}"
BACKEND_PORT="${PERF_BACKEND_PORT:-4100}"
PG_PASSWORD=perf_local_password
PERF_DB=kartela_perf
BASE_URL="http://localhost:${BACKEND_PORT}/api/v1"

log() { printf "%s %s\n" "$(date -u +%H:%M:%S)" "$*"; }

cleanup() {
  if [ "${SKIP_TEARDOWN:-0}" = "1" ]; then
    log "SKIP_TEARDOWN=1 - leaving stack up (backend on :$BACKEND_PORT)."
    return
  fi
  log "Tearing down perf stack..."
  [ -n "${BACKEND_PID:-}" ] && kill "$BACKEND_PID" 2>/dev/null || true
  docker rm -f "$PG_CONTAINER" "$REDIS_CONTAINER" 2>/dev/null || true
}
trap cleanup EXIT

command -v docker >/dev/null || { echo "docker is required"; exit 1; }

log "Starting Postgres 16 + Redis (perf containers)..."
docker run -d --name "$PG_CONTAINER" -e POSTGRES_PASSWORD="$PG_PASSWORD" -e POSTGRES_DB="$PERF_DB" -p "${PG_PORT}:5432" postgres:16-alpine >/dev/null
docker run -d --name "$REDIS_CONTAINER" -p "${REDIS_PORT}:6379" redis:7-alpine >/dev/null

for i in $(seq 1 30); do
  if docker exec "$PG_CONTAINER" pg_isready -U postgres >/dev/null 2>&1; then break; fi
  sleep 1
done

export DATABASE_URL="postgresql://postgres:${PG_PASSWORD}@localhost:${PG_PORT}/${PERF_DB}?schema=public"
export REDIS_HOST=localhost
export REDIS_PORT="${REDIS_PORT}"
export REDIS_PASSWORD=""
export NODE_ENV=production
export PORT="${BACKEND_PORT}"
export JWT_SECRET=perf-baseline-jwt-secret-change-me
export REFRESH_JWT_SECRET=perf-baseline-refresh-secret
export ADMIN_JWT_SECRET=perf-baseline-admin-secret
export PRESCRIPTION_SIGNING_KEY=perf-baseline-prescription-key
export MFA_ENCRYPTION_KEY=perf-baseline-mfa-key-32bytes-long
export FRONTEND_ORIGIN=http://localhost:3000

# Raise ALL rate limits for this THROWAWAY perf stack only, so the baseline
# measures endpoint latency instead of 429 rejections. These exports live in
# this script's environment (and the backend process it starts) - production
# is unaffected: code defaults remain 30 reads / 5 writes per minute (generic
# guard) and 200 requests / 15 min (app-level express-rate-limit).
export RATE_LIMIT_READS_PER_MIN="${RATE_LIMIT_READS_PER_MIN:-100000}"
export RATE_LIMIT_WRITES_PER_MIN="${RATE_LIMIT_WRITES_PER_MIN:-100000}"
export RATE_LIMIT_GENERAL_MAX="${RATE_LIMIT_GENERAL_MAX:-100000}"
export RATE_LIMIT_AUTH_MAX="${RATE_LIMIT_AUTH_MAX:-1000}"

log "Applying migrations..."
npx prisma migrate deploy --schema=prisma/schema.prisma

log "Seeding demo data..."
npm run seed --prefix backend 2>&1 | tail -3 || log "seed reported an error (continuing)"

# The demo account seed does not create Plan rows, but SubscriptionGuard
# 403s any @RequireFeature route (e.g. /billing/*) when the tenant's plan is
# missing. Insert a demo PRO plan into the THROWAWAY perf DB so feature-gated
# baseline paths are measurable. Idempotent (upsert on plan name).
log "Seeding demo PRO plan (needed by SubscriptionGuard)..."
docker exec -i "$PG_CONTAINER" psql -U postgres -d "$PERF_DB" -v ON_ERROR_STOP=1 >/dev/null <<'SQL'
INSERT INTO plans (id, name, display_name_sq, display_name_en, price_monthly, price_yearly, max_users, max_patients, max_storage_mb, features, is_active, sort_order, created_at, updated_at)
VALUES (
  'f11eb4cd-9f76-4d2a-8d1c-dfdf42b0a900', 'PRO', 'Profesional', 'Professional',
  4900, 49000, 50, 10000, 5120,
  '{"billing": true, "ai_assist": true, "imaging": true, "telemedicine": true, "lab": true}',
  true, 1, now(), now()
)
ON CONFLICT (name) DO UPDATE SET features = EXCLUDED.features;
SQL

log "Building backend..."
npm run build --prefix backend >/dev/null 2>&1 || { echo "backend build failed"; exit 1; }

log "Starting backend on :$BACKEND_PORT..."
node backend/dist/main.js &
BACKEND_PID=$!

READY=0
for i in $(seq 1 40); do
  if curl -fsS "${BASE_URL}/health/ready" >/dev/null 2>&1; then READY=1; break; fi
  sleep 1
done
if [ "$READY" != "1" ]; then
  echo "backend did not become ready"
  wait "$BACKEND_PID" 2>/dev/null || true
  exit 1
fi
log "Backend ready."

# Locate k6: PATH first, then the default Windows install location (k6 is
# often installed but not on PATH, e.g. winget's "C:\Program Files\k6").
K6_BIN="$(command -v k6 2>/dev/null || true)"
if [ -z "$K6_BIN" ]; then
  for candidate in \
    "/c/Program Files/k6/k6.exe" \
    "/mnt/c/Program Files/k6/k6.exe" \
    "$PROGRAMFILES/k6/k6.exe"; do
    if [ -n "$candidate" ] && [ -x "$candidate" ]; then K6_BIN="$candidate"; break; fi
  done
fi

if [ -n "$K6_BIN" ]; then
  log "Running k6 baseline (RELEASE GATE: threshold breach fails this script)..."
  if ! BASE_URL="${BASE_URL}" "$K6_BIN" run tests/perf/baseline.js; then
    log "RELEASE GATE FAILED: a k6 threshold was breached (or the run errored) - see output above."
    log "Thresholds + rationale: docs/PERFORMANCE_BASELINE.md, \"Release gate\"."
    exit 1
  fi
  log "Release gate PASSED: all k6 thresholds met."
else
  log "k6 not found - running Node smoke load (observational only; NO gate applies)."
  log "Install k6 (winget install -e --id GrafanaLabs.k6) to enable the release gate."
  BASE_URL="${BASE_URL}" node tests/perf/smoke-load.mjs || true
fi

log "Baseline complete."
