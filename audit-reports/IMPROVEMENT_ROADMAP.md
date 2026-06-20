# IMPROVEMENT ROADMAP - Kartela.al EMR System

**Date:** June 19, 2026  
**Timeline:** 30 Days  
**Goal:** Production-ready, HIPAA-compliant EMR system

---

## Executive Summary

This roadmap prioritizes critical security fixes first, then systematically addresses testing, monitoring, and compliance requirements.

**Total Estimated Effort:** 3-4 weeks (1 developer)

---

## Phase 1: Critical Security (Days 1-3)

### Day 1: Enable Row Level Security

**Objective:** Fix critical tenant isolation vulnerability

**Tasks:**
```sql
-- 1. Enable RLS on ALL tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE soap_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE lab_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE lab_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
-- ... repeat for all 23 tables

-- 2. Create tenant isolation policies
CREATE POLICY tenant_isolation_users ON users
  FOR ALL USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_patients ON patients
  FOR ALL USING (tenant_id = current_setting('app.current_tenant_id')::UUID);
-- ... repeat for all tables

-- 3. Make audit_logs INSERT-only
CREATE POLICY audit_insert_only ON audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (user_id = current_setting('app.current_user_id')::UUID);

CREATE POLICY audit_no_modify ON audit_logs
  FOR UPDATE USING (false);

CREATE POLICY audit_no_delete ON audit_logs
  FOR DELETE USING (false);
```

**Verification:**
```sql
-- Test as user from tenant A
SET LOCAL app.current_tenant_id = 'tenant-a-id';
SELECT * FROM patients; -- Should only return tenant A patients

-- Test as user from tenant B
SET LOCAL app.current_tenant_id = 'tenant-b-id';
SELECT * FROM patients; -- Should only return tenant B patients
```

**Effort:** 2-3 hours

---

### Day 2: Rotate Secrets & Fix Configuration

**Objective:** Remove exposed secrets from codebase

**Tasks:**
1. Generate new cryptographically random secrets:
```bash
# Generate new secrets
openssl rand -base64 32  # JWT_SECRET
openssl rand -base64 32  # REFRESH_JWT_SECRET
openssl rand -base64 32  # PRESCRIPTION_SIGNING_KEY
openssl rand -base64 32  # MFA_ENCRYPTION_KEY
openssl rand -base64 32  # POSTGRES_PASSWORD
openssl rand -base64 32  # REDIS_PASSWORD
```

2. Update .env files with new secrets
3. Fix Redis config to use environment variable:
```conf
# docker/redis.conf
requirepass ${REDIS_PASSWORD}
```

4. Add .env to .gitignore (verify)
5. Verify .env is not in git history:
```bash
git log --all --full-history -- .env
```

**Effort:** 2 hours

---

### Day 3: Automated Backups

**Objective:** Prevent data loss

**Tasks:**
1. Set up crontab:
```bash
# Add to crontab
crontab -e
# Add line:
0 2 * * * /opt/kartela/scripts/backup.sh >> /var/log/kartela-backup.log 2>&1
```

2. Configure off-site backup (choose one):
```bash
# Option A: AWS S3
# Add to .env:
AWS_S3_BUCKET=kartela-backups
AWS_ACCESS_KEY_ID=xxx
AWS_SECRET_ACCESS_KEY=xxx

# Option B: rclone
# Install and configure rclone
rclone config
# Add to .env:
RCLONE_REMOTE=remote:backups/kartela
```

3. Test backup:
```bash
/opt/kartela/scripts/backup.sh
```

**Effort:** 1 hour

---

## Phase 2: Testing & Quality (Days 4-10)

### Day 4-5: E2E Test Suite

**Objective:** Cover critical user flows

**Test Coverage:**
- [ ] User registration flow
- [ ] Login/logout flow
- [ ] MFA enable/disable
- [ ] Patient creation
- [ ] Appointment scheduling
- [ ] SOAP note creation
- [ ] Prescription signing
- [ ] Invoice generation
- [ ] Document upload/download

**Framework:** Playwright or Cypress

**Effort:** 2 days

---

### Day 6-7: Integration Tests

**Objective:** Test API endpoints

**Test Coverage:**
- [ ] Auth endpoints (rate limiting, validation)
- [ ] Patient CRUD operations
- [ ] Appointment management
- [ ] EMR operations
- [ ] Billing operations
- [ ] RBAC enforcement

**Framework:** Jest + Supertest

**Effort:** 2 days

---

### Day 8-9: Security Tests

**Objective:** Validate security controls

**Test Coverage:**
- [ ] SQL injection attempts
- [ ] XSS payload testing
- [ ] CSRF token validation
- [ ] Authentication bypass attempts
- [ ] Authorization escalation
- [ ] Rate limiting verification
- [ ] File upload security

**Effort:** 2 days

---

### Day 10: Code Quality Improvements

**Objective:** Improve codebase health

