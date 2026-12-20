#!/usr/bin/env bash
# ==============================================================================
# Kartela.al — Audit Log Retention Cron Script
# ==============================================================================
# Triggers audit log purge via API endpoint.
# Schedule: daily at 3 AM via cron.
#
# Cron entry:
#   0 3 * * * /opt/kartela/scripts/audit-retention.sh >> /var/log/kartela-audit-retention.log 2>&1
#
# Default retention: 365 days. Override via RETENTION_DAYS env var.
# ==============================================================================
set -euo pipefail

API_URL="${API_URL:-http://localhost:4000/api/v1}"
# FIXED 2026-12-21 (Phase 0 security): fail closed instead of using a weak
# built-in default. CRON_SECRET must be provided by the environment/crontab.
if [ -z "${CRON_SECRET:-}" ] || [ "${CRON_SECRET}" = "internal-cron-secret" ]; then
  echo "[$(date -Is)] ERROR: CRON_SECRET is not set (or is the insecure default). Aborting."
  exit 1
fi
RETENTION_DAYS="${RETENTION_DAYS:-365}"
# FIXED 2026-12-21 (Phase 0 ops): the /audit/retention/purge route is JWT-protected
# and always returned 401 to these cron scripts. The cron-guarded equivalent is
# /cron/audit-purge (X-Cron-Secret auth). Retention days are read from the
# RETENTION_DAYS env/config on the server; the cron endpoint purges per policy.
ENDPOINT="${API_URL}/cron/audit-purge?retention_days=${RETENTION_DAYS}"

echo "[$(date -Is)] Triggering audit log purge (retention: ${RETENTION_DAYS}d)..."

RESPONSE=$(curl -s -f -X POST "${ENDPOINT}" \
  -H "Content-Type: application/json" \
  -H "X-Cron-Secret: ${CRON_SECRET}" \
  -w "\n%{http_code}" \
  2>/dev/null || echo "FAILED")

HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | sed '$d')

if [ "$HTTP_CODE" = "200" ]; then
  echo "[$(date -Is)] OK: ${BODY}"
else
  echo "[$(date -Is)] ERROR (HTTP $HTTP_CODE): ${BODY}"
  exit 1
fi
