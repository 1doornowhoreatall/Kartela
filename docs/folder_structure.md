# Project Directory Structure - Kartela.al

This document outlines the standard production folder structure for both the frontend (Next.js 16) and backend (NestJS) workspaces of **Kartela.al**.

*Structure verified against the repository on 2026-12-21 (branch `phase0-audit-2026-12`).*

---

## 1. Modular NestJS Backend Structure

The backend follows a domain-driven, modular structure where each business capability is isolated within its own module, containing its controllers, services, DTOs, and test suites.

```text
backend/
├── src/
│   ├── app.module.ts              # Core app module registering all features
│   ├── main.ts                    # Application entrypoint (bootstrap, Swagger, versioning)
│   │
│   ├── common/                    # Shared core items (guards, decorators, interceptors)
│   │   ├── context/
│   │   │   └── tenant-context.ts  # Per-request tenant context
│   │   ├── decorators/
│   │   │   ├── cache-invalidate.decorator.ts
│   │   │   ├── cache-ttl.decorator.ts
│   │   │   ├── current-user.decorator.ts
│   │   │   ├── platform-admin-route.decorator.ts
│   │   │   ├── public.decorator.ts
│   │   │   ├── raw-response.decorator.ts
│   │   │   ├── require-feature.decorator.ts
│   │   │   └── roles.decorator.ts
│   │   ├── dto/
│   │   │   └── pagination.dto.ts
│   │   ├── filters/
│   │   │   ├── http-exception.filter.ts
│   │   │   └── prisma-exception.filter.ts
│   │   ├── guards/
│   │   │   ├── generic-rate-limit.guard.ts
│   │   │   ├── jwt-auth.guard.ts
│   │   │   ├── login-rate-limit.guard.ts
│   │   │   ├── platform-admin.guard.ts
│   │   │   ├── rbac.guard.ts
│   │   │   ├── subscription.guard.ts
│   │   │   └── tenant-header.guard.ts
│   │   ├── interceptors/
│   │   │   ├── audit.interceptor.ts
│   │   │   ├── cache.interceptor.ts
│   │   │   ├── cache-invalidate.interceptor.ts
│   │   │   ├── response-transform.interceptor.ts
│   │   │   └── tenant.interceptor.ts # Sets app.current_tenant_id per request
│   │   ├── middleware/
│   │   │   ├── request-id.middleware.ts
│   │   │   ├── request-logger.middleware.ts
│   │   │   └── xss-sanitize.middleware.ts
│   │   └── utils/
│   │       ├── plan-limits.ts
│   │       └── role-policy.ts
│   │
│   ├── config/                    # Typed configuration & env validation
│   │   ├── configuration.ts
│   │   └── env-validation.service.ts
│   │
│   ├── modules/                   # Feature modules (39 modules)
│   │   ├── admin/
│   │   ├── ai/                    # LLM abstractions, SOAP generators, translations
│   │   ├── appointment/           # Calendar & scheduling
│   │   ├── audit/                 # Audit logging module
│   │   ├── auth/                  # Authentication & JWT
│   │   ├── availability/          # Doctor availability
│   │   ├── billing/               # Invoicing, Payments, Fiskalizimi integrations
│   │   ├── blog/
│   │   ├── booking/               # Patient self-booking
│   │   ├── consent/
│   │   ├── cron/                  # Scheduled jobs
│   │   ├── document/
│   │   ├── email/
│   │   ├── emr/                   # SOAP notes, Diagnoses, Vitals
│   │   ├── fhir/                  # FHIR interoperability
│   │   ├── health/
│   │   ├── help/                  # Help center content
│   │   ├── imaging/               # Modality, PACS links, DICOM metadata
│   │   ├── intake/
│   │   ├── integrations/
│   │   ├── inventory/
│   │   ├── lab/                   # Lab orders & result trends
│   │   ├── medication/            # Medication catalog & administration
│   │   ├── notification/
│   │   ├── patient/               # Patient profiles & medical information
│   │   ├── payment-plan/
│   │   ├── pdf-branding/
│   │   ├── pokpay/                # PokPay payment gateway
│   │   ├── prescription/          # Meds database, Digital Signature & PDF generation
│   │   ├── queue/                 # Waiting room / queue
│   │   ├── recall/                # Recall feature
│   │   ├── recurring/
│   │   ├── reports/               # Financial analytics and clinical reports
│   │   ├── sms/
│   │   ├── subscription/
│   │   ├── telemedicine/
│   │   ├── tenant/
│   │   ├── user/
│   │   └── webhook/
│   │
│   └── prisma/                    # Database connection wrapper module
│       ├── prisma.module.ts
│       └── prisma.service.ts
│
├── scripts/                       # Seed & admin scripts (run via ts-node)
│   ├── create-platform-admin.ts
│   ├── seed-demo-accounts.ts
│   └── seed-demo-clinical.ts
├── test/                          # E2E test files
├── package.json
├── tsconfig.json
└── nest-cli.json
```

