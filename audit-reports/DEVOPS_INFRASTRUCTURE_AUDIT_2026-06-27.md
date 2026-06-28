# DevOps & Infrastructure Audit — Kartela.al EMR
**Date:** 2026-06-27  
**Auditor:** Hermes Agent (automated)  
**Scope:** Infrastructure, Docker, Deployment, CI/CD, Backup, Monitoring, Database ops  
**Excluded:** 3rd-party integrations  

---

## Executive Summary

The Kartela.al platform has a **solid Docker foundation** — multi-stage builds, non-root containers, resource limits, health checks, and network isolation are all in place. Backups run daily and the VPS is healthy (17/98 GB disk, 1.0/7.6 GB RAM, load 0.25). However, there are **3 CRITICAL issues** (secrets in git, no offsite backup, fail2ban disabled) and several HIGH-severity gaps around CI/CD robustness, monitoring deployment, and SSH hardening.

**Findings by severity:**
| Severity | Count |
|----------|-------|
| CRITICAL | 3 |
| HIGH | 7 |
| MEDIUM | 9 |
| LOW | 6 |

---

## CRITICAL Findings

### C1. Redis password hardcoded in git-tracked `docker/redis.conf`
**File:** `docker/redis.conf:3`  
**VPS:** `/opt/kartela/docker/redis.conf` (perms 644, world-readable)  
**Issue:** The Redis password `GCwM/Cap3NrTyXSCTDZCp8LocIAGQIJN8yO1odJWxis=` is committed to the repository in plaintext. Anyone with repo read access (including all CI runners) can see the production Redis password. The `docker-compose.prod.yml` already supports `REDIS_PASSWORD` via env var (`${REDIS_PASSWORD:?...}`), but the `redis.conf` file contains the literal password for the `requirepass` directive, creating a conflict — the compose healthcheck uses the env var, while the actual Redis server uses the hardcoded value from `redis.conf`.  
**Fix:** Remove `requirepass` from `redis.conf` and instead pass it via `redis-server --requirepass "$REDIS_PASSWORD"` in the compose command, or use a config file generated at startup from the env var. Ensure `redis.conf` is in `.gitignore` or the password is removed from git history.

### C2. No offsite backup configured — all backups local-only
**File:** `scripts/backup.sh:75-77`  
**VPS:** `/var/log/kartela-backup.log` shows `WARNING: no offsite backup configured` on every run  
**Issue:** Daily database + uploads backups run correctly (26 backup files exist, latest 68K DB + 292K uploads), but ALL backups are stored only on the same VPS at `/opt/kartela/backups/`. If the VPS disk fails or the instance is destroyed, **all data and all backups are lost**. The script supports `AWS_S3_BUCKET`, `RCLONE_REMOTE`, or `BACKUP_UPLOAD_COMMAND` but none are set in the `.env`.  
**Fix:** Configure at least one offsite destination. Recommended: create an S3-compatible bucket (AWS S3, Backblaze B2, or MinIO) and set `AWS_S3_BUCKET` in `/opt/kartela/.env`, install `aws-cli` on the VPS. Alternatively use `rclone` with any cloud storage. Verify the first offsite upload succeeds.

### C3. fail2ban disabled — SSH brute-force protection inactive
**VPS:** `systemctl is-active fail2ban` → `inactive`; `fail2ban-client status` → not running  
**Issue:** The `setup-vps.sh` script installs and enables fail2ban, but on the actual VPS it is **inactive**. Combined with `PermitRootLogin yes` and `PasswordAuthentication yes` (see H1, H2), the server is exposed to SSH brute-force attacks. The Caddy logs show active scanning from Shodan, masscan, and LeakIX bots.  
**Fix:** `systemctl enable --now fail2ban` and verify with `fail2ban-client status sshd`. Configure a jail for repeated auth failures (e.g., `maxretry=5`, `bantime=1h`).

---

## HIGH Findings

### H1. SSH allows root login with password authentication
**VPS:** `/etc/ssh/sshd_config` → `PermitRootLogin yes`, `PasswordAuthentication yes`  
**Issue:** Root login over SSH with password auth is the #1 vector for server compromise. The VPS password is also used in the CI/CD pipeline as a GitHub Secret (`VPS_PASSWORD`), widening the attack surface.  
**Fix:** Generate SSH key pairs, deploy public keys, set `PermitRootLogin prohibit-password` (or `no` + create a non-root deploy user), set `PasswordAuthentication no`, then `systemctl restart sshd`.