**Tasks:**
- [ ] Add error boundaries to React
- [ ] Add loading skeletons
- [ ] Remove CSP unsafe-inline
- [ ] Add TypeScript strict mode
- [ ] Fix ESLint warnings

**Effort:** 1 day

---

## Phase 3: Documentation (Days 11-15)

### Day 11-12: API Documentation

**Objective:** Enable and document API

**Tasks:**
- [ ] Enable Swagger in development
- [ ] Document all endpoints
- [ ] Add request/response examples
- [ ] Document authentication flow
- [ ] Document RBAC permissions

**Effort:** 2 days

---

### Day 13-14: Deployment Documentation

**Objective:** Complete deployment guide

**Documents:**
- [ ] Architecture overview
- [ ] Deployment checklist
- [ ] Environment setup guide
- [ ] Database migration guide
- [ ] Backup/restore procedures
- [ ] Troubleshooting guide

**Effort:** 2 days

---

### Day 15: User Documentation

**Objective:** End-user documentation

**Documents:**
- [ ] User manual
- [ ] Admin guide
- [ ] Role permissions guide
- [ ] FAQ

**Effort:** 1 day

---

## Phase 4: Infrastructure (Days 16-22)

### Day 16-17: Monitoring Setup

**Objective:** Add observability

**Stack:**
- Prometheus (metrics)
- Grafana (dashboards)
- Alertmanager (alerts)

**Metrics to Track:**
- [ ] API response times
- [ ] Error rates
- [ ] Database connection pool
- [ ] Memory/CPU usage
- [ ] Request rates

**Effort:** 2 days

---

### Day 18-19: Log Aggregation

**Objective:** Centralize logs

**Options:**
- ELK Stack (Elasticsearch, Logstash, Kibana)
- Loki + Grafana

**Logs to Collect:**
- [ ] Application logs
- [ ] Access logs
- [ ] Error logs
- [ ] Audit logs

**Effort:** 2 days

---

### Day 20-21: CI/CD Pipeline

**Objective:** Automated deployments

**Pipeline:**
```yaml
# GitHub Actions workflow
name: Deploy
on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm test
      - run: npm run lint

  deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: docker compose -f docker-compose.prod.yml up -d
```

**Effort:** 2 days

---

### Day 22: Container Security

**Objective:** Harden container security

**Tasks:**
- [ ] Add Trivy scanning to CI
- [ ] Update base images
- [ ] Add security policies
- [ ] Implement least privilege

**Effort:** 1 day

---

## Phase 5: Compliance (Days 23-27)

### Day 23-24: Data Encryption

**Objective:** Encrypt PHI at rest

**Tasks:**
- [ ] Enable PostgreSQL TDE (Transparent Data Encryption)
- [ ] Encrypt file storage
- [ ] Add encryption for sensitive fields
- [ ] Document key management

**Effort:** 2 days

---

### Day 25-26: Audit Trail Enhancement

**Objective:** Complete audit coverage

**Tasks:**
- [ ] Add login/logout audit events
- [ ] Track data exports
- [ ] Track report generation
- [ ] Add tamper-proof logging

**Effort:** 2 days

---

### Day 27: Compliance Documentation

**Objective:** HIPAA readiness

**Documents:**
- [ ] Data flow diagram
- [ ] PHI handling procedures
- [ ] Access control matrix
- [ ] Incident response plan
- [ ] Business Associate Agreement template

**Effort:** 1 day

---

## Phase 6: Optimization (Days 28-30)

### Day 28: Performance Tuning

**Tasks:**
- [ ] Add database query caching
- [ ] Optimize N+1 queries
- [ ] Add connection pooling
- [ ] Implement response compression

**Effort:** 1 day

---

### Day 29: Scalability Improvements

**Tasks:**
- [ ] Add read replicas configuration
- [ ] Implement horizontal scaling prep
- [ ] Add load balancing support
- [ ] Document scaling procedures

**Effort:** 1 day

---

### Day 30: Final Verification

**Tasks:**
- [ ] Run full test suite
- [ ] Verify all security controls
- [ ] Test backup/restore
- [ ] Performance benchmark
- [ ] Documentation review

**Effort:** 1 day

---

## Success Criteria

| Metric | Target | Current |
|--------|--------|---------|
| RLS Enabled | All tables | None |
| Test Coverage | >80% | Unknown |
| E2E Tests | >20 critical flows | 0 |
| API Documentation | 100% endpoints | 0% |
| Monitoring | All services | None |
| Backup | Daily automated | None |
| Security Score | >90 | 65 |

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| RLS breaks application | Test thoroughly in staging first |
| Secret rotation causes downtime | Coordinate with maintenance window |
| Backup failure | Set up alerting, test restores |
| Performance regression | Benchmark before/after changes |

---

## Resources Needed

- 1 Senior Developer (30 days)
- Staging environment for testing
- AWS account or S3-compatible storage
- Domain admin access for DNS
- Cloudflare dashboard access

---

*Roadmap generated by Opencode Audit System*  
*Target completion: July 19, 2026*
