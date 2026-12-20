# Kartela.al API Completeness Audit — Phase 0, Report 05

**Date:** 2026-12-21 · **Auditor:** api-agent (delegated) · **Repo:** `C:\Users\fshah\OneDrive\Desktop\kartela` (backend on branch `main`, HEAD `fbaee22` 2026-06-29)
**Method:** static analysis only — no installs, no services started, no files modified except this report.

---

## 1. Executive Summary

- **Scale:** 42 controllers expose **231 HTTP route handlers** under the URI-versioned prefix `/api/v1` (verified by decorator count).
- **Coverage estimate:** **~60% weighted coverage** of the 16 product modules — **5 covered** (clinic dashboard, appointments, notifications, SaaS subscriptions, audit history), **10 partial** (patients, clinical encounters, clinical records, medications, lab, imaging, documents, billing, staff/org, patient portal), **1 missing** (FHIR interop — confirmed: zero FHIR code or planning anywhere in the repo).
- **Platform foundations are strong:** global JWT auth + deny-by-default RBAC + tenant-header guard + plan-feature guard; Prisma RLS-based tenant isolation (`TenantInterceptor` → `runWithTenant`); consistent success envelope (`{success, data, meta}`) and error envelope; global `ValidationPipe` (whitelist + forbidNonWhitelisted); tiered rate limiting; request IDs; audit trail with PII redaction; Swagger (non-prod).
- **Biggest gap #1 (product-critical):** the **clinical record lifecycle is incomplete**. SOAP notes have no draft→sign→finalize state, no signed_by/signed_at, no immutability after signing, and no amendment mechanism — notes are silently editable forever and diagnoses are delete-and-recreated on every edit (history destroyed). Prescriptions, by contrast, *do* implement a DRAFT→FINALIZED lifecycle with audit + digital signature. The EMR core is the weakest part of an EMR product.
- **Biggest gap #2 (security regression):** the RBAC hardening that fixed the June 2026 role-escalation findings introduced a **lockout**: the global `RolesGuard` now denies by default, and **no `/admin/*` route (27 endpoints) carries `@Roles`** — plus admin tokens are signed with a separate secret the global `JwtAuthGuard` cannot verify. Static evidence says the entire platform-admin API and `POST /intake/:id/submit` are unreachable. Needs runtime confirmation, but the guard chain composition is unambiguous.
- **Previous audit (2026-06-16):** the majority of backend Critical/High findings are genuinely fixed (role hierarchy policy, tenant-header/JWT match check, plan feature gating, plan limits for users/patients, real webhook idempotency, platform-admin identity + cross-tenant admin API). Still open: `max_storage_mb` never enforced, no refund/chargeback handling, and the new guard-chain regression above.
- **Top 5 priorities:** (1) fix the guard-chain lockout + add e2e guard-chain tests; (2) implement SOAP note sign/finalize/immutability/amendment; (3) finish patient management (allergy CRUD, medication catalog, ICD-10 diagnosis search, duplicate detection/merge); (4) lab catalog/specimen/validation workflow; (5) billing refunds + price lists + balances.

---

## 2. Full Endpoint Inventory

All routes are relative to `/api/v1/`. **Auth key:** `P` = `@Public()` (no JWT); otherwise global JWT + RBAC + tenant guards apply. Roles: OWNER=CLINIC_OWNER, DOC=DOCTOR, NUR=NURSE, REC=RECEPTIONIST, ACC=ACCOUNTANT, LAB=LABORATORY_STAFF, PAT=PATIENT, SA=SUPER_ADMIN, PA=PlatformAdminGuard (platform admin cookie). **Tenant column:** `RLS` = controller has `TenantInterceptor` (Prisma RLS + tenant context); `JWT` = tenant_id taken from JWT claim; `—` = public/platform-scoped.

### 2.1 Auth — `auth.controller.ts` (15 endpoints, tenant `—`)
| # | Method | Route | Purpose | Auth |
|---|--------|-------|---------|------|
| 1 | POST | `/auth/google` | Google sign-in (ID-token credential) | P |
| 2 | POST | `/auth/register` | Clinic/user registration (rate-limited 5/h) | P |
| 3 | POST | `/auth/login` | Login → tokens or `mfa_required` (rate-limited) | P |
| 4 | POST | `/auth/mfa/verify` | TOTP MFA verification | P |
| 5 | POST | `/auth/mfa/setup` | Begin MFA setup (all roles) | all roles |
| 6 | POST | `/auth/mfa/enable` | Enable MFA with code | all roles |
| 7 | POST | `/auth/mfa/disable` | Disable MFA (code + password) | all roles |
| 8 | POST | `/auth/refresh` | Refresh tokens via HttpOnly cookie | P |
| 9 | POST | `/auth/forgot-password` | Password reset request (3/h) | P |
| 10 | POST | `/auth/reset-password` | Reset password with token | P |
| 11 | POST | `/auth/change-password` | Change password | all roles |
| 12 | POST | `/auth/verify-email` | Verify email token | P |
| 13 | POST | `/auth/resend-verification` | Resend verification email (5/h) | P |
| 14 | POST | `/auth/logout` | Revoke token + clear cookies | all roles |
| 15 | GET | `/auth/me` | Current user profile | all roles |

### 2.2 Patients — `patient.controller.ts` (11, RLS + audit)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/patients` | Create patient (plan limit `max_patients` enforced) | OWNER, DOC, NUR, REC |
| 2 | GET | `/patients` | Registry list, `?search=`, paginated | OWNER, DOC, NUR, REC, ACC, PAT |
| 3 | GET | `/patients/:id/timeline` | Clinical timeline (appts, SOAP, rx, invoices, docs) | OWNER, DOC, NUR, REC, ACC, PAT |
| 4 | GET | `/patients/:id/summary.pdf` | Clinical summary PDF (A4 or 80mm thermal) | OWNER, DOC, NUR, REC, PAT |
| 5 | GET | `/patients/:id` | Patient profile (PATIENT: own only) | OWNER, DOC, NUR, REC, ACC, PAT |
| 6 | PATCH | `/patients/:id` | Update demographics | OWNER, DOC, NUR, REC |
| 7 | PATCH | `/patients/:id/medical-info` | Update medical info (chronic dx, allergies free-text, meds) | OWNER, DOC, NUR |
| 8 | POST | `/patients/:id/vitals` | Record vital signs | OWNER, DOC, NUR |
| 9 | GET | `/patients/:id/visits` | Visit history | OWNER, DOC, NUR, REC, PAT |
| 10 | GET | `/patients/:id/export` | GDPR JSON export (PATIENT: own only) | OWNER, DOC, SA, PAT |
| 11 | DELETE | `/patients/:id` | GDPR erasure | OWNER, SA |

### 2.3 EMR — `emr.controller.ts` (8, RLS + audit)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/emr/soap` | Create SOAP note (+inline diagnoses, AI ICD-10 suggestions; auto-creates COMPLETED appointment if none) | DOC, OWNER |
| 2 | GET | `/emr/soap/patient/:patientId` | Patient's SOAP notes (PATIENT: own) | DOC, NUR, OWNER, PAT |
| 3 | GET | `/emr/soap/:id` | Single note + diagnoses + patient | DOC, NUR, OWNER, PAT |
| 4 | GET | `/emr/soap/:id/pdf` | SOAP note PDF | DOC, NUR, OWNER, PAT |
| 5 | GET | `/emr/soap-suggest` | Keyword ICD-10/drug suggestions (8-entry hardcoded cache) | DOC, NUR, OWNER, PAT |
| 6 | PATCH | `/emr/soap/:id` | Edit note (no state guard; diagnoses delete+recreate) | DOC, OWNER |
| 7 | DELETE | `/emr/soap/:id` | **Blocked** — always throws "cannot be deleted" | DOC, OWNER |
| 8 | GET | `/emr/appointments` | Recent 20 tenant appointments for charting | DOC, NUR, OWNER, REC |

