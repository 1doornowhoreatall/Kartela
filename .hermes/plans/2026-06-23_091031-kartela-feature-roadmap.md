# Kartela Feature Roadmap Implementation Plan

> **For Hermes:** Use subagent-driven-development skill to implement this plan task-by-task.

**Goal:** Convert the requested fixes/features into a safe GitHub-first delivery roadmap for Kartela.al, covering sharing, printing, staff management, accountant role/dashboard, login identifiers, doctor availability, date formatting, patient search creation, booking/calendar improvements, dashboard graphs, and clinic inventory.

**Architecture:** Build this as multiple small feature branches instead of one huge risky branch. Start with shared foundations that unblock several features (RBAC/accountant, date utilities, appointment domain cleanup), then ship user-facing workflows one module at a time with backend tests, frontend build checks, and live smoke tests before VPS deployment.

**Tech Stack:** NestJS, Prisma, PostgreSQL RLS, Next.js, TypeScript, Docker Compose production stack, Recharts, PDF generation, email service, future SMS/WhatsApp provider adapters.

---

## Current Context / Assumptions

- Local repo is at `/root/Kartela`.
- Production remains untouched until a branch is verified and approved for deploy.
- Existing Prisma models include `User`, `Patient`, `Appointment`, `SOAPNote`, `Diagnosis`, and `Prescription` in `prisma/schema.prisma`.
- Existing backend modules include appointments, email, billing/PDF, integrations, tenant, and notifications.
- Existing frontend routes/components include dashboard layout, calendar navigation, appointments, patient workflows, billing, and `StatsChart`.
- User-facing date format should become `dd/MM/yyyy` everywhere visible unless an API must keep ISO strings internally.
- All new tenant-scoped tables must use correct tenant isolation/RLS patterns.
- Albanian/English translation keys should be added where the UI already uses i18n.

---

## Priority Phases

| Phase | Theme | Why First |
| --- | --- | --- |
| 1 | Scheduling foundation | Fixes calendar, reschedule, appointment modification, doctor availability. |
| 2 | Staff/RBAC/accountant | Enables owners to manage staff and gives accountants the right dashboard. |
| 3 | Patient UX + date format | Fast user-facing wins; reduces friction in daily workflow. |
| 4 | Document sharing + printing | Clinically important; needs careful audit/security and provider adapters. |
| 5 | Dashboard graphs | Improves professional feel after data endpoints are stable. |
| 6 | Inventory | Larger new module with stock, movements, reports, and permissions. |

---

## Branch 1: Scheduling, Calendar, Appointment Editing

### Task 1: Audit existing appointment/calendar behavior

**Objective:** Document current endpoints, UI routes, and bugs before changing logic.

**Files:**
- Read: `backend/src/modules/appointment/appointment.controller.ts`
- Read: `backend/src/modules/appointment/appointment.service.ts`
- Read: `backend/src/modules/appointment/dto/create-appointment.dto.ts`
- Read: `backend/src/modules/appointment/dto/update-appointment.dto.ts`
- Read: `frontend/src/app/dashboard/calendar/**`
- Read: `frontend/src/app/dashboard/appointments/**`

**Steps:**
1. List all appointment endpoints and DTO fields.
2. Identify whether `PATCH /appointments/:id` already supports changing `scheduled_at`, `duration_minutes`, `doctor_id`, `reason`, `notes`, and `status`.
3. Identify calendar timezone/date grouping logic.
4. Write notes into the branch PR description.

**Verification:**
- `npm run ci:backend`
- `npm run ci:frontend`

### Task 2: Add doctor availability model

**Objective:** Allow each doctor to define weekly availability plus exceptions.

**Files:**
- Modify: `prisma/schema.prisma`
- Create migration: `prisma/migrations/<timestamp>_doctor_availability/migration.sql`
- Create: `backend/src/modules/availability/availability.module.ts`
- Create: `backend/src/modules/availability/availability.controller.ts`
- Create: `backend/src/modules/availability/availability.service.ts`
- Create: `backend/src/modules/availability/dto/upsert-weekly-availability.dto.ts`
- Create: `backend/src/modules/availability/dto/upsert-availability-exception.dto.ts`

**Data model proposal:**
- `doctor_availability_rules`: `id`, `tenant_id`, `doctor_id`, `weekday`, `start_time`, `end_time`, `slot_minutes`, `is_active`, audit fields.
- `doctor_availability_exceptions`: `id`, `tenant_id`, `doctor_id`, `date`, `start_time`, `end_time`, `is_unavailable`, `reason`, audit fields.

