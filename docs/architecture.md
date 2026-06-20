# Kartela.al - System Architecture & Security Design

This document describes the cloud-based multi-tenant SaaS architecture for **Kartela.al**, detailing the security mechanisms, user permission roles, data isolation patterns, and AI integration diagrams.

---

## 1. System Topology Overview

Kartela.al utilizes a highly available, decoupled modern architecture with Next.js 15 for the client layer, NestJS for the backend API services, and PostgreSQL + Redis for storage and caching.

```mermaid
graph TD
    Client[Next.js 15 Web & Mobile App] -->|HTTPS / WSS| Cloudflare[Cloudflare CDN & WAF]
    Cloudflare -->|API Gateway| K8sIngress[Kubernetes Ingress Controller]
    
    subgraph Kubernetes Cluster [AWS EKS / Managed Kubernetes]
        K8sIngress -->|Route| NestApp[NestJS Backend Pods]
        
        NestApp -->|Auth / Session Cache| Redis[Redis Cluster]
        NestApp -->|Read / Write| Postgres[(PostgreSQL Primary)]
        NestApp -->|Read Replica| PostgresRepl[(PostgreSQL Replica)]
        NestApp -->|Object Storage| S3[AWS S3 Bucket - PDFs & PACS DICOM]
        
        NestApp -->|AI Requests| OpenAIService[LLM API / OpenAI / Claude]
        NestApp -->|SMS Gateway| Twilio[SMS Service / Local Albanian Providers]
        NestApp -->|Fiscalization| TaxAuth[Albanian Tax Authorities - DPT]
    end
```

---

## 2. SaaS Multi-Tenant Isolation Strategy

We implement a **Logical Multi-Tenancy** strategy using PostgreSQL **Row-Level Security (RLS)**. This provides database-level isolation guarantees while avoiding the high maintenance cost of spinning up dedicated databases per clinic.

### Execution Flow:
1. When a client makes an API call, the request contains the JWT token.
2. The NestJS backend decodes the token and extracts the `tenant_id` and `user_id`.
3. In the database transaction interceptor (Prisma middleware or custom transaction runner), we execute a session-specific command:
   ```sql
   SET LOCAL app.current_tenant_id = 'user-tenant-uuid';
   ```
4. PostgreSQL RLS filter is automatically applied to all queries in that transaction, preventing leaking data even in case of code-level query bugs.

```mermaid
sequenceDiagram
    autonumber
    actor User as Doctor (Client)
    participant API as NestJS API Gateway
    participant DB as PostgreSQL Database
    
    User->>API: GET /api/v1/patients (Authorization: Bearer <JWT>)
    Note over API: Extract tenant_id = 'clinic-123'<br/>from verified JWT payload.
    API->>DB: Begin Transaction
    API->>DB: SET LOCAL app.current_tenant_id = 'clinic-123'
    API->>DB: SELECT * FROM patients WHERE full_name ILIKE '%Mani%'
    Note over DB: Database evaluates RLS policy:<br/>tenant_id = current_setting('app.current_tenant_id')
    DB-->>API: Returns only patients belonging to clinic-123
    API->>DB: Commit Transaction
    API-->>User: HTTP 200 OK (Isolated Clinic Patients)
```

---

## 3. Role-Based Access Control (RBAC) Matrix

We support granular control over platform features through RBAC. Roles are defined in a hierarchy.

| Role | Tenant Scope | Authentication & Access | Permissions / Capabilities |
| :--- | :--- | :--- | :--- |
| **Super Admin** | Platform-Wide | MFA Mandatory | Platform management, billing plans, clinic registrations, global audit logs. |
| **Clinic Owner** | Single Tenant | MFA Mandatory | Full clinic control, subscription management, staff creation, invoices. |
| **Doctor** | Single Tenant | MFA Recommended | Write SOAP Notes, write Prescriptions, view Patient Files, order Labs/Images. |
| **Nurse** | Single Tenant | Password + MFA | Edit Patient Profiles, input Vital Signs, schedule Appointments. |
| **Receptionist** | Single Tenant | Password | Check-in Patients, book Appointments, issue Invoices. |
| **Lab Staff** | Single Tenant | Password | Upload Lab Results, view Lab Orders, download PDF reports. |
| **Accountant** | Single Tenant | Password + MFA | Financial dashboards, tax invoices (Fiskalizimi), cash register balancing. |
| **Patient** | Restricted (Own) | MFA (Optional) | View own prescriptions, SOAP summaries, billing history, book online. |

---

## 4. Authentication Flow (JWT + MFA)

Authentication uses a double-token strategy (Short-lived Access Token + Long-lived Secure HttpOnly Cookie Refresh Token) combined with TOTP (Time-based One-Time Password) for Multi-Factor Authentication.

```mermaid
sequenceDiagram
    autonumber
    actor Client as User Browser
    participant Auth as NestJS Auth Module
    participant DB as PostgreSQL
    participant Redis as Redis Cache
    
    Client->>Auth: POST /auth/login (email, password)
    Auth->>DB: Verify credentials
    DB-->>Auth: Password OK, MFA = Enabled
    Auth-->>Client: HTTP 200 OK { mfa_required: true, mfa_token: "temp_mfa_token" }
    
    Client->>Auth: POST /auth/mfa/verify (mfa_token, totp_code)
    Note over Auth: Validate TOTP code using secret
    Auth->>Redis: Cache Session ID / User Details
    Auth-->>Client: HTTP 200 OK { accessToken: "jwt_string" }<br/>Cookie: refreshToken (HttpOnly, Secure, SameSite)
    
    Note over Client: Client uses accessToken in header.<br/>Expiry in 15 minutes.
    
    Client->>Auth: POST /auth/refresh (Cookie: refreshToken)
    Auth->>Redis: Validate refresh token exists & active
    Auth-->>Client: HTTP 200 OK { accessToken: "new_jwt_string" }
```

---

## 5. AI Features Integration Architecture

AI capabilities are securely isolated behind a HIPAA-style auditing middleware. Every prompt sent to the LLM has all Personal Health Information (PHI) anonymized, replacing patient names and NIDs with random tokens.

```mermaid
graph LR
    Doctor[Doctor Writes Short Draft] -->|1. Submit Note| App[NestJS Backend API]
    App -->|2. Audit Log Audit| DB[(Audit Logs)]
    App -->|3. De-identify PHI| DeID[Anonymizer Middleware]
    DeID -->|4. Request Suggestion| LLM[LLM API Claude/GPT]
    LLM -->|5. Generate SOAP / ICD-10| DeID
    DeID -->|6. Re-identify PHI| App
    App -->|7. Display Suggestion| Doctor
```

### AI Module Capabilities:
1. **Clinical Note Generation**: Converts a doctor's bullet points into complete Subjective-Objective SOAP structure.
2. **ICD-10 Code Suggestion**: Analyzes SOAP Assessment and suggests matching diagnostic codes.
3. **Prescription Check**: Flags drug-to-drug interactions or dose warnings.
4. **Albanian ↔ English Translation**: Automatically translates clinical summaries for patients who need their records in English for travel/treatment abroad, or vice-versa.
