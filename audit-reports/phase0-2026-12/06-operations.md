# Phase 0 — Operations & Deployment Audit (06-operations)

**Project:** Kartela.al — multi-tenant healthcare EMR SaaS  
**Date:** 2026-12-21  
**Auditor:** ops-agent (Phase 0, read-only static analysis)  
**Scope:** Docker/Compose, Caddy, CI/CD, deploy & ops scripts, Kubernetes manifests, observability, env config, backup/DR, verification of prior audit findings  
**Method:** static analysis of repo `main` (working tree) + read-only git history inspection. No files modified, no installs/builds/deploys executed.

---

## 1. Executive Summary

**Overall ops readiness verdict: PARTIALLY READY — not suitable for unattended production operation.**

The container baseline is genuinely good for a small team: multi-stage Dockerfiles, non-root users, `no-new-privileges`, `cap_drop: ALL`, read-only root filesystems for app containers, network segmentation (frontend/backend/data nets), resource limits, healthchecks, and required-variable enforcement (`${VAR:?}`) in `docker-compose.prod.yml`. Backups run daily with retention. However, the **deployment and recovery paths are the weak link**:

1. **The GitHub Actions deploy does not run database migrations and has no rollback**, while the parallel manual path (`deploy.sh`) does — two divergent deploy mechanisms, and the automated one is the riskier one.
2. **Tests do not gate anything** (`continue-on-error: true` + `--passWithNoTests`), so a broken build can reach production.
3. **Disaster recovery is unproven**: backups are local-only by default, unencrypted (PHI!), `verify-backup.sh` never actually restores anything despite its header, and no restore has ever been scheduled or drilled.
4. **A production Redis password is recoverable from git history** (commit `ac105c8`); the file was cleaned but the secret must be considered leaked until rotated.
5. **Several scheduled-job scripts are broken or never installed**: the audit-retention script calls a JWT-protected endpoint it cannot authenticate to, all host-cron scripts target `localhost:4000` which is not published to the host, `recall-sweep` has no trigger at all, and `setup-vps.sh` only installs the backup cron.
6. **The documented fresh-bootstrap path fails**: `deploy.sh` generates a `.env` missing `ADMIN_JWT_SECRET` and `CRON_SECRET` (both `:?`-required by compose), and writes SMTP values as literal `${VAR:-default}` templates that Docker Compose does not expand inside `.env`.
7. **Observability is effectively absent**: no Sentry/APM, no metrics, no uptime monitoring, no centralized logs, no alerting actually wired; monitoring scripts exist but are unscheduled (and one would fire false CRITICAL alerts every minute if scheduled as-is).

The Kubernetes option is aspirational rather than operational: `:latest` tags (no rollback), a migration CronJob whose command path does not exist in the image, a pruned `prisma` CLI, no database manifests, and a Redis URL without the password the compose stack requires.

**Findings by severity (this audit):**

| Severity | Count |
|----------|-------|
| CRITICAL | 3 |
| HIGH | 9 |
| MEDIUM | 10 |
| LOW | 6 |

---

## 2. Component Inventory

| Component | File(s) | Role / Notes |
|-----------|---------|--------------|
| Backend image | `docker/Dockerfile.backend` | 3-stage (builder → pruner → runner), `node:20-alpine`, user `nestjs` (uid 1001), `npm install` (not `ci`), copies `backend/scripts` + seed tsconfigs into prod image |
| Frontend image | `docker/Dockerfile.frontend` | 3-stage, `node:20-alpine`, `npm ci`, standalone Next.js output, user `nextjs` (uid 1001), build args for `NEXT_PUBLIC_*` |
| Orchestration | `docker-compose.prod.yml` | postgres:16-alpine, redis:7-alpine, backend, frontend, caddy:2-alpine; 3 isolated bridge networks; `:?`-required secrets; healthchecks on all but caddy; json-file log rotation on backend/frontend/caddy |
| Reverse proxy | `docker/Caddyfile` | HTTP-only `:80` catch-all (Cloudflare terminates TLS per comment), path routing `/api/*` → backend, scanner-path 404 block, static-asset caching, basic security headers |
| DB tuning | `docker/postgres-tuning.conf` | 512 MB-container tuning: shared_buffers 128MB, max_connections 50, slow-query log 1s, conn/disconn logging ON |
| Cache config | `docker/redis.conf` | appendonly, maxmemory 128mb, **allkeys-lru**; password intentionally injected via compose command |
| CI/CD | `.github/workflows/ci-cd.yml` | backend build/test (non-blocking), frontend build, compose build, live e2e (dispatch only), SSH deploy to VPS (push to main or manual) |
| Deploy script | `deploy.sh` | interactive VPS bootstrap: secret generation, `.env` creation, build, up, `prisma migrate deploy`, optional seed, health warnings |
| VPS setup | `scripts/setup-vps.sh` | apt/Docker/UFW/fail2ban install, backup cron (only cron installed), systemd `kartela.service`, logrotate |
| Backup | `scripts/backup.sh` | pg_dump + uploads tar, 14-day local retention, optional S3/rclone/custom offsite upload |
| Backup verify | `scripts/verify-backup.sh` | gzip -t, table-count grep, age check — **no actual restore**; unscheduled |
| Watchdog | `scripts/healthcheck.sh` | compose state + API/frontend HTTP + disk checks, exit 2 on failure; unscheduled, no alert sink |
| System monitor | `scripts/monitor.sh` | CPU/mem/disk/container/health checks, optional `ALERT_WEBHOOK`; unscheduled |
| Retention cron | `scripts/audit-retention.sh` | POSTs `/api/v1/audit/retention/purge` with `X-Cron-Secret` — **wrong endpoint (JWT-protected)**; unscheduled |
| Reminder cron | `scripts/appointment-reminders.sh` | POSTs `/api/v1/cron/appointment-reminders` — endpoint exists; unscheduled |
| Kubernetes | `k8s/deployment.yaml`, `k8s/staging-deployment.yaml`, `k8s/ingress.yaml`, `k8s/staging-ingress.yaml`, `k8s/hpa.yaml`, `k8s/migration-cronjob.yaml` | prod (3+2 replicas, HPA 3–10/2–5, PDBs, NetworkPolicies, secretKeyRef) and staging namespaces; no DB/Redis manifests |
| Env templates | `.env.example`, `backend/.env.example` | divergent dev/deploy views (see §7) |
| App health/cron | `backend/src/modules/health/*`, `backend/src/modules/cron/cron.controller.ts`, `frontend/src/app/api/health/route.ts` | `/api/v1/health/live` and `/ready` (DB+Redis checks), internal `/api/v1/cron/*` with `X-Cron-Secret`, frontend `/api/health` |