**Backend rules:**
- Clinic owners can manage any doctor schedule in their tenant.
- Doctors can manage only their own schedule unless owner.
- Receptionists can read availability to book appointments.
- Use tenant-scoped Prisma access and RLS policies.

**Verification:**
- Unit test creating weekly availability.
- Unit test blocking cross-tenant access.
- `npm run ci:backend`.

### Task 3: Validate booking against doctor availability

**Objective:** Prevent bookings outside doctor availability or overlapping active appointments.

**Files:**
- Modify: `backend/src/modules/appointment/appointment.service.ts`
- Modify: `backend/src/modules/appointment/dto/create-appointment.dto.ts`
- Modify: `backend/src/modules/appointment/dto/update-appointment.dto.ts`
- Test: `backend/src/modules/appointment/appointment.service.spec.ts`

**Rules:**
- Allowed statuses that occupy time: `BOOKED`, `CONFIRMED`, `CHECKED_IN`.
- Non-occupying statuses: `CANCELLED`, `NO_SHOW`, `COMPLETED`.
- On create/reschedule, check doctor availability for the requested local date/time.
- Block overlaps for the same doctor.
- Return a helpful 409 response with the nearest available alternatives if possible.

**Verification:**
- Test overlap rejection.
- Test reschedule from one slot to another.
- Test cancelled appointments do not block a slot.
- `npm run ci:backend`.

### Task 4: Add appointment reschedule endpoint/action

**Objective:** Make rescheduling explicit, auditable, and easy from the UI.

**Files:**
- Modify: `backend/src/modules/appointment/appointment.controller.ts`
- Modify: `backend/src/modules/appointment/appointment.service.ts`
- Create: `backend/src/modules/appointment/dto/reschedule-appointment.dto.ts`
- Modify: `frontend/src/app/dashboard/calendar/**`
- Modify: `frontend/src/app/dashboard/appointments/**`

**API proposal:**
- `POST /appointments/:id/reschedule`
- Body: `scheduled_at`, `duration_minutes?`, `doctor_id?`, `reason?`
- Writes audit log: old slot, new slot, changed by.

**UI requirements:**
- From calendar appointment details: `Reschedule` button.
- Modal with date, time, doctor, duration.
- Show availability/slot conflict errors inline.

**Verification:**
- Backend test for audit data.
- Manual browser smoke: create appointment -> reschedule -> calendar moves item.
- `npm run ci:frontend`.

### Task 5: Improve appointment modification workflow

**Objective:** Allow safe editing of appointment details without accidental status/date bugs.

**Files:**
- Modify: `backend/src/modules/appointment/dto/update-appointment.dto.ts`
- Modify: `backend/src/modules/appointment/appointment.service.ts`
- Modify: `frontend/src/app/dashboard/appointments/**`
- Modify: `frontend/src/app/dashboard/calendar/**`

**Editable fields:**
- Patient, doctor, scheduled date/time, duration, reason, notes, status.

**Rules:**
- If date/time/doctor changes, run availability + overlap checks.
- If patient changes, ensure patient belongs to tenant.
- Track changed fields in audit log.

**Verification:**
- Edit notes only.
- Edit doctor/time.
- Change status to cancelled.
- Ensure calendar reflects edits without refresh where possible.

### Task 6: Fix calendar logic and UI fit

**Objective:** Make the calendar reliable, professional, and consistent with the dashboard UI.

**Files:**
- Modify: `frontend/src/app/dashboard/calendar/**`
- Modify: `frontend/src/components/dashboard/layout.tsx` if navigation/actions need changes.
- Modify: date utilities from Branch 3 if already created.

**Fixes:**
- Correct month/week/day boundaries.
- Use tenant/local timezone consistently.
- Avoid off-by-one-day display bugs.
- Support loading, empty, and error states.
- Color-code statuses and doctors.
- Add quick filters: doctor, status, today, week.

**Verification:**
- Manual checks for today, end-of-month, and next-month appointments.
- `npm run ci:frontend`.

---

## Branch 2: Staff Management, Accountant Role, Accountant Dashboard

### Task 1: Confirm current roles and permissions

**Objective:** Avoid breaking existing owner/doctor/nurse/receptionist permissions.

**Files:**
- Read: `prisma/schema.prisma`
- Read: `backend/src/common/decorators/roles.decorator.ts`
- Read: `backend/src/common/guards/**`
- Read: `frontend/src/components/dashboard/layout.tsx`

**Verification:**
- List every route using `UserRole.ACCOUNTANT` or staff management.