### H2. No Caddy access logging configured
**File:** `docker/Caddyfile` (entire file)  
**VPS:** No access log file exists; only stderr to Docker JSON driver  
**Issue:** The Caddyfile has no `log` directive for HTTP access logs. Security incidents, abuse, and traffic analysis cannot be investigated. The Caddy Docker logs are dominated by scanner noise ("aborting with incomplete response" from bot probes) rather than structured access logs.  
**Fix:** Add a `log` block to the Caddyfile site:
```
log {
  output file /data/access.log
  format json
  roll_size 100mb
  roll_keep 5
}
```
Or route to a log aggregation service.

### H3. No rate limiting on Caddy or backend API
**File:** `docker/Caddyfile`, `docker-compose.prod.yml`  
**Issue:** There is no rate limiting at the reverse proxy level. While the backend has `RATE_LIMIT_*` env vars configured, Caddy itself has no `rate_limit` or equivalent directive. This leaves the API vulnerable to abuse and DoS at the edge.  
**Fix:** Add Caddy rate limiting (via `caddy-ratelimit` plugin or `handle` with `abort`) or configure Cloudflare rate-limiting rules at the CDN edge. At minimum, add per-IP request limits on `/api/*` routes.

### H4. Monitor script exists but is NOT scheduled in cron
**File:** `scripts/monitor.sh` (well-written: CPU/mem/disk/container/health checks with webhook alerts)  
**VPS:** `/var/log/kartela-monitor.log` does not exist; `crontab -l` shows only the backup cron  
**Issue:** The monitoring script is fully built and ready, with configurable thresholds and webhook alerting, but **it is not running**. No automated health monitoring or alerting is active. The `healthcheck.sh` (watchdog) script is also not scheduled.  
**Fix:** Add to crontab:
```
* * * * * /opt/kartela/scripts/monitor.sh >> /var/log/kartela-monitor.log 2>&1
*/5 * * * * /opt/kartela/scripts/healthcheck.sh >> /var/log/kartela-watchdog.log 2>&1
```
Set `ALERT_WEBHOOK` in `.env` to a Telegram/Slack/Discord webhook.

### H5. Backup verification not scheduled; only ran once manually
**File:** `scripts/verify-backup.sh`  
**VPS:** `/var/log/kartela-backup-verify.log` has a single entry from `2026-06-25 09:36:49` (manual run)  
**Issue:** The backup verification script checks gzip integrity, table count, patient data presence, and backup age — but it is not in cron. Backups could silently corrupt without detection.  
**Fix:** Schedule daily after backup completes:
```
30 2 * * * /opt/kartela/scripts/verify-backup.sh >> /var/log/kartela-backup-verify.log 2>&1
```

### H6. Appointment reminders and audit retention cron scripts not scheduled
**Files:** `scripts/appointment-reminders.sh`, `scripts/audit-retention.sh`  
**VPS:** Neither appears in `crontab -l`  
**Issue:** The appointment reminder script (designed for every 30 min) and audit log retention purge (daily at 3 AM) are not running. This means appointment reminders are not being sent and audit logs will grow indefinitely. Both scripts use a default `CRON_SECRET=internal-cron-secret` which is weak.  
**Fix:** Add cron entries and set a strong `CRON_SECRET` in `.env`:
```
*/30 * * * * /opt/kartela/scripts/appointment-reminders.sh >> /var/log/kartela-reminders.log 2>&1
0 3 * * * /opt/kartela/scripts/audit-retention.sh >> /var/log/kartela-audit-retention.log 2>&1
```

### H7. CI/CD deploy does not run database migrations
**File:** `.github/workflows/ci-cd.yml:153-160`  
**Issue:** The deploy job runs `git pull`, `docker compose build`, `docker compose up -d`, then curls health endpoints — but **never runs `prisma migrate deploy`**. If a PR includes a migration, the new backend image will start against an unmigrated database, causing runtime errors. There is also no rollback strategy if the deploy fails after `up -d`.  
**Fix:** Add a migration step after `up -d` (backend started) but before health checks:
```yaml
script: |
  cd /opt/kartela
  git pull --ff-only
  docker compose -f docker-compose.prod.yml build
  docker compose -f docker-compose.prod.yml up -d
  docker compose -f docker-compose.prod.yml exec -T backend npx prisma migrate deploy
  curl -fsS https://api.kartela.al/api/v1/health/ready
```
Implement a rollback by tagging the previous image and keeping it for `docker compose up` if health checks fail.

---

## MEDIUM Findings

### M1. Caddyfile is world-writable (777) on VPS
**VPS:** `-rwxrwxrwx 1 1000 1000 ... /opt/kartela/docker/Caddyfile`  
**Issue:** Any user on the VPS can modify the reverse proxy configuration, enabling traffic redirection or interception.  
**Fix:** `chmod 644 /opt/kartela/docker/Caddyfile && chown root:root /opt/kartela/docker/Caddyfile`

