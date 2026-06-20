# Project Directory Structure - Kartela.al

This document outlines the standard production folder structure for both the frontend (Next.js 15) and backend (NestJS) workspaces of **Kartela.al**.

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
│   │   ├── decorators/
│   │   │   ├── current-user.decorator.ts
│   │   │   └── roles.decorator.ts
│   │   ├── guards/
│   │   │   ├── jwt-auth.guard.ts
│   │   │   ├── rbac.guard.ts
│   │   │   └── mfa.guard.ts
│   │   ├── interceptors/
│   │   │   ├── audit.interceptor.ts
│   │   │   └── tenant.interceptor.ts # Sets app.current_tenant_id per request
│   │   └── middleware/
│   │       └── rate-limit.middleware.ts
│   │
│   ├── modules/                   # Feature modules
│   │   ├── auth/                  # Authentication, JWT, and MFA
│   │   │   ├── dto/
│   │   │   │   ├── login.dto.ts
│   │   │   │   └── mfa-verify.dto.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.module.ts
│   │   │   └── auth.service.ts
│   │   │
│   │   ├── patient/               # Patient profiles & medical information
│   │   │   ├── dto/
│   │   │   │   ├── create-patient.dto.ts
│   │   │   │   └── medical-info.dto.ts
│   │   │   ├── patient.controller.ts
│   │   │   ├── patient.module.ts
│   │   │   └── patient.service.ts
│   │   │
│   │   ├── appointment/           # Calendar & scheduling
│   │   │   ├── appointment.controller.ts
│   │   │   ├── appointment.module.ts
│   │   │   └── appointment.service.ts
│   │   │
│   │   ├── emr/                   # SOAP notes, Diagnoses, Vitals
│   │   │   ├── emr.controller.ts
│   │   │   ├── emr.module.ts
│   │   │   └── emr.service.ts
│   │   │
│   │   ├── prescription/          # Meds database, Digital Signature & PDF generation
│   │   │   ├── prescription.controller.ts
│   │   │   ├── prescription.module.ts
│   │   │   └── prescription.service.ts
│   │   │
│   │   ├── lab/                   # Lab orders & result trends
│   │   │   ├── lab.controller.ts
│   │   │   ├── lab.module.ts
│   │   │   └── lab.service.ts
│   │   │
│   │   ├── imaging/               # Modality, PACS links, DICOM metadata
│   │   │   ├── imaging.controller.ts
│   │   │   ├── imaging.module.ts
│   │   │   └── imaging.service.ts
│   │   │
│   │   ├── billing/               # Invoicing, Payments, Fiskalizimi integrations
│   │   │   ├── billing.controller.ts
│   │   │   ├── billing.module.ts
│   │   │   └── billing.service.ts
│   │   │
│   │   ├── ai/                    # LLM abstractions, SOAP generators, translations
│   │   │   ├── ai.controller.ts
│   │   │   ├── ai.module.ts
│   │   │   └── ai.service.ts
│   │   │
│   │   └── audit/                 # Audit logging module
│   │       ├── audit.module.ts
│   │       └── audit.service.ts
│   │
│   └── prisma/                    # Database connection wrapper module
│       ├── prisma.module.ts
│       └── prisma.service.ts
│
├── prisma/                        # Prisma schema & migration folder
│   ├── schema.prisma
│   └── migrations/
│
├── test/                          # E2E test files
├── package.json
├── tsconfig.json
└── nest-cli.json
```

---

## 2. Next.js 15 (App Router) Frontend Structure

The frontend uses Next.js 15 App Router (`src/app` dir) aligned with `shadcn/ui` components, `React Query` for server state, and `i18next` for multilingual configurations.

```text
frontend/
├── public/
│   ├── assets/                    # Static logos, icons, illustrations
│   └── locales/                   # Translation JSON dictionaries
│       ├── sq/
│       │   └── common.json        # Albanian translations
│       └── en/
│           └── common.json        # English translations
│
├── src/
│   ├── app/                       # Routing (App Router)
│   │   ├── layout.tsx             # Root template (Theme provider, QueryClient)
│   │   ├── page.tsx               # Public homepage / login landing
│   │   │
│   │   ├── (auth)/                # Route Group: Auth workflows
│   │   │   ├── login/
│   │   │   │   └── page.tsx
│   │   │   ├── register/
│   │   │   │   └── page.tsx
│   │   │   └── mfa/
│   │   │       └── page.tsx
│   │   │
│   │   ├── (dashboard)/           # Route Group: Authenticated App shell
│   │   │   ├── layout.tsx         # Dashboard sidebar, header, role check
│   │   │   ├── page.tsx           # Role-based dashboard homepage
│   │   │   │
│   │   │   ├── patients/          # Patient directory
│   │   │   │   ├── page.tsx
│   │   │   │   └── [id]/
│   │   │   │       ├── page.tsx   # Detailed patient medical history file
│   │   │   │       └── soap/      # Write SOAP notes page
│   │   │   │
│   │   │   ├── calendar/          # Appointment calendar (day/week/month views)
│   │   │   │   └── page.tsx
│   │   │   │
│   │   │   ├── billing/           # Invoicing, fiscal declarations, payments
│   │   │   │   └── page.tsx
│   │   │   │
│   │   │   ├── prescriptions/     # Prescription generator
│   │   │   │   └── page.tsx
│   │   │   │
│   │   │   └── reports/           # Financial analytics and clinical reports
│   │   │       └── page.tsx
│   │   │
│   │   └── patient-portal/        # Patient-facing portal route group
│   │       ├── layout.tsx
│   │       └── page.tsx
│   │
│   ├── components/                # Reusable UI elements
│   │   ├── ui/                    # shadcn/ui components (buttons, dialogs, cards)
│   │   │   ├── button.tsx
│   │   │   ├── dialog.tsx
│   │   │   └── table.tsx
│   │   ├── dashboard/             # Dashboard specific components
│   │   │   ├── sidebar.tsx
│   │   │   └── user-nav.tsx
│   │   └── shared/                # Cross-cutting components
│   │       ├── language-switcher.tsx
│   │       └── soap-form.tsx
│   │
│   ├── hooks/                     # Custom React hooks
│   │   ├── use-auth.ts
│   │   └── use-api.ts             # Wrapped React Query hooks
│   │
│   ├── lib/                       # Third-party config & utils
│   │   ├── api-client.ts          # Axios wrapper with refresh-token logic
│   │   ├── i18n.ts                # Translations setup
│   │   └── utils.ts               # CSS class merger
│   │
│   ├── store/                     # Client state managers (Zustand)
│   │   └── use-session-store.ts
│   │
│   └── styles/
│       └── globals.css            # Custom CSS styles, root variables, dark mode
│
├── tailwind.config.js
├── tsconfig.json
├── next.config.js
└── package.json
```