---

## 3. Findings Register

Severity scale: CRITICAL (data loss / compromise / broken deploy), HIGH (major operational risk), MEDIUM (hardening/robustness), LOW (hygiene).

### CRITICAL

**OPS-C1 — Production Redis password recoverable from git history**  
File: `docker/redis.conf` (history: commit `ac105c8`)  
Evidence: `git show ac105c8:docker/redis.conf` returns `requirepass GCwM/Cap3NrTyXSCTDZCp8LocIAGQIJN8yO1odJWxis=`. The current working tree is clean (password moved to compose `--requirepass ${REDIS_PASSWORD}`), and the 2026-06-27 audit flagged this as C1 — but the secret remains in history and was distributed to every clone/CI runner.  
Risk: anyone with repo read access can authenticate to production Redis (cache poisoning, rate-limit counter tampering, webhook-idempotency bypass).  
Recommendation: **rotate `REDIS_PASSWORD` now** (update VPS `.env`, `docker compose up -d redis`), then consider history scrubbing (`git filter-repo`) if the repo is/was shared. Do not reuse the old value.

**OPS-C2 — Backup/DR unproven: local-only by default, unencrypted PHI, no real restore test**  
Files: `scripts/backup.sh`, `scripts/verify-backup.sh`, `scripts/setup-vps.sh`  
Evidence:
- `backup.sh` uploads only if `AWS_S3_BUCKET` / `RCLONE_REMOTE` / `BACKUP_UPLOAD_COMMAND` is set; otherwise prints `WARNING: no offsite backup configured` and keeps everything on the same VPS (the 2026-06-27 audit observed exactly this warning in production logs — no evidence in-repo that it was ever configured).
- No encryption anywhere: gzip dumps of a healthcare DB (PHI) go to disk and optionally to S3/rclone in plaintext.
- `verify-backup.sh` header claims it "Restores latest backup to a temporary database and verifies integrity" but only runs `gunzip -t`, greps for `CREATE TABLE`/`INSERT INTO.*patients`, and checks file age. **It never restores.** It is also not scheduled by `setup-vps.sh` (only `backup.sh` is).
- The `.env`, compose file, and Caddyfile are not backed up — a VPS rebuild loses the configuration and secrets along with the data.
- No RTO/RPO documented, no WAL archiving/PITR, no backup failure alerting (cron just appends to a log).
Recommendation: configure + verify one offsite target; encrypt before upload (e.g. `age`/gpg with a key stored outside the VPS); schedule `verify-backup.sh` after each backup and add a real restore-to-temp-DB test monthly; add `.env`/compose/Caddyfile to the backup set; document RTO/RPO; alert on backup/verify failure.

**OPS-C3 — Automated deploy runs no migrations and cannot roll back**  
File: `.github/workflows/ci-cd.yml` (job `deploy-vps`)  
Evidence: the SSH script is `git pull --ff-only → docker compose build → up -d → ps → curl health`. No `prisma migrate deploy` (contrast `deploy.sh` step 8, which does run it), no pre-deploy DB backup, no image tagging, and on failure nothing reverts — `build` overwrites the previous images, so rollback requires a manual `git revert` + full rebuild. This was flagged as H7 in the 2026-06-27 audit and is **still open**.
Risk: a schema-changing merge deploys new code against an old schema (runtime 5xx / data corruption via Prisma mismatch); any bad deploy is a manual fire-drill.
Recommendation: single deploy path. In the CI deploy: take a DB backup first, tag the currently-running image (e.g. `kartela-backend:<sha>` + `:previous`), run `prisma migrate deploy` via `docker compose exec` **before** switching traffic (or gate on it), verify health, and auto-rollback (recreate previous tag) when health checks fail.