### M2. Scripts directory is world-writable (777)
**VPS:** `drwxrwxrwx 2 1000 1000 /opt/kartela/scripts/` and multiple script files are `777`  
**Issue:** `backup.sh`, `setup-vps.sh` are world-writable. An attacker with any shell access could modify the backup script to exfiltrate the database.  
**Fix:** `chmod 755 /opt/kartela/scripts/ && chown root:root /opt/kartela/scripts/*.sh && chmod 644 /opt/kartela/scripts/setup-vps.sh`

### M3. Backend Dockerfile does not run `npm ci` (uses `npm install`)
**File:** `docker/Dockerfile.backend:11,30`  
**Issue:** Both builder and pruner stages use `npm install --no-fund --no-audit` instead of `npm ci`. This can produce non-reproducible builds and may pick up newer transitive dependencies than `package-lock.json` specifies.  
**Fix:** Change to `npm ci --no-fund --no-audit` in both stages.

### M4. No `read_only: true` on postgres, redis, or caddy containers
**File:** `docker-compose.prod.yml`  
**Issue:** Backend and frontend have `read_only: true`, but postgres, redis, and caddy do not. While postgres/redis need write access to their data dirs, they could use `read_only` with `tmpfs` for `/tmp` and `/run`. Caddy has no `read_only` at all.  
**Fix:** Add `read_only: true` to caddy with `tmpfs: [/tmp]`. For postgres/redis, consider `read_only` with explicit writable `tmpfs` mounts for `/tmp` and `/var/run`.

### M5. No `healthcheck` on Caddy container
**File:** `docker-compose.prod.yml:174-205`  
**Issue:** Caddy has no healthcheck defined, unlike all other services. Docker cannot detect if Caddy is serving requests correctly.  
**Fix:**
```yaml
healthcheck:
  test: ["CMD", "wget", "-qO-", "http://localhost:80/"]
  interval: 30s
  timeout: 5s
  retries: 3
```

### M6. Build cache bloat — 3.5 GB reclaimable, plus stale test images
**VPS:** `docker system df` shows Build Cache: 3.523 GB (796 MB reclaimable); images include `kartela-backend-test:latest` (1.26 GB) and `mcr.microsoft.com/playwright:v1.61.0-noble` (3.45 GB)  
**Issue:** Stale test images and build cache consume ~4.7 GB. The Playwright image is likely from manual testing and serves no production purpose.  
**Fix:** `docker image rm kartela-backend-test:latest mcr.microsoft.com/playwright:v1.61.0-noble` and `docker builder prune -f`. Add a cron job: `0 4 * * 0 docker builder prune -f --filter until=168h`.

### M7. CI/CD workflow lacks explicit `permissions:` block
**File:** `.github/workflows/ci-cd.yml`  
**Issue:** No `permissions:` block at the workflow or job level. GitHub Actions defaults to `GITHUB_TOKEN` with write permissions, which is unnecessary for CI build/test jobs and increases blast radius if a dependency is compromised.  
**Fix:** Add at workflow level:
```yaml
permissions:
  contents: read
```
The deploy job needs `contents: read` only.

### M8. No automated security updates enabled
**VPS:** `/etc/apt/apt.conf.d/20auto-upgrades` → `APT::Periodic::Unattended-Upgrade "0"`  
**Issue:** While `unattended-upgrades` service is active, the actual unattended upgrade is disabled (`"0"`). Security patches must be applied manually.  
**Fix:** Set `APT::Periodic::Unattended-Upgrade "1"` and configure `/etc/apt/apt.conf.d/50unattended-upgrades` to only install security updates. Reboot-critical updates should be scheduled during maintenance windows.

### M9. No `log_min_duration_statement` optimization — logs all connections
**File:** `docker/postgres-tuning.conf:28-30`  
**Issue:** `log_connections = on` and `log_disconnections = on` produce high log volume in production. For a 12 MB database with 6 connections this is fine now, but will become noisy at scale.  
**Fix:** Set `log_connections = off` and `log_disconnections = off` in production; rely on `pg_stat_activity` and connection pooling metrics instead.

---

## LOW Findings

### L1. `docker-compose.yml` (non-prod) does not exist
**Issue:** The audit request referenced `docker-compose.yml`, but only `docker-compose.prod.yml` exists. There is no dev/test override file.  
**Fix:** Create a `docker-compose.override.yml` for local development (hot reload, debug ports, test DB) to separate dev from prod concerns.

### L2. Docker Compose `restart: unless-stopped` on all services
**File:** `docker-compose.prod.yml`  
**Issue:** While reasonable, there's no restart limit. A crash-looping service will restart indefinitely.  
**Fix:** Consider `restart: unless-stopped` with a monitoring alert (already handled if H4 is fixed).