> **Note:** the Prisma schema does **not** live under `backend/`. It is at the
> repository root, and the backend scripts point at it with
> `--schema=../prisma/schema.prisma` (see `backend/package.json`:
> `prisma:generate`, `prisma:migrate`, `prisma:studio`).

```text
prisma/                            # Repository root — single source of truth for the database
├── schema.prisma                  # Prisma schema (client output: ../backend/node_modules/.prisma/client)
├── migrations/                    # Prisma migration chain (applied via `prisma migrate deploy`)
├── rls_app_role.sql               # RLS app-role setup SQL
└── seed-billing-items.ts          # Billing-items seed
```

The legacy hand-written `database/` SQL tree was removed during Phase 0 remediation
(cycle 5); see `database/DEPRECATED.md`. `prisma/schema.prisma` +
`prisma/migrations/` is now the only database source of truth.

---

## 2. Next.js 16 (App Router) Frontend Structure

The frontend uses Next.js 16 App Router (`src/app` dir) with hand-rolled Tailwind CSS
components (`src/components/ui`), `React Query` for server state, and `i18next` for
multilingual configurations.

```text
frontend/
├── public/
│   ├── assets/
│   │   └── kartela-logo.png       # Brand logo
│   ├── locales/                   # Translation JSON dictionaries
│   │   ├── sq/
│   │   │   └── common.json        # Albanian translations
│   │   └── en/
│   │       └── common.json        # English translations
│   ├── favicon.png
│   ├── manifest.json
│   └── robots.txt
│
├── src/
│   ├── middleware.ts              # Next.js middleware (CSP nonce, public-path allowlist)
│   │
│   ├── app/                       # Routing (App Router)
│   │   ├── layout.tsx             # Root template (Theme provider, QueryClient)
│   │   ├── page.tsx               # Public homepage / login landing
│   │   │
│   │   ├── (auth)/                # Route Group: Auth workflows
│   │   │   ├── login/
│   │   │   │   └── page.tsx
│   │   │   ├── register/
│   │   │   │   └── page.tsx
│   │   │   ├── forgot-password/
│   │   │   │   └── page.tsx
│   │   │   ├── reset-password/
│   │   │   │   └── page.tsx
│   │   │   └── verify-email/
│   │   │       └── page.tsx
│   │   │
│   │   ├── dashboard/             # Authenticated clinic app
│   │   │   ├── page.tsx           # Dashboard homepage
│   │   │   │
│   │   │   ├── patients/          # Patient directory
│   │   │   │   ├── page.tsx
│   │   │   │   ├── new/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── [id]/
│   │   │   │       ├── page.tsx   # Detailed patient medical history file
│   │   │   │       └── soap/      # Write SOAP notes page
│   │   │   │           └── page.tsx
│   │   │   │
│   │   │   ├── calendar/          # Appointment calendar
│   │   │   │   └── page.tsx
│   │   │   ├── appointments/new/  # Appointment creation
│   │   │   ├── availability/      # Doctor availability
│   │   │   ├── billing/           # Invoicing, fiscal declarations, payments
│   │   │   │   └── page.tsx
│   │   │   ├── prescriptions/     # Prescription generator (+ new/)
│   │   │   │   └── page.tsx
│   │   │   ├── labs/              # Lab orders (+ new/, [id]/)
│   │   │   │   └── page.tsx
│   │   │   ├── imaging/           # Imaging studies
│   │   │   │   └── page.tsx
│   │   │   ├── reports/           # Financial analytics and clinical reports
│   │   │   │   └── page.tsx
│   │   │   ├── analytics/         # Analytics dashboard
│   │   │   │   └── page.tsx
│   │   │   ├── audit/             # Audit log viewer
│   │   │   │   └── page.tsx
│   │   │   ├── subscription/      # Subscription management
│   │   │   │   └── page.tsx
│   │   │   ├── payment-plans/     # Payment plans
│   │   │   │   └── page.tsx
│   │   │   ├── recurring/         # Recurring billing
│   │   │   │   └── page.tsx
│   │   │   ├── inventory/         # Inventory
│   │   │   │   └── page.tsx
│   │   │   ├── recall/            # Recall feature
│   │   │   │   └── page.tsx
│   │   │   ├── sms/               # SMS messaging
│   │   │   │   └── page.tsx
│   │   │   ├── telemedicine/      # Telemedicine visits
│   │   │   │   └── page.tsx
│   │   │   ├── waiting-room/      # Waiting room / queue
│   │   │   │   └── page.tsx
│   │   │   ├── intake/            # Patient intake
│   │   │   │   └── page.tsx
│   │   │   ├── notifications/     # Notifications
│   │   │   │   └── page.tsx
│   │   │   ├── monitoring/        # Monitoring
│   │   │   │   └── page.tsx
│   │   │   ├── onboarding/        # Clinic onboarding
│   │   │   │   └── page.tsx
│   │   │   ├── patient-portal/    # Patient portal settings
│   │   │   │   └── page.tsx
│   │   │   ├── users/             # Staff users (+ new/)
│   │   │   │   └── page.tsx
│   │   │   └── settings/          # Settings (+ branding/)
│   │   │       └── page.tsx
│   │   │
│   │   ├── admin/                 # Platform admin console
│   │   │   ├── login/             # Admin login
│   │   │   │   └── page.tsx
│   │   │   ├── page.tsx           # Admin dashboard
│   │   │   ├── tenants/           # Tenant management (+ new/, [id]/edit)
│   │   │   │   └── page.tsx
│   │   │   ├── users/             # User management (+ new/, [id]/edit)
│   │   │   │   └── page.tsx
│   │   │   ├── plans/             # Plan management (+ new/, [id]/edit)
│   │   │   │   └── page.tsx
│   │   │   ├── subscriptions/     # Subscription oversight
│   │   │   │   └── page.tsx
│   │   │   ├── blog/              # Blog management (+ new/, [id]/edit)
│   │   │   │   └── page.tsx
│   │   │   ├── help/              # Help center management (+ new/, [id]/edit)
│   │   │   │   └── page.tsx
│   │   │   └── audit/             # Platform audit log
│   │   │       └── page.tsx
│   │   │
│   │   └── ...                    # Public pages: about, blog (+ [slug]), booking,
│   │                              # contact, gdpr, help (+ [slug]), privacy, terms
│   │
│   ├── components/                # Reusable UI elements
│   │   ├── ui/                    # Tailwind UI primitives (button, input, modal, ...)
│   │   ├── dashboard/             # Dashboard specific components (pro-shell, charts, ...)
│   │   ├── auth/                  # Auth components (google-sign-in-button)
│   │   ├── brand/                 # Logo components
│   │   ├── forms/                 # form-renderer
│   │   ├── legal/                 # legal-page-shell
│   │   ├── providers/             # app-providers, language-detector
│   │   └── seo/                   # structured-data
│   │
│   ├── lib/                       # Third-party config & utils
│   │   ├── api-client.ts          # Axios wrapper with refresh-token logic
│   │   ├── admin-api-client.ts    # Axios client for the admin console
│   │   ├── api-helpers.ts
│   │   ├── date-format.ts
│   │   ├── i18n.ts                # Translations setup
│   │   ├── icd10-database.ts
│   │   └── utils.ts               # CSS class merger (cn)
│   │
│   ├── store/                     # Client state managers (Zustand)
│   │   ├── use-session-store.ts
│   │   ├── use-admin-session-store.ts
│   │   └── use-toast-store.ts
│   │
│   └── styles/
│       └── globals.css            # Custom CSS styles, root variables, dark mode
│
├── tailwind.config.js
├── postcss.config.js
├── tsconfig.json
├── next.config.js
└── package.json
```