### HIGH

**OPS-H1 — `deploy.sh` generates a broken `.env` (fresh bootstrap fails)**  
File: `deploy.sh` (secret-generation block) vs `docker-compose.prod.yml`  
Evidence: compose requires (`:?`) `ADMIN_JWT_SECRET` and `CRON_SECRET`; the generated `.env` contains neither → `docker compose config/build/up` aborts with "required variable is missing a value". Additionally the SMTP lines are written as literal text `SMTP_HOST=${SMTP_HOST:-smtp.example.com}` — Docker Compose does **not** expand variables inside `.env`, so the backend would receive that literal string as its SMTP host (email/password-reset silently broken) unless an operator hand-edits the file. The generated `FRONTEND_ORIGIN=https://app.kartela.al`/`APP_DOMAIN=app.kartela.al` also contradicts `.env.example` (`kartela.al`), the k8s ingress (`kartela.al`), and CI (`kartela.al`).  
Recommendation: generate the full required set (add `ADMIN_JWT_SECRET`, `CRON_SECRET`, real SMTP/POKPAY prompts or fail-fast placeholders), pick one canonical domain set, and add a `docker compose config` validation step at the end of generation.

**OPS-H2 — Backend container UID mismatch breaks uploads**  
Files: `docker-compose.prod.yml` (backend `user: "1000:1000"`), `docker/Dockerfile.backend` (creates `nestjs` uid **1001**, `chown nestjs:nodejs /app/uploads`)  
Evidence: the runner image user is 1001:1001 and the `uploads_data` volume is initialized owned by 1001:1001, but compose forces the container to run as 1000:1000. `backend/src/modules/document/document.service.ts` writes to `/app/uploads` (`LOCAL_UPLOAD_DIR` default) → EACCES on a fresh volume. k8s (`runAsUser: 1001`) is consistent with the image, so the compose override is the outlier. (Prior audits reported a healthy VPS, so the live volume may have been hand-fixed — an undocumented drift.)  
Recommendation: remove the `user:` override (image already runs non-root as 1001) or change the image to uid 1000; verify upload write works after change; document the chosen UID everywhere.

**OPS-H3 — Retention/reminder cron scripts are broken even if scheduled**  
Files: `scripts/audit-retention.sh`, `scripts/appointment-reminders.sh`, `backend/src/modules/audit/audit.controller.ts`, `backend/src/modules/cron/cron.controller.ts`, `docker-compose.prod.yml`  
Evidence:
- `audit-retention.sh` POSTs `/api/v1/audit/retention/purge` with only `X-Cron-Secret`. That endpoint is in `AuditController` behind `@Roles(SUPER_ADMIN)` + `TenantInterceptor` and **no** cron-secret path → 401/403 always. The working internal endpoint is `POST /api/v1/cron/audit-purge` (X-Cron-Secret). As written, audit-log purge can never succeed via cron → audit logs grow unbounded (GDPR/retention risk).
- Both scripts target `http://localhost:4000` — but compose publishes **no** host port for backend (`expose: 4000` is network-internal; only caddy 80/443 are published). From the VPS host these curls always fail. They must go through `docker compose exec` or via Caddy (`http://localhost/api/v1/...`).
- `CRON_SECRET` defaults to `internal-cron-secret` in both scripts and in `cron.controller.ts` — a guessable default; compose requires the var but the code fallback silently accepts the weak value.
- `recall-sweep` (`/api/v1/cron/recall-sweep`) has **no triggering script or cron at all** → clinical recall notifications likely never run.
Recommendation: point `audit-retention.sh` at `/api/v1/cron/audit-purge`, route all cron HTTP through a reachable path, install a `recall-sweep` cron, remove/strong-fail the weak default secret, and register all crons from `setup-vps.sh` (see OPS-H4).

**OPS-H4 — Only the backup cron is ever installed; monitoring/alerting never starts**  
Files: `scripts/setup-vps.sh`, `scripts/monitor.sh`, `scripts/healthcheck.sh`, `scripts/verify-backup.sh`  
Evidence: `setup-vps.sh` registers exactly one cron (`backup.sh` 02:00). `monitor.sh`, `healthcheck.sh`, `verify-backup.sh`, `appointment-reminders.sh`, `audit-retention.sh` document their cron lines in comments but nothing installs them; `ALERT_WEBHOOK` is unset in every template, so even if run, alerts go only to stderr/log files nobody watches. This matches open items H4/H5/H6 of the 2026-06-27 audit.  
Recommendation: install all crons from `setup-vps.sh` (backup 02:00, verify 02:30, watchdog every 5 min, monitor every 5 min, reminders every 30 min, retention 03:00, recall-sweep), wire a real alert sink (Telegram/Slack/email webhook), and add cron-failure alerting.

