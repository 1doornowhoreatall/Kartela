# Kartela.al

Multi-tenant healthcare EMR platform for Albanian clinics. NestJS REST API + Next.js dashboard with PostgreSQL (RLS), JWT auth, MFA, and bilingual UI (Albanian / English).

## Stack

| Layer | Technology |
|-------|------------|
| Backend | NestJS 10, Prisma 7.8, PostgreSQL 16 |
| Frontend | Next.js 15, React 19, Tailwind CSS |
| Infra | Docker Compose, Caddy (prod), K8s manifests (EKS) |

## Prerequisites

- Node.js 20+
- PostgreSQL 16 (or use Docker Compose)
- npm

## Quick start (local)

1. **Clone and install**

   ```bash
   npm install --prefix backend
   npm install --prefix frontend
   npm run prisma:generate
   ```

2. **Configure environment**

   Copy `.env.example` to `backend/.env` and set required secrets:

   - `DATABASE_URL`
   - `JWT_SECRET` (32+ chars)
   - `REFRESH_JWT_SECRET`
   - `PRESCRIPTION_SIGNING_KEY`
   - `MFA_ENCRYPTION_KEY`

3. **Initialize the database**

   ```bash
   psql $DATABASE_URL -f database/schema.sql
   psql $DATABASE_URL -f database/seed.sql   # optional demo data
   ```

   **Upgrading an existing database?** Run `database/migrations/001_auth_rls_and_password_reset.sql`.

4. **Run**

   ```bash
   npm run dev:backend    # http://localhost:4000/api/v1
   npm run dev:frontend   # http://localhost:3000
   ```

   Demo logins (after `npm run seed`, password for all: `Password123!`):

   | Role | Email |
   |------|-------|
   | Super Admin | `superadmin@kartela.al` |
   | Clinic Owner | `clinic_owner@kartela.al` |
   | Doctor | `doctor@kartela.al` |
   | Nurse | `nurse@kartela.al` |
   | Receptionist | `receptionist@kartela.al` |
   | Lab Staff | `lab@kartela.al` |
   | Accountant | `accountant@kartela.al` |
   | Patient | `patient@kartela.al` |

## Docker Compose

```bash
cp .env.example .env   # fill in secrets
docker compose up --build
```

Services: Postgres (5432), Redis (6379), backend (4000), frontend (3000).

## Production Deployment (VPS)

> ⚠️ **Before deploying:** Read `PRODUCTION_READINESS.md` for the full security audit and checklist.

### Quick Deploy

```bash
# 1. On your VPS, run the setup script (once)
chmod +x scripts/setup-vps.sh
sudo ./scripts/setup-vps.sh

# 2. Deploy the application
chmod +x deploy.sh
./deploy.sh
```

The `deploy.sh` script will:
- Generate strong secrets
- Build Docker images
- Start all services
- Run database migrations
- Seed demo accounts
- Check service health

### Manual Steps

1. **Configure DNS** — Point `app.kartela.al` and `api.kartela.al` to your VPS IP
2. **Configure SMTP** — Edit `.env` with your SMTP credentials for email verification
3. **Configure PokPay** — Add payment processor credentials for subscriptions
4. **Set up firewall** — `sudo ufw allow 22,80,443 && sudo ufw enable`
5. **Set up backups** — `scripts/backup.sh` runs automatically via cron at 2:00 AM

## Scripts (root)

| Command | Description |
|---------|-------------|
| `npm run build` | Build backend + frontend |
| `npm run dev:backend` | NestJS watch mode |
| `npm run dev:frontend` | Next.js dev server |
| `npm test` | Backend unit tests |
| `npm run prisma:generate` | Generate Prisma client |
| `npm run prisma:migrate` | Run Prisma migrations (dev) |
| `npm run db:seed` | Load demo seed data via psql |
| `npm run seed` | Seed demo accounts via Prisma |
| `npm run deploy` | Run production deploy script |

## Project layout

```
backend/     NestJS API modules (auth, patients, EMR, labs, billing, …)
frontend/    Next.js App Router dashboard
prisma/      Prisma schema (client output → backend/node_modules)
database/    SQL schema + seed (canonical DDL with RLS)
docker/      Dockerfiles and Caddy config
scripts/     VPS setup, backup, and deployment scripts
k8s/         EKS deployment manifests
docs/        Architecture, API design, product specs, deployment guides
```

## API

- Base URL: `http://localhost:4000/api/v1`
- Health: `GET /health/live`, `GET /health/ready`
- Auth: JWT access token + HttpOnly refresh cookie
- Register: `POST /auth/register` (auto-login with tokens)
- Password reset: `POST /auth/forgot-password` → `POST /auth/reset-password`
- Change password (authenticated): `POST /auth/change-password`

See `docs/api_design.md` for endpoint contracts.

## Integration status

Production Albanian integrations (DPT fiscalization, AKSHI PKI) ship as **stubs** by default. Check `GET /integrations/status` or set env vars documented in `.env.example` before going live.

## Documentation

- [Production Readiness Audit](PRODUCTION_READINESS.md)
- [Architecture](docs/architecture.md)
- [Product specs](docs/product_specs.md)
- [VPS deployment](docs/vps_deployment.md)
- [AWS / EKS scaling](docs/deployment_and_scaling.md)

## License

Private / UNLICENSED