### Task 2: Let owner edit staff

**Objective:** Clinic owner can create, update, activate/deactivate, and reset staff access.

**Files:**
- Create/modify: `backend/src/modules/staff/**` or existing users module if present.
- Modify: `frontend/src/app/dashboard/staff/**`
- Modify: `frontend/src/components/dashboard/layout.tsx`

**Owner capabilities:**
- Add staff user.
- Edit name, email, username, phone, role, active status.
- Reset password/invite flow.
- Disable user instead of deleting if records exist.

**Security rules:**
- Owner cannot edit platform admins.
- Owner cannot move staff across tenants.
- Owner cannot remove their own owner role without another owner existing.
- Staff edits produce audit logs.

**Verification:**
- Backend tests for owner allowed and doctor blocked.
- Frontend owner staff screen manual smoke.

### Task 3: Add/finish accountant role support

**Objective:** Ensure `ACCOUNTANT` works consistently across backend permissions and frontend navigation.

**Files:**
- Modify: `prisma/schema.prisma` if enum is missing/incomplete.
- Modify: role guards/controllers for billing, invoices, reports.
- Modify: `frontend/src/components/dashboard/layout.tsx`.

**Accountant access:**
- Billing and invoices.
- Payments and financial reports.
- Patient billing information needed for invoices.
- No clinical SOAP note editing, diagnosis editing, or prescription signing.

**Verification:**
- Accountant can access billing dashboard.
- Accountant cannot access clinical edit actions.

### Task 4: Build accountant dashboard

**Objective:** Provide a role-specific dashboard with finance work queues, not generic cards.

**Files:**
- Create: `backend/src/modules/dashboard/accountant-dashboard.service.ts` or extend existing dashboard module.
- Create/modify: `frontend/src/app/dashboard/accountant/**` or role switch inside dashboard page.
- Modify: translations.

**Widgets:**
- Today payments.
- Outstanding invoices.
- Overdue invoices.
- Refunds/adjustments queue.
- Recent payments.
- Revenue trend.
- Top unpaid patients/insurers.

**Verification:**
- API test with seeded invoices/payments.
- Frontend empty/loading/error states.
- `npm run ci:backend && npm run ci:frontend`.

---

## Branch 3: Login by Email or Username, Date Format, Patient Search Add Flow

### Task 1: Add username to users

**Objective:** Users can login with either email or username.

**Files:**
- Modify: `prisma/schema.prisma`
- Create migration: `prisma/migrations/<timestamp>_user_username/migration.sql`
- Modify: auth DTOs/services.
- Modify: staff creation/editing forms.

**Data rules:**
- Add nullable `username` initially.
- Unique per tenant is preferred: `@@unique([tenant_id, username])`.
- Keep email globally unique only if current auth assumptions require it.
- Normalize username to lowercase/trimmed.

**Login API:**
- Accept `identifier` or keep `email` field while allowing email/username input.
- Find user by email OR username within tenant context/domain rules.

**Verification:**
- Login with email.
- Login with username.
- Wrong username shows inline error without redirect loop.

### Task 2: Standardize visible dates to `dd/MM/yyyy`

**Objective:** All displayed dates use day/month/year.

**Files:**
- Create/modify: `frontend/src/lib/date-format.ts` or existing utility.
- Modify: patient, appointment, billing, prescription, dashboard, and calendar screens.
- Modify: PDF services for patient-facing documents if they format dates server-side.

**Rules:**
- UI date-only: `dd/MM/yyyy`.
- UI date-time: `dd/MM/yyyy HH:mm`.
- API payloads remain ISO strings.
- Forms using HTML date inputs still use `yyyy-MM-dd` internally.

**Verification:**
- Search frontend for `toLocaleDateString`, `format(`, `Intl.DateTimeFormat`, hardcoded date formatting.
- `npm run ci:frontend`.

### Task 3: Patient search -> add new patient with prefilled query

**Objective:** When a patient search has no result, provide a direct add-new-patient path using the searched text.

**Files:**
- Modify: patient search component(s).
- Modify: `frontend/src/app/dashboard/patients/new/**`.
- Modify: appointment creation patient selector.

**UX:**
- Show: `No patient found for "X"`.
- Button: `Add patient "X"`.
- New patient form opens with name/search text prefilled.
- After saving, return to the original workflow if coming from appointment creation.

**Verification:**
- Search nonexistent patient from patient list.
- Search nonexistent patient from new appointment form.
- Save patient and ensure it is selected/visible.

---

