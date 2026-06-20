# Kartela Operations

## CI/CD

GitHub Actions workflow: `.github/workflows/ci-cd.yml`.

Current gates:
- Backend dependency install, Prisma client generation, and NestJS build.
- Frontend dependency install and Next.js production build.
- Docker Compose production image build.
- Manual live Playwright smoke tests via `workflow_dispatch`.
- Optional VPS deploy over SSH when GitHub secrets are configured.

Required GitHub secrets for deploy:
- `VPS_HOST`: `167.104.219.243`
- `VPS_USER`: `root`
- `VPS_PASSWORD`: VPS password
- `NEXT_PUBLIC_GOOGLE_CLIENT_ID`: Google OAuth client ID

Backend unit tests are currently non-blocking because several legacy specs do not match the current Prisma/RLS/admin-auth implementation. Run locally with:

```bash
npm run ci:backend:test
```

## E2E Smoke Tests

Run live smoke tests from the VPS:

```bash
docker run --rm -v "$PWD":/app -w /app mcr.microsoft.com/playwright:v1.61.0-noble \
  /bin/bash -lc "npm ci --ignore-scripts && PLAYWRIGHT_BASE_URL=https://kartela.al PLAYWRIGHT_API_URL=https://api.kartela.al/api/v1 npx playwright test --project=chromium-desktop --reporter=list"
```

## Backups

Daily cron is installed:

```cron
0 2 * * * /opt/kartela/scripts/backup.sh >> /var/log/kartela-backup.log 2>&1
```

`/opt/kartela/scripts/backup.sh` creates:
- PostgreSQL dump: `/opt/kartela/backups/kartela_db_*.sql.gz`
- Uploads volume archive: `/opt/kartela/backups/kartela_uploads_*.tar.gz`

Configure offsite backups by adding one of these to `/opt/kartela/.env`:

```bash
AWS_S3_BUCKET=your-bucket-name
# or
RCLONE_REMOTE=remote-name
# or
BACKUP_UPLOAD_COMMAND='scp "$BACKUP_FILE" user@backup-host:/path/'
```

## Watchdog

Local script: `/opt/kartela/scripts/healthcheck.sh`.

Hermes cron job: `Kartela production health watchdog`, every 15 minutes.

The watchdog stays silent when healthy and sends this chat an alert only when a check fails.

Manual check:

```bash
VERBOSE=1 /opt/kartela/scripts/healthcheck.sh
```
