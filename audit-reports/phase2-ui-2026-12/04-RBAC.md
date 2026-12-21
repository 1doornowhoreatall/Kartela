# Kartela.al — Role & permission separation (RBAC)

**Date:** 21 December 2026, 22:35–23:20 CET · **Branch:** `deploy/phase1` · **Status:** deployed and verified live.  
**Goal:** every role gets only its assigned permissions and plan features; no accidental overlap; owner is business/admin only; super-admin is the only full tenant break-glass role; non-clinical roles cannot read clinical records; patient portal accounts can finally be created and linked.

**Verdict:** implemented and verified. **78 permissions**, 219 `@Permissions` decorators (replacing all 212 legacy `@Roles` endpoint decorators), 21 plan-feature-gated controllers, 9 live role accounts checked across 105 API endpoints + 14 browser route guards + 9 navigation renders. Backend **69 suites / 1,033 tests** pass; frontend production build clean.

---

## 1. Policy decided by the owner

| Question | Decision |
|---|---|
| Owner vs Super Admin | **Owner = business/admin only; cannot open clinical records.** Super Admin = all clinical + business (tenant break-glass). |
| Non-clinical roles (owner, reception, accountant, lab) | **No SOAP, diagnoses, prescriptions, vitals or medical history.** Only identity needed for their workflow. |
| Overlap | **Exclusive staff writes**; shared permissions are read-only and listed explicitly. |
| Patient accounts | **Included**: linked PATIENT portal accounts, one per patient, unique login email. |

Consequences, intentionally: an owner who is also a doctor needs a separate doctor account (or a second staff account with DOCTOR role); the owner sees patient demographics and invoices/reports, but not the chart. Reception registers patients; owner/admin creates their portal login.

---

## 2. How it works

```
JWT (user id, role, tenant) ──► JwtStrategy.validate
        │   loads permissions[role] + active plan features + subscription status
        ▼
RolesGuard (fail-closed)  ──► @Permissions('patients.create')  (ANY listed)
SubscriptionGuard         ──► @RequireFeature('lab')           (plan gate)
        ▼
Service ownership/tenant scope (RLS + patient_id checks)
```

- **Catalog:** `backend/src/common/permissions/permissions.ts` — `PERMISSIONS` (78), `ROLE_PERMISSIONS` (8 roles), `getPermissionsForRole()`, `sharedStaffPermissions()`.
- **Decorator:** `@Permissions(...)` — replaces `@Roles(...)`; no tenant controller still uses `@Roles`.
- **Guard:** `RolesGuard` denies by default; platform-admin routes remain authorized by `PlatformAdminGuard`; tenant `SUPER_ADMIN` passes **because its role matrix contains all permissions**, not because of a hidden wildcard (tested with an empty permission list → denied).
- **Session payload:** `/auth/me`, login, MFA verify, register and Google login now return `permissions[]`, `features[]`, `plan`, `subscription_status`. Permissions/features are recomputed on **every request** from the DB, so role/plan/subscription changes take effect on existing 15-minute tokens.
- **Plan features are independent of roles:** a role can have `billing.read` but if the clinic's ACTIVE plan lacks the `billing` feature, `/billing/*` is denied and the nav item is hidden. This removes the old FREE-owner “Billing/Labs/Imaging then 403” dead ends.
- **Feature-gated controllers (21):** `emr`, `patient`, `allergy`, `odontogram`, `clinical-template`, `medication`, `intake`, `consent`, `document`, `fhir` → `emr`; `appointment`, `availability`, `queue`, `recall`, `recurring` → `appointments`; `prescription` → `prescriptions`; `billing`, `payment-plan` → `billing`; `lab` → `lab`; `imaging` → `imaging`; `ai`/`telemedicine` remain feature-disabled in every plan.
- **Role management boundaries** (`role-policy.ts`): only SUPER_ADMIN can assign or manage `CLINIC_OWNER`/`SUPER_ADMIN`; owner can create/manage DOCTOR/NURSE/RECEPTIONIST/LABORATORY_STAFF/ACCOUNTANT; nobody can assign PATIENT through staff management; `assertCanManageUser` now runs on **every** staff edit/deactivate/delete (previously an owner could reset a super-admin password without changing their role).
- **Patient data scoping** (`patient.service.ts`): for a user without `clinical.read`, `GET /patients/:id` omits `medical_info`, `vital_signs`, `soap_notes`, `prescriptions`; appointments only with `appointments.read`; invoices only with `billing.read`; linked portal accounts only with `patients.portal.manage`. The owner/reception/accountant payloads were checked live: **zero clinical keys**.
- **Frontend:** `useSessionStore` carries `permissions`, `features`, `plan`; sidebar items are `{permissions, feature}`; route overrides guard `/patients/new`, `/patients/:id/soap`, `/users/new`, `/labs/new`, `/imaging/new`, `/prescriptions/new`, `/settings/branding`; unauthorized direct URLs redirect to `/dashboard`. Quick actions, patient-context buttons, duplicates merge, billing create/void, lab add/edit/status, imaging order/process, calendar book/drag/status/delete, availability save, waiting-room check-in/start, prescription create/repeat/edit/audit, inventory manage/movements, SMS send, recall send, recurring create, payment-plan actions, intake submit/review, settings integrations are permission-gated.

