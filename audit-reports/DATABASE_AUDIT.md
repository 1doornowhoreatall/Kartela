# DATABASE AUDIT REPORT - Kartela.al EMR System

**Date:** June 19, 2026  
**Database:** PostgreSQL 16-alpine  
**ORM:** Prisma  
**Tables:** 23 models

---

## Executive Summary

The database schema is well-designed with proper normalization, indexing, and constraints. The primary concern is **disabled Row Level Security** which completely undermines the multi-tenant isolation model.

**Database Score:** 55/100 (due to RLS issue)

---

## Schema Overview

### Tables Count by Category

| Category | Tables | PHI Data |
|----------|--------|----------|
| Core EMR | patients, medical_infos, vital_signs, soap_notes, diagnoses | Yes |
| Clinical | appointments, prescriptions, prescription_items | Yes |
| Laboratory | lab_orders, lab_results, imaging_orders | Yes |
| Financial | invoices, invoice_items, payments, subscriptions | Yes |
| Administrative | tenants, users, user_sessions, plans | Partial |
| Communication | notifications, sms_logs, telemedicine_sessions, tele_messages | Yes |
| Audit | audit_logs | Yes |
| Documents | documents | Yes |

**Total:** 23 tables, 17 contain PHI/PII data

---

## CRITICAL Issues

### DB-001: Row Level Security Disabled
| Field | Value |
|-------|-------|
| Severity | CRITICAL |
| Impact | Tenant data isolation failure |

**Current State:**
```sql
-- RLS is disabled on ALL tables
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public';
-- All show rowsecurity = false
```

**Required Action:**
```sql
-- Enable RLS on all tables with tenant_id
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE soap_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE lab_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE lab_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
-- ... and all other tables

-- Create tenant isolation policies
CREATE POLICY tenant_isolation ON users
  FOR ALL USING (tenant_id = current_setting('app.current_tenant_id')::UUID);
```

---

## HIGH Issues

### DB-002: Missing Indexes on Foreign Keys
| Field | Value |
|-------|-------|
| Severity | HIGH |
| Impact | Query performance |

**Missing Indexes Detected:**
```sql
-- These foreign keys lack indexes
CREATE INDEX idx_medical_infos_patient_id ON medical_infos(patient_id);
CREATE INDEX idx_lab_results_lab_order_id ON lab_results(lab_order_id);
CREATE INDEX idx_invoice_items_invoice_id ON invoice_items(invoice_id);
CREATE INDEX idx_prescription_items_prescription_id ON prescription_items(prescription_id);
```

**Impact:** Slow JOIN queries on these relationships.

### DB-003: No Connection Pooling Configuration
| Field | Value |
|-------|-------|
| Severity | HIGH |
| Impact | Connection exhaustion under load |

**Current:** Default PostgreSQL connection limits
**Recommended:** PgBouncer or connection pooling in Prisma

---

## MEDIUM Issues

### DB-004: No Backup Schedule
| Field | Value |
|-------|-------|
| Severity | MEDIUM |
| Impact | Data loss risk |

**Current:** backup.sh exists but no crontab
**Required:** Daily automated backups with 14-day retention

### DB-005: No Connection Limits per Tenant
| Field | Value |
|-------|-------|
| Severity | MEDIUM |
| Impact | Resource exhaustion by single tenant |

---

## Positive Findings

### DB-P01: Proper Schema Design
- UUID primary keys (no sequential ID exposure)
- Proper foreign key constraints with CASCADE/RESTRICT
- Appropriate data types (JSONB for flexible data)
- Timestamps with timezone (timestamptz)
- Decimal precision for financial data (12,2)

### DB-P02: Good Index Coverage
```sql
-- Already indexed:
-- users(email), users(tenant_id)
-- patients(tenant_id), patients(full_name)
-- appointments(doctor_id, scheduled_at)
-- vital_signs(tenant_id, patient_id)
-- audit_logs(tenant_id, user_id, created_at)
```

### DB-P03: Proper Constraints
```sql
-- Unique constraints:
UNIQUE(tenant_id, national_id) -- patients
UNIQUE(tenant_id, email) -- users
UNIQUE(room_name) -- telemedicine_sessions

-- Check constraints via enums:
UserRole, AppointmentStatus, LabOrderStatus, InvoiceStatus, etc.
```

### DB-P04: Soft Delete Pattern
- `is_active` flags on users and tenants
- `is_cancelled` on prescriptions
- `status` fields on orders/invoices

---

## Table-by-Table Analysis