### 2.4 Appointments — `appointment.controller.ts` (9, RLS + audit)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/appointments` | Schedule appointment | OWNER, DOC, NUR, REC |
| 2 | GET | `/appointments` | List, filter startDate/endDate/doctorId, paginated | OWNER, DOC, NUR, REC, PAT |
| 3 | GET | `/appointments/:id` | Detail (PATIENT: own) | OWNER, DOC, NUR, REC, PAT |
| 4 | PATCH | `/appointments/:id` | Update appointment | OWNER, DOC, NUR, REC |
| 5 | POST | `/appointments/:id/status` | Status state-machine change + history | OWNER, DOC, NUR, REC |
| 6 | GET | `/appointments/:id/history` | Status change history | OWNER, DOC, NUR, REC, PAT |
| 7 | GET | `/appointments/stats/overview` | Dashboard status statistics | OWNER, DOC, NUR, REC |
| 8 | POST | `/appointments/:id/reschedule` | Reschedule | OWNER, DOC, NUR, REC |
| 9 | DELETE | `/appointments/:id` | Cancel/remove | OWNER, DOC, REC |

### 2.5 Billing — `billing.controller.ts` (15, RLS + audit, feature-gated `billing`)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/billing/invoices` | Create invoice | OWNER, ACC, DOC, REC |
| 2 | POST | `/billing/invoices/:id/fiscalize` | Fiskalizimi fiscalization (+payment method) | OWNER, ACC, REC |
| 3 | POST | `/billing/invoices/:id/payments` | Mixed payment recording | OWNER, ACC, REC |
| 4 | POST | `/billing/invoices/:id/share` | Share invoice (logged) | OWNER, ACC, REC |
| 5 | GET | `/billing/invoices` | List, paginated (PATIENT: own) | OWNER, ACC, REC, PAT |
| 6 | PATCH | `/billing/invoices/:id` | Update invoice | OWNER, ACC |
| 7 | DELETE | `/billing/invoices/:id` | Delete invoice | OWNER, ACC |
| 8 | POST | `/billing/invoices/:id/void` | Void invoice | OWNER, ACC |
| 9 | GET | `/billing/invoices/:id` | Invoice detail | OWNER, ACC, REC, PAT |
| 10 | GET | `/billing/invoices/:id/pdf` | Invoice PDF (A4) | OWNER, ACC, REC, PAT |
| 11 | GET | `/billing/invoices/:id/receipt` | Receipt PDF (A4 or 80mm thermal) | OWNER, ACC, REC |
| 12 | GET | `/billing/items` | Billing item (service) catalog | OWNER, ACC, DOC, REC |
| 13 | POST | `/billing/items` | Create billing item | OWNER, ACC |
| 14 | PATCH | `/billing/items/:id` | Update billing item | OWNER, ACC |
| 15 | DELETE | `/billing/items/:id` | Delete billing item | OWNER |

### 2.6 Laboratory — `lab.controller.ts` (8, RLS + audit, feature-gated `lab`)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/labs/orders` | Create lab order | DOC, OWNER |
| 2 | GET | `/labs/orders` | List, filter patientId, paginated | DOC, OWNER, NUR, LAB, PAT |
| 3 | GET | `/labs/orders/:id` | Order + results detail | DOC, OWNER, NUR, LAB, PAT |
| 4 | GET | `/labs/orders/:id/pdf` | Lab order PDF | DOC, OWNER, NUR, LAB, PAT |
| 5 | PATCH | `/labs/orders/:id` | Update order | DOC, OWNER, LAB |
| 6 | DELETE | `/labs/orders/:id` | Delete order | DOC, OWNER |
| 7 | POST | `/labs/orders/:id/results` | Add result (free-text reference range + `vleresim` assessment) | DOC, OWNER, LAB |
| 8 | PATCH | `/labs/orders/:id/results/:resultId` | Update result (no validation/approval gate) | DOC, OWNER, LAB |

### 2.7 Prescriptions — `prescription.controller.ts` (10, RLS + audit)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/prescriptions` | Create prescription (DRAFT) | DOC, OWNER |
| 2 | POST | `/prescriptions/check-safety` | Allergy/duplicate-therapy safety check | DOC, OWNER |
| 3 | GET | `/prescriptions` | List, paginated (PATIENT: own) | DOC, NUR, OWNER, REC, PAT |
| 4 | GET | `/prescriptions/:id` | Detail + signature | DOC, NUR, OWNER, REC, PAT |
| 5 | GET | `/prescriptions/:id/pdf` | Prescription PDF | DOC, NUR, OWNER, REC, PAT |
| 6 | POST | `/prescriptions/:id/finalize` | **DRAFT→FINALIZED** + signature + audit | DOC, OWNER |
| 7 | GET | `/prescriptions/:id/audits` | Prescription audit trail | DOC, OWNER |
| 8 | PATCH | `/prescriptions/:id` | Edit (audited; signature recomputed; cancelled blocked) | DOC, OWNER |
| 9 | DELETE | `/prescriptions/:id` | Delete | DOC, OWNER |
| 10 | POST | `/prescriptions/:id/cancel` | Cancel | DOC, OWNER |

### 2.8 Documents — `document.controller.ts` (5, RLS + audit)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/documents` | Upload ≤20 files (JPEG/PNG/PDF/DOC/DOCX, 10MB cap, MIME allowlist) | DOC, OWNER, NUR, REC, PAT |
| 2 | GET | `/documents` | List by `?patient_id=` | DOC, OWNER, NUR, REC, PAT |
| 3 | GET | `/documents/:id` | Document metadata | DOC, OWNER, NUR, REC, PAT |
| 4 | GET | `/documents/:id/download` | Secure download (JWT required) | DOC, OWNER, NUR, REC, PAT |
| 5 | DELETE | `/documents/:id` | Delete | DOC, OWNER |

### 2.9 Imaging — `imaging.controller.ts` (7, RLS + audit, feature-gated `imaging`)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/imaging` | Create imaging order (modality, body part) | OWNER, DOC, NUR, REC |
| 2 | GET | `/imaging` | List, filter patientId/modality/status, paginated | OWNER, DOC, NUR, REC, LAB |
| 3 | GET | `/imaging/:id` | Order detail | OWNER, DOC, NUR, REC, LAB |
| 4 | PATCH | `/imaging/:id` | Update order | OWNER, DOC, NUR, REC |
| 5 | POST | `/imaging/:id/complete` | Complete with PACS study UID + URL | OWNER, DOC, NUR |
| 6 | POST | `/imaging/:id/cancel` | Cancel | OWNER, DOC, NUR |
| 7 | DELETE | `/imaging/:id` | Delete | OWNER, DOC |