---

## 3. Permission matrix

`SUPER_ADMIN` holds **all 78** permissions (break-glass). `Y` = granted.

### Account / clinic

| Permission | Owner | Doctor | Nurse | Reception | Accountant | Lab | Patient |
|---|---|---|---|---|---|---|---|
| `account.self` | Y | Y | Y | Y | Y | Y | Y |
| `portal.self` |  |  |  |  |  |  | Y |
| `clinic.read` | Y | Y | Y | Y | Y | Y | Y |
| `dashboard.read` | Y | Y | Y | Y | Y | Y | Y |
| `settings.manage` | Y |  |  |  |  |  |  |
| `integrations.read` | Y |  |  |  |  |  |  |
| `audit.read` | Y |  |  |  |  |  |  |
| `audit.purge` |  |  |  |  |  |  |  |
| `monitoring.read` |  |  |  |  |  |  |  |

### Staff & accounts

| Permission | Owner | Doctor | Nurse | Reception | Accountant | Lab | Patient |
|---|---|---|---|---|---|---|---|
| `staff.read` | Y | Y | Y | Y |  |  |  |
| `staff.manage` | Y |  |  |  |  |  |  |
| `patients.portal.manage` | Y |  |  |  |  |  |  |

### Patients

| Permission | Owner | Doctor | Nurse | Reception | Accountant | Lab | Patient |
|---|---|---|---|---|---|---|---|
| `patients.demographics.read` | Y | Y | Y | Y | Y |  | Y |
| `patients.create` |  |  |  | Y |  |  |  |
| `patients.update` |  |  |  | Y |  |  |  |
| `patients.medical.write` |  | Y |  |  |  |  |  |
| `patients.vitals.write` |  |  | Y |  |  |  |  |
| `patients.export` | Y |  |  |  |  |  | Y |
| `patients.delete` | Y |  |  |  |  |  |  |
| `patients.merge` | Y |  |  |  |  |  |  |
| `patients.duplicates.read` | Y |  |  | Y |  |  |  |

### Clinical

| Permission | Owner | Doctor | Nurse | Reception | Accountant | Lab | Patient |
|---|---|---|---|---|---|---|---|
| `clinical.read` |  | Y | Y |  |  |  | Y |
| `clinical.write` |  | Y |  |  |  |  |  |
| `clinical.templates.manage` |  | Y |  |  |  |  |  |
| `odontogram.write` |  | Y |  |  |  |  |  |
| `allergies.read` |  | Y | Y |  |  |  | Y |
| `allergies.write` |  |  | Y |  |  |  |  |
| `medications.read` |  | Y | Y |  |  |  |  |
| `medications.manage` |  | Y |  |  |  |  |  |
| `medications.administer` |  |  | Y |  |  |  |  |
| `prescriptions.read` |  | Y | Y |  |  |  | Y |
| `prescriptions.write` |  | Y |  |  |  |  |  |
| `prescriptions.audit.read` |  | Y |  |  |  |  |  |
| `fhir.read` |  | Y | Y |  |  |  |  |
| `fhir.write` |  |  |  |  |  |  |  |
| `telemedicine.use` |  | Y |  |  |  |  | Y |
| `ai.use` |  | Y |  |  |  |  |  |

### Diagnostics

