# Kartela.al - Product Specifications, Wireframes, & Scaling Plan

This document details the functional specifications, wireframes, development roadmaps, and compliance protocols for the **Kartela.al** SaaS EMR platform.

---

## 1. UI Wireframes

Below are the 2026-era responsive layouts designed for accessibility (WCAG AA), featuring standard sidebar routing, quick headers, dark-mode styling variables, and full multi-tenant workspace context.

### 1.1 Login Screen
```text
+-----------------------------------------------------------------------------------+
|                                                                                   |
|                                    Kartela.al                                     |
|                        SISTEMI EMR SHËNDETËSOR KOMBËTAR                           |
|                                                                                   |
|                      +-----------------------------------+                        |
|                      |  Hyni në Llogari / Sign In         |                        |
|                      +-----------------------------------+                        |
|                      | Email / Adresa Email              |                        |
|                      | [ doctor@klinika.al             ] |                        |
|                      |                                   |                        |
|                      | Password / Fjalëkalimi            |                        |
|                      | [ ************                  ] |                        |
|                      |                                   |                        |
|                      | [x] Më mbaj mend / Remember me    |                        |
|                      |                                   |                        |
|                      | < SUBMIT / IDENTIFIKOHU >         |                        |
|                      +-----------------------------------+                        |
|                      | Forgot Password? / Kam harruar    |                        |
|                      | fjalëkalimin                      |                        |
|                      +-----------------------------------+                        |
|                                                                                   |
|                      [🇦🇱 Shqip (sq)]       [🇬🇧 English (en)]                       |
|                                                                                   |
+-----------------------------------------------------------------------------------+
```

### 1.2 Dashboard Workspace
```text
+-----------------------------------------------------------------------------------+
| Kartela.al  [ Kërko Pacientë...   ]                   [🇦🇱 Shqip v] [Dr. A. Mani v] |
+-----------------------------------------------------------------------------------+
| (Dashboard)    | MIRËSEVINI, DR. AGIM MANI                                        |
| Patients       | Klinika Mjekësore Tiranë  [Status: Premium]                      |
| Calendar       +-------------------+-------------------+-------------------+------+
| Prescriptions  | Pacientë Aktivë   | Takimet Sot       | Fatura të Hapura  | Lab  |
| Billing        | 1,245             | 14                | Lek 142,000       | 8    |
| Laboratories   | [+12% këtë muaj]  | [6 të Kryera]     | [4 Vonesa]        | [Sot]|
| PACS Imaging   +-------------------+-------------------+-------------------+------+
| Telemedicine   |                                                                  |
| Reports        | LISTA E TAKIMEVE SOT (E Premte, 12 Qershor 2026)                 |
| Audit Trail    | Koha    Pacienti          Arsyeja              Status            |
| Settings       | 09:00   Arben Hoxha       Kontroll tensioni    [Kryer]           |
|                | 09:30   Valbona Selimi    Ndjekje Diabeti      [Në Konsultë]     |
|                | 10:00   Artan Duka        Rishikim MRI PACS    [Rezervuar]       |
|                | 10:30   Klea Leka         Konsultë Laboratori  [Rezervuar]       |
+----------------+------------------------------------------------------------------+
```

### 1.3 Patient File & SOAP Note Editor (EMR)
```text
+-----------------------------------------------------------------------------------+
| Patients > Bledar Hoxha (ID: I80514123A)                              [🇦🇱 Shqip v] |
+-----------------------------------------------------------------------------------+
| Info: Mashkull, 38 Vjeç | Alergji: Penicilinë | Sigurimi: FSDKSH (Aktiv)          |
+-----------------------------------------------------------------------------------+
| SOAP NOTE EDITOR                                      [ AI Assistant Panel ]      |
|                                                       |                           |
| Subjective (Ankesat)                                  | [!] AI ICD-10 Suggestions:|
| [ Pacienti ankon dhimbje të forta koke ballore...   ] | * R51 - Headache (98% match)
|                                                       | * I10 - Hypertension (85%)|
| Objective (Ekzaminimi Klinik)                         |                           |
| [ Tensioni: 140/90 mmHg. Temperatura: 36.8°C...     ] | [!] AI Prescription Suggestions:
|                                                       | * Paracetamol 500mg (1x3) |
| Assessment (Vlerësimi / Diagnoza)                     |                           |
| [ Hipertension arterial i lehtë. Cephalea...        ] | [!] Translation Support:  |
|                                                       | < Translate Note to EN >  |
| Plan (Mjekimi & Ndjekja)                              |                           |
| [ Udhëzohet regjim pa kripë. Analiza gjaku...        ] |                           |
|                                                       |                           |
| < SAVE EMR CARD >      < SIGN & CREATE PRESCRIPTION > | < GENERATE SUMMARY FOR PT>|
+-----------------------------------------------------------------------------------+
```