### L3. No image tagging strategy — images tagged `latest`
**VPS:** `kartela-frontend:latest`, `kartela-backend:latest`  
**Issue:** Using `latest` tags makes rollback difficult and breaks reproducibility.  
**Fix:** Tag images with git SHA or semver: `kartela-backend:${{ github.sha }}` in CI, and update compose to use the specific tag.

### L4. No database connection pooler (PgBouncer)
**VPS:** PostgreSQL `max_connections=50`, currently 6 active  
**Issue:** No connection pooling layer. Fine at current scale but will exhaust connections under load.  
**Fix:** Add PgBouncer as a sidecar container before scaling beyond ~20 concurrent users.

### L5. Only 1 GB swap on a 7.6 GB RAM VPS
**VPS:** Swap: 1.0 GB total, 55 MB used  
**Issue:** Swap is small relative to RAM. Under memory pressure (e.g., during large backup compression or multiple containers peaking), OOM killer may fire.  
**Fix:** Increase swap to 2-4 GB or add a swapfile: `fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile`.

### L6. Caddy container missing `user:` directive
**File:** `docker-compose.prod.yml:174-205`  
**Issue:** Caddy has `security_opt: no-new-privileges` and `cap_drop: ALL` but runs as root (default for `caddy:2-alpine`). It needs `NET_BIND_SERVICE` for ports 80/443, which is correctly added, but could run as a non-root user with `cap_add: NET_BIND_SERVICE` + `setcap`.  
**Fix:** Add `user: "1000:1000"` or use a Caddy image that drops privileges. Low priority since `cap_drop: ALL` + `cap_add: NET_BIND_SERVICE` limits exposure.

---

## Infrastructure Gaps

| # | Gap | Status | Priority |
|---|-----|--------|----------|
| 1 | **Offsite backup** | Not configured (all backups local) | CRITICAL |
| 2 | **Monitoring/alerting** | Script exists, not scheduled | HIGH |
| 3 | **SSH hardening** | Root + password login enabled | HIGH |
| 4 | **fail2ban** | Installed but inactive | CRITICAL |
| 5 | **Secret management** | Redis password in git | CRITICAL |
| 6 | **CI/CD migrations** | Not run during deploy | HIGH |
| 7 | **CI/CD rollback** | No automated rollback | MEDIUM |
| 8 | **Log aggregation** | No centralized logging; Caddy has no access log | HIGH |
| 9 | **Container image scanning** | Not configured (Trivy/Grype) | MEDIUM |
| 10 | **Dependency scanning** | Not configured (Dependabot/Snyk) | MEDIUM |
| 11 | **Docker Compose v2 secrets** | Using `.env` file (perms 600 ✓) instead of Docker secrets | LOW |
| 12 | **Health check dashboard** | No uptime dashboard (Uptime Kuma/Grafana) | LOW |
| 13 | **PostgreSQL point-in-time recovery** | Not configured (WAL archiving) | LOW |
| 14 | **Staging environment** | No staging; deploys go straight to prod | MEDIUM |

---

## What Was Checked

### Local files read:
- `docker-compose.prod.yml` ✓
- `docker/Caddyfile` ✓
- `docker/redis.conf` ✓
- `docker/postgres-tuning.conf` ✓
- `docker/Dockerfile.backend` ✓
- `docker/Dockerfile.frontend` ✓
- `.github/workflows/ci-cd.yml` ✓
- `scripts/backup.sh`, `verify-backup.sh`, `monitor.sh`, `healthcheck.sh`, `setup-vps.sh`, `audit-retention.sh`, `appointment-reminders.sh` ✓
- `.gitignore` ✓

### VPS checks run:
- `docker ps -a` — 5 containers, all healthy/running, 0 restarts ✓
- `df -h` — 17/98 GB (19%) ✓
- `docker system df` — 9 images, 3.5 GB build cache, 4.5 GB reclaimable ✓
- `free -h` — 1.0/7.6 GB used, 6.2 GB available ✓
- `uptime` — load 0.25, 0.11, 0.04 ✓
- `crontab -l` — only backup cron present ✓
- Backend health check — `{"status":"ok"}` ✓
- PostgreSQL: 6 connections, 12 MB DB, autovacuum running ✓
- Redis: healthy (auth works via healthcheck) ✓
- UFW: active, only 22/80/443 open ✓
- fail2ban: **inactive** ✗
- SSH config: root + password auth ✗
- Caddy logs: active scanner traffic, no access log ✗
- File permissions: Caddyfile 777, scripts 777 ✗
- Backups: 26 files, daily 2 AM, no offsite ✗
- Backup verification: ran once manually, not scheduled ✗
- Monitor script: not scheduled ✗