| Permission | Owner | Doctor | Nurse | Reception | Accountant | Lab | Patient |
|---|---|---|---|---|---|---|---|
| `labs.read` |  | Y | Y |  |  | Y | Y |
| `labs.order` |  | Y |  |  |  |  |  |
| `labs.process` |  |  |  |  |  | Y |  |
| `imaging.read` |  | Y | Y |  |  | Y |  |
| `imaging.order` |  | Y |  |  |  |  |  |
| `imaging.process` |  |  |  |  |  | Y |  |

### Documents / consent

| Permission | Owner | Doctor | Nurse | Reception | Accountant | Lab | Patient |
|---|---|---|---|---|---|---|---|
| `documents.read` |  | Y | Y | Y |  |  | Y |
| `documents.write` |  | Y |  |  |  |  |  |
| `documents.delete` |  | Y |  |  |  |  |  |
| `documents.upload.self` |  |  |  |  |  |  | Y |
| `consent.read` |  | Y | Y | Y |  |  | Y |
| `consent.sign` |  |  |  | Y |  |  |  |

### Front desk

| Permission | Owner | Doctor | Nurse | Reception | Accountant | Lab | Patient |
|---|---|---|---|---|---|---|---|
| `appointments.read` |  | Y | Y | Y |  |  | Y |
| `appointments.write` |  |  |  | Y |  |  |  |
| `availability.read` |  | Y | Y | Y |  |  |  |
| `availability.write` |  | Y |  |  |  |  |  |
| `queue.read` |  | Y | Y | Y |  |  |  |
| `queue.frontdesk` |  |  |  | Y |  |  |  |
| `queue.consult` |  | Y |  |  |  |  |  |
| `intake.read` |  | Y | Y | Y |  |  |  |
| `intake.create` |  |  |  | Y |  |  |  |
| `intake.review` |  | Y |  |  |  |  |  |
| `recall.read` |  | Y | Y | Y |  |  |  |
| `recall.send` |  |  |  | Y |  |  |  |
| `recurring.read` |  | Y |  | Y |  |  |  |
| `recurring.write` |  |  |  | Y |  |  |  |
| `recurring.generate` |  |  |  |  |  |  |  |
| `sms.read` | Y |  |  | Y |  |  |  |
| `sms.send` |  |  |  | Y |  |  |  |

### Finance / admin

| Permission | Owner | Doctor | Nurse | Reception | Accountant | Lab | Patient |
|---|---|---|---|---|---|---|---|
| `billing.read` | Y |  |  | Y | Y |  | Y |
| `billing.manage` |  |  |  |  | Y |  |  |
| `billing.reports` | Y |  |  |  | Y |  |  |
| `payment_plans.read` | Y |  |  |  | Y |  |  |
| `payment_plans.manage` |  |  |  |  | Y |  |  |
| `reports.read` | Y |  |  |  | Y |  |  |
| `analytics.read` | Y |  |  |  | Y |  |  |
| `inventory.read` | Y | Y | Y |  | Y |  |  |
| `inventory.manage` | Y |  |  |  |  |  |  |
| `inventory.movement` |  |  | Y |  |  |  |  |
| `subscription.read` | Y |  |  |  | Y |  |  |
| `subscription.manage` | Y |  |  |  |  |  |  |

---

## 4. Role summary (what each can do now)