### 1.4 Billing & Cash Register (Fiskalizimi compliant)
```text
+-----------------------------------------------------------------------------------+
| Billing > Invoices > Create Invoice                                  [🇦🇱 Shqip v] |
+-----------------------------------------------------------------------------------+
| Patient: Bledar Hoxha (I80514123A)         Invoice Date: 2026-06-12               |
+-----------------------------------------------------------------------------------+
| Service Item               Qty   Unit Price (Lek)   VAT Rate (%)   Total (Lek)    |
| 1. Konsultë Neurologjike    1     3,000 Lek          0%             3,000 Lek     |
| 2. Analizë Gjaku e Plotë    1     1,500 Lek          0%             1,500 Lek     |
|                                                                                   |
|                                                     Subtotal:      4,500 Lek      |
|                                                     VAT Amount:    0 Lek          |
|                                                     GRAND TOTAL:   4,500 Lek      |
+-----------------------------------------------------------------------------------+
| Payment: [x] Cash  [] Card  [] Bank Transfer                                     |
|                                                                                   |
| < FISKALIZO & PRINTFATURË >   [ FISKALIZIMI STATE: SUCCESSFUL ]                   |
| NSLF: 52a1b3c4-de56-78f9-a01b-c2d3e4f5a6b7                                       |
| Verification URL: https://ext-tatime.gov.al/verify/4500Lek...                     |
+-----------------------------------------------------------------------------------+
```

---

## 2. Feature Specifications

### 2.1 Medical Records (SOAP System)
- **Subjective**: Log symptoms, medical history, lifestyle factors, chief complaints.
- **Objective**: Structural input fields for Vitals (Weight, Height, BMI auto-calculation, Blood Pressure, Heart Rate, SpO2, Temp). Free text for physician clinical findings.
- **Assessment**: Interfaced with a localized cache of **ICD-10 clinical codes** (in English and Albanian).
- **Plan**: Structured fields for follow-up dates, laboratory requests, imaging directives, and medications.

### 2.2 Prescriptions & Digital Signature
- Cryptographic hashing of prescription contents (`Patient ID` + `Medications List` + `Doctor License Number` + `Timestamp`).
- Signing via local digital certificate keys stored securely or validated through the **AKSHI PKI framework**.
- PDF prescription output with dynamic validation QR code.

### 2.3 Laboratory & PACS Imaging
- **Lab Orders**: Digital lab requisitions containing test categories (Hematology, Biochemistry, Immunology).
- **Lab Results**: Interactive table logs displaying numerical values, units, and highlighted normal/abnormal flags (color-coded).
- **PACS Imaging**: Integration with DICOM standards via a web-compatible PACS viewer (e.g. OHIF Viewer) linked to an AWS S3 DICOM archive.

### 2.4 Albanian E-Invoicing (Fiskalizimi)
- Core integration with the **Albanian Tax Authority (DPT)** system.
- Calls the public SOAP/XML endpoints of the fiscalization system to register the invoice.
- Generates the mandatory **NIVF** (Invoice Hash), **NSLF** (Issuer Code), and prints the official QR Code validation.

---

## 3. Compliance & Security

### 3.1 GDPR & Local Legislation
- In Albania, healthcare data is protected under the **Law No. 9887 "On the Protection of Personal Data"** (aligned with GDPR).
- **Consent Logs**: Patient Portal mandates digital signature/verification of consent before clinical notes are shareable.
- **Audit Trails**: Every read, write, or export action of medical files is logged with the timestamp, user ID, IP address, and change diff (old value/new value).
- **Data Encryptions**: Data in transit encrypted via TLS 1.3. Data at rest encrypted via AES-256 (PostgreSQL transparent data encryption / AWS RDS KMS keys).

---

## 4. MVP Plan, Scaling & Roadmap

```mermaid
gantt
    title Kartela.al MVP Development Roadmap (2026)
    dateFormat  YYYY-MM-DD
    section Core Infrastructure
    Auth & Tenant Setup       :active, auth1, 2026-06-15, 14d
    Prisma & Database Setup   :db1, after auth1, 10d
    section Clinical Workflows
    Patient Profiles & SOAP   :clinic1, after db1, 20d
    Lab & PACS Integration     :pacs1, after clinic1, 15d
    section Local Integrations
    Albanian Fiskalizimi      :fiscal1, after clinic1, 15d
    i18n Translation Logic    :i18n1, after db1, 10d
    section Testing & Beta
    Security Audit & Beta     :beta1, after fiscal1, 14d
    Production Launch         :launch1, after beta1, 7d
```

### MVP Scope (Launch in 3 Months)
- Authentication with JWT, roles selection, and basic MFA.
- Patient Profiling and SOAP clinical records.
- ICD-10 Search & Basic Prescription PDFs.
- Simple Invoicing with cash desk balancing.
- Dual-language support (English & Albanian).

### Enterprise Scaling Plan (Next-Phase Architecture)
1. **Database Partitioning**: Partition tables like `patients` and `invoices` per tenant region (Tirana, Durrës, Vlora) to optimize latency.
2. **Dedicated Schema Option**: Upgrade enterprise clinic networks to dedicated Postgres schemas using dynamic connection pools in NestJS.
3. **Caching**: Redis Cache-Aside pattern for hot data (such as ICD-10 lists, user sessions, static configurations).
4. **PACS Offline Cache**: Local gateway software installed inside clinic offices to cache large DICOM files locally before background-uploading to S3.