**OPS-H5 — Edge/TLS posture: HTTP-only origin, no proxy HSTS/CSP/rate-limit, unused domain vars, no origin restriction**  
Files: `docker/Caddyfile`, `docker-compose.prod.yml` (caddy ports), `scripts/setup-vps.sh` (UFW)  
Evidence:
- `auto_https off`; comment says Cloudflare terminates SSL. Origin serves plaintext HTTP on :80; `443:443` is published but **nothing listens on 443** (no `:443` site block) — dead mapping, and if Cloudflare is ever set to "Full" mode the site breaks.
- UFW allows 80/443 from anywhere: anyone can bypass Cloudflare (WAF/bot filter/DDoS protection) by hitting the VPS IP directly.
- No HSTS or CSP at the proxy. HSTS exists only via backend helmet (API responses) and `next.config.js` (frontend HTML) — acceptable only if every response actually passes through those apps; the catch-all `:80` block also serves Caddy-generated 404s (scanner block) without those headers.
- No rate limiting at the edge (prior-audit H3 still open); app-level `express-rate-limit` is per-process memory (not shared across replicas) — the Redis-backed guards cover only some routes.
- `APP_DOMAIN`/`API_DOMAIN` are passed to the caddy container but **never referenced** in the Caddyfile: no host-based routing, so `app.kartela.al`, `api.kartela.al`, `kartela.al`, and any other hostname (including the raw IP) all hit the same catch-all.
- No Caddy access logs (prior-audit H2 still open).
Recommendation: restrict 80/443 to Cloudflare IP ranges (UFW or CF Authenticated Origin Pulls / Tunnel), fix the 443 mapping or drop it, add `log` access logging, add proxy-level HSTS + rate limiting (or CF rules), and either use the domain vars for real vhost routing or remove them.

**OPS-H6 — No error monitoring, metrics, or uptime monitoring**  
Evidence: no Sentry/OTel/prom-client anywhere in backend deps or code; no metrics endpoint (only `health/live`, `health/ready` and an internal `health-detailed`); logs are Docker json-file with 3×10MB rotation (≈30 min–hours of history at best); no uptime dashboard; `monitor.sh`/`healthcheck.sh` unscheduled (OPS-H4). A production EMR has no way to know it is down except users calling.  
Recommendation: minimum viable — external uptime check (UptimeRobot/BetterStack or GH Actions cron hitting `/api/v1/health/ready` + frontend) with alerting; add Sentry (backend + frontend) with release tagging; keep json-file but consider Loki/Cloudflare Logpush later.

**OPS-H7 — Images are unversioned; no registry, no scanning, k8s rollback impossible**  
Files: `.github/workflows/ci-cd.yml`, `docker-compose.prod.yml`, `k8s/*.yaml`  
Evidence: CI builds on the VPS from source (no `docker push`); compose uses locally-built untagged images; k8s manifests pin `...:latest` + `imagePullPolicy: Always`, so `kubectl rollout undo` would re-pull the *new* image — rollback is impossible. No Trivy/Grype/SBOM/dependency audit in CI (prior-audit gaps 9/10 still open). Base images pinned only to major lines (`node:20-alpine`, `postgres:16-alpine`, `redis:7-alpine`, `caddy:2-alpine`) — no digests.
Recommendation: tag with git SHA + `latest`, push to a registry (ECR/GHCR) from CI, deploy by digest/tag, keep N-1 tags for rollback; add Trivy + `npm audit` gates.

**OPS-H8 — Redis `allkeys-lru` can evict security-relevant state**  
Files: `docker/redis.conf`, `backend/src/common/guards/login-rate-limit.guard.ts`, `backend/src/modules/webhook/webhook.controller.ts`  
Evidence: `maxmemory-policy allkeys-lru` evicts *any* key under memory pressure. Redis holds not just cache but login/MFA rate-limit counters (`INCR`) and webhook idempotency keys — evicting these re-enables brute-force windows and webhook replay/double-processing. Also rate limiting is inconsistent: `express-rate-limit` (in-memory, per-replica) on most routes vs Redis counters on login.
Recommendation: `maxmemory-policy volatile-lru` (or `noeviction`), or split cache vs state into two Redis instances/DBs; centralize rate limiting on Redis.