### 2.10 Waiting-room queue — `queue.controller.ts` (8, RLS; no AuditInterceptor)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | GET | `/queue` | Today's queue (`?date=`, `?doctor_id=`) | OWNER, DOC, NUR, REC |
| 2 | GET | `/queue/stats` | Queue statistics | OWNER, DOC, NUR, REC |
| 3 | POST | `/queue/:id/checkin` | BOOKED→CHECKED_IN | OWNER, REC, NUR |
| 4 | POST | `/queue/:id/start` | →IN_CONSULTATION | OWNER, DOC, NUR |
| 5 | POST | `/queue/:id/complete` | →COMPLETED | OWNER, DOC, NUR |
| 6 | GET | `/queue/analytics` | Avg wait / heatmap | OWNER, DOC, NUR, REC |
| 7 | POST | `/queue/:id/noshow` | →NO_SHOW | OWNER, REC, NUR |
| 8 | PATCH | `/queue/:id/status` | Generic status update | OWNER, DOC, NUR, REC |

### 2.11 Availability — `availability.controller.ts` (8, RLS + audit)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | GET | `/availability/slots` | Free slots for doctor/date/duration | OWNER, DOC, NUR, REC, SA |
| 2 | POST | `/availability/schedule` | Set weekly schedule | OWNER, DOC, SA |
| 3 | GET | `/availability/schedule/:doctorId` | One doctor's weekly schedule | OWNER, DOC, NUR, REC, SA |
| 4 | GET | `/availability/schedules` | All tenant doctor schedules | OWNER, DOC, NUR, REC, SA |
| 5 | POST | `/availability/time-off` | Create time-off block | OWNER, DOC, SA |
| 6 | GET | `/availability/time-off` | List time-off | OWNER, DOC, NUR, REC, SA |
| 7 | PATCH | `/availability/time-off/:id` | Update time-off | OWNER, DOC, SA |
| 8 | DELETE | `/availability/time-off/:id` | Delete time-off | OWNER, DOC, SA |

### 2.12 Recurring appointments — `recurring.controller.ts` (5, RLS + audit, rate-limited)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/recurring` | Create recurring series (**raw body — no DTO**) | OWNER, DOC, REC |
| 2 | GET | `/recurring` | List series | OWNER, DOC, REC, SA |
| 3 | GET | `/recurring/:id` | Series detail | OWNER, DOC, REC, SA |
| 4 | POST | `/recurring/:id/deactivate` | Deactivate series | OWNER, DOC |
| 5 | POST | `/recurring/generate-upcoming` | Generate instances (cron-triggered) | SA |

### 2.13 Public booking — `booking.controller.ts` (4, all `@Public`, IP rate-limited 5w/30r per min, tenant via `?tenant_id=`)
| # | Method | Route | Purpose |
|---|--------|-------|---------|
| 1 | GET | `/booking/slots` | Slots for doctor/date |
| 2 | GET | `/booking/doctors` | Doctors with availability |
| 3 | POST | `/booking` | Patient self-booking |
| 4 | POST | `/booking/:id/cancel` | Cancel booking (reason) |

### 2.14 Intake — `intake.controller.ts` (6, RLS + audit, rate-limited)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/intake` | Create intake form (**raw body — no DTO**) | OWNER, DOC, NUR, REC |
| 2 | POST | `/intake/:id/submit` | Submit form data — **⚠ no @Roles & not public → denied by global RolesGuard (F-02)** | — (locked) |
| 3 | POST | `/intake/:id/review` | Clinician review | DOC, OWNER |
| 4 | GET | `/intake/patient/:patientId` | Forms by patient | OWNER, DOC, NUR, REC, SA |
| 5 | GET | `/intake/appointment/:appointmentId` | Forms by appointment | OWNER, DOC, NUR, REC, SA |
| 6 | GET | `/intake` | List by status | OWNER, DOC, NUR, REC, SA |

### 2.15 Recall — `recall.controller.ts` (2, RLS + audit, rate-limited)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | GET | `/recall/due` | Patients due for recall | OWNER, DOC, REC, SA, NUR |
| 2 | POST | `/recall/send` | Send recall reminders (in-app + SMS) | OWNER, DOC, REC, SA |

### 2.16 Consent — `consent.controller.ts` (2, RLS + audit, rate-limited)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/consent/sign` | Store digital signature (base64 PNG, type, IP) — **raw body, manual checks** | DOC, OWNER, NUR, REC |
| 2 | GET | `/consent/patient/:patientId` | List consents (PATIENT role allowed) | DOC, OWNER, NUR, REC, PAT |

### 2.17 Staff/users — `user.controller.ts` (5, RLS + audit)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/users` | Create staff (role-rank policy + `max_users` limit) | OWNER, SA |
| 2 | GET | `/users` | List, paginated | OWNER, SA, DOC, NUR, REC |
| 3 | GET | `/users/:id` | User detail | OWNER, SA, DOC, NUR, REC |
| 4 | PATCH | `/users/:id` | Update/deactivate (role-change policy enforced) | OWNER, SA |
| 5 | DELETE | `/users/:id` | Soft-delete (is_active=false) | OWNER, SA |

### 2.18 Tenant — `tenant.controller.ts` (3, RLS + audit)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | GET | `/tenant` | Clinic profile | all clinic roles |
| 2 | PATCH | `/tenant` | Update profile | OWNER |
| 3 | POST | `/tenant/upload-url` | "Pre-signed URL" — **stub: returns hardcoded unsigned URL (F-10)** | OWNER |

### 2.19 Subscriptions — `subscription.controller.ts` (8, RLS + audit)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | GET | `/subscription/plans` | Public plan catalog | P |
| 2 | GET | `/subscription` | Tenant subscription | OWNER, SA |
| 3 | GET | `/subscription/usage` | Usage vs plan limits | OWNER, SA |
| 4 | POST | `/subscription` | Create subscription | OWNER, SA |
| 5 | POST | `/subscription/:id/pay` | Initiate PokPay payment | OWNER, SA |
| 6 | POST | `/subscription/:id/confirm` | Confirm payment (order_id) | OWNER, SA |
| 7 | POST | `/subscription/:id/cancel` | Cancel | OWNER, SA |
| 8 | POST | `/subscription/:id/upgrade` | Upgrade/downgrade plan+interval (manual UUID validation) | OWNER, SA |

### 2.20 Platform admin — `admin.controller.ts` (17) + `csrf.controller.ts` (1) — PlatformAdminGuard + CsrfGuard
| # | Method | Route | Purpose | Auth |
|---|--------|-------|---------|------|
| 1 | POST | `/admin/auth/login` | Admin login (separate ADMIN_JWT_SECRET cookie) | P |
| 2 | POST | `/admin/auth/logout` | Clear admin cookie | P |
| 3 | GET | `/admin/auth/me` | Current admin | PA |
| 4 | GET | `/admin/dashboard` | Platform stats | PA |
| 5 | GET | `/admin/tenants` | List tenants | PA |
| 6 | POST | `/admin/tenants` | Create tenant | PA |
| 7 | PATCH | `/admin/tenants/:id` | Update tenant | PA |
| 8 | GET | `/admin/users` | Cross-tenant user search (`?q=`) | PA |
| 9 | POST | `/admin/users` | Create user | PA |
| 10 | PATCH | `/admin/users/:id` | Update user | PA |
| 11 | GET | `/admin/subscriptions` | List subscriptions | PA |
| 12 | PATCH | `/admin/subscriptions/:id` | Update subscription status | PA |
| 13 | GET | `/admin/audit` | Global audit log | PA |
| 14 | GET | `/admin/plans` | List plans | PA |
| 15 | POST | `/admin/plans` | Create plan (limits + features) | PA |
| 16 | PATCH | `/admin/plans/:id` | Update plan | PA |
| 17 | DELETE | `/admin/plans/:id` | Delete plan | PA |
| 18 | GET | `/admin/csrf-token` | Double-submit CSRF token for admin SPA | P |

