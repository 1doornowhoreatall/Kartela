# Production Deployment Guide & Enterprise Scaling Plan

This manual details the step-by-step procedures to provision, configure, deploy, and scale the **Kartela.al** multi-tenant platform in a production cloud environment (AWS).

---

## 1. Cloud Infrastructure Provisioning (AWS)

```mermaid
graph TD
    Router[Cloudflare DNS & WAF] -->|SSL/TLS Traffic| ELB[AWS Application Load Balancer]
    ELB -->|K8s Ingress Controller| EKS[Amazon EKS Cluster]
    
    subgraph Private Subnets
        EKS -->|Compute Pods| Nodes[EC2 Node Groups]
        Nodes -->|Read/Write| RDS[(Amazon RDS PostgreSQL - Multi-AZ)]
        Nodes -->|Cache/Sessions| Cache[(Amazon ElastiCache Redis)]
        Nodes -->|Uploads / PACS| S3[(Amazon S3 Private Bucket)]
    end
```

### 1.1 Step-by-Step Provisioning Checklist
1. **Network Configuration (VPC)**:
   - Create a multi-AZ VPC across 3 Availability Zones (AZs).
   - Configure public subnets for Load Balancers and private subnets for EKS worker nodes and RDS.
   - Set up NAT Gateways in each public subnet.
2. **AWS EKS Cluster**:
   - Spin up EKS v1.29+ with managed node groups.
   - Use `m5.large` instances for backend API workers (minimum 3 nodes for high availability).
   - Install AWS VPC CNI for optimized networking.
3. **Database (RDS PostgreSQL)**:
   - Provision Amazon RDS for PostgreSQL 16 (Multi-AZ enabled for automatic failover).
   - Use `db.m5.large` instance tier with encrypted storage volumes (KMS).
   - Set up read replicas in secondary regions if geographic scaling demands.
4. **Caching (ElastiCache Redis)**:
   - Spin up ElastiCache Redis cluster (2 node shard, replication enabled).
5. **Storage (Amazon S3)**:
   - Create private S3 buckets for storing scan uploads, consent PDF signatures, and DICOM PACS images.
   - Attach IAM Roles for Service Accounts (IRSA) to the NestJS pods, avoiding hardcoded static AWS credentials.

---

## 2. Production Deployment & Database Migrations

### 2.1 Database Seeding and Prisma Setup
During CI/CD rollouts, migrations must run safely without causing downtime.

1. **Dry-Run / Verify Migration**:
   Before deploying backend app code, execute database migrations from a single administrative pod:
   ```bash
   npx prisma migrate deploy
   ```
2. **PostgreSQL RLS activation**:
   RLS is now part of the Prisma migration chain itself: migration
   `20261221200000_enforce_rls_tenant_isolation` enables RLS on all tenant tables.
   `npx prisma migrate deploy` is the single path — the legacy `database/schema.sql` RLS
   scripts were removed in cycle 5 and must not be run. For RLS to take effect the app must
   connect as a non-superuser role created via `prisma/rls_app_role.sql` (see README, Initialize the database).

### 2.2 Domain & DNS Configuration (Cloudflare)
To protect patient data from DDoS and web threats:
- Proxy the domain `kartela.al` and `api.kartela.al` through **Cloudflare WAF**.
- Enable **Full (strict)** SSL/TLS encryption mode to mandate end-to-end encryption.
- Set up custom Page Rules to cache static assets while forcing no-cache behaviors on API paths (`/api/v1/*`).

---

## 3. High-Load Enterprise Scaling Strategy

To support thousands of medical practices concurrently, we implement a phased scaling strategy:

### Phase 1: Database Read Replicas & Cache-Aside (100 - 500 Clinics)
- **Read-Write Splitting**: Route write actions (creating SOAP notes, payments, prescription signatures) to the RDS Primary. Route read actions (loading dashboards, looking up historic ICD-10 medical records, loading patient directories) to RDS Read Replicas.
- **Cache-Aside Pattern**: Cache static tables (such as ICD-10 codings, dictionary keys, and postal zip codes) in Redis. Set a TTL of 24 hours.

### Phase 2: Schema-Based Multi-Tenancy (500+ Clinics)
If enterprise medical clinics demand database isolation due to security regulations:
1. Move from standard logical RLS partition to **PostgreSQL Schema Isolation**.
2. Run `CREATE SCHEMA clinic_<tenant_id>;` dynamically when a tenant upgrades to the Enterprise Tier.
3. Configure the NestJS Prisma connection pool client to point dynamically to the tenant's schema:
   ```typescript
   const client = new PrismaClient({
     datasources: {
       db: { url: `${process.env.DATABASE_URL}&schema=clinic_${tenantId}` }
     }
   });
   ```

### Phase 3: Dedicated Sharding (1000+ Clinics)
- Utilize **Citus DB** (PostgreSQL extension) to transparently shard database tables across multiple physical PostgreSQL nodes.
- Distribute all tables by the `tenant_id` distribution column, guaranteeing that queries for a single tenant never trigger cross-node table scans.

---

## 4. Disaster Recovery & Security Auditing

### 4.1 Backup Protocols
- **Daily Snapshot**: Automate RDS daily snapshot backups with a retention period of 30 days.
- **Continuous Backups**: Set up Point-in-Time Recovery (PITR), allowing restoration of the database to any millisecond within the last 35 days.
- **Cross-Region Replication**: Replicate RDS backups to a secondary AWS region (e.g., from `eu-central-1` Frankfurt to `eu-west-1` Ireland) for geographic disaster safety.

### 4.2 Logging, Monitoring & Alerts
- **Prometheus & Grafana**: Deploy Prometheus operator to scrape pod CPU, memory usage, and thread pool starvation indicators. Set up Grafana dashboards monitoring throughput (RPS), error rates (5xx codes), and database connection pool usage.
- **Slack / SMS Alerts**: Trigger immediate PagerDuty alerts if API latency exceeds 500ms for consecutive 5-minute windows, or if CPU utilization of EKS nodes exceeds 85%.