## Branch 4: Document Sharing by WhatsApp, SMS, Email + Printing

### Task 1: Inventory existing documents/PDF generation

**Objective:** Identify exactly which clinical/financial PDFs exist and how to retrieve them.

**Files:**
- Read: `backend/src/modules/billing/invoice-pdf.service.ts`
- Search/read: prescription PDF service if present.
- Search/read: diagnosis/document controllers/services.
- Read: `backend/src/modules/email/email.service.ts`
- Read: `backend/src/modules/integrations/**`

**Document types:**
- Receipts.
- Diagnoses/visit summaries.
- Prescriptions.
- Invoices/documents.

### Task 2: Create document delivery abstraction

**Objective:** One backend service handles email/SMS/WhatsApp delivery with audit logs.

**Files:**
- Create: `backend/src/modules/document-delivery/document-delivery.module.ts`
- Create: `backend/src/modules/document-delivery/document-delivery.controller.ts`
- Create: `backend/src/modules/document-delivery/document-delivery.service.ts`
- Create: `backend/src/modules/document-delivery/providers/email-document.provider.ts`
- Create: `backend/src/modules/document-delivery/providers/sms-document.provider.ts`
- Create: `backend/src/modules/document-delivery/providers/whatsapp-document.provider.ts`

**API proposal:**
- `POST /documents/:id/share`
- Body: `channel: 'email' | 'sms' | 'whatsapp'`, `recipient`, `message?`, `expires_in_hours?`.

**Security:**
- Do not send raw PHI in SMS text.
- Prefer secure expiring document links for SMS/WhatsApp.
- Email may attach PDF only if configured and audited.
- Track delivery attempts, status, recipient, channel, document type.

**Provider plan:**
- Email: use existing Nodemailer service.
- SMS: provider adapter placeholder/configurable until provider credentials are chosen.
- WhatsApp: Meta WhatsApp Cloud API/Twilio adapter depending on chosen provider.

**Verification:**
- Unit tests with mocked providers.
- Audit log is created for every attempt.

### Task 3: Add frontend share actions

**Objective:** Users can share receipt/diagnosis/prescription/document from the document UI.

**Files:**
- Modify: prescription detail/list UI.
- Modify: diagnosis/visit summary UI.
- Modify: billing receipt/invoice UI.
- Create reusable share modal component.

**UX:**
- Channel tabs: Email, SMS, WhatsApp.
- Recipient defaults from patient profile.
- Confirmation before sending clinical data.
- Clear success/failure states.

**Verification:**
- Share modal validates missing recipient.
- Mock provider success shows confirmation.
- Mock provider failure shows retryable error.

### Task 4: Browser print for all PDFs

**Objective:** Users can print generated PDFs from browser immediately.

**Files:**
- Modify PDF view/download components.
- Add reusable `PrintPdfButton` component.

**Approach:**
- Open PDF URL/blob in hidden iframe or new tab and trigger `window.print()`.
- Keep download fallback.
- Ensure receipt/prescription/diagnosis PDFs are printable.

**Verification:**
- Manual browser print preview opens for each document type.

### Task 5: Thermal printer support

**Objective:** Support receipt-style printing to thermal printers where clinics need it.

**Options:**
1. Browser print with a dedicated 80mm receipt PDF/HTML layout.
2. Local print bridge/QZ Tray for direct ESC/POS printing.
3. Native clinic workstation helper later if direct device control is required.

**Recommended first release:**
- Add 80mm thermal receipt PDF/HTML template for receipts/invoices.
- Let browser/system print dialog target the thermal printer.
- Add printer settings per clinic: default paper size `A4` or `80mm`.

**Files:**
- Add tenant printer preferences in backend.
- Create thermal templates for billing receipts.
- Add frontend printer settings UI.

**Verification:**
- A4 invoice still works.
- 80mm receipt preview fits width.
- Print action uses selected layout.

---

## Branch 5: Better Dashboard Graphs and UI Fit

### Task 1: Audit current dashboard graph data

**Objective:** Replace generic graph visuals with useful role-specific trends.

**Files:**
- Read: `frontend/src/components/dashboard/StatsChart.tsx`
- Read: `frontend/src/components/dashboard/page.tsx`
- Read: dashboard backend endpoints if present.

### Task 2: Add better dashboard analytics endpoint

**Objective:** Serve chart-ready data from backend instead of hardcoded/weak UI data.

**Data by role:**
- Owner: revenue, appointments, new patients, outstanding invoices.
- Doctor: appointments, completed visits, prescriptions, follow-ups.
- Receptionist: bookings, check-ins, no-shows, pending confirmations.
- Accountant: revenue, payments, overdue invoices.