**⚠ All 17 `/admin/*` JSON routes have no `@Roles` decorator and admin tokens use a secret the global JwtAuthGuard can't verify → see finding F-01.**

### 2.21 Webhooks — `webhook.controller.ts` (1)
| # | Method | Route | Purpose | Auth |
|---|--------|-------|---------|------|
| 1 | POST | `/webhooks/pokpay` | PokPay payment webhook: HMAC-SHA256 verify + Redis idempotency (24h TTL, refuses without Redis) | P + signature |

### 2.22 Notifications — `notification.controller.ts` (4, RLS) + `notification-preference.controller.ts` (2, RLS + audit)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | GET | `/notifications` | List (`?unread=`, paginated) | OWNER, DOC, NUR, REC, PAT |
| 2 | GET | `/notifications/count` | Unread count | OWNER, DOC, NUR, REC, PAT |
| 3 | PATCH | `/notifications/read-all` | Mark all read | OWNER, DOC, NUR, REC, PAT |
| 4 | PATCH | `/notifications/:id/read` | Mark one read | OWNER, DOC, NUR, REC, PAT |
| 5 | GET | `/notifications/preferences` | Per-user email/sms channel prefs | OWNER, DOC, NUR, REC, ACC, PAT |
| 6 | PUT | `/notifications/preferences` | Update prefs (**raw body `any`**) | OWNER, DOC, NUR, REC, ACC, PAT |

### 2.23 Audit — `audit.controller.ts` (3, RLS)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | GET | `/audit` | Query logs (action/target_table/from/to, paginated) | SA, OWNER |
| 2 | GET | `/audit/retention/stats` | Retention stats | SA, OWNER |
| 3 | POST | `/audit/retention/purge` | Purge old logs | SA |

### 2.24 Reports — `reports.controller.ts` (5, RLS) + `reports-analytics.controller.ts` (2, RLS + audit)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | GET | `/reports/dashboard` | Clinic dashboard stats | all clinic roles |
| 2 | GET | `/reports/analytics/trends` | Trends (days 7–90) | OWNER, ACC, DOC |
| 3 | GET | `/reports/clinic` | Clinic metrics (`?range=`) | OWNER, ACC |
| 4 | GET | `/reports/export/invoices` | CSV export (`?from=&to=`) | OWNER, ACC |
| 5 | GET | `/reports/export/patients` | CSV export | OWNER, ACC |
| 6 | GET | `/reports/analytics/revenue-forecast` | Revenue forecast (months) | OWNER, ACC, SA |
| 7 | GET | `/reports/analytics/retention` | Patient retention metrics | OWNER, ACC, SA |

### 2.25 Health/monitoring — `health.controller.ts` (2, P) + `monitoring.controller.ts` (2)
| # | Method | Route | Purpose | Auth |
|---|--------|-------|---------|------|
| 1 | GET | `/health/live` | Liveness | P |
| 2 | GET | `/health/ready` | Readiness (DB etc.) | P |
| 3 | GET | `/monitoring/metrics` | Metrics | SA, OWNER |
| 4 | GET | `/monitoring/health-detailed` | Detailed health | P |

### 2.26 Integrations — `integrations.controller.ts` (1, RLS)
| 1 | GET | `/integrations/status` | External service status | OWNER |

### 2.27 AI — `ai.controller.ts` (3, RLS + audit, feature-gated `ai_assist`)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/ai/translate` | Clinical translation with PHI de-identification/re-identification (≤5000 chars) | DOC, OWNER |
| 2 | POST | `/ai/generate-soap` | Bullet points → SOAP draft | DOC, OWNER |
| 3 | POST | `/ai/check-prescriptions` | Medication alert check | DOC, OWNER |

### 2.28 SMS — `sms.controller.ts` (4, RLS + audit)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/sms/send` | Send SMS | OWNER, DOC, NUR, REC |
| 2 | POST | `/sms/send-bulk` | Bulk SMS | OWNER, DOC, NUR, REC |
| 3 | GET | `/sms/logs` | SMS logs (paginated) | OWNER, DOC, NUR, REC |
| 4 | GET | `/sms/stats` | SMS stats | OWNER, DOC, NUR, REC |

### 2.29 Telemedicine — `telemedicine.controller.ts` (8, RLS + audit, feature-gated `telemedicine`)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/telemedicine` | Create session (room/token) | OWNER, DOC, NUR |
| 2 | GET | `/telemedicine` | Active sessions (paginated) | OWNER, DOC, NUR |
| 3 | GET | `/telemedicine/appointment/:appointmentId` | Session by appointment | OWNER, DOC, NUR |
| 4 | GET | `/telemedicine/patient/:patientId` | Patient sessions | OWNER, DOC, NUR |
| 5 | GET | `/telemedicine/:id` | Session detail | OWNER, DOC, NUR |
| 6 | POST | `/telemedicine/:id/end` | End session | OWNER, DOC, NUR |
| 7 | POST | `/telemedicine/:id/messages` | Send message (PATIENT allowed) | OWNER, DOC, NUR, PAT |
| 8 | GET | `/telemedicine/:id/messages` | Messages (paginated, PATIENT allowed) | OWNER, DOC, NUR, PAT |

### 2.30 Inventory — `inventory.controller.ts` (13, RLS + audit)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | GET | `/inventory/categories` | Categories | OWNER, DOC, NUR, ACC, LAB |
| 2 | POST | `/inventory/categories` | Create category | OWNER, ACC |
| 3 | PATCH | `/inventory/categories/:id` | Update category | OWNER |
| 4 | DELETE | `/inventory/categories/:id` | Delete category | OWNER |
| 5 | GET | `/inventory/items` | Items (`?categoryId=&search=`, paginated) | OWNER, DOC, NUR, ACC, LAB |
| 6 | GET | `/inventory/items/low-stock` | Low-stock alerts | OWNER, DOC, NUR, ACC, LAB |
| 7 | GET | `/inventory/items/:id` | Item detail | OWNER, DOC, NUR, ACC, LAB |
| 8 | POST | `/inventory/items` | Create item | OWNER, ACC |
| 9 | PATCH | `/inventory/items/:id` | Update item | OWNER, ACC |
| 10 | DELETE | `/inventory/items/:id` | Delete item | OWNER |
| 11 | POST | `/inventory/items/:id/movements` | Record stock movement | OWNER, DOC, NUR, ACC, LAB |
| 12 | GET | `/inventory/items/:id/movements` | Item movements (paginated) | OWNER, DOC, NUR, ACC, LAB |
| 13 | GET | `/inventory/movements` | All movements (`?itemId=`, paginated) | OWNER, DOC, NUR, ACC, LAB |

### 2.31 Payment plans — `payment-plan.controller.ts` (6, RLS + audit, rate-limited)
| # | Method | Route | Purpose | Roles |
|---|--------|-------|---------|-------|
| 1 | POST | `/payment-plans` | Create installment plan (**raw body `any`**) | OWNER, ACC, SA |
| 2 | GET | `/payment-plans/:id` | Plan detail | OWNER, ACC, SA |
| 3 | GET | `/payment-plans/invoice/:invoiceId` | Plan by invoice | OWNER, ACC, SA |
| 4 | GET | `/payment-plans/overdue/list` | Overdue plans | OWNER, ACC, SA |
| 5 | POST | `/payment-plans/:id/pay/:installmentId` | Record installment payment | OWNER, ACC, SA |
| 6 | POST | `/payment-plans/:id/cancel` | Cancel plan | OWNER, ACC, SA |