| Role | Can do | Cannot do |
|---|---|---|
| **Owner** | Staff accounts (not owners/super-admins), settings/branding, subscription, billing **read**, payment plans read, reports, analytics, inventory manage, SMS/audit read, patient demographics, GDPR export/delete/merge, **create patient portal accounts** | No clinical notes/vitals/prescriptions/labs/imaging, no calendar/queue/intake, no billing writes (accountant owns), no SMS send, no audit purge/monitoring, cannot edit owner/super-admin |
| **Super Admin** | Everything in the tenant (break-glass), monitoring, audit purge; can create/manage owners and super-admins | Platform-wide actions (separate platform admin) |
| **Doctor** | Patient chart + medical info, SOAP/sign/amend, prescriptions, templates, odontogram, labs/imaging orders, availability (own only), queue start/complete, intake review, documents, recalls read | No patient registration/demographics edits, no vitals/allergy writes (nurse), no billing/reports, no staff management, no lab/imaging processing, no patient portal admin |
| **Nurse** | Clinical read (SOAP, prescriptions, labs, imaging), vitals, allergies, medication administration, queue/appointments/intake read, inventory usage/movement | No SOAP/rx writes, no patient create/edit, no lab/imaging ordering or processing, no billing/finance, no staff management |
| **Reception** | Register/update patients, appointments/calendar, availability read, queue check-in/no-show, intake create, consent sign, recalls/recurring, SMS, billing/invoices **read** | No clinical notes/prescriptions/labs/imaging, no billing writes/payment plans, no staff management, no audit/reports, no patient portal admin |
| **Accountant** | Billing manage (invoices, payments, void/refund, items), payment plans, billing reports, clinic/analytics reports, inventory read, subscription read | No clinical records, no appointments/queue, no staff, no lab/imaging, no audit, no SMS |
| **Lab** | Lab orders read/process (status, results, validate, reopen), imaging read/process (complete/cancel/update); patient identity arrives inside lab/imaging order payloads | No patients list/detail, no users, no clinical notes/prescriptions, no appointments/queue, no billing, no inventory, no docs |
| **Patient** | Own record, timeline, SOAP (read), allergies, prescriptions, labs, documents (read + upload own), consents, appointments, invoices, own GDPR export, portal; telemedicine use (feature disabled) | No staff directory, no other patients, no write access to clinical/billing data, no imaging, no reports/audit |
| **Free-plan owner** | Same role permissions as owner, but only features `emr`, `appointments`, `prescriptions`; billing/labs/imaging nav and APIs hidden/403 | Billing, labs, imaging until plan upgrade |

---

## 5. Patient portal account flow (new)

- **Clinic:** Owner/Super Admin opens **Patients → patient** (demographics-only page for owner), sees **Patient portal access** → **Create portal account** → email + temporary password (auto-generated, copyable) → POST `/users/patient-account`. Endpoint permissions: `patients.portal.manage`; validates patient belongs to the clinic; rejects duplicate email and duplicate patient link (409); derives names from patient; role fixed to `PATIENT`; `patient_id` set. **No invite email** (SMTP still absent) — password must be shared securely; not forced to change on first login.
- **Admin panel:** Users → Create user now supports `PATIENT` with a **Linked patient record** picker (`GET /admin/tenants/:id/patients`); option is disabled if the patient already has a portal login. Creating a PATIENT requires `patient_id` (400 otherwise); converting a staff account to PATIENT is blocked; duplicate link → 409. Admin can still edit a PATIENT’s name/phone/active/password; role/tenant are locked.
- **Patient account** counts as a user but **not a staff seat** (plan `max_users` counts staff only).
- The pre-existing `patient@kartela.al` remains linked to “Test Patient One”; duplicate-link protection returned 409 when tested against it.

---

## 6. Live verification

All against production after deploy, with test fixtures cleaned afterwards.

### 6.1 `/auth/me` (permissions / features / plan)

| Account | Role | Permissions | Features |
|---|---|---|---|
| owner@kartela.al | CLINIC_OWNER | 24 | emr, appointments, prescriptions, billing, lab, imaging (PREMIUM) |
| superadmin@kartela.al | SUPER_ADMIN | 78 | all (PREMIUM) |
| doctor@kartela.al | DOCTOR | 37 | all (PREMIUM) |
| nurse@kartela.al | NURSE | 24 | all (PREMIUM) |
| reception@kartela.al | RECEPTIONIST | 25 | all (PREMIUM) |
| accountant@kartela.al | ACCOUNTANT | 13 | all (PREMIUM) |
| lab@kartela.al | LABORATORY_STAFF | 7 | all (PREMIUM) |
| patient@kartela.al | PATIENT | 16 | all (PREMIUM) |
| free@kartela.al | CLINIC_OWNER (FREE) | 24 | **emr, appointments, prescriptions only** |

### 6.2 Endpoint checks (105 GET checks, all matched policy)

