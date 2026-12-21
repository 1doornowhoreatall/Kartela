#!/usr/bin/env bash
# ==============================================================================
# Kartela.al — Appointment Reminder Cron Script
# ==============================================================================
# Triggers the appointment reminder service via API endpoint.
# Schedule: every 30 minutes via cron.
#
# Cron entry:
#   */30 * * * * /opt/kartela/scripts/appointment-reminders.sh >> /var/log/kartela-reminders.log 2>&1
#
# No 3rd-party keys required — SMS gracefully falls back to stub mode.
# ==============================================================================
set -euo pipefail

API_URL="${API_URL:-http://localhost:4000/api/v1}"
# FIXED 2026-12-21 (Phase 0 security): fail closed instead of using a weak
# built-in default. CRON_SECRET must be provided by the environment/crontab.
if [ -z "${CRON_SECRET:-}" ] || [ "${CRON_SECRET}" = "internal-cron-secret" ]; then
  echo "[$(date -Is)] ERROR: CRON_SECRET is not set (or is the insecure default). Aborting."
  exit 1
fi
ENDPOINT="${API_URL}/cron/appointment-reminders"

echo "[$(date -Is)] Triggering appointment reminders..."

RESPONSE=$(curl -s -f -X POST "${ENDPOINT}" \
  -H "Content-Type: application/json" \
  -H "X-Cron-Secret: ${CRON_SECRET}" \
  -d '{}' \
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