### 2.32 Public content — `blog.controller.ts` (2, P) + `blog-admin.controller.ts` (5, PA) + `help.controller.ts` (2, P) + `help-admin.controller.ts` (5, PA) + `contact.controller.ts` (1, P, rate-limited)
| # | Method | Route | Purpose | Auth |
|---|--------|-------|---------|------|
| 1 | GET | `/blog` / `/blog/:slug` | Published posts | P |
| 2 | GET/POST/PATCH/DELETE | `/admin/blog[/:id]` | CMS posts | PA |
| 3 | GET | `/help` / `/help/:slug` | Help articles | P |
| 4 | GET/POST/PATCH/DELETE | `/admin/help[/:id]` | CMS articles | PA |
| 5 | POST | `/contact` | Contact form → support email (HTML-escaped) | P |

### 2.33 Internal cron — `cron.controller.ts` (3, `@Public` + `X-Cron-Secret` header)
| # | Method | Route | Purpose |
|---|--------|-------|---------|
| 1 | POST | `/cron/appointment-reminders` | Reminder sweep (windows-based) |
| 2 | POST | `/cron/audit-purge` | Audit retention purge |
| 3 | POST | `/cron/recall-sweep` | Recall sweep |

**⚠ CRON_SECRET falls back to `internal-cron-secret` when env is unset (F-09).**

---

## 3. Module Coverage Matrix

Weighting: covered=1.0, partial=per notes, missing=0. **Overall ≈ 60% weighted (5 covered / 10 partial / 1 missing of 16).**

| Product module | Status | Key endpoints | Gaps |
|----------------|--------|---------------|------|
| Clinic dashboard | ✅ Covered | `GET /reports/dashboard`, `/appointments/stats/overview`, `/queue/stats`, `/queue/analytics`, `/admin/dashboard` | — |
| Patient management | 🟡 Partial | registry/profile/vitals/medical-info/timeline/export/erasure (`/patients/*`) | **No allergy CRUD API** (Allergy model exists, used only by prescription safety); **no medication catalog API**; **no diagnosis search/CRUD API** (Diagnosis model exists, only inline via SOAP); **no duplicate detection / merge**; consents ✅ (`/consent/*`) |
| Appointments | ✅ Covered | CRUD + status state machine + history + reschedule (`/appointments/*`), slots/weekly schedule/time-off (`/availability/*`), recurring series (`/recurring/*`), check-in/queue/no-show (`/queue/*`), reminders (`/cron/appointment-reminders` + reminder service), public self-booking (`/booking/*`) | Reminder config not tenant-editable via API (service-level defaults); no waitlist |
| Clinical encounters | 🟡 Partial | SOAP notes + inline diagnoses + ICD-10 suggestions (`/emr/*`), vitals (`/patients/:id/vitals`), treatment plan = `plan` field, lab orders, imaging orders, prescriptions, documents | **No draft→sign→finalize for SOAP notes; no immutability; no amendments** (see §5); no encounter/procedure note types; no structured treatment-plan API |
| Clinical records | 🟡 Partial | `GET /patients/:id/timeline` (appointments+SOAP+rx+invoices+docs), `GET /patients/:id/summary.pdf`, GDPR export | No record versioning/access-log API beyond audit; timeline capped at 20 per entity |
| Medication management | 🟡 Partial | Prescriptions with DRAFT→FINALIZED lifecycle, digital signature, audit trail, allergy cross-check + duplicate-therapy check (`/prescriptions/*`, `/prescriptions/check-safety`) | **No medication catalog** (items are free-text names); no dosage-form/route/strength dictionary; no formulary; `ai/check-prescriptions` is keyword-based |
| Laboratory module | 🟡 Partial | Orders CRUD + results + PDF (`/labs/orders*`) | **No test catalog, no specimens, no barcodes, no collection workflow**; reference ranges are free-text per result (no catalog ranges, no auto flagging beyond manual `vleresim`); **no validation/approval workflow** (no validated_by/approved_at; results PATCH-able directly) |
| Imaging | 🟡 Partial | Orders with modality/body-part/status, PACS study UID + URL capture, complete/cancel (`/imaging/*`) | No DICOM-native support (URL stub only), no radiology report entity, no imaging catalog |
| Documents | 🟡 Partial | Multi-file upload with MIME/size allowlist, categories enum, list/detail/secure download/delete (`/documents/*`) | **No versioning** (Document model has no version fields — re-upload creates a new row, no lineage); no per-category access rules; no retention policy |
| Billing | 🟡 Partial | Invoices CRUD/void/fiscalize(Fiskalizimi)/share, mixed payments, PDF + thermal receipt, service catalog (`/billing/items`), installment payment plans (`/payment-plans/*`), CSV export | **No refunds** (InvoiceStatus has no REFUNDED; Payment has no negative/refund support); **no price lists** (single BillingItem catalog); **no balances/aging endpoints**; **no insurance claims** (only patient insurance_provider/policy fields) |
| Staff / org management | 🟡 Partial | Users CRUD with role-rank policy + plan limit (`/users/*`), doctor schedules/time-off (`/availability/*`), tenant profile (`/tenant`) | **No practitioner qualifications model/API**; **no invitation flow** (staff created directly with password); no practitioner availability templates beyond weekly schedule |
| Patient portal | 🟡 Partial | Public booking (`/booking/*`), PATIENT role scoped reads: own profile/SOAP/rx/lab/invoice/telemedicine messages, notifications, own-data GDPR export | No dedicated portal surface (no self-service reschedule, no appointment cancel by patient, no results-download portal, no portal onboarding); PATIENT role presence on list endpoints relies on service-level `patient_id` checks — verify per endpoint (F-17) |
| Notifications | ✅ Covered | In-app list/count/read/preferences (`/notifications*`), SMS send/bulk/logs/stats (`/sms/*`), email infra, channel preferences, recall reminders, cron sweeps | No outbound tenant webhooks; no push (mobile) channel |
| SaaS subscriptions / plans | ✅ Covered | Public plans, tenant subscription + usage, PokPay pay/confirm/cancel/upgrade (`/subscription/*`), admin plan/subscription management (`/admin/plans`, `/admin/subscriptions`), webhook with HMAC + idempotency, feature gating (`@RequireFeature` + SubscriptionGuard on billing/lab/imaging/telemedicine/ai), plan limits (`max_users`, `max_patients` enforced) | `max_storage_mb` defined but **never enforced** (no call site in document service); no expiration/downgrade cron found |
| FHIR interop | ❌ Missing | — | Zero FHIR code, zero references, zero planning in docs (confirmed by grep across repo). `docs/api_design.md` instead sketches a **GraphQL** analytics layer that is also unimplemented |
| Audit history | ✅ Covered | Query API with filters + pagination, retention stats/purge (`/audit/*`), global admin audit view, interceptor-based logging with PII redaction | **Interceptor only audits URL patterns it knows** — consent signing, queue transitions, telemedicine, inventory, intake, subscription changes produce no audit entries despite having AuditInterceptor attached (F-06) |

---

## 4. API Quality Assessment