**Verification:**
- Backend tests for date range filters.
- Empty clinic returns zeros, not errors.

### Task 3: Redesign graph component

**Objective:** Graph fits the current dashboard UI and looks production-grade.

**Files:**
- Modify: `frontend/src/components/dashboard/StatsChart.tsx`
- Modify dashboard cards/pages.

**UX:**
- Responsive height.
- Proper dark mode colors.
- Tooltip with `dd/MM/yyyy` dates.
- Tabs or selector for metric.
- Skeleton loading and empty state.

**Verification:**
- Desktop and mobile screenshots/manual check.
- `npm run ci:frontend`.

---

## Branch 6: Clinic Inventory / Stock Products

### Task 1: Design inventory domain

**Objective:** Add tenant-scoped inventory for products, stock, and movement history.

**Files:**
- Modify: `prisma/schema.prisma`
- Create migration: `prisma/migrations/<timestamp>_inventory/migration.sql`
- Create: `backend/src/modules/inventory/**`
- Create: `frontend/src/app/dashboard/inventory/**`

**Models:**
- `InventoryCategory`: clinic-defined categories.
- `InventoryItem`: name, SKU/barcode, unit, minimum stock, tax/VAT fields if needed.
- `InventoryStock`: item stock per clinic/location.
- `InventoryMovement`: purchase, adjustment, usage, return, correction.
- Optional later: suppliers, purchase orders, batches/expiry.

**MVP scope:**
- Add/edit/archive item.
- Add stock.
- Reduce stock/use item.
- Low-stock alerts.
- Movement history.
- Export CSV.

**Permissions:**
- Owner: full access.
- Accountant: read costs/reports, stock valuation.
- Nurse/receptionist: consume stock if allowed.
- Doctor: read/use clinical consumables if allowed.

### Task 2: Backend inventory APIs

**API proposal:**
- `GET /inventory/items`
- `POST /inventory/items`
- `PATCH /inventory/items/:id`
- `POST /inventory/items/:id/stock-in`
- `POST /inventory/items/:id/stock-out`
- `GET /inventory/movements`
- `GET /inventory/low-stock`

**Verification:**
- Test tenant isolation.
- Test stock cannot go negative unless explicit override by owner.
- Test movement is always created for stock changes.

### Task 3: Frontend inventory dashboard

**Pages:**
- Inventory overview.
- Items list with search/filter.
- Add/edit item modal.
- Stock in/out modal.
- Low-stock queue.
- Movement history.

**Verification:**
- Add product.
- Add stock.
- Consume stock.
- Low stock appears when below minimum.

---

## Cross-Cutting Validation

Run on every branch before pushing:

```bash
cd /root/Kartela
npm run ci:backend
npm run ci:frontend
git status --short
```

For appointment/calendar/document-sharing branches, also run targeted manual browser checks before VPS deploy.

For production deployment later:

```bash
sshpass -p '<password>' ssh -o StrictHostKeyChecking=no root@167.104.219.243 'cd /opt/kartela && docker compose -f docker-compose.prod.yml ps'
sshpass -p '<password>' ssh -o StrictHostKeyChecking=no root@167.104.219.243 'cd /opt/kartela && curl -fsS https://api.kartela.al/api/v1/health/ready'
```

---

## Risks / Open Questions

1. **WhatsApp/SMS provider:** Need to choose Meta WhatsApp Cloud API, Twilio, or another provider before real sending.
2. **Thermal printing:** Browser print can cover many clinics; true silent/direct printing requires a local bridge and more setup.
3. **Username login:** Need decide whether usernames are unique globally or only per tenant. Per-tenant is better SaaS behavior, but login UI must know tenant/domain.
4. **Doctor availability timezone:** Need choose tenant timezone field if not already present.
5. **Inventory depth:** MVP should avoid purchase orders/batches/expiry unless required now.
6. **Clinical document sharing:** Must be audited and avoid exposing sensitive PHI through insecure SMS text.

---

## Recommended Execution Order

1. Branch `feat/scheduling-calendar-appointments`.
2. Branch `feat/staff-accountant-dashboard`.
3. Branch `feat/login-date-patient-search-ux`.
4. Branch `feat/document-sharing-printing`.
5. Branch `feat/dashboard-analytics-graphs`.
6. Branch `feat/clinic-inventory`.

This order gives fast operational fixes first, then role/workflow improvements, then heavier integrations and inventory.
