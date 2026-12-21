#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${PROJECT_DIR:-/opt/kartela}"
COMPOSE_FILE="$PROJECT_DIR/docker-compose.prod.yml"
DISK_WARN_PCT="${DISK_WARN_PCT:-85}"

get_env() {
  local key="$1" value=""
  if [ -f "$PROJECT_DIR/.env" ]; then
    value=$(grep -E "^${key}=" "$PROJECT_DIR/.env" | tail -1 | cut -d= -f2- \
      | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//" || true)
  fi
  printf '%s' "$value"
}

APP_DOMAIN="${APP_DOMAIN:-$(get_env APP_DOMAIN)}"
API_DOMAIN="${API_DOMAIN:-$(get_env API_DOMAIN)}"
APP_DOMAIN="${APP_DOMAIN:-kartela.al}"
API_DOMAIN="${API_DOMAIN:-api.kartela.al}"
FRONTEND_URL="${FRONTEND_URL:-https://${APP_DOMAIN}}"
API_READY_URL="${API_READY_URL:-https://${API_DOMAIN}/api/v1/health/ready}"
CURL_RESOLVE=(-k --resolve "${APP_DOMAIN}:443:127.0.0.1" --resolve "${API_DOMAIN}:443:127.0.0.1")

failures=()
cd "$PROJECT_DIR"

if ! docker compose -f "$COMPOSE_FILE" ps --format json >/tmp/kartela-compose-ps.jsonl 2>/tmp/kartela-compose-ps.err; then
  failures+=("docker compose ps failed: $(cat /tmp/kartela-compose-ps.err)")
else
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    name=$(printf '%s' "$line" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("Name","unknown"))')
    state=$(printf '%s' "$line" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("State","unknown"))')
    health=$(printf '%s' "$line" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("Health",""))')
    if [ "$state" != "running" ] || { [ -n "$health" ] && [ "$health" != "healthy" ]; }; then
      failures+=("container $name state=$state health=${health:-none}")
    fi
  done < /tmp/kartela-compose-ps.jsonl
fi

api_code=$(curl -sS "${CURL_RESOLVE[@]}" -o /tmp/kartela-api-ready.txt -w '%{http_code}' "$API_READY_URL" || echo 000)
if [ "$api_code" != "200" ]; then
  failures+=("API readiness $API_READY_URL returned HTTP $api_code: $(head -c 300 /tmp/kartela-api-ready.txt 2>/dev/null)")
fi

front_code=$(curl -sS "${CURL_RESOLVE[@]}" -o /dev/null -w '%{http_code}' "$FRONTEND_URL" || echo 000)
if [ "$front_code" != "200" ]; then
  failures+=("frontend $FRONTEND_URL returned HTTP $front_code")
fi

disk_pct=$(df -P "$PROJECT_DIR" | awk 'NR==2 {gsub(/%/, "", $5); print $5}')
if [ "${disk_pct:-0}" -ge "$DISK_WARN_PCT" ]; then
  failures+=("disk usage ${disk_pct}% >= ${DISK_WARN_PCT}%")
fi

if [ "${#failures[@]}" -gt 0 ]; then
  echo "Kartela watchdog alert ($(date -Is))"
  printf -- '- %s\n' "${failures[@]}"
  echo
  docker compose -f "$COMPOSE_FILE" ps || true
  exit 2
fi

if [ "${VERBOSE:-0}" = "1" ]; then
  echo "Kartela OK ($(date -Is)): frontend=$front_code api=$api_code disk=${disk_pct}%"
fi