**OPS-H9 — Kubernetes path is not deployable as-is**  
Files: `k8s/migration-cronjob.yaml`, `k8s/staging-deployment.yaml`, `k8s/deployment.yaml`, `k8s/ingress.yaml`, `backend/package.json`  
Evidence:
- Migration CronJob runs `cd /app/backend && npx prisma migrate deploy --schema=../prisma/schema.prisma` — the image WORKDIR is `/usr/src/app`; `/app/backend` does not exist → job fails immediately (backoffLimit 2, then silent failure).
- `prisma` CLI is a **devDependency** (`backend/package.json`), pruned from the runner image → `npx prisma` would attempt a runtime download (network-dependent, version-skewed).
- CronJob runs migrations nightly at 03:00 against `:latest` — schema deploys and migrations are decoupled from each other (compose path migrates at deploy time; k8s path does not).
- No postgres/redis manifests anywhere, yet NetworkPolicies select `app: kartela-db`/`kartela-redis` and the ConfigMap points `REDIS_URL` at an in-cluster redis **without a password** (compose requires one).
- `readOnlyRootFilesystem: true` with no emptyDir/tmpfs mounts — backend uploads and any /tmp writes fail; frontend standalone may need /tmp.
- Prod frontend container lacks the `securityContext` hardening the backend has; staging deployments lack container securityContext entirely.
- Ingress uses deprecated `kubernetes.io/ingress.class` and `configuration-snippet` headers, which modern ingress-nginx disables by default (`allow-snippet-annotations: false`) → the CSP/security headers likely never apply; staging uses the `letsencrypt-prod` issuer (rate-limit risk); CSP contains `unsafe-inline`/`unsafe-eval`.
- No CI path deploys to the staging namespace despite manifests existing — no staging environment in practice for either stack.
Recommendation: treat k8s as design-only until it is exercised: fix the migrate command (use the real WORKDIR, ship prisma CLI or a dedicated migrate image, run migrations as a deploy step not a nightly cron), add DB/Redis (or document RDS/ElastiCache + ExternalSecrets), add tmp volumes, pin images, and stand up the staging namespace via CI before any prod k8s use.


### MEDIUM

**OPS-M1 — Backend image build hygiene** (`docker/Dockerfile.backend`): `npm install` instead of `npm ci` in both stages (non-reproducible; prior-audit M3 open); dependency `"kartela.al": "file:.."` makes the backend depend on a packed copy of the repo parent (fragile and confusing; verified that npm tolerates a missing parent package.json, but the self-dependency still packs unrelated files and adds build fragility); the whole `backend/scripts` dir + seed tsconfigs ship to prod (and `ts-node` is pruned, so in-container seeding via `npx ts-node` would download at runtime).

**OPS-M2 — CI/CD gating gaps** (`.github/workflows/ci-cd.yml`): backend tests `continue-on-error: true` + `--passWithNoTests` (a suite that deletes itself still passes); no lint/typecheck gate beyond `nest build`; no `permissions:` block (prior-audit M7 open); `cancel-in-progress: true` can cancel an in-flight deploy on a concurrent push; `e2e-live` runs against **production** URLs on every `workflow_dispatch` regardless of the `deploy` input, concurrently with the deploy job; deploy auth is SSH **password** (`secrets.VPS_PASSWORD`, username defaulting to `root`) implying `PasswordAuthentication`/root SSH is live on the VPS (prior-audit H1 open); no branch-protection evidence in-repo (assume `main` is unprotected unless configured — check repo settings).

**OPS-M3 — Frontend image context** (`docker/Dockerfile.frontend` + `frontend/.dockerignore`): `COPY . .` with a dockerignore that excludes only `.next`, `node_modules`, `coverage`, `*.log` — **`.env*` files are not excluded** for the frontend context (the root `.dockerignore` does not apply to a different build context). Any `frontend/.env.local` present at build time would be baked into image layers. Add `.env*` to `frontend/.dockerignore`.

**OPS-M4 — PostgreSQL ops** (`docker/postgres-tuning.conf`): `log_connections`/`log_disconnections` ON (noise; prior-audit M9 open); `max_connections=50` with no PgBouncer (prior-audit L4 open); no WAL archiving → no PITR, only daily-granular dump restores; tuning otherwise sensible for the 512 MB container.

**OPS-M5 — `monitor.sh` would misfire if scheduled**: probes `http://localhost:4000` (unpublished port — always fails → false CRITICAL every minute); hardcodes container names `kartela-*-1` (breaks if the compose project directory changes); `top -bn1 | awk '{print 100 - $8}'` parsing is locale/format-fragile. `healthcheck.sh` uses `curl -k` (TLS verification disabled). Fix before scheduling (see OPS-H4).

**OPS-M6 — Env template drift** (`.env.example` vs `backend/.env.example` vs `deploy.sh`): root template lacks `RATE_LIMIT_*`, full POKPAY set, backup vars are comment-only; backend template lacks `ADMIN_JWT_SECRET`, `CRON_SECRET`, `REDIS_PASSWORD/HOST/PORT`, `POSTGRES_*`, `FISCALIZATION_*`, `SIGNATURE_PROVIDER`; domain values disagree (`kartela.al` vs `app.kartela.al`) across `.env.example`, `deploy.sh`, k8s ingress, CI env. One canonical template set should exist.

**OPS-M7 — fail2ban is installed but inert**: `setup-vps.sh` enables the service but ships no jail config, and stock fail2ban has no enabled jails by default → no brute-force protection (prior-audit C3 recurrence risk). Also no sshd hardening anywhere in-repo (no key-only auth, no `PermitRootLogin no`), while CI depends on password auth.