| Aspect | Verdict | Evidence |
|--------|---------|----------|
| **Versioning** | ✅ Good | URI versioning `api/v` prefix, `defaultVersion: '1'` → `/api/v1/...` (main.ts). Only v1 exists; no deprecation story yet (acceptable at this stage). |
| **OpenAPI/Swagger** | 🟡 Partial | Swagger UI at `/api/docs`, **non-production only** (main.ts). Tags defined for 12 domains; per-endpoint `@ApiProperty` decorators are largely absent (controllers use DTO classes without Swagger metadata). No static OpenAPI JSON artifact for production/CI. |
| **Pagination** | ✅ Good | Shared `PaginationDto` (page≥1, limit 1–100, default 20) + `PaginatedResponse{data, meta{page,limit,total,totalPages}}` used consistently across ~15 list endpoints. |
| **Filtering/sorting** | 🟡 Partial | Ad-hoc query params (`search`, `patientId`, `status`, `doctorId`, date ranges); no shared filter-DTO convention, no sort params, no cursor pagination for large datasets. |
| **Idempotency** | 🟡 Partial | Only the PokPay inbound webhook implements idempotency (Redis, 24h TTL, fail-closed). **No `Idempotency-Key` support on money/clinical mutations** (invoice create, payment record, booking) — retry-after-timeout can double-charge. |
| **Rate limiting** | ✅ Good | Global express-rate-limit (default 200/15min, env-configurable) + per-endpoint limiters for login/MFA/refresh/register/forgot/resend/contact/admin-CRUD + controller-level `GenericRateLimitGuard` and `BookingRateLimitGuard` (5 writes/30 reads per min). |
| **Error shape** | 🟡 Mostly consistent | Global `HttpExceptionFilter` → `{statusCode, error, message, timestamp, path, requestId}`; Prisma errors mapped by `PrismaExceptionFilter`. Caveat: class-validator failures return `message` as **string[]** while hand-thrown errors return string — clients must handle both. Rate-limiter messages use a different ad-hoc shape. |
| **DTO validation** | 🟡 Partial | Global `ValidationPipe{whitelist, forbidNonWhitelisted, transform}` is excellent — **but 6 endpoints bypass it** with raw bodies: `recurring.create`, `intake.create`, `payment-plan.create`, `consent.sign`, `notification-preferences.update`, plus scattered `@Body('field')` scalar extraction (auth MFA enable/disable, subscription confirm/upgrade, billing fiscalize, AI endpoints). |
| **AuthN/AuthZ** | ✅ Strong design, 🟡 regression | Global JwtAuthGuard (header + HttpOnly cookie extractor, user lookup with active check), deny-by-default RolesGuard, role-rank assignment policy, TenantHeaderGuard (header must match JWT), SubscriptionGuard feature gating, separate admin identity/secret, CSRF double-submit for admin, MFA TOTP, refresh-token rotation. **Regression: guard-chain lockout for admin + intake (F-01/F-02).** |
| **Tenant scoping** | ✅ Strong | Defense in depth: JWT `tenant_id` claim → TenantHeaderGuard match check → `TenantInterceptor` wraps every handler in `prisma.runWithTenant(tenantId)` (Postgres RLS-style scoping + `TenantContext` ALS) → services additionally filter by `tenant_id` and verify parent-child ownership (e.g. `ensurePatientBelongsToTenant`). PATIENT-role self-scoping enforced in services (`user.patient_id` checks). Exceptions: `booking` takes `tenant_id` as public query param (by design), platform/admin/cron/webhook are cross-tenant by design. |
| **Request tracing** | ✅ Good | `RequestIdMiddleware` + `RequestLoggerMiddleware` + `XssSanitizeMiddleware` global; requestId echoed in success meta and error payloads. |
| **Response envelope** | 🟡 Inconsistent | Global interceptor wraps everything in `{success, data, meta{timestamp, requestId}}`. But some controllers pre-wrap (`availability`, `booking` return `{data: ...}` → double `data.data`), paginated responses nest `{data, meta}` inside the outer `data`, and PDF/binary endpoints bypass the envelope. Clients need a special-case map. |
| **Webhooks/notification infra** | 🟡 Partial | Inbound: PokPay webhook only (HMAC + idempotency). Outbound: in-app notifications + SMS + email + channel preferences + cron-driven sweeps. **No outbound webhook system for tenants** (no subscription management, no signing, no delivery log/retry). |
| **Security extras** | ✅ Good | Helmet (prod CSP/HSTS), CORS allowlist, 5MB body cap, upload MIME+size allowlist, PII redaction in audit, bcrypt(12), timing-safe webhook signature compare, cookie-scoped refresh path. |

---

## 5. Clinical Record Lifecycle Trace (sign / finalize / amendment / immutability)

**Traceable? Only for prescriptions. For the core SOAP clinical record: NO.**

### 5.1 Prescriptions — lifecycle EXISTS ✅
- `POST /prescriptions` → DRAFT. `POST /prescriptions/:id/finalize` → `prescription_status: 'FINALIZED'`, records signature via signature provider, writes `PrescriptionAudit` entry with old→new diff (`prescription.service.ts:258-281`).
- Guards: cannot finalize twice, cannot finalize cancelled, cannot update cancelled; edits to FINALIZED are allowed but **audited with item diffs and signature recomputation** (`prescription.service.ts:160-209`).
- `GET /prescriptions/:id/audits` exposes the trail. Cancel is soft (`is_cancelled`).
- Gap: edits remain possible *after* finalization (amend-by-edit rather than amend-by-copy); no immutable snapshot of the signed payload.

### 5.2 SOAP notes — lifecycle ABSENT ❌
1. **No state model.** `SOAPNote` (schema.prisma:491-513) has no `status`, `signed_at`, `signed_by`, or version field. `POST /emr/soap` persists the note immediately as final content.
2. **No sign/finalize endpoint.** Nothing comparable to `/prescriptions/:id/finalize` exists for notes.
3. **No immutability.** `PATCH /emr/soap/:id` (DOC/OWNER) rewrites subjective/objective/assessment/plan at any time, indefinitely after the fact. Only `DELETE` is blocked (`emr.service.ts` deleteSoap throws "cannot be deleted for patient safety") — so deletion is prevented, but silent modification is not.
4. **Diagnosis history is destroyed on edit.** `updateSoap` does `diagnosis.deleteMany` then re-creates from the new payload (`emr.service.ts:180-188`) — no RESOLVED/CHRONIC transition is used through the API, no record of what changed.
5. **No amendments.** Zero occurrences of "amend" in the codebase; no amendment sub-resource, no linking of corrective notes to original notes, no reason-for-change field.
6. **Audit trail exists but is shallow for this purpose.** `AuditInterceptor` logs UPDATE_SOAP_NOTE with the new body — it can reconstruct *some* history incidentally, but there's no API to query per-note revision history, and the audit interceptor's action mapping for SOAP relies on URL matching.
7. **Weird coupling:** creating a SOAP note without `appointment_id` auto-creates a `COMPLETED` "Direct Clinical Consultation" appointment — walk-in consultations are supported, but this makes encounter/appointment reporting noisy.

**Conclusion:** for a healthcare EMR, the API today allows a doctor (or owner) to retroactively edit any clinical note with no signed state, no lock, and no amendment record. This must be fixed before production clinical use (finding F-03, CRITICAL).

---

## 6. Findings Register