### patients (PHI - CRITICAL)
| Attribute | Status | Notes |
|-----------|--------|-------|
| RLS | FAIL | Must enable |
| Indexes | GOOD | tenant_id, full_name indexed |
| Constraints | GOOD | Unique on (tenant_id, national_id) |
| PHI Fields | PRESENT | national_id, DOB, insurance |

### users (PII - HIGH)
| Attribute | Status | Notes |
|-----------|--------|-------|
| RLS | FAIL | Must enable |
| Indexes | GOOD | email, tenant_id indexed |
| Password | GOOD | bcrypt hash, not plaintext |
| MFA | GOOD | secret and recovery codes stored |

### appointments (PHI - HIGH)
| Attribute | Status | Notes |
|-----------|--------|-------|
| RLS | FAIL | Must enable |
| Indexes | GOOD | doctor_id, scheduled_at composite |
| Status | GOOD | Enum-based workflow |

### soap_notes (PHI - CRITICAL)
| Attribute | Status | Notes |
|-----------|--------|-------|
| RLS | FAIL | Must enable |
| Indexes | GOOD | tenant_id, patient_id |
| Content | GOOD | Structured SOAP format |

### prescriptions (PHI - CRITICAL)
| Attribute | Status | Notes |
|-----------|--------|-------|
| RLS | FAIL | Must enable |
| Digital Signature | GOOD | Cryptographic signing |
| Audit | GOOD | doctor_id tracked |

### audit_logs (METADATA - HIGH)
| Attribute | Status | Notes |
|-----------|--------|-------|
| RLS | FAIL | Must enable (read-only policy) |
| Immutability | GOOD | INSERT-only via policy |
| Redaction | GOOD | Sensitive fields redacted |

### invoices (PII - HIGH)
| Attribute | Status | Notes |
|-----------|--------|-------|
| RLS | FAIL | Must enable |
| Fiscal | GOOD | Albanian tax integration |
| Precision | GOOD | Decimal(12,2) |

---

## Performance Analysis

### Query Optimization Opportunities

**1. N+1 Risk in Patient List**
```typescript
// Current: May cause N+1 queries
const patients = await prisma.patient.findMany({ where: { tenant_id } });
// If including related data in loop

// Fix: Use include
const patients = await prisma.patient.findMany({
  where: { tenant_id },
  include: { medical_info: true, appointments: { take: 1 } }
});
```

**2. Missing Composite Index**
```sql
-- Add for common query pattern
CREATE INDEX idx_appointments_doctor_status 
  ON appointments(doctor_id, status, scheduled_at);
```

**3. Audit Log Growth**
- Current: No partitioning
- Recommended: Monthly partitioning by created_at

---

## Migration Analysis

### Current Migrations
1. `001_auth_rls_and_password_reset.sql` - Adds password reset columns
2. `002_subscription_rls_fix.sql` - Subscription fixes
3. `003_security_audit_fixes.sql` - Security audit fixes

### Issues
- Migrations are minimal - most schema defined in schema.sql
- No rollback procedures documented
- No data migration scripts for schema changes

---

## Recommendations

### Immediate (P0)
1. **Enable RLS on all tables** - 1 hour effort
2. **Add missing foreign key indexes** - 30 minutes
3. **Set up automated backups** - 30 minutes

### Short-term (P1)
4. **Implement connection pooling** - 2 hours
5. **Add audit log partitioning** - 4 hours
6. **Document rollback procedures** - 2 hours

### Medium-term (P2)
7. **Add row-level encryption for PHI** - 1 day
8. **Implement data retention policies** - 1 day
9. **Add database monitoring** - 4 hours

---

## ERD Summary

```
tenants (1) ──── (*) users
tenants (1) ──── (*) patients
tenants (1) ──── (*) appointments
tenants (1) ──── (*) audit_logs

patients (1) ──── (1) medical_infos
patients (1) ──── (*) appointments
patients (1) ──── (*) soap_notes
patients (1) ──── (*) prescriptions
patients (1) ──── (*) lab_orders
patients (1) ──── (*) invoices
patients (1) ──── (*) documents

users (1) ──── (*) appointments (as doctor)
users (1) ──── (*) soap_notes (as doctor)
users (1) ──── (*) prescriptions (as doctor)
users (1) ──── (*) lab_orders (as ordered_by)

appointments (1) ──── (1) soap_notes
appointments (1) ──── (*) lab_orders
appointments (1) ──── (1) telemedicine_sessions

lab_orders (1) ──── (*) lab_results
invoices (1) ──── (*) invoice_items
invoices (1) ──── (*) payments
```

---

*Report generated by Opencode Database Audit*