**OPS-M8 — Secrets handling**: values live in a single `.env` (permissions depend on who created it; `deploy.sh` does not `chmod 600` it) and are visible via `docker inspect`/`docker compose config` to anyone with docker-group access; `REDIS_PASSWORD` additionally appears in the redis healthcheck command line. Use Docker Compose secrets or at minimum `chmod 600 .env` and document that docker-group access is root-equivalent (`setup-vps.sh` adds the SSH user to the `docker` group).

**OPS-M9 — Deploy mechanics**: `deploy.sh` uses `build --no-cache` every time (slow, all layers rebuilt), runs migrations **after** `up -d` (new code briefly serves against the old schema), health failures are warnings only (script exits 0), no pre-deploy backup, no deploy lock (two concurrent deploys can interleave), and there is no dev compose file for parity testing (prior-audit L1 open). Single VPS = SPOF; no staging for the compose path; DNS/Cloudflare/firewall steps are manual checklists printed at the end.

**OPS-M10 — Compose hardening deltas vs prior audit**: caddy still has no healthcheck (M5) and no `read_only` (M4); backend/frontend log rotation is good; `deploy.resources.limits` only apply under Compose v2 semantics (fine on a modern VPS, but note older docker-compose v1 ignores them).

### LOW

- **OPS-L1** — Stray 0-byte file `cd` at repo root (likely a mistyped command artifact); remove it.
- **OPS-L2** — `@types/pdfkit` listed under `dependencies` in `backend/package.json` (belongs in devDependencies); root `package.json` devDeps (`typescript ^6`, `prisma ^7.8`) diverge from backend's (`typescript ^5.5`).
- **OPS-L3** — `deploy.sh` prints demo-account passwords (`Password123!`) when `SEED_DEMO_ACCOUNTS=true` — fine for demo, dangerous if ever enabled near prod; keep the flag off and documented.
- **OPS-L4** — Caddy container runs as root with `cap_add: NET_BIND_SERVICE` (prior-audit L6 open; low risk given cap_drop).
- **OPS-L5** — No restart backoff tuning; crash-looping containers restart forever (mitigated only if watchdog alerting exists — currently it doesn't).
- **OPS-L6** — `backup.sh` pins `alpine:3.20` for the uploads tar (good); `pg_dump` runs inside the postgres:16-alpine container (consistent tooling ✓); retention `find -mtime +14` is fine.

---

## 4. Backup / DR Assessment

| Aspect | State | Verdict |
|--------|-------|---------|
| What is backed up | PostgreSQL dump (`pg_dump --clean --if-exists --no-owner`, gzip -9) + uploads volume tar | ✅ covers data |
| Config/secrets backup | `.env`, `docker-compose.prod.yml`, `docker/Caddyfile` **not** backed up | ❌ gap |
| Frequency | Daily 02:00 via cron (installed by `setup-vps.sh`) | ✅ |
| Retention | 14 days local (`RETENTION_DAYS`) | ⚠️ short for a compliance-grade EMR; no monthly/yearly tier |
| Offsite | Optional S3/rclone/custom-command; **not configured by default**; prior audit saw it unconfigured on the VPS | ❌ critical gap |
| Encryption | None (plaintext gzip on disk and in transit to provider) | ❌ PHI risk |
| Integrity verification | `verify-backup.sh`: gzip test + grep counts + age — **no restore**, unscheduled | ❌ misleading |
| Restore testing / drills | None documented or scripted; no RTO/RPO | ❌ DR unproven |
| PITR / WAL archiving | None (`archive_mode` not set) | ❌ |
| Failure alerting | None — cron output goes to a log file nobody reads | ❌ |
| Single point of failure | One VPS; backups on the same disk unless offsite configured | ❌ |

**Verdict:** the backup *mechanics* are sound (non-empty checks, retention, uploads coverage, optional offsite hooks), but the **DR posture is failing**: as configured the business can lose the VPS and all data, and even with backups there is no evidence any restore would succeed. For a healthcare EMR this is the single most important area to close (top-fixes #1 and #4).

---

## 5. Previous Findings — Status Verification

Sources: `audit-reports/INFRASTRUCTURE_REPORT.md` (2026-06-19, "INF"), `audit-reports/DEVOPS_INFRASTRUCTURE_AUDIT_2026-06-27.md` ("DEV"), plus `PRODUCTION_READINESS.md` (2026-06-17, "PR") where infra-adjacent.

| ID | Finding | Status now | Evidence |
|----|---------|------------|----------|
| INF-001 | No TLS at origin (Cloudflare edge termination) | ⚠️ By design, but under-hardened | Caddyfile still HTTP-only; no CF-IP restriction; dead 443 mapping (OPS-H5) |
| INF-002 | No backup cron | ✅ Fixed | `setup-vps.sh` installs the 02:00 daily cron; DEV audit confirmed it running on the VPS |
| INF-003 / DEV-C1 | Redis password hardcoded in `redis.conf` | ⚠️ Partially fixed | File cleaned (password via compose `--requirepass`), **but the secret is still in git history** (`ac105c8`) → rotation required (OPS-C1) |
| INF-004 / DEV-C2 / PR-1.8 | No offsite backup | ❌ Open | `backup.sh` offsite still optional/unconfigured; no encryption added (OPS-C2) |
| INF-005 | No monitoring stack | ❌ Open | No Prometheus/Grafana/Sentry; monitor script unscheduled (OPS-H4/H6) |
| INF-006 | No log aggregation | ❌ Open | json-file local only; Caddy still has no access log |
| INF-007 | No health alerting | ❌ Open | `ALERT_WEBHOOK` unset everywhere; watchdog unscheduled |
| DEV-H1 | SSH root + password auth | ❌ Open (inferred) | CI deploy still uses `secrets.VPS_PASSWORD` + `root` default; no hardening scripts |
| DEV-H2 | No Caddy access logging | ❌ Open | Caddyfile unchanged in this respect |
| DEV-H3 | No edge rate limiting | ❌ Open | No caddy rate limiting; app-level limits exist but are per-process in-memory on most routes |
| DEV-H4 | monitor.sh/healthcheck.sh not scheduled | ❌ Open | `setup-vps.sh` still installs only the backup cron |
| DEV-H5 | verify-backup not scheduled | ❌ Open | Same; also never restores (OPS-C2) |
| DEV-H6 | Reminder/retention crons not scheduled | ❌ Open + worse | Still unscheduled, and the retention script targets the wrong (JWT-protected) endpoint; scripts also unreachable at localhost:4000 (OPS-H3) |
| DEV-H7 | CI deploy runs no migrations, no rollback | ❌ Open | `deploy-vps` job unchanged (OPS-C3) |
| DEV-M1/M2 | VPS file perms (Caddyfile/scripts 777) | ❓ Unverifiable from repo | No repo mechanism added to enforce perms; re-check on the VPS |
| DEV-M3 | Dockerfile.backend uses `npm install` | ❌ Open | Still `npm install` in builder+pruner (OPS-M1) |
| DEV-M4 | No read_only on caddy/pg/redis | ❌ Open | caddy unchanged |
| DEV-M5 | No caddy healthcheck | ❌ Open | Unchanged |
| DEV-M6 | Build cache/test-image bloat | ❓ VPS-side | No prune cron added in-repo |
| DEV-M7 | CI lacks `permissions:` block | ❌ Open | Unchanged (OPS-M2) |
| DEV-M8 | Unattended security upgrades disabled | ❓ VPS-side | `setup-vps.sh` does not configure unattended-upgrades |
| DEV-M9 | postgres logs connections/disconnections | ❌ Open | `postgres-tuning.conf` unchanged (OPS-M4) |
| DEV-L1 | No dev compose file | ❌ Open | Only `docker-compose.prod.yml` exists |
| DEV-L3 | Images tagged `latest`/untagged | ❌ Open | k8s `:latest` + Always; compose untagged (OPS-H7) |
| DEV-L4 | No PgBouncer | ❌ Open | — |
| DEV-L5 | 1 GB swap | ❓ VPS-side | — |
| DEV-L6 | Caddy runs as root | ❌ Open (low) | — |
| PR-1.9 | `.dockerignore` missing `.env` exclusions | ✅ Fixed (root context) | Root `.dockerignore` now has `.env`, `**/.env*`, etc. — but the frontend context dockerignore still lacks `.env*` (OPS-M3) |
| PR-2.4 | No frontend security headers | ✅ Mostly fixed | `next.config.js` now sets CSP/HSTS/XFO/nosniff/Referrer-Policy/Permissions-Policy — but the CSP ships with a literal `/* TODO … */` comment inside the header value and `unsafe-inline` scripts |
| DEV gap-14 | No staging environment | ⚠️ Partial | k8s staging manifests exist (`kartela-staging` ns, ingress) but no CI path and no compose staging; no running staging evidenced |


---

## 6. Observability Snapshot

- **Health endpoints:** ✅ `/api/v1/health/live` (trivial) and `/api/v1/health/ready` (checks Postgres `SELECT 1` + Redis ping, returns 503 with component detail) exist and are used by compose healthchecks, k8s probes, CI, and deploy scripts. Frontend has `/api/health` for its k8s probe. A monitoring controller with `health-detailed` also exists.
- **Logging:** NestJS default logger + request-logger middleware; Docker json-file with 10MB×3 rotation on backend/frontend/caddy only (postgres/redis use unrotated defaults). No structured JSON logs, no log shipping.
- **Error monitoring:** none (no Sentry/OTel/Rollbar anywhere).
- **Metrics:** none (no /metrics, no Prometheus, no APM).
- **Uptime monitoring:** none automated.
- **Alerting:** scripts support a webhook (`ALERT_WEBHOOK`, `send_alert`) but nothing is scheduled or wired; backup/verify/cron failures are silent.

---

## 7. Environment Configuration Assessment

- `.env.example` (root): covers the compose surface well (secrets, DB, Redis, SMTP, domains, backup hints) but misses `RATE_LIMIT_*`, the full POKPAY set, and `AWS_S3_BUCKET`/`BACKUP_UPLOAD_COMMAND` (comment-only); `CRON_SECRET` is an afterthought at EOF.
- `backend/.env.example`: dev-oriented and **stale** — missing `ADMIN_JWT_SECRET`, `CRON_SECRET`, `REDIS_PASSWORD/HOST/PORT`, `POSTGRES_*`, `FISCALIZATION_*`, `SIGNATURE_PROVIDER`; uses quoted values and localhost defaults.
- `deploy.sh` generated `.env`: a third variant, missing two `:?`-required vars and using non-functional literal templates for SMTP/POKPAY (OPS-H1).
- Domain story is inconsistent: `kartela.al` (env example, CI, k8s, healthcheck.sh) vs `app.kartela.al` (deploy.sh). Pick one and generate all artifacts from it.
- `.gitignore` correctly excludes `.env*`, `/backups/`, logs ✓. Root `.dockerignore` excludes env files ✓ (frontend context exception in OPS-M3).

---

## 8. Prioritized Ops Improvement List

**P0 — this week (data safety & deploy safety)**
1. **Rotate the Redis password** (git-history leak, OPS-C1); then enforce offsite **encrypted** backups and schedule `verify-backup.sh` (OPS-C2). Include `.env`/compose/Caddyfile in the backup set.
2. **Fix the CI deploy**: DB backup → tag current images → `prisma migrate deploy` before/with cutover → health gate → automatic rollback on failure (OPS-C3). Make backend tests actually gating (remove `continue-on-error`/`--passWithNoTests`), add `permissions: contents: read`, move deploy to SSH keys (OPS-M2).
3. **Repair `deploy.sh` .env generation** (add `ADMIN_JWT_SECRET`, `CRON_SECRET`, real SMTP prompts, `chmod 600`, `docker compose config` validation) and reconcile the domain scheme everywhere (OPS-H1, OPS-M6).

**P1 — this month (reliability)**
4. **Fix and install all crons** from `setup-vps.sh`: retention script → correct `/api/v1/cron/audit-purge` endpoint; all cron HTTP via a reachable path (docker exec or Caddy); add recall-sweep; strong `CRON_SECRET`; schedule monitor/watchdog/verify with a real alert webhook; fix `monitor.sh`'s localhost:4000 probe and container-name hardcoding first (OPS-H3, OPS-H4, OPS-M5).
5. **Resolve the backend UID mismatch** (compose `1000:1000` vs image `1001`) and verify uploads write (OPS-H2).
6. **Version images** (git SHA tags, keep N-1), add registry + Trivy/`npm audit` gates; fix the k8s migration CronJob (WORKDIR path, prisma CLI availability, migrate-as-deploy-step) before anyone uses the k8s path (OPS-H7, OPS-H9).
7. **Edge hardening**: restrict 80/443 to Cloudflare IPs, fix/drop the dead 443 mapping, add Caddy access logs + proxy rate limiting or CF rules, add real vhost routing or remove the unused `APP_DOMAIN`/`API_DOMAIN` (OPS-H5).

**P2 — this quarter (maturity)**
8. **Stand up minimal observability**: external uptime check with alerting, Sentry for backend+frontend, keep/ship logs (OPS-H6).
9. **Redis policy**: `volatile-lru`/`noeviction` + separate cache from rate-limit/idempotency state; unify rate limiting on Redis (OPS-H8).
10. **DB ops**: PgBouncer, WAL archiving (PITR), turn off connection logging, longer/tiered backup retention, and a **documented, rehearsed restore runbook** with RTO/RPO targets (OPS-C2, OPS-M4).
11. **SSH/host hardening**: key-only SSH, `PermitRootLogin no`, fail2ban jails config, unattended-upgrades for security patches, `chmod` hygiene for repo files on the VPS (OPS-M7, prior DEV-H1/M1/M2/M8).
12. **Create a staging path** (compose override or the existing k8s staging manifests wired to CI) so deploys are never direct-to-prod-only (OPS-M9, gap-14).

---

## 9. Single Points of Failure & Structural Risks

- **One VPS** runs proxy + app + DB + cache + backups; no standby, no IaC beyond shell scripts.
- **No staging** for the compose path; k8s staging manifests exist but are unused by CI.
- **Manual steps** remain for DNS, Cloudflare, SMTP, PokPay, firewall, offsite storage — all printed as checklist text at the end of `deploy.sh`.
- **Migration strategy**: compose path migrates post-start (race with old code); k8s path migrates on a nightly cron decoupled from deploys; the CI path doesn't migrate at all — three inconsistent strategies.
- **Rollback**: none automated anywhere; images overwritten on each build.
- **Secrets**: single `.env` on disk, visible via docker inspect; SSH password in GitHub secrets; one leaked Redis password still in history.
- **Vendor/edge dependency**: the entire TLS/WAF story depends on Cloudflare being configured correctly; the origin is publicly reachable and unverified.

---

*End of report — ops-agent, Phase 0. Static analysis only; VPS-side state (file perms, fail2ban runtime, actual cron, offsite config) could not be verified from the repo and is marked ❓ where relevant.*
