# EXECUTIVE SUMMARY - Kartela.al EMR System Audit

**Date:** June 19, 2026  
**Auditor:** Opencode Security & Architecture Audit  
**System:** Kartela.al - Multi-tenant SaaS Electronic Medical Records Platform  
**Score:** 62/100 (RISKY - Requires immediate attention to critical issues)

---

## System Overview

| Component | Technology | Version |
|-----------|------------|---------|
| Frontend | Next.js + React | Latest |
| Backend | NestJS (Node.js) | Latest |
| Database | PostgreSQL | 16-alpine |
| Cache | Redis | 7-alpine |
| ORM | Prisma | Latest |
| Reverse Proxy | Caddy | 2-alpine |
| Containerization | Docker Compose | Latest |
| Deployment | VPS (Ubuntu 22.04) | 4 vCPU, 7.6GB RAM |

**Domain:** app.kartela.al (Frontend), api.kartela.al (Backend)  
**Architecture:** Multi-tenant SaaS with role-based access control (8 roles)

---

## CRITICAL FINDINGS (Must Fix Immediately)

### 1. Row Level Security NOT ENABLED
**Severity:** CRITICAL  
**Impact:** Complete tenant data isolation failure  
**Description:** RLS is disabled on ALL tables (users, patients, appointments, soap_notes, prescriptions, audit_logs). Any SQL injection or compromised query could access ALL tenants' data.

**Evidence:**
```sql
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public';
-- All tables show rowsecurity = false
```

**Fix:** Enable RLS on all tables immediately.

### 2. Secrets Exposed in .env Files
**Severity:** CRITICAL  
**Impact:** Full system compromise if .env is leaked  
**Description:** Production .env file contains plaintext:
- Database credentials (PostgreSQL password)
- JWT secrets (access & refresh tokens)
- SMTP credentials (Brevo email service)
- Redis password

**Files affected:**
- `/opt/kartela/.env` (root)
- `/opt/kartela/backend/.env`

### 3. No Automated Backups
**Severity:** HIGH  
**Impact:** Risk of complete data loss  
**Description:** backup.sh exists but no crontab is configured. No off-site backup (S3/rclone) configured.

---

## HIGH FINDINGS

### 4. Redis Password Hardcoded in Config
**Severity:** HIGH  
**Description:** redis.conf contains hardcoded password instead of using environment variable injection.

### 5. Development Secrets in Production
**Severity:** HIGH  
**Description:** Backend .env contains weak development secrets that should never be used in production.

### 6. Missing Security Headers
**Severity:** MEDIUM  
**Description:** CSP allows unsafe-inline for styles, which weakens XSS protection.

---

## MEDIUM FINDINGS

### 7. CORS Configuration
**Severity:** MEDIUM  
**Description:** CORS allows multiple origins - verify these are the only required origins.

### 8. Swagger Documentation
**Severity:** LOW  
**Status:** GOOD - Disabled in production (correct behavior)

---

## POSITIVE FINDINGS

### Security Strengths
- **JWT Implementation:** Proper use of HttpOnly cookies + Bearer tokens
- **Rate Limiting:** Comprehensive rate limits on auth endpoints (15 req/15min)
- **Input Validation:** ValidationPipe with whitelist and transform
- **Password Hashing:** bcrypt with 12 rounds
- **MFA Support:** TOTP-based MFA with recovery codes
- **Account Lockout:** Failed login attempts tracked
- **File Upload Security:** MIME type validation, size limits (10MB)
- **Audit Logging:** Comprehensive interceptor tracks all PHI access
- **RBAC Guards:** Role-based access control properly implemented
- **Security Headers:** Helmet, HSTS, X-Frame-Options configured
- **CORS:** Credentials enabled, specific origins allowed

### Architecture Strengths
- **Multi-tenancy:** Tenant isolation via tenant_id foreign keys
- **Plan Limits:** Subscription-based resource limits enforced
- **Clean Code:** NestJS modules with proper separation of concerns
- **Documentation:** Swagger/OpenAPI available (non-production)

---

## EMR Domain Compliance

| Requirement | Status | Notes |
|-------------|--------|-------|
| Patient Data Isolation | FAIL | RLS not enabled |
| Audit Trail | PASS | AuditInterceptor logs all PHI access |
| Role-Based Access | PASS | 8 roles with proper RBAC guards |
| MFA Support | PASS | TOTP with recovery codes |
| Password Policy | PASS | bcrypt hashing, lockout after failures |
| HIPAA Readiness | PARTIAL | Missing RLS and encryption at rest |
| Data Retention | PARTIAL | No automated data lifecycle management |

---

## Immediate Actions Required

### Priority 1 (CRITICAL - Do Now)
1. Enable RLS on ALL database tables
2. Rotate all secrets (JWT, database, SMTP, Redis)
3. Remove .env files from version control
4. Set up automated daily backups with crontab

### Priority 2 (HIGH - This Week)
5. Fix Redis config to use environment variable
6. Add off-site backup (S3 or rclone)
7. Review and harden CORS configuration
8. Implement encryption at rest for PHI

### Priority 3 (MEDIUM - This Month)
9. Remove unsafe-inline from CSP
10. Add database connection pooling
11. Implement data retention policies
12. Add monitoring and alerting

---

## Risk Assessment

| Risk Category | Level | Mitigation |
|---------------|-------|------------|
| Data Breach | CRITICAL | Enable RLS immediately |
| Data Loss | HIGH | Set up automated backups |
| Compliance Violation | HIGH | Complete HIPAA requirements |
| Service Disruption | MEDIUM | Add monitoring and health checks |
| Performance | LOW | Current setup adequate |

---

## Conclusion

The Kartela.al EMR system has a solid foundation with proper authentication, authorization, and audit logging. However, **the complete absence of Row Level Security represents a critical vulnerability** that could expose all tenant data. This must be addressed before any production use with real patient data.

**Recommendation:** Do NOT use this system for real patient data until RLS is enabled and verified.

---

*Report generated by Opencode Security and Architecture Audit*  
*Full audit reports available in /opt/kartela/audit-reports/*