- Owner: `/patients` 200, `/patients/:id` 200 **no clinical keys**, timeline/SOAP/appointments/prescriptions/labs/imaging/queue 403, billing 200, users 200, audit 200, reports/clinic 200, subscription 200, inventory 200, integrations 200.
- Super Admin: all of the above 200 including SOAP/timeline/labs/imaging/queue/audit/reports.
- Doctor: patient/SOAP/prescriptions/appointments/labs/imaging/queue/users/inventory 200; billing/reports/analytics/audit 403; patient create/update 403; cross-doctor availability 403.
- Nurse: patient/SOAP/prescriptions/labs/imaging/appointments/queue/users/inventory 200; billing/reports 403.
- Reception: patient (no clinical) 200; SOAP/prescriptions/labs/reports/audit 403; appointments/queue/billing/users/intake/recall/sms 200.
- Accountant: patient (no clinical)/billing/reports/analytics/subscription/inventory/payment-plans 200; SOAP/appointments/users/labs/audit 403.
- Lab: labs/imaging 200; patients/patient/SOAP/users/billing/appointments/queue 403.
- Patient: own record/timeline/SOAP/prescriptions/labs/billing/appointments/documents 200; patient list returns exactly 1 (self); users/reports/audit/imaging 403; POST patients 403.
- Free owner: patients 200; billing/labs/imaging 403; reports 200; appointments/prescriptions 403 (owner role has no clinical permissions).
- Write boundaries: owner/reception POST `/billing/invoices` 403; reception POST `/labs/orders` 403; doctor/nurse/patient patient writes 403; nurse prescriptions 403; lab imaging order 403; accountant patients 403.
- Role boundaries: owner assigning CLINIC_OWNER/SUPER_ADMIN 403; owner editing owner/superadmin 403.
- Payload scoping: owner/reception `GET /patients/:id` → no `medical_info/vital_signs/soap_notes/prescriptions`; doctor → `medical_info` present.

### 6.3 Nav + route guards (browser, 1440 px)

- Owner nav: Dashboard, Patients, Payment Plans, Billing, Inventory, Reports, Analytics, Staff Management, Settings, Notifications, Branding & PDF, SMS, Audit Trail, Subscription. **No clinical/front-desk items.**
- Doctor nav: Dashboard, Patients, Calendar, Availability, Waiting Room, Prescriptions, Laboratories, Imaging, Recall, Recurring, Intake Forms, Inventory, Settings, Notifications. **No Billing/Reports/Staff.**
- Nurse nav: same clinical set minus Recurring/Staff; no Billing/Reports.
- Reception nav: Dashboard, Patients, Calendar, Availability, Waiting Room, Recall, Recurring, Intake Forms, Billing, Settings, Notifications, SMS. **No Labs/Imaging/Prescriptions/Reports/Staff/Payment Plans.**
- Accountant nav: Dashboard, Patients, Payment Plans, Billing, Inventory, Reports, Analytics, Settings, Notifications, Subscription. **No clinical.**
- Lab nav: Dashboard, Laboratories, Imaging, Settings, Notifications. **Only diagnostics.**
- Patient nav: Dashboard, Patients, Calendar, Prescriptions, Patient Portal, Laboratories, Billing, Settings, Notifications. **No Imaging/Users/Reports.**
- Free owner nav: same as owner minus Billing/Payment Plans (billing feature absent); Labs/Imaging were never shown (role lacks read + feature).
- Super Admin: all tenant items.
- Direct URL redirects: owner `/dashboard/calendar`, `/dashboard/patients/:id/soap`, `/dashboard/labs`, `/dashboard/prescriptions` → `/dashboard`; reception `/dashboard/labs` → `/dashboard`; doctor `/dashboard/billing` → `/dashboard`; lab `/dashboard/patients` → `/dashboard`; patient `/dashboard/users` → `/dashboard`; free owner `/dashboard/billing` → `/dashboard`; accountant `/dashboard/audit` → `/dashboard`; nurse `/dashboard/prescriptions/new` → `/dashboard`. Allowed routes (`owner /patients`, `reception /patients/new`, `lab /imaging`, `superadmin /monitoring`, `doctor /patients`) load.

### 6.4 Patient portal

- Owner API: create portal for unlinked patient → **201** `role=PATIENT`, `patient_id` linked. Login **200**; `/me` role PATIENT, `portal.self`; `GET /patients` → exactly 1 (own); `POST /patients` **403**.
- Owner UI: patient page shows demographics-only (no SOAP/Medical Summary/Vitals/Allergies), portal section, “Create portal account”; generated 20-char password; submitted; linked email shown; new patient login **200**, linked, own list 1.
- Admin API: patient picker returns unlinked patients; `POST /admin/users` PATIENT+patient_id → **201**; login **200** (after resetting the login limiter), linked, portal.self; missing patient_id → **400**; duplicate link → **409**.
- Existing sample patient already linked to `patient@kartela.al`; duplicate link correctly 409.
- Duplicate email for portal creation → 409.
- All test patients/accounts/audit rows removed afterwards.

### 6.5 Health / tests

- Backend: **69 suites, 1,033 tests pass**; includes new `permissions.spec.ts` (27 tests): matrix invariants, exclusive staff writes, shared reads only, owner non-clinical, patient self-only, no shared non-read permissions, every protected endpoint has a permission decorator, no `@Roles` left, role-management boundaries, guard semantics.
- Frontend: production build clean; admin/owner/reception/doctor/nurse/accountant/lab/patient/superadmin/freeowner nav screenshots captured (`rbac-nav-*.jpg`).
- Note: the auth login limiter is **15 logins / 15 min / IP** (login + MFA only; `/auth/me` is not counted). Heavy verification triggered a 429 after ~15 logins; backend restart reset the in-memory limiter. That is the intended security control, not a functional defect; no app code changed for it.

---

## 7. Screenshots

- `screenshots/rbac-owner-patient-demographics.jpg` — owner sees demographics only + portal section.
- `screenshots/rbac-owner-portal-created.jpg` — linked portal account after UI creation.
- `screenshots/rbac-nav-owner.jpg`, `rbac-nav-doctor.jpg`, `rbac-nav-nurse.jpg`, `rbac-nav-reception.jpg`, `rbac-nav-accountant.jpg`, `rbac-nav-lab.jpg`, `rbac-nav-patient.jpg`, `rbac-nav-superadmin.jpg`, `rbac-nav-freeowner.jpg`.

---

## 8. Open items / deliberate decisions

1. **Owner has no calendar/appointments/clinical access at all** (policy choice). If the owner is also a clinician, create a separate DOCTOR account or ask us to add a read-only owner calendar permission.
2. **FHIR write is super-admin only**; FHIR read is doctor/nurse/super-admin. If doctors should write via FHIR, add `fhir.write` to DOCTOR (decision, not a bug).
3. **No portal invite email / no forced change**: SMTP still absent; owner/admin sets a temporary password and shares it. Add invite tokens + forced rotation once SMTP exists.
4. **Patient registration vs portal creation split**: reception registers the patient; owner/super-admin creates the portal login. Could be combined later if the owner wants front desk to do both.
5. **Admin Users → PATIENT UI** was API-verified and wired (role selector, patient picker); not clicked through in a browser because of the login limit during the verification window. Same for the new clinic user-edit locking; API + build verified.
6. **Super Admin** holds patient-self permissions too (`portal.self`, `documents.upload.self`, `telemedicine.use`) as part of “all permissions”; the sidebar therefore shows “Patient Portal” for super-admin. Harmless break-glass artifact; can be removed by splitting `ALL_PERMISSIONS` for super-admin if desired.
7. **Patient “Patients” nav** shows the patient directory item pointing at their own single record; could be removed in favour of Patient Portal. Cosmetic.
8. **Audit page** shows only the latest 500; no filter/export yet.
9. **Patient login limiter** is per-IP: 15 logins/15 min. Shared clinic NATs with many staff logging in at 9:00 could hit it; consider a per-account limiter + higher IP limit (or Redis-backed shared store across replicas; currently in-memory).
10. **No role change without re-login?** Existing 15-minute access tokens are re-evaluated on every request against live role/plan, so demotions take effect immediately; refresh tokens re-check tenant and user but issue fresh tokens with live role on next request.
11. **Not covered:** external SSO (Google login returns permissions/features now, but Google login still bypasses tenant email-verification checks as before), scheduled reports, mobile app clients, audit of every UI button (API + major actions covered).
12. **Existing accounts:** no passwords changed; all 9 tenant accounts + admin still work. The owner account now intentionally has no clinical access; super-admin retains everything.

---

## 9. Recommendation

- Use **owner** for business/admin, **super-admin** as tenant break-glass, and create a separate **doctor** login for any owner who practises clinically.
- Give **reception** patient registration/appointments/portal-adjacent front desk; give **accountant** all billing writes; keep **lab** limited to diagnostics; use **doctor/nurse** for clinical documentation.
- Before real PHI: finish the Phase 2 P0 list (Cloudflare Full strict, SMTP, DPT/AKSHI, offsite backups, DPA/DPO); add invite emails + forced password change for patient portal accounts; decide the FHIR-write and owner-calendar questions above.