| ID | Sev | Finding | Evidence | Recommendation |
|----|-----|---------|----------|----------------|
| F-01 | **CRITICAL** | **Platform-admin API unreachable through the global guard chain.** (a) Global `RolesGuard` denies any route without `@Roles` *before* its `is_platform_admin` bypass; **zero `@Roles` decorators exist in the admin module** (grep: 0 matches), so all 17 `/admin/*` JSON routes + `/admin/blog/*` + `/admin/help/*` get 403 even for a valid platform admin. (b) Admin tokens are signed with `ADMIN_JWT_SECRET` (admin.module.ts:10-18 explicitly forbids sharing it with user JWT), but the global `JwtAuthGuard`/JwtStrategy verifies only with `jwt.secret` and reads only the `accessToken` cookie/Bearer header → admin requests 401 before reaching PlatformAdminGuard. Unit specs call controller methods directly and cannot catch this. | `backend/src/common/guards/rbac.guard.ts` (deny block precedes admin bypass); `backend/src/modules/admin/admin.controller.ts` (no @Roles); `backend/src/modules/auth/jwt.strategy.ts:25-34`; `backend/src/modules/admin/admin.module.ts:10-18` | Move the `is_platform_admin` bypass **before** the deny-by-default check; make JwtAuthGuard (or a dedicated strategy) accept admin tokens for `/admin/*` (or mount PlatformAdminGuard ahead of globals). Add e2e tests that exercise the full guard chain for admin + intake routes. |
| F-02 | **HIGH** | `POST /intake/:id/submit` has no `@Roles` and is not `@Public` → denied by the same deny-by-default RolesGuard. Patient/staff intake submission flow is broken (unit spec tests the service call directly, missing the guard). | `backend/src/modules/intake/intake.controller.ts` submit(); `rbac.guard.ts` | Add intended role set (e.g. PATIENT + staff) or make it a tokenized public endpoint; add guard-chain test. |
| F-03 | **CRITICAL** | **No clinical-note lifecycle:** SOAP notes lack draft/sign/finalize states, signed_by/signed_at, post-signature immutability, and amendments; notes are editable forever; diagnoses are delete-and-recreated on edit (history lost). See §5.2. | `prisma/schema.prisma:491-513` (SOAPNote); `emr.service.ts` updateSoap/180-188; grep "amend" = 0 | Add `status` (DRAFT/SIGNED/AMENDED), `signed_at/by`, sign endpoint, block PATCH after sign, add amendment sub-resource (corrective note + reason + link), keep diagnosis rows instead of delete+recreate. |
| F-04 | **HIGH** | **Allergy model orphaned at API level.** `Allergy` model exists and powers prescription safety checks, but there is **no allergy CRUD endpoint** — allergies can only be captured as free text inside `PATCH /patients/:id/medical-info`. | schema.prisma:345; grep allerg* → only prescription-safety + MedicalInfo | Add `/patients/:id/allergies` CRUD (allergen, severity, reaction) wired to the existing model and safety service. |
| F-05 | **HIGH** | **No duplicate detection or merge** for patients, and no first-class **diagnosis** (ICD-10 search/CRUD) or **medication catalog** APIs. `Diagnosis` model exists but is only created inline via SOAP payload. | grep duplicate/merge → only alert dedupe; `create-soap.dto.ts` | Add `GET /patients/duplicates?`, `POST /patients/:id/merge`, `GET /icd10?q=`, `/diagnoses`, `/medications` endpoints. |
| F-06 | **HIGH** | **Audit coverage gap.** `AuditInterceptor.buildAuditEntry` matches a fixed URL whitelist (patients, soap, prescriptions, invoices, appointments, labs, documents, users, tenant, auth/MFA). Controllers that carry the interceptor but match no pattern — **consent signing, queue transitions, telemedicine, inventory, intake, recall, subscriptions** — produce **no audit entries** (action stays empty → returns null). Consent events in particular should be auditable in a healthcare product. | `audit.interceptor.ts:60-263` | Extend patterns (or refactor to decorator-driven `@Auditable` metadata); add consent/queue/telemedicine/inventory actions. |
| F-07 | **MEDIUM** | **No idempotency keys on clinical/financial mutations.** Only the PokPay webhook dedupes. Invoice creation, payment recording, booking, and prescription finalize can double-execute on client retry/timeout. | grep idempotency → webhook.controller only | Add optional `Idempotency-Key` header support (Redis-backed) on POST money/clinical endpoints. |
| F-08 | **MEDIUM** | **Validation bypass on 6+ endpoints** (recurring, intake, payment-plan, consent sign, notification prefs accept `Record<string, unknown>`/`any`; several endpoints use bare `@Body('field')`). Global whitelist pipe cannot protect raw payloads. | respective controllers | Create proper DTOs with class-validator decorators. |
| F-09 | **MEDIUM** | **Cron secret has an insecure default:** `CRON_SECRET` falls back to `"internal-cron-secret"` when env unset → if deployed without the env var, reminder/audit-purge/recall endpoints are guessable. | `cron.controller.ts:31` | Fail boot when `CRON_SECRET` is unset (extend EnvValidationService); no default. |
| F-10 | **MEDIUM** | **`POST /tenant/upload-url` is a stub** — returns a hardcoded `https://storage.kartela.al/...` URL with no presigning, no expiry, no content-type enforcement. | `tenant.controller.ts:44-52` | Implement real presigned PUT (S3/DO spaces) or base64 fallback path with size limits; document behavior. |
| F-11 | **MEDIUM** | **Lab module incomplete for a real lab:** no test catalog, specimens, barcodes, collection/reception workflow; reference ranges are free-text strings per result (no range dictionary, no auto high/low flagging); **no validation/approval step** — results can be created and PATCHed directly by LABORATORY_STAFF with no validated_by/approved_at. | `lab.controller.ts`, `LabResult` model (schema:634) | Add LabTest catalog + specimen + barcode endpoints; add `validated_by/approved_at` + validate/approve endpoints; store reference ranges on catalog. |
| F-12 | **MEDIUM** | **Billing gaps:** no refunds/credit notes (`InvoiceStatus` = DRAFT/ISSUED/PAID/CANCELLED/OVERDUE; Payment has no refund semantics), no price-list management (single BillingItem catalog), no balance/aging endpoints, no insurance claims (patient carries provider/policy fields only). | schema enums; billing.controller | Add refund endpoint + status, `/billing/price-lists`, `/billing/balances`, claims model when insurance launches. |
| F-13 | **LOW** | **Response envelope inconsistencies:** availability/booking pre-wrap `{data}` → double nesting; paginated `{data, meta}` nested inside global `data`; binary PDF endpoints bypass the envelope; Swagger disabled in prod with no exported spec artifact. | response-transform.interceptor + controllers | Standardize on one envelope; export OpenAPI JSON in CI. |
| F-14 | **LOW** | **Error `message` polymorphism:** ValidationPipe errors yield `message: string[]`, hand-thrown errors yield `string`; rate-limit responses use yet another shape. | http-exception.filter.ts | Normalize to `{message: string, details?: ...}`. |
| F-15 | **LOW** | No sorting/cursor pagination conventions; timeline endpoints hard-cap at `take: 20` per entity (long patient histories silently truncated). | patient.service.timeline | Add sort params; paginate timeline instead of fixed cap. |
| F-16 | **INFO** | **FHIR: confirmed zero.** No FHIR code, models, references, or roadmap mentions. `docs/api_design.md` proposes GraphQL for analytics — also unimplemented (REST reports cover it). | grep fhir = 0 across repo | Keep FHIR out of MVP; when it lands, map Patient/Encounter/Observation/Diagnosis/MedicationRequest/DocumentReference resources to existing models. |
| F-17 | **LOW (verify)** | PATIENT-role access to list endpoints (e.g. `GET /billing/invoices`, `GET /labs/orders`) includes PATIENT in `@Roles`; self-scoping depends on service-level `user.patient_id` filters — spot-checked OK in emr/patient services; **verify each** (billing, notifications are user-scoped ✓). | patient.controller export pattern | Add an e2e test asserting PATIENT never sees cross-patient rows on any list endpoint. |
| F-18 | **LOW** | `max_storage_mb` plan limit is defined and editable (admin plans API) but **never enforced** (assertPlanLimit call sites: users + patients only). | plan-limits.ts call sites | Enforce in document upload service. |

