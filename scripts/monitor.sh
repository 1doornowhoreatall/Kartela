#!/usr/bin/env bash
# ==============================================================================
# Kartela.al — System Monitoring Script
# ==============================================================================
# Checks system health: CPU, memory, disk, Docker containers, backend health.
# Sends alerts when thresholds are breached. No 3rd-party monitoring tool required.
#
# Schedule: every 1 minute via cron.
#   * * * * * /opt/kartela/scripts/monitor.sh >> /var/log/kartela-monitor.log 2>&1
#
# Alerts are logged to stderr (captured by cron) and can be forwarded to
# Telegram/email via ALERT_WEBHOOK env var.
# ==============================================================================
set -euo pipefail

# Thresholds
CPU_THRESHOLD="${CPU_THRESHOLD:-90}"      # percent
MEM_THRESHOLD="${MEM_THRESHOLD:-90}"      # percent
DISK_THRESHOLD="${DISK_THRESHOLD:-95}"    # percent
ALERT_WEBHOOK="${ALERT_WEBHOOK:-}"        # optional webhook URL for alerts

ALERTS=""

send_alert() {
  local message="$1"
  local severity="${2:-WARNING}"
  echo "[$(date -Is)] [${severity}] ${message}" >&2
  if [ -n "$ALERT_WEBHOOK" ]; then
    curl -s -X POST "$ALERT_WEBHOOK" \
      -H "Content-Type: application/json" \
      -d "{\"severity\":\"${severity}\",\"message\":\"${message}\",\"timestamp\":\"$(date -Is)\"}" \
      >/dev/null 2>&1 || true
  fi
}

# ── CPU Check ────────────────────────────────────────────────────────────────
CPU_USAGE=$(top -bn1 | grep "Cpu(s)" | awk '{print 100 - $8}' | cut -d. -f1)
if [ -n "$CPU_USAGE" ] && [ "$CPU_USAGE" -gt "$CPU_THRESHOLD" ]; then
  ALERTS="${ALERTS}\nCPU usage at ${CPU_USAGE}% (threshold: ${CPU_THRESHOLD}%)"
  send_alert "CPU usage at ${CPU_USAGE}% (threshold: ${CPU_THRESHOLD}%)" "CRITICAL"
fi

# ── Memory Check ──────────────────────────────────────────────────────────────
MEM_USAGE=$(free | awk '/Mem:/ {printf "%.0f", $3/$2*100}')
if [ -n "$MEM_USAGE" ] && [ "$MEM_USAGE" -gt "$MEM_THRESHOLD" ]; then
  ALERTS="${ALERTS}\nMemory usage at ${MEM_USAGE}% (threshold: ${MEM_THRESHOLD}%)"
  send_alert "Memory usage at ${MEM_USAGE}% (threshold: ${MEM_THRESHOLD}%)" "CRITICAL"
fi

# ── Disk Check ────────────────────────────────────────────────────────────────
DISK_USAGE=$(df / | awk 'NR==2 {print $5}' | tr -d '%')
if [ -n "$DISK_USAGE" ] && [ "$DISK_USAGE" -gt "$DISK_THRESHOLD" ]; then
  ALERTS="${ALERTS}\nDisk usage at ${DISK_USAGE}% (threshold: ${DISK_THRESHOLD}%)"
  send_alert "Disk usage at ${DISK_USAGE}% (threshold: ${DISK_THRESHOLD}%)" "CRITICAL"
fi

# ── Docker Container Check ────────────────────────────────────────────────────
if command -v docker &>/dev/null; then
  EXPECTED_CONTAINERS="kartela-backend-1 kartela-frontend-1 kartela-postgres-1 kartela-redis-1 kartela-caddy-1"
  for container in $EXPECTED_CONTAINERS; do
    STATUS=$(docker inspect -f '{{.State.Status}}' "$container" 2>/dev/null || echo "missing")
    if [ "$STATUS" != "running" ]; then
      ALERTS="${ALERTS}\nContainer ${container} is ${STATUS} (expected: running)"
      send_alert "Container ${container} is ${STATUS} (expected: running)" "CRITICAL"
    fi
  done
fi

# ── Backend Health Check ──────────────────────────────────────────────────────
HEALTH=$(curl -s -f -o /dev/null -w "%{http_code}" http://localhost:4000/api/v1/health/live 2>/dev/null || echo "000")
if [ "$HEALTH" != "200" ]; then
  ALERTS="${ALERTS}\nBackend health check failed (HTTP ${HEALTH})"
  send_alert "Backend health check failed (HTTP ${HEALTH})" "CRITICAL"
fi

# ── Summary ──────────────────────────────────────────────────────────────────
if [ -z "$ALERTS" ]; then
  echo "[$(date -Is)] OK: All checks passed (CPU: ${CPU_USAGE}%, MEM: ${MEM_USAGE}%, DISK: ${DISK_USAGE}%)"
else
  echo "[$(date -Is)] ALERTS:"
  echo -e "$ALERTS"
fi
