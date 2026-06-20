# Kartela.al Docker VPS Deployment

This is the first production target for the clinic MVP.

## Setup
1. Provision an Ubuntu VPS with Docker and Docker Compose.
2. Point DNS records for `APP_DOMAIN` and `API_DOMAIN` to the VPS.
3. Copy `.env.example` to `.env` and fill every secret with strong production values.
4. Set `DATABASE_URL` to the internal Compose Postgres host, for example:
   `postgresql://kartela:<password>@postgres:5432/kartela_emr?schema=public`
5. Start the stack:
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```

## Health Checks
- Backend live: `https://$API_DOMAIN/api/v1/health/live`
- Backend ready: `https://$API_DOMAIN/api/v1/health/ready`
- Frontend: `https://$APP_DOMAIN/api/health`

## Backups
Run a daily `pg_dump` from the host or a one-off Postgres container and store encrypted archives off-server.

```bash
docker compose -f docker-compose.prod.yml exec postgres pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" > "kartela-$(date +%F).sql"
```

Restore drills must be tested before onboarding real clinics.

## Integration Modes
- `FISCALIZATION_PROVIDER=stub` until DPT credentials/certificates are available.
- `SIGNATURE_PROVIDER=local` until AKSHI/PKI-compatible certificate signing is configured.
- Never present stub fiscalization as a live DPT submission in production contracts or training.