---

## 7. Previous Audit (docs/FUNCTIONALITY_AUDIT_2026-06-16.md) — Status of Findings

| # | Finding (June 2026) | Status now | Evidence |
|---|---------------------|------------|----------|
| 2.1 | RolesGuard: no hierarchy / cannot prevent assigning higher roles | ✅ **Fixed** (with side effects) | `common/utils/role-policy.ts`: ROLE_RANK + `assertCanAssignRole`/`assertCanChangeRole`; but see F-01/F-02 regressions from the deny-by-default change |
| 2.2 | CLINIC_OWNER could create SUPER_ADMIN via POST /users | ✅ **Fixed** | `user.controller.ts` create = OWNER/SA only; `role-policy.ts` blocks SA assignment except by SA; PATIENT not assignable |
| 2.3 | DOCTOR/NURSE/REC could escalate roles via PATCH /users | ✅ **Fixed** | PATCH = OWNER/SA only; `assertCanChangeRole` blocks modifying higher-ranked users + self-role-change block |
| 2.4 | UserService wrote dto.role blindly | ✅ **Fixed** | policy assertions in `user.service.ts:14,74` |
| 2.5 | UserController.update too permissive | ✅ **Fixed** | restricted to OWNER/SA |
| 2.6 | TenantHeaderGuard didn't verify header == JWT tenant | ✅ **Fixed** | guard now throws on mismatch (`tenant-header.guard.ts`) |
| 2.7 | SUPER_ADMIN tenant-scoped, not platform | ✅ **Fixed** | `PlatformAdmin` model + separate admin auth (cookie, ADMIN_JWT_SECRET, CSRF guard) — but see F-01 |
| 2.8 | No audit flag for role changes | 🟡 **Partial** | UPDATE_USER audited via interceptor; no dedicated role-change action/flag |
| 3.1 | Premium features not gated | ✅ **Fixed** | `SubscriptionGuard` + `@RequireFeature` on billing, lab, imaging, telemedicine, ai |
| 3.2 | Plan limits not enforced | 🟡 **Partial** | `max_users` ✓ (user.service), `max_patients` ✓ (patient.service); **`max_storage_mb` still unenforced** (F-18) |
| 3.3 | No subscription lifecycle automation | ✅ **Fixed** | pay/confirm/cancel/upgrade endpoints + webhook handling + usage endpoint |
| 3.4 | No PokPay checkout redirect/confirm | 🟡 **Frontend — out of scope**; backend `POST /subscription/:id/pay` + `/confirm` exist | — |
| 3.5 | Webhook idempotency a stub | ✅ **Fixed** | Redis-backed dedupe, 24h TTL, timing-safe HMAC, fail-closed without Redis (`webhook.controller.ts`) |
| 3.6 | Paid registration creates unpaid TRIAL | ⚪ **Not verified** (auth.service not re-audited here) | — |
| 3.7 | Multiple active subscriptions per tenant | ⚪ **Not verified** | — |
| 3.8 | .env.example missing PokPay vars | ⚪ **Not verified** | — |
| 3.9 | Plan not downgraded on expiration | ⚪ **Not verified** (no expiration cron found in API layer) | — |
| 3.10 | No refund/chargeback/dispute handling | ❌ **Still missing** | no REFUNDED status, no dispute handling (F-12) |
| 4.1 | No admin dashboard | 🟡 **Backend done** (`/admin/dashboard` + cross-tenant APIs); frontend UI not in scope | — |
| 4.2 | SUPER_ADMIN not platform admin | ✅ **Fixed** (PlatformAdmin identity) | — |
| 4.3 | SUPER_ADMIN UI/backend mismatches | ✅ **Largely fixed** — backend now allows SUPER_ADMIN on users/subscription/reports/audit | — |
| 4.4–4.6 | No cross-tenant tenant/user/subscription/audit management API | ✅ **Fixed** | `/admin/tenants|users|subscriptions|audit|plans` (17 endpoints) — but unreachable per F-01 |
| 4.7 | No system settings/feature flags UI | ❌ **Still missing** (plan `features` JSON is the closest thing) | — |
| 1.x | Landing-page i18n/SEO findings | ⚪ Frontend — out of scope | — |

**Net:** 13 of 19 backend-verifiable June findings are fixed, 2 partial, 1 still open (refunds), 3 unverified. The fixes introduced the F-01/F-02 guard-chain regressions — the June sprint hardened individual checks but nobody tested the composed guard pipeline end-to-end.

---

## 8. Prioritized Missing Capabilities (build order for a usable MVP)

| Priority | Capability | Why first | Effort |
|----------|------------|-----------|--------|
| **P0** | Fix guard-chain lockout (F-01/F-02) + e2e guard tests | Platform admin console and intake are dead on arrival; zero-effort product value once fixed | S |
| **P0** | SOAP note lifecycle: DRAFT→SIGNED, immutability, amendments (F-03) | Legal/clinical credibility of an EMR; cheap schema change (status + signed_at/by + amendments table) | M |
| **P1** | Allergy CRUD + medication catalog + ICD-10 search/diagnosis endpoints + duplicate detect/merge (F-04/F-05) | Patient-safety features (allergy checks) already consume the data; registration quality depends on merge | M |
| **P1** | Audit interceptor coverage completion (F-06) — consent, queue, telemedicine, inventory | Compliance (GDPR + local health law) depends on complete trails | S |
| **P2** | Lab: test catalog, specimens, barcode, validation/approval workflow (F-11) | Lab is a paid feature (`@RequireFeature('lab')`) but can't run a real lab without it | L |
| **P2** | Billing: refunds, price lists, balances/aging (F-12) | Albanian clinics need credit notes + Fiskalizimi corrections; cash-desk balancing needs balances | M |
| **P2** | DTO hardening on raw-body endpoints (F-08) + Idempotency-Key on money paths (F-07) | Prevents silent data corruption and double charges | S |
| **P3** | Document versioning + storage-limit enforcement (F-18); cron-secret fail-fast (F-09); real upload presign (F-10) | Operational hygiene | S |
| **P3** | Staff invitations + practitioner qualifications | Nice-to-have for clinic onboarding | M |
| **P4** | Patient portal surface (self-service reschedule/cancel, results portal); outbound tenant webhooks; FHIR (defer — no demand signal yet) | Post-MVP differentiation | L |

---

*Report generated by static analysis of `backend/src` (42 controllers, 231 routes), `prisma/schema.prisma` (48 models), `docs/api_design.md`, and `docs/FUNCTIONALITY_AUDIT_2026-06-16.md`. No services were run; F-01/F-02 are guard-chain composition conclusions from code and should be confirmed with one e2e request each.*