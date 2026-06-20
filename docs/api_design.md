# Kartela.al - API Design & Multilingual Architecture

This document specifies the REST API contracts, GraphQL design patterns, and translation architectures for the **Kartela.al** platform.

---

## 1. Authentication REST API Endpoints

All endpoints are versioned under `/api/v1/`.

### POST `/api/v1/auth/login`
Initial authentication step checks email and password.

- **Request Body**:
  ```json
  {
    "email": "doctor@klinika.al",
    "password": "SecurePassword123!"
  }
  ```
- **Response (MFA Enabled)**:
  ```json
  {
    "mfa_required": true,
    "temp_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJ1dWlkLTEyMyIsIm1mYSI6dHJ1ZX0..."
  }
  ```
- **Response (MFA Disabled)**:
  ```json
  {
    "mfa_required": false,
    "accessToken": "eyJhbGciOiJIUzI1Ni...",
    "user": {
      "id": "user-uuid-999",
      "email": "doctor@klinika.al",
      "first_name": "Agim",
      "last_name": "Mani",
      "role": "DOCTOR",
      "tenant_id": "tenant-uuid-111"
    }
  }
  ```

### POST `/api/v1/auth/mfa/verify`
Verify the TOTP token.

- **Request Headers**:
  - `Authorization: Bearer <temp_token>`
- **Request Body**:
  ```json
  {
    "code": "123456"
  }
  ```
- **Response**:
  ```json
  {
    "accessToken": "eyJhbGciOiJIUzI1Ni...",
    "user": {
      "id": "user-uuid-999",
      "email": "doctor@klinika.al",
      "first_name": "Agim",
      "last_name": "Mani",
      "role": "DOCTOR",
      "tenant_id": "tenant-uuid-111"
    }
  }
  ```

---

## 2. Patients & SOAP Notes REST API Endpoints

### POST `/api/v1/patients`
Creates a patient within the tenant context.

- **Headers**:
  - `Authorization: Bearer <accessToken>`
  - `X-Tenant-ID: tenant-uuid-111` (Validated against token payload)
- **Request Body**:
  ```json
  {
    "full_name": "Bledar Hoxha",
    "date_of_birth": "1988-05-14",
    "gender": "MALE",
    "national_id": "I80514123A",
    "passport_number": null,
    "phone": "+355691234567",
    "email": "bledar.hoxha@gmail.com",
    "address": "Rruga Durrësit, Nd. 45, H. 2, Tiranë",
    "insurance_provider": "FSDKSH",
    "insurance_policy_number": "F-88741-23"
  }
  ```
- **Response**:
  ```json
  {
    "id": "patient-uuid-888",
    "full_name": "Bledar Hoxha",
    "tenant_id": "tenant-uuid-111",
    "created_at": "2026-06-12T07:44:00Z"
  }
  ```

### POST `/api/v1/emr/soap`
Create a SOAP note with automated AI-assisted ICD-10 suggestions.

- **Request Body**:
  ```json
  {
    "patient_id": "patient-uuid-888",
    "appointment_id": "appointment-uuid-555",
    "subjective": "Pacienti ankon dhimbje të forta koke në zonën ballore prej 3 ditësh. Gjithashtu ndjen marrje mendsh.",
    "objective": "Tensioni arterial: 140/90 mmHg. Temperatura: 36.8°C. Pulsi: 82 rrahje/min. Ekzaminimi neurologjik normal.",
    "assessment": "Hipertension arterial i lehtë në observim. Cephalea sekondare.",
    "plan": "Udhëzohet regjim qetësie. Analiza gjaku të plota. Të evitohet kripa. Takim kontrolli pas 5 ditësh."
  }
  ```
- **Response**:
  ```json
  {
    "id": "soap-uuid-001",
    "patient_id": "patient-uuid-888",
    "doctor_id": "user-uuid-999",
    "subjective": "Pacienti ankon...",
    "objective": "Tensioni arterial...",
    "assessment": "Hipertension arterial...",
    "plan": "Udhëzohet regjim...",
    "ai_suggestions": {
      "icd10": [
        { "code": "I10", "description": "Essential (primary) hypertension" },
        { "code": "R51", "description": "Headache" }
      ],
      "prescriptions": [
        { "medication": "Paracetamol 500mg", "dosage": "1 tabletë", "frequency": "Sipas nevojës, max 3x në ditë" }
      ]
    }
  }
  ```

---

## 3. GraphQL Schema Design (Analytics & Reporting)

For complex reporting dashboards (e.g., revenue statistics, laboratory result histories), GraphQL queries are used to batch request relational fields.

```graphql
type Tenant {
  id: ID!
  name: String!
  fiscal_code: String
  is_active: Boolean!
}

type Patient {
  id: ID!
  full_name: String!
  date_of_birth: String!
  national_id: String
  medical_info: MedicalInfo
  appointments(limit: Int): [Appointment!]!
}

type Appointment {
  id: ID!
  scheduled_at: String!
  status: String!
  doctor: User!
  patient: Patient!
}

type Query {
  patient(id: ID!): Patient
  clinicDashboardStats: ClinicStats!
}

type ClinicStats {
  total_patients: Int!
  appointments_count: Int!
  revenue_mtd: Float!
  revenue_by_method: [RevenueBreakdown!]!
}

type RevenueBreakdown {
  method: String!
  total: Float!
}
```

---

## 4. Multilingual (Albanian ↔ English) Architecture

Translations are split into translation namespace files located inside the client public build folder (`public/locales/sq/` and `public/locales/en/`).

The localization framework is initialized in `lib/i18n.ts` using `i18next-browser-languagedetector` to read preferences from:
1. URL query parameters (e.g. `?lng=sq`)
2. LocalStorage (`i18nextLng`)
3. Browser Accept-Language headers

### Dynamic Translation Interpolation
Form validation parameters are localized dynamically using schemas like `zod` and `react-hook-form` connected with the translation provider.

```typescript
// Zod form validation mapping with i18n
import { useTranslation } from "react-i18next";
import { z } from "zod";

export const usePatientFormSchema = () => {
  const { t } = useTranslation();

  return z.object({
    full_name: z.string().min(3, { message: t("validation.name_too_short") }),
    national_id: z.string().regex(/^[A-Z][0-9]{8}[A-Z]$/, { message: t("validation.invalid_albanian_id") }),
    phone: z.string().min(8, { message: t("validation.invalid_phone") }),
  });
};
```
