# SECURITY AUDIT REPORT - Kartela.al EMR System

**Date:** June 19, 2026  
**Scope:** Complete security assessment of EMR platform  
**Classification:** CONFIDENTIAL

---

## Executive Summary

The Kartela.al EMR system demonstrates strong security practices in authentication, authorization, and audit logging. However, **one critical vulnerability (disabled Row Level Security)** undermines the entire multi-tenant isolation model and must be addressed immediately.

**Overall Security Score:** 65/100

---

## CRITICAL Vulnerabilities

### SEC-001: Row Level Security Disabled
| Field | Value |
|-------|-------|
| Severity | CRITICAL |
| CVSS | 9.8 |
| Category | Access Control |
| Affected | All database tables |

**Description:**  
PostgreSQL Row Level Security (RLS) is disabled on all tables. While the application code sets `app.current_tenant_id` session variable, the database does not enforce tenant isolation at the storage layer.

**Impact:**
- Any SQL injection attack could access ALL tenants' data
- Compromised queries bypass application-level tenant filtering
- Complete violation of HIPAA minimum necessary access principle

**Evidence:**
```sql
-- Verified on production database
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname='public' 
AND tablename IN ('users','patients','appointments','soap_notes','prescriptions','audit_logs');

-- Result: All tables show rowsecurity = false
```

**Remediation:**
```sql
-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE soap_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
-- Repeat for all tables with tenant_id
```

---

### SEC-002: Secrets Exposed in Version Control
| Field | Value |
|-------|-------|
| Severity | CRITICAL |
| CVSS | 9.1 |
| Category | Cryptography |
| Affected | .env files |

**Description:**  
Production secrets are stored in plaintext .env files that could be committed to version control.

**Exposed Secrets:**
- PostgreSQL password: `RhjLNrA11oU9hUUs_7y22oTQjnxvbknPzcjrWHS4xRY`
- JWT secret: `Pi/QOzVARfBude3F6BDgW6DEjm+D7JbnR+/pqq03Y5M=`
- Refresh JWT secret: `OZsTi1fQe6RXIcZWUn25dqGGHVXjgUhiABMkJUfhv1k=`
- SMTP password: `bskHYGCP6N9AJiL`
- Redis password: `kartela_redis_2026`

**Remediation:**
1. Add `.env` to `.gitignore` immediately
2. Rotate ALL exposed secrets
3. Use a secrets manager (Docker secrets, AWS Secrets Manager, HashiCorp Vault)

---

## HIGH Vulnerabilities

### SEC-003: Hardcoded Redis Password
| Field | Value |
|-------|-------|
| Severity | HIGH |
| CVSS | 7.5 |
| Category | Configuration |
| Affected | docker/redis.conf |

**Description:**  
Redis configuration file contains hardcoded password instead of environment variable injection.

**Current:**
```
requirepass kartela_redis_2026
```

**Remediation:**
```conf
requirepass ${REDIS_PASSWORD}
```
Or use Docker secrets for the password.

---

### SEC-004: Weak Development Secrets
| Field | Value |
|-------|-------|
| Severity | HIGH |
| CVSS | 7.2 |
| Category | Cryptography |
| Affected | backend/.env |

**Description:**  
Backend .env contains weak, predictable development secrets:
- `super_secret_jwt_key_2026_albania_emr`
- `SecureDbPassword2026!`

These should never be used in production.

**Remediation:**
1. Generate cryptographically random secrets: `openssl rand -base64 32`
2. Ensure production uses different secrets than development
3. Validate environment on startup

---

### SEC-005: No Automated Backups
| Field | Value |
|-------|-------|
| Severity | HIGH |
| CVSS | 7.0 |
| Category | Availability |
| Affected | Backup system |

**Description:**  
backup.sh script exists but no crontab is configured. No off-site backup configured.

**Remediation:**
```bash
# Add to crontab
0 2 * * * /opt/kartela/scripts/backup.sh >> /var/log/kartela-backup.log 2>&1

# Configure off-site backup in .env
AWS_S3_BUCKET=kartela-backups
```

---

## MEDIUM Vulnerabilities

### SEC-006: CSP Allows unsafe-inline
| Field | Value |
|-------|-------|
| Severity | MEDIUM |
| CVSS | 5.4 |
| Category | XSS Prevention |
| Affected | next.config.js |

**Description:**  
Content Security Policy allows `'unsafe-inline'` for styles, which weakens XSS protection.

**Current:**
```
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
```

**Remediation:**
Use nonces or hashes for inline styles instead of unsafe-inline.

---

### SEC-007: Google Client ID Exposed
| Field | Value |
|-------|-------|
| Severity | LOW |
| CVSS | 3.1 |
| Category | Information Disclosure |
| Affected | frontend/.env.local |

**Description:**  
Google OAuth Client ID is exposed in frontend environment variables.

**Note:** This is expected for OAuth flow, but verify the Client ID is for the correct project and has proper restrictions.

---

## POSITIVE Security Findings

### SEC-P01: Strong JWT Implementation
- HttpOnly cookies for refresh tokens
- Bearer token support for API access
- Proper token validation and expiration
- Separate secrets for access and refresh tokens

### SEC-P02: Comprehensive Rate Limiting
| Endpoint | Limit |
|----------|-------|
| General API | 200 req/15min |
| Login | 15 req/15min |
| MFA Verify | 15 req/15min |
| Registration | 5 req/1hr |
| Forgot Password | 3 req/1hr |

### SEC-P03: Proper Password Hashing
- bcrypt with 12 rounds
- Account lockout after failed attempts
- Password reset token with expiration

### SEC-P04: MFA Support
- TOTP-based MFA (Google Authenticator compatible)
- Recovery codes generated securely
- MFA encryption key configured

### SEC-P05: File Upload Security
- MIME type whitelist (JPEG, PNG, WebP, PDF)
- File size limit (10MB)
- Path traversal prevention
- Random filename generation

### SEC-P06: Audit Logging
- Comprehensive PHI access tracking
- Sensitive field redaction in logs
- IP address and user agent logging
- Immutable audit trail (INSERT-only policy in schema)

### SEC-P07: Input Validation
- ValidationPipe with whitelist
- Type transformation enabled
- Non-whitelisted properties rejected

### SEC-P08: Security Headers (via Caddy)
```
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

### SEC-P09: CORS Configuration
- Credentials enabled
- Specific origins whitelisted
- Methods restricted to standard HTTP methods

---

## Authentication Flow Analysis

```
1. User submits credentials to POST /api/v1/auth/login
2. Rate limiter checks (15 req/15min)
3. AuthService validates credentials
4. Account lockout check (5 failed attempts)
5. MFA verification if enabled
6. JWT access token generated (15min expiry)
7. Refresh token set as HttpOnly cookie (7 days)
8. Audit log entry created
```

**Verdict:** Secure implementation with proper controls.

---

## Authorization Flow Analysis

```
1. Request arrives with JWT (Bearer or Cookie)
2. JwtAuthGuard validates token
3. JwtStrategy fetches user from database
4. RolesGuard checks required roles
5. TenantInterceptor sets tenant context
6. Request proceeds with tenant-scoped data access
```

**Verdict:** Properly implemented, but undermined by disabled RLS.

---

## Recommendations Summary

| Priority | Finding | Effort | Impact |
|----------|---------|--------|--------|
| P0 | Enable RLS on all tables | 1 hour | Critical |
| P0 | Rotate all secrets | 2 hours | Critical |
| P0 | Set up automated backups | 30 min | High |
| P1 | Fix Redis config | 15 min | High |
| P1 | Add off-site backup | 1 hour | High |
| P2 | Remove unsafe-inline from CSP | 2 hours | Medium |
| P2 | Implement data retention | 1 day | Medium |
| P3 | Add monitoring/alerting | 1 day | Medium |

---

*Report generated by Opencode Security Audit*  
*Classification: CONFIDENTIAL*
