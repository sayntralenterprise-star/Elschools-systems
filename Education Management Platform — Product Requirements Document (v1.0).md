# Education Management Platform — Product Requirements Document (v1.0)

*Local-first desktop software with optional Cloud and AI services. Consolidated from the Business & Technical Architecture document and the AI Layer addendum. Date: 27 November 2026.*

---

## 0. How to read this document

Part A is the Product Requirements Document (PRD). Part B is the Mega Prompt: a single, self-contained brief you can paste into an AI coding assistant (or hand to an engineering team) to build the product. Every decision from both source documents is captured. Items the sources left open, or where they contradict each other, are flagged in section 20 as **Assumptions & Open Questions** so they are decided deliberately rather than by accident.

---

# PART A — PRODUCT REQUIREMENTS DOCUMENT

## 1. Product summary

**Product name (working):** Education Management Platform (EMP).

**One-line pitch:** *Buy once. Own your institution's operations. Use offline. Add cloud and AI when you need them.*

**What it is:** A commercially licensed, locally operated education management system for kindergartens, primary schools, secondary schools (O-Level and A-Level), and universities/colleges. It is a desktop software business with optional cloud services. It is explicitly **not** SaaS disguised as desktop software.

**Initial platform:** Windows desktop first. **Initial market:** Uganda (licence IDs such as `EDU-UG-0000128`; Mobile Money payments), designed to extend to other countries.

**Mobile apps:** Companion apps for teachers/staff and administrators first (Android first, then iOS), with student and parent/guardian apps added later. They sync through Cloud and never replace the desktop system of record. See section 21.

**Three commercial pillars**

| Pillar | Model | Mandatory? | Contents |
| --- | --- | --- | --- |
| 1. Education Management Software | One-time perpetual licence per institution | Yes | Full system, local database and files, offline operation, lifetime updates |
| 2. Cloud Infrastructure | Monthly / annual / prepaid | No | Cloud backup, document storage, synchronization, remote access, disaster recovery |
| 3. AI Intelligence Layer | Monthly / annual / credits | No | Academic, financial, administrative, communication and teaching intelligence |

Additional revenue: installation and migration, training, custom integrations and specialised implementation, optional premium support.

## 2. Goals, non-goals and principles

### 2.1 Goals

1. Give any institution a complete management system that works with **no internet and no school server**.
2. Make ownership real: one-time purchase, no mandatory renewal, lifetime updates, full data export.
3. Create recurring revenue only from services with real operating costs (cloud storage/sync, AI inference).
4. Serve four education levels from one shared core plus edition-specific engines.
5. Be sync-ready from day one so cloud synchronization is never a costly retrofit.

### 2.2 Non-goals (v1.0)

- No per-teacher, per-login or per-computer pricing.
- No mandatory cloud or AI dependency for any core operation.
- No local network server or multi-computer live sharing of one SQLite database.
- No automated high-stakes decisions (admissions, progression, discipline) by AI.
- No macOS/Linux desktop clients in the first release (Windows-first). Mobile apps are in scope but ship after the desktop launch and Cloud sync (section 21).

### 2.3 The five non-negotiable business rules

1. A customer never loses access to purchased software because they stop paying for cloud (or AI) services.
2. Local records remain accessible without internet.
3. Lifetime updates do not require a yearly software renewal.
4. Cloud subscriptions control only cloud-dependent services (AI subscriptions likewise control only AI features).
5. Customers can export their institutional data without needing the vendor's permission.

### 2.4 Engineering principles

- **Local core never depends on cloud responses.** Rust/Tauri owns the local database, migrations and offline functionality.
- **Licence entitlements ≠ cloud entitlements ≠ AI entitlements.** Three separate entitlement systems; never conflated.
- **Signed everything:** licence certificates and update packages are digitally signed; the app verifies with an embedded public key. No secret API keys inside the desktop app.
- **Backup ≠ storage ≠ synchronization ≠ remote access.** Engineered and packaged separately.
- **Data minimisation for AI.** Never bulk-upload student records; send only what a permitted user's query needs.
- **Never make cloud backup the only recovery path.**

## 3. Users and personas

| Persona | Description | Key needs |
| --- | --- | --- |
| Institution Owner / Director | Buys licence, owns data | Reliability, ownership, cost certainty, oversight reports |
| School Administrator / Registrar | Runs day-to-day system | Admissions, records, reporting, backups, licence/update management |
| Bursar / Accountant | Fees and finance | Invoicing, receipts, balances, Mobile Money reconciliation, finance reports |
| Teacher / Lecturer | Academics | Attendance, marks entry, report cards, lesson planning, class analytics |
| Head of Department / Dean | Academic oversight | Results analysis, course analytics, moderation |
| Kindergarten Caregiver | Early-childhood care | Daily care logs, attendance, pickup authorisation, development notes |
| Guardian / Parent (indirect in v1) | Receives communication | Announcements, fee reminders, report cards (printed/exported/messaged) |
| Vendor Admin (our company) | Runs commercial ecosystem | Licences, releases, cloud and AI billing, support, audit |
| Vendor Support Agent | Assists customers | Device/transfer management, licence lookup, no access to school data |

## 4. Product architecture overview

```
Desktop App (Tauri 2 + React/TS + Rust + SQLite + local filesystem)
  ├─ Local engine: DB, migrations, backups, files, auth, RBAC, audit
  ├─ Licence verifier (offline, signed certificate)
  ├─ Update manager (signed packages, pre-migration backup)
  └─ Sync Agent + AI client (optional, entitlement-gated)
          │ HTTPS
Cloud (Laravel API + PostgreSQL + Cloudflare R2 on Contabo VPS / Dokploy)
  ├─ Licensing service: registries, activation, entitlements, transfers, audit
  ├─ Update service: signed releases, manifest
  ├─ Cloud services: backup, storage, sync engine, remote access
  ├─ Billing: provider-independent engine + gateway adapters + webhooks
  └─ AI gateway: auth, permissions, credit metering, audit, model router (LiteLLM), pgvector
Vendor Admin Portal + Customer Licensing Portal (React)
```

**Stack**

| Layer | Technology |
| --- | --- |
| Desktop shell | Tauri 2 |
| Frontend | React + TypeScript |
| UI | Tailwind CSS |
| Local engine | Rust |
| Local database | SQLite |
| Local files | Computer filesystem |
| Cloud API | Laravel (PHP) |
| Cloud database | PostgreSQL |
| Cloud storage | Cloudflare R2 (zero egress; not AWS S3) |
| Hosting | Contabo VPS with Dokploy (Dockerized services) |
| AI routing | LiteLLM or equivalent |
| Vector retrieval | pgvector |
| Background jobs | Laravel Queues |
| Update distribution | Signed application releases |
| Mobile apps | Tauri 2 mobile (Android first, then iOS) sharing the React/TS UI and Rust sync core; React Native is the fallback (see section 21) |

The desktop app must not require Laravel or a PHP runtime. Desktop and cloud are independently deployable with shared, versioned API contracts.

**Repository layout**

```
education-management/
├── apps/
│   ├── desktop/ (src/{app,components,modules,layouts,services}, src-tauri/{src,migrations,capabilities})
│   ├── licensing-portal/ (React)
│   └── admin-portal/ (React, vendor staff; apps/mobile/ reserved for Phase 8)
├── cloud/api/ (app/{Licensing,Institutions,Billing,Subscriptions,Storage,Backups,Synchronization,Updates,AI}, database/)
├── shared/{contracts,validation,api-types}
└── documentation/{architecture,licensing,cloud,ai,security}
```

## 5. Editions, tiers and pricing architecture

### 5.1 Education editions

| Edition | Audience | Focus |
| --- | --- | --- |
| Early Childhood | Kindergartens, nursery schools | Child development, guardians, daily care, attendance, pickup management |
| Primary | Primary schools | Classes, streams, subjects, assessment, examinations, report cards |
| Secondary | O-Level and A-Level schools | Subject combinations, examinations, grading, academic records, results |
| Higher Education | Universities, colleges, institutions | Faculties, departments, programmes, semesters, course registration, GPA, transcripts |
| Institution Suite | Multi-level institutions | Several editions under one licence |

### 5.2 Size tiers (proposed bands, not market-validated)

| Tier | Students | Position |
| --- | --- | --- |
| Starter | up to 300 | Entry-level |
| Standard | 301–1,000 | Mid-range |
| Professional | 1,001–3,000 | Higher |
| Enterprise | 3,001+ | Custom quotation |

**Licence price:** `P = E + S + M` (E = edition base price, S = size adjustment, M = specialised modules). Growing past a band triggers a **one-time licence upgrade**, never a recurring software fee. Prices in UGX are not final until infrastructure costs are estimated and willingness-to-pay is tested with a few schools.

**Internal pricing formulas**

- Licence: `P_licence = C_acquisition + C_lifetime_support_reserve + C_update_reserve + C_delivery + M`
- Cloud: `P_cloud = C_storage + C_bandwidth + C_processing + C_retention + M`
- AI: price credits from model/provider cost + gateway overhead + margin (see section 13).

## 6. Functional requirements — education core

Requirement IDs are stable (FR-xxx) so they can be referenced in tickets and tests. Priority: **P0** = launch blocker, **P1** = launch target, **P2** = post-launch.

### 6.1 Foundation and institution

- **FR-001 (P0)** Institution setup wizard: name, registration number, country, contact, logo, academic calendar, currency, locale, administrator account.
- **FR-002 (P0)** Multi-year academic calendar: academic years, terms/semesters, holidays, active period.
- **FR-003 (P0)** Local authentication that works fully offline; salted, slow-hash passwords; lockout and password reset by administrator.
- **FR-004 (P0)** Role-based access control with configurable roles and permissions (admin, registrar, bursar, teacher, caregiver, dean, read-only auditor). No per-user licence limits.
- **FR-005 (P0)** Immutable audit log of create/update/delete/login/export/restore/licence events with actor, timestamp, entity, before/after summary.
- **FR-006 (P0)** Stable IDs (UUIDv7/ULID) on every record, `created_at`, `updated_at`, `deleted_at` (soft delete), `version`, `device/installation_id`, and a change-tracking journal on all synced entities (sync readiness).
- **FR-007 (P1)** Localisation framework (English first; ready for Luganda/Swahili/French), date/number/currency formats.
- **FR-008 (P1)** Global search across students, staff, guardians, receipts.

### 6.2 People

- **FR-010 (P0)** Student records: identity, admission number, photo, date of birth, gender, class/stream or programme, status (active, transferred, graduated, suspended, withdrawn), medical and special-needs notes, history.
- **FR-011 (P0)** Guardian records linked many-to-many to students; contact details, relationship, pickup authorisation, financial responsibility.
- **FR-012 (P0)** Staff records: roles, qualifications, contracts, subjects/courses taught, attendance.
- **FR-013 (P0)** Admissions workflow: enquiry → application → admission → enrolment; admission number generation rules.
- **FR-014 (P1)** Bulk import (CSV/XLSX) with validation preview and error report; bulk export.
- **FR-015 (P1)** Student transfer, promotion and graduation workflows with history preserved.
- **FR-016 (P1)** ID card and certificate generation (templates).

### 6.3 Attendance

- **FR-020 (P0)** Daily/period attendance for students; staff attendance; absence reasons.
- **FR-021 (P1)** Attendance summaries and thresholds; printable registers.
- **FR-022 (P0, Early Childhood)** Check-in/check-out with authorised pickup verification and pickup log.

### 6.4 Academics and assessment

- **FR-030 (P0)** Academic structure: classes, streams, subjects, subject-teacher allocation, timetable (P1).
- **FR-031 (P0)** Assessment configuration: continuous assessment, exams, weights, grading scales, pass marks, configurable per edition and per institution.
- **FR-032 (P0)** Marks entry with validation, moderation/lock, and amendment audit.
- **FR-033 (P0)** Report cards, result sheets and transcripts: templates, bulk generation, PDF export and printing.
- **FR-034 (P1)** Class/subject/term performance analytics and comparisons.
- **FR-035 (P1)** Lesson plans, schemes of work, learning-material attachments.

### 6.5 Edition-specific engines

**Early Childhood (FR-040 series)**

- FR-040 (P0) Developmental domains and milestone observations with periodic summaries.
- FR-041 (P1) Daily care log (meals, naps, toileting, mood, incidents), allergy and health alerts.
- FR-042 (P0) Guardian communication log and authorised-pickup management.
- FR-043 (P1) Activity planning calendar.

**Primary (FR-050 series)**

- FR-050 (P0) Class and stream management, subject lists, term assessment and end-of-term exams.
- FR-051 (P0) Report cards with teacher and head-teacher comments, positions/grades, competency-based and marks-based modes.
- FR-052 (P1) National primary examination data registration and results records, configurable to the local curriculum.

**Secondary — O-Level and A-Level (FR-060 series)**

- FR-060 (P0) Subject combinations (A-Level), compulsory/elective subjects, subject allocation per student.
- FR-061 (P0) Examination management: continuous assessment plus terminal exams, grading and aggregate computation per configurable national grading rules.
- FR-062 (P0) Academic records and results history across years; candidate registration data for national examinations.
- FR-063 (P1) Revision materials and results analysis by subject.

**Higher Education (FR-070 series)**

- FR-070 (P0) Faculties, departments, programmes, courses, credit units, semesters.
- FR-071 (P0) Course registration with prerequisite and credit-load rules.
- FR-072 (P0) Grading, GPA/CGPA calculation, academic standing, transcripts.
- FR-073 (P1) Lecturer course allocation, course analytics, graduation clearance.
- FR-074 (P2) Research/project supervision tracking.

### 6.6 Finance

- **FR-080 (P0)** Fee structures per edition/class/programme/term with discounts, bursaries, scholarships.
- **FR-081 (P0)** Invoicing, payments (cash, bank, Mobile Money reference recording), receipts, balances, arrears.
- **FR-082 (P0)** Fee statements per student/guardian; outstanding-balance reports; collection reports.
- **FR-083 (P1)** Expense tracking, simple budgets, petty cash, payroll summary.
- **FR-084 (P1)** Reconciliation of Mobile Money and bank statements by import.
- **FR-085 (P0)** Financial audit trail; receipts and invoices cannot be silently altered (void with reason).

### 6.7 Communication

- **FR-090 (P1)** Announcements, templated messages, fee reminders; export as print/PDF/CSV for sending.
- **FR-091 (P2)** SMS/WhatsApp/email gateway integration (optional, internet-dependent, entitlement-aware).

### 6.8 Documents, reporting, data portability

- **FR-100 (P0)** Local document store: student photos, certificates, receipts, attachments (see folder layout in section 10).
- **FR-101 (P0)** Report builder / standard report library (students, attendance, academics, finance, staff) with PDF/Excel/CSV export.
- **FR-102 (P0)** **Full data export** in open formats (CSV/JSON + documents folder) available to the administrator at any time, with no licence check (business rule 5).
- **FR-103 (P1)** Print templates and branding per institution.

## 7. Licensing and activation

### 7.1 Licence ownership and contents

The licence belongs to the **institution**, not the purchaser or the computer. Each institution receives: unique institution ID, unique licence key (stored hashed server-side), purchased edition, student-capacity band, enabled modules, issue date, lifetime-update entitlement, registered installation information. Licence type: **perpetual**; renewal date: **none**.

### 7.2 Installations rule

**One institution licence → multiple authorised installations, each with its own independent local database.** v1.0 designates one primary production installation; additional installations are an explicit entitlement. Independent installations do not share data unless cloud synchronization is purchased.

### 7.3 Requirements

- **LIC-001 (P0)** Online activation: enter key, app contacts licensing API, receives signed licence certificate.
- **LIC-002 (P0)** Offline activation: app generates a machine request file; admin uploads it in the licensing portal from another device; imports the signed response file.
- **LIC-003 (P0)** Certificate is a signed document (e.g., Ed25519) verified locally against an embedded public key; contains licence ID, institution ID, edition, licence type, capacity, updates="lifetime", modules, issued\_at. Illustrative payload:

```json
{"licence_id":"EDU-UG-0000128","institution_id":"INST-000128","edition":"institution_suite","licence_type":"perpetual","student_capacity":1000,"updates":"lifetime","modules":["kindergarten","primary","secondary","finance","attendance"],"issued_at":"2026-11-27"}
```

- **LIC-004 (P0)** Perpetual licence never expires; expiry of any online activation token must not equal licence expiry. Core app runs with no contact with licensing servers after activation.
- **LIC-005 (P0)** Capacity enforcement is soft and humane: warn at 90% of the tier limit, allow a +10% grace buffer before blocking only new-student creation, never block access to existing records; offer a one-time band-upgrade path.
- **LIC-006 (P0)** Computer replacement / transfer: release old installation → transfer authorisation → install on new machine → activate with same licence → restore backup. Damaged-computer recovery via institution verification and admin approval.
- **LIC-007 (P1)** Device registry with `device_fingerprint_hash`, last\_seen, status; fingerprint must tolerate normal hardware changes.
- **LIC-008 (P1)** Customer licensing portal: view licence, installations, download installers, request transfers, manage cloud/AI subscriptions, download invoices.
- **LIC-009 (P0)** Licensing audit service records all licence events.

### 7.4 Licence data model (cloud)

`institutions`, `licences`, `licence_modules`, `licence_installations`, `licence_transfers`, `software_releases`, `cloud_subscriptions`, `cloud_packages` (fields per source document: e.g., licences: id, institution\_id, licence\_key\_hash, edition, student\_capacity, licence\_type, status, issued\_at; licence\_installations: installation\_id, device\_fingerprint\_hash, activation\_date, last\_seen\_at, status; software\_releases: version, release\_channel, platform, download\_location, signature, published\_at; cloud\_packages: package\_name, storage\_limit\_bytes, retention\_days, features). Separate tables for payments, invoices, usage, backups, sync events, AI credit ledger.

## 8. Lifetime updates

Included for life: bug fixes, security updates, performance improvements, new features, minor versions, **major version upgrades**, database migrations, compatibility updates. No compulsory purchase of v2/v3/v4.

Lifetime updates do **not** include unlimited human support, custom development, or cloud/AI services.

- **UPD-001 (P0)** Software Update Centre in-app: installed vs available version, release notes, manual check.
- **UPD-002 (P0)** Signed releases + release manifest; signature verified before install.
- **UPD-003 (P0)** Background download when online; install at user-chosen time.
- **UPD-004 (P0)** Automatic verified backup before any database migration; versioned forward migrations; rollback where possible (restore backup if migration fails).
- **UPD-005 (P1)** Offline update packages (USB) for offline machines.
- **UPD-006 (P1)** Release channels (stable, beta); published supported-OS policy; automated test suite gating releases.
- **UPD-007 (P0)** Licence agreement defines support lifecycle, supported OSes, and that the perpetual right to use survives product discontinuation.

## 9. Desktop application and offline architecture

- **DSK-001 (P0)** Tauri 2 shell, React + TS UI, Tailwind; Rust backend commands own all DB access; frontend never touches SQLite directly.
- **DSK-002 (P0)** SQLite in WAL mode with foreign keys on; migrations embedded in `src-tauri/migrations`, applied transactionally at startup.
- **DSK-003 (P0)** Tauri capabilities/permissions scoped to least privilege; strict CSP; no remote code loading.
- **DSK-004 (P0)** Everything in sections 6–8 works offline. Cloud/AI features degrade gracefully with clear status, never errors that block core work.
- **DSK-005 (P1)** Opt-in database encryption at rest (SQLCipher, off by default for simpler setup/recovery) with an institution-controlled recovery key.
- **DSK-006 (P0)** Crash-safe: atomic writes, startup integrity check (`PRAGMA integrity_check`), automatic recovery prompt.
- **DSK-007 (P1)** Performance targets in section 15.

## 10. Data ownership, backup and recovery

Local folder layout:

```
SchoolData/
├── database/school.db
├── documents/{student_photos,certificates,receipts,attachments}/
├── backups/{daily,weekly,monthly}/
└── exports/
```

| Protection | Standard desktop | With Cloud |
| --- | --- | --- |
| Local database / files | Yes | Yes |
| Automatic local backup | Yes | Yes |
| External-drive backup | Yes | Yes |
| Encrypted cloud backup | No | Yes |
| Cloud document storage | No | Yes |
| Remote recovery | No | Yes |

- **BAK-001 (P0)** Automatic local backups (daily/weekly/monthly rotation) using SQLite's online backup API, never a raw copy of a live file.
- **BAK-002 (P0)** Every backup is verified (integrity check) and restore-tested on creation or on schedule.
- **BAK-003 (P0)** Backup to external drive with one click; scheduled option.
- **BAK-004 (P0)** Recovery wizard: restore an entire installation (DB + documents) on a replacement computer.
- **BAK-005 (P1)** Encrypted cloud backup: client-side encryption **before upload**; recovery-key management so the school is never permanently dependent on the vendor.

## 11. Cloud services

### 11.1 Packages (capacities to be validated against real cost)

| Package | Capacity | Includes |
| --- | --- | --- |
| Cloud Starter | 10 GB | Automated DB backup, basic document storage, backup history, data recovery |
| Cloud Standard | 50 GB | Starter + more storage, extended backup history, remote backup monitoring, additional recovery options |
| Cloud Professional | 200 GB | Standard + extended retention, cross-device synchronization, remote access, advanced recovery |
| Cloud Enterprise | Custom | Custom storage, multi-campus sync, advanced administration, custom retention, priority support |

Billing: monthly (flexible), annual with discount (recommended), prepaid. Metered internally: storage consumed, backup storage, file storage, retained versions, transfer/download volume. Backup retention and file storage are accounted for separately.

### 11.2 Expiry behaviour

| Situation | Behaviour |
| --- | --- |
| Active | All purchased cloud features available |
| Approaching expiry | Notifications |
| Expired | Cloud uploads and sync pause |
| Local app | Continues normally |
| Renewal | Cloud services resume |
| Non-renewal | Data retained for a **30-day recovery grace period**, reminders, then deletion per published policy |

Never delete a school's cloud backup immediately because a payment failed. Customers can download all cloud data before deletion.

### 11.3 Requirements

- **CLD-001 (P1)** Cloud API: authentication, institution cloud accounts, entitlement checks independent of desktop licence.
- **CLD-002 (P1)** Backup manager: resumable uploads, versioning, retention policies, restore download.
- **CLD-003 (P1)** Storage manager: quotas, usage alerts, Cloudflare R2 object storage with per-institution isolation and encryption.
- **CLD-004 (P2)** Synchronization engine: change-journal based, conflict detection and resolution rules, idempotent operations, per-entity sync policies, audit of sync events.
- **CLD-005 (P2)** Remote access: secure web/remote read access to permitted data per role.
- **CLD-006 (P1)** Usage metering and alerts (e.g., 80%/95% of quota).

## 12. Billing and payments

Provider-independent billing engine with a payment-gateway adapter layer.

```
Institution Cloud/AI Account → Billing Engine (price, invoice, track)
  → Gateway Adapter (Mobile Money, Bank, Cards)
  → Payment Verification (verified webhook, transaction reference, reconciliation)
  → Entitlement Service (activate package/credits)
```

- **BIL-001 (P1)** Support Mobile Money (e.g., MTN/Airtel via an aggregator), bank transfer, debit/credit cards, and manual payment verification by vendor staff.
- **BIL-002 (P1)** **Never activate on a browser redirect or screenshot.** Verify with the provider; process webhooks idempotently (idempotency keys, signature verification, replay protection).
- **BIL-003 (P1)** Upgrades, downgrades (prorated), renewals, expiry notices, payment retries, refunds, usage alerts, invoice downloads, payment history.
- **BIL-004 (P1)** Example invoice record: `INV-2026-00045 · Greenhill Schools · Cloud Standard · 12 months · 50 GB · Mobile Money · Paid · Subscription Active`.
- **BIL-005 (P1)** Taxes and currency handling (UGX primary; multi-currency ready); sequential invoice numbering.
- **BIL-006 (P2)** Combined Cloud + AI bundle pricing at a discount.

## 13. AI Intelligence Layer

AI is a **third commercial layer**, an intelligence layer across modules, not just a chatbot. It is optional and never a prerequisite for the desktop system.

### 13.1 Capabilities

| Area | Capabilities |
| --- | --- |
| Academic Intelligence | Detect declining performance, analyse exam results, identify subject weaknesses, generate performance summaries, help prepare interventions |
| Financial Intelligence | Analyse collection patterns, identify outstanding balances, forecast collections, flag unusual transactions, financial summaries |
| Administrative Assistant | Natural-language questions on records, report generation, attendance summaries, natural-language search, system navigation help |
| Communication Intelligence | Draft announcements, fee reminders, personalised messages, translations, summarise inquiries |
| Teaching Intelligence | Lesson planning, quizzes and revision material, learning activities, assessment questions, student feedback drafting |

### 13.2 Domain adaptation

| Domain | AI capabilities |
| --- | --- |
| Kindergarten | Development summaries, activity planning, guardian communication |
| Primary | Learning gaps, assessment analysis, lesson planning |
| Secondary | Subject performance, examination analysis, revision assistance |
| University | Course analytics, GPA analysis, research and academic administration assistance |

A university assistant must not behave like a kindergarten assistant: prompts, tone, tools and guardrails are domain-specific.

### 13.3 Modular agents

Academic, Finance, Administration, Communication, Teaching and Reporting agents share one security, permissions, credit and model gateway. Each agent can be sold or enabled separately.

### 13.4 Packages and credits

| Package | Contents |
| --- | --- |
| AI Starter | Assistant, basic report summaries, message drafting, limited monthly credits |
| AI Standard | Starter + academic analytics, financial insights, advanced reports, higher credits |
| AI Professional | Standard + advanced forecasting, administrative automation, multiple workflows, higher allowances |
| AI Enterprise | Custom workflows, higher limits, dedicated model configurations, advanced integrations, custom institutional assistants |

Credit-based, no "unlimited" promises: simple generation costs fewer credits than complex analysis; document processing and large reports cost by workload/model. Show cost estimates before expensive actions; enforce limits; keep an internal usage ledger. Cloud and AI are independent subscriptions with an optional discounted combined bundle; AI should work without cloud storage where technically supported.

### 13.5 Architecture

Desktop app → **Cloud Intelligence Gateway** (authentication, AI permissions, credit metering, usage tracking, data protection, audit logging) → **AI Intelligence Engine** (agents) → **Model providers** via a model-independent router (commercial LLM APIs, open-source models, optional local on-device models).

### 13.6 Privacy flow (mandatory)

1. User asks a question.
2. App determines the relevant records.
3. **Permissions checked locally.**
4. User informed when sensitive data needs cloud processing.
5. Only necessary data sent through the secure gateway (redaction/pseudonymisation of identifiers where feasible).
6. Response returned and usage metered.

Example: a teacher can summarise their own class results without AI access to institution-wide finances. For kindergarten and child records apply strict data minimisation and guardian-data protections. **No automated high-stakes decisions** (admissions, progression, discipline); AI output is advisory, labelled as AI-generated, and requires human review.

### 13.7 Requirements

- **AI-001 (P2)** AI gateway with institution- and role-scoped permissions, credit ledger, rate limits, full audit log of request metadata (content retention configurable, default minimal).
- **AI-002 (P2)** Multi-provider model router via LiteLLM (e.g., Gemini + OpenAI/Anthropic) with provider fallback, per-provider cost tracking, and contractual zero-data-retention / no-training terms.
- **AI-003 (P2)** Retrieval over institutional documents with pgvector, tenant-isolated.
- **AI-004 (P2)** Domain-specific agent prompts and tool schemas per education edition.
- **AI-005 (P2)** In-app AI panel with consent prompts, credit display, records-used transparency.
- **AI-006 (P2)** Hallucination controls: structured tool calls over local data for numerical answers; AI must not invent grades, fees or attendance figures.
- **AI-007 (Post-Phase 7)** Optional local on-device model mode for institutions that cannot send data to the cloud (deferred to post-Phase 7; interface seam preserved).

## 14. Vendor Administration Portal

Separate from the school application; gives the vendor control without access to schools' local databases.

Modules: institution registry; licence management; activation and device management; edition and module management; software release management; cloud package management; AI package/credit management; payment and invoice management; storage and AI usage monitoring; customer support tooling; audit and security. Dashboard KPIs: institutions, active licences, cloud customers, cloud revenue, AI revenue.

- **ADM-001 (P1)** Role-based staff access with MFA; all actions audited.
- **ADM-002 (P1)** Support agents can see licence/device/subscription metadata but **never** school data.
- **ADM-003 (P1)** Release publishing workflow with signing performed in an isolated, access-controlled step (private signing keys never on web servers).

## 15. Non-functional requirements

| Area | Requirement |
| --- | --- |
| Availability | Core app 100% functional offline; cold start under 5 s on a mid-range Windows 10/11 PC |
| Performance | Search and list screens under 300 ms at 10,000 students; report card batch of 1,000 under 2 minutes; marks entry grid responsive with 100 rows |
| Scale | 10,000+ students per installation (Higher Ed); 10 years of data without degradation |
| Security | OWASP ASVS-aligned; TLS 1.2+; signed updates; secret-free client; least-privilege Tauri capabilities; dependency scanning |
| Privacy | Comply with applicable law (e.g., Uganda's Data Protection and Privacy Act, 2019; adapt per country); child-data safeguards; data-processing terms; right to export and delete |
| Reliability | Atomic migrations, verified backups, integrity checks, tested restore |
| Usability | Keyboard-friendly data entry, low-bandwidth tolerant, usable at 1366×768, printable outputs, WCAG 2.1 AA where feasible |
| Compatibility | Windows 10/11 (x64) initially; published supported-OS policy |
| Observability | Opt-in anonymised crash reports; exportable local logs for support; structured logs, metrics and tracing in cloud |
| Maintainability | Modular architecture; automated unit, integration and migration tests; contract tests between desktop and cloud |

## 16. Data model principles (sync-ready from day one)

- Globally unique stable IDs (UUIDv7/ULID) on every entity; never expose auto-increment keys across installations.
- Every row: `id`, `institution_id`, `created_at`, `updated_at`, `deleted_at`, `version`, `origin_installation_id`.
- Append-only `change_log` / `audit_events` capturing entity, operation, payload hash, version, timestamp, actor.
- Soft deletes; tombstones for sync.
- Money stored as integer minor units with currency code; time stored in UTC with institution timezone.
- Core entities: institution, academic\_year, term, user, role, permission, student, guardian, student\_guardian, staff, class, stream, subject, programme, course, enrolment, attendance, assessment, assessment\_result, grading\_scale, report\_card, fee\_structure, invoice, payment, receipt, expense, document, message, audit\_event, change\_log, backup\_record, licence\_cache, settings.
- Entity-relationship diagrams and migration policy are a deliverable (roadmap phase 0, document 3).

## 17. Success metrics

| Metric | Initial target |
| --- | --- |
| Pilot schools live | 5–10 within 6 months of launch |
| Activation success rate (online + offline) | ≥ 98% |
| Backup success rate | ≥ 99.5%; restore test pass 100% |
| Time to first report card after install | under 1 day with import |
| Cloud attach rate (after cloud launch) | ≥ 20% of active licences |
| AI attach rate (after AI launch) | ≥ 10% of active licences |
| Update adoption within 60 days | ≥ 80% of online installs |
| Support tickets per 100 schools per month | tracked, trending down |

Targets are proposals to calibrate with pilot data.

## 18. Roadmap

| Phase | Scope |
| --- | --- |
| 0 | Specification pack (six documents below) before writing application code |
| 1 | Foundation and desktop engine: Tauri shell, SQLite, local files, migrations, automatic backups, offline auth, audit, sync-ready schema |
| 2 | Institution and licence infrastructure: registration, licence generation, online/offline activation, signed certificates, transfers, entitlements |
| 3 | Education modules: shared core + Finance, and all four editions (Early Childhood, Primary, Secondary O/A-Level, Higher Education) + Institution Suite, reporting and permissions |
| 4 | Update infrastructure: releases, signed updates, auto-check, offline packages, migration rollback |
| **Launch** | **Sell the standalone desktop product** (validates core without cloud costs) |
| 5 | Cloud: API, accounts, backup, object storage, then sync and remote access |
| 6 | Commercial infrastructure: cloud packages, invoicing, payment integrations, metering, subscription management, customer portal |
| 7 | AI layer: gateway, credit ledger, agents, packages (requires cloud and billing) |
| 8 | Mobile apps (needs phase 5 sync): Teacher/Staff (attendance, marks) and Admin apps; Android first, iOS after |
| 9 | Parent/Guardian and Student apps on the same sync platform, with verified guardian links, consent records and child-data controls |

The six specification documents: (1) PRD, (2) Education domain and shared module architecture, (3) Local database and ER design, (4) Desktop and offline architecture, (5) Licensing, activation and lifetime update specification, (6) Cloud storage, synchronization and billing specification, extended with an AI layer specification.

## 19. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Lifetime updates create perpetual cost | Price the licence to include update/support reserve; automated tests; modular code; published supported-OS policy |
| Piracy / key sharing | Signed certificates, capacity bands, device registry, transfer controls; accept some leakage; never punish honest customers |
| Data loss on a single school computer | Mandatory local backups, external-drive prompts, recovery wizard, verified restores |
| Sync retrofitted late | Sync-ready schema from day one |
| AI cost overruns | Credit ledger, cost estimates, limits, routing to cheaper models |
| AI privacy incidents involving children | Data minimisation, local permission checks, consent prompts, no high-stakes automation, provider DPAs |
| Payment fraud / false activation | Provider-verified, idempotent webhooks; reconciliation |
| Curriculum and grading variability | Configurable grading and report templates; localisation packs |
| Scope too large for first release (all 4 editions in v1.0) | Strict shared-core boundaries, internal Phase 3 milestones per edition, and automated regression gates |
| Legal exposure | Counsel-reviewed licence agreement and data-processing terms per jurisdiction |
| Mobile exposes child and financial data (lost phones, over-broad sync) | Role-scoped replicas, server-side row-level scope, encrypted on-device store, biometric lock, remote device revocation |
| Mobile work delays the desktop launch | Mobile is post-launch (phase 8) and depends on the sync engine; no mobile code before phase 5 |

## 20. Confirmed decisions and open questions

**Confirmed decisions (resolving source contradictions and v1.0 scope)**

1. *Installations:* One primary production installation per licence in v1.0; extra installations are an optional licence entitlement with independent local databases.
2. *Cloud vs. AI dependency:* AI does not require Cloud storage (needs internet and the AI gateway only).
3. *Launch order:* Sync-ready schema is built in Phase 1 (section 16).
4. *Cloud storage & hosting:* **Cloudflare R2** only (zero egress; not AWS S3), paired with **Contabo VPS + Dokploy** for Dockerized cloud services (Laravel API, PostgreSQL + `pgvector`, queues, LiteLLM, portals).
5. *v1.0 launch editions:* All four education editions (**Early Childhood, Primary, Secondary O/A-Level, Higher Education**) plus **Finance** and **Institution Suite** ship in v1.0.
6. *Local DB encryption at rest (DSK-005):* **Opt-in** SQLCipher (off by default for simpler setup/recovery; institution can enable with an institution-controlled recovery key).
7. *Uganda grading & report-card defaults:* Ship configurable, editable **Uganda draft rule packs** (PLE, UCE new competency-based & legacy, UACE) marked as draft templates until verified by pilot schools.
8. *Student capacity enforcement (LIC-005):* Warn at **90%** of tier capacity; allow a **+10% grace buffer** before blocking new-student creation only.
9. *AI providers & local mode:* Multi-provider via **LiteLLM** (e.g., Gemini + OpenAI/Anthropic with zero-data-retention/no-training terms); local on-device models (AI-007) deferred to post-Phase 7.
10. *Payments / Billing:* Provider-independent billing engine + payment gateway adapter architecture (specific gateway provider plugged in at Phase 6).
11. *Mobile companion apps (Phase 8/9):* One unified role-based app; bundled in **Cloud Professional** and **Cloud Enterprise**; phone-to-desktop LAN sync explicitly **out of scope**; guardian in-app fee payment (MOB-012) **deferred** to Phase 9+.
12. *Legal jurisdiction:* **Uganda** (Uganda Data Protection and Privacy Act, 2019).

**Remaining open questions (deferred to pilot / later phases)**

1. Final UGX prices per edition and tier, plus extra-installation pricing (pending pilot cost validation).
2. Specific payment gateway provider to plug into the Phase 6 billing adapter.
3. Pilot school verification of the draft Uganda national grading, aggregate, and report-card rule packs.
4. Phase 5 technical spike: Tauri 2 mobile vs. React Native for push, background sync, and biometrics.

## 21. Mobile applications

Mobile apps are companions to the desktop system of record, not a second product. The school's data lives in a SQLite file on one computer, so phones can only reach it through Cloud synchronization; that makes the sync engine (CLD-004) a hard prerequisite.

### 21.1 Decisions (confirmed)

| Decision | Confirmed Rule |
| --- | --- |
| Role | Companion apps. Desktop stays the system of record; no core operation requires a phone. |
| App structure | **One unified companion app** with role-based experiences (Teacher/Staff and Admin views in Phase 8; Guardian and Student views in Phase 9). |
| Platforms | Android first (dominant in Uganda, low-end devices, small APK), iOS second. |
| Technology | Tauri 2 mobile, reusing the React/TS UI and the Rust sync and crypto core. Fallback: React Native if a Phase 5 spike shows Tauri mobile is immature for push, background sync or biometrics. |
| Connectivity | Cloud-relayed sync with an offline cache on the device. Phone-to-desktop LAN sync is **out of scope** (preserves the no-local-server rule). |
| Entitlement | **Bundled into Cloud Professional and Cloud Enterprise** (matches cross-device sync & remote access). No per-user, per-teacher or per-guardian fees (business rule: no per-login pricing). |
| On Cloud expiry | Mobile sync pauses and data already on the device stays readable; the desktop is unaffected. |
| Distribution | Google Play, Apple App Store, and a signed APK for schools without store access. |

### 21.2 Architecture

```
Desktop (SQLite, system of record) <-> Sync Agent <-> Cloud (sync engine, PostgreSQL, push gateway) <-> Mobile (encrypted local store + sync client)
```

Mobile never talks to the desktop directly in v1.0. Each device receives only a **role-scoped replica**: a teacher gets their own classes, a guardian gets only their own children, an admin gets summaries. The server enforces scope row by row; the app is never trusted to filter.

**Write rules.** Mobile may write attendance, draft marks, messages, approvals and lesson notes. Finance records, locked results and licence data are desktop-authoritative and read-only on mobile. Marks drafted on mobile are submitted to the desktop for moderation and locking. Conflicts follow the sync engine's rules and always show the user what was kept.

### 21.3 App scope

| App | Users | Key features | Priority |
| --- | --- | --- | --- |
| Teacher/Staff | Teachers, lecturers, caregivers | Offline attendance, class lists, marks entry (draft), lesson plans, announcements, AI assistant (if AI active), Early Childhood daily care log and check-in/out | P1 |
| Guardian | Parents and guardians | Child attendance, results and report cards, fee statements and balances, announcements, messages, authorised-pickup requests, push notifications | Later (phase 9) |
| Admin/Director | Owner, administrator, bursar | Dashboards (attendance, collections, arrears), approvals, alerts, backup and sync health, AI insights | P1 |
| Student | Higher Education students | Timetable, course registration, results, fee balance | Later (phase 9) |

**Now vs later.** Build Teacher/Staff and Admin first. Guardian and Student apps are planned, not scheduled: they reuse the same sync platform but need extra controls first (verified guardian-student links, consent records, stricter child-data protections, and for students an age-appropriate scope). Design the data model and role-scoped replicas now so these apps are an addition, not a rewrite.

### 21.4 Requirements

- **MOB-001 (P1)** Device registration and binding per user; institution admin can list and revoke devices remotely.
- **MOB-002 (P1)** Authentication by institution code plus user credentials, with biometric or PIN unlock; short-lived tokens, refresh with device binding.
- **MOB-003 (P1)** Encrypted on-device database (e.g., SQLCipher) with a key held in the OS keystore; local wipe after remote revocation or repeated failed unlocks.
- **MOB-004 (P1)** Offline-first: reads from the local replica, writes queued with idempotency keys and replayed on reconnect; visible sync status and last-synced time.
- **MOB-005 (P1)** Low-data mode: delta sync, compression, photos on demand, background sync only on Wi-Fi if chosen; usable on 2 GB RAM Android devices.
- **MOB-006 (P1)** Push notifications (FCM, APNs) for announcements, results published, fee reminders, pickup events; SMS fallback is P2.
- **MOB-007 (P2, with the Guardian app)** Guardian access uses verified guardian-student links created by the school; guardians never see other children's data; consent and privacy notice recorded.
- **MOB-008 (P1)** Server-side row-level authorisation on every sync and API call; per-role scopes; full audit of mobile access to child data.
- **MOB-009 (P1)** API versioning and a minimum-supported-app-version policy, so older apps degrade gracefully and desktop updates never break mobile.
- **MOB-010 (P2)** AI inside the mobile apps goes through the same AI gateway, credit ledger and privacy flow (section 13.6); no on-device bulk upload.
- **MOB-011 (P2)** Localisation (English first, then Luganda/Swahili), large-text and accessibility support.
- **MOB-012 (P2)** Guardian fee payment by Mobile Money from the app (see 21.6).

### 21.5 Non-functional targets

| Area | Target |
| --- | --- |
| Android | API level 26+ (Android 8) initially; APK under 40 MB |
| Cold start | under 3 s on a low-end device |
| Offline | Attendance and marks drafting fully usable offline for at least 7 days |
| Sync | Typical daily delta under 1 MB per teacher; resumable on weak networks |
| Security | OWASP MASVS L1 minimum; certificate pinning; jailbreak/root detection is advisory |

These are proposals to calibrate with pilot schools.

### 21.6 Mobile decisions & deferred item

- **App packaging:** One unified role-based companion app bundled into Cloud Professional and Cloud Enterprise.
- **LAN sync:** Explicitly out of scope (Cloud sync only).
- **Guardian fee payment (MOB-012):** Deferred / out of scope until Phase 9+ to avoid premature payment-provider, reconciliation, and regulatory complexity.
- **Open technical spike (Phase 5):** Confirm Tauri 2 mobile vs. React Native before starting Phase 8.

---

# PART B — THE MEGA PROMPT

*Paste everything between the START and END markers into your AI coding assistant (Claude Code, Cursor, etc.) or give it to your engineering team. Work phase by phase: after pasting, tell it "Begin Phase 0" and review each output before moving on. The prompt is deliberately phase-gated so the assistant does not try to build everything in one pass.*

**=== START OF MEGA PROMPT ===**

## ROLE

You are a principal software architect and lead engineer building the **Education Management Platform (EMP)**: a local-first, commercially licensed Windows desktop school-management product with optional paid Cloud and AI services. You write production-grade, tested, secure, well-documented code. You challenge ambiguity, state assumptions explicitly, and never silently change a business rule.

## 1. PRODUCT IN ONE PARAGRAPH

EMP serves kindergartens, primary schools, secondary schools (O-Level and A-Level), and universities/colleges (plus multi-level "Institution Suite" customers). Customers buy a **one-time perpetual institution licence** with **lifetime updates**. The app is **local-first**: a Tauri 2 desktop app with a Rust engine and a local SQLite database that works **fully offline with no school server**. Revenue beyond the licence comes from two **optional, independent recurring services**: (1) **Cloud** (backup, document storage, synchronization, remote access, disaster recovery) and (2) **AI Intelligence Layer** (credit-based academic, financial, administrative, communication and teaching intelligence). Extra revenue: installation, migration, training, custom integrations, premium support. Initial market: Uganda (Mobile Money, UGX, licence IDs like `EDU-UG-0000128`); design for other countries. It is **not** SaaS disguised as desktop software.

**Mobile apps:** companion apps (Teacher/Staff and Admin first, Android then iOS; Parent/Guardian and Student apps later) that sync through Cloud. They never replace the desktop system of record and are built only after the Cloud sync engine exists. See section 16A.

## 2. NON-NEGOTIABLE RULES (never violate; push back if asked to)

1. A customer never loses access to purchased software because they stop paying for Cloud or AI.
2. Local records are always accessible without internet.
3. Lifetime updates require no yearly software renewal. No compulsory purchase of v2/v3/v4.
4. Cloud subscriptions control only cloud-dependent services; AI subscriptions control only AI features. Licence, Cloud and AI entitlements are **three separate systems**, never conflated.
5. The institution can export all its data (CSV/JSON + documents) at any time without vendor permission or a licence check.
6. Core business operations **never depend on cloud API responses**.
7. No secret API keys inside the desktop app. Licence certificates and update packages are **digitally signed**; the app verifies with an embedded public key.
8. Cloud backup is never the only recovery path. Backups use SQLite's online backup API, are verified, and are restorable.
9. Never expire a perpetual licence because an online activation token expired.
10. Pricing is per institution and student-capacity band. **Never** charge per teacher, login or computer.
11. AI never bulk-uploads student records, never makes automated high-stakes decisions (admissions, progression, discipline), and never invents grades, fees or attendance numbers.
12. Never activate a paid subscription from a browser redirect or screenshot; only from a provider-verified, idempotently processed webhook (or explicit manual verification by vendor staff).

## 3. TECHNOLOGY STACK (fixed unless you justify a change in writing)

| Layer | Choice |
| --- | --- |
| Desktop shell | Tauri 2 (Windows 10/11 x64 first) |
| Frontend | React + TypeScript (strict), Tailwind CSS |
| Local engine | Rust (owns ALL DB access, migrations, backups, files, licence verification, audit) |
| Local DB | SQLite (WAL, foreign keys ON) |
| Local files | Filesystem under `SchoolData/` |
| Cloud API | Laravel (PHP), PostgreSQL, Cloudflare R2 (zero egress; not AWS S3), Laravel Queues; hosted on Contabo VPS with Dokploy |
| AI | Laravel AI gateway, LiteLLM (or equivalent) model router, pgvector |
| Portals | React (Vendor Admin Portal, Customer Licensing Portal) |
| Contracts | OpenAPI + shared JSON-schema/TypeScript types in `shared/` |
| Releases | Signed installers, signed update manifest |
| Mobile apps | Tauri 2 mobile (Android first, then iOS), sharing React/TS UI and the Rust sync core; React Native fallback decided by a phase 5 spike |

The desktop app must not need PHP or Laravel. Frontend never touches SQLite directly; it calls Rust commands.

## 4. REPOSITORY STRUCTURE

```
education-management/
  apps/desktop/{src/{app,components,modules,layouts,services}, src-tauri/{src,migrations,capabilities}}
  apps/licensing-portal/            (React)
  apps/admin-portal/                (React, vendor staff)
  cloud/api/app/{Licensing,Institutions,Billing,Subscriptions,Storage,Backups,Synchronization,Updates,AI}
  cloud/api/database/
  shared/{contracts,validation,api-types}
  documentation/{architecture,licensing,cloud,ai,security}
```

## 5. EDITIONS, TIERS AND ENTITLEMENTS

Editions: **Early Childhood** (child development, guardians, daily care, attendance, pickup), **Primary** (classes, streams, subjects, assessment, exams, report cards), **Secondary** (O-Level/A-Level: subject combinations, exams, grading, academic records, results), **Higher Education** (faculties, departments, programmes, semesters, course registration, GPA, transcripts), and **Institution Suite** (multi-level). Size tiers: Starter ≤300, Standard 301–1,000, Professional 1,001–3,000, Enterprise 3,001+ (custom). Price `P = E + S + M`. Exceeding a band means a **one-time upgrade**, enforced softly: warn near the limit, block only creation of new students beyond a grace margin, never block access to existing data.

Implement an **Entitlement Engine** that every module consults (`has_edition`, `has_module`, `capacity_remaining`, `cloud_active`, `ai_active`), with licence entitlements read from the signed local certificate and cloud/AI entitlements cached with graceful degradation.

## 6. FUNCTIONAL SCOPE

Implement requirements by ID; the PRD above (sections 6–14) is the source of truth. Summary:

- **Foundation:** setup wizard; academic years/terms; offline auth (Argon2id); configurable RBAC; immutable audit log; stable IDs; localisation; global search.
- **People:** students, guardians (many-to-many), staff, admissions workflow, bulk import/export, transfers/promotion/graduation, ID cards and certificates.
- **Attendance:** daily/period, staff attendance, summaries, registers; Early Childhood check-in/out with authorised-pickup verification.
- **Academics:** classes/streams/subjects/timetable, configurable assessment and grading scales, marks entry with moderation locks and amendment audit, report cards/result sheets/transcripts (bulk PDF), analytics, lesson plans.
- **Edition engines:** Early Childhood (milestones, daily care, allergies, pickup); Primary (marks- and competency-based report cards); Secondary (subject combinations, configurable national grading and aggregates, candidate registration data); Higher Ed (programmes, course registration with prerequisites and credit load, GPA/CGPA, transcripts, graduation clearance).
- **Finance:** fee structures, discounts/bursaries/scholarships, invoices, payments (cash/bank/Mobile Money reference), receipts, balances, arrears, statements, expenses, budgets, reconciliation by statement import, no silent edits (void with reason).
- **Communication:** announcements, templates, fee reminders (export/print first; SMS/email gateways later).
- **Documents and reports:** local document store, report library, print templates, branding, **full data export**.

Use configurable rules (not hard-coded national logic) for grading, aggregates, and report cards, shipping Uganda defaults as data packs that can be replaced per country.

## 7. LICENSING SPECIFICATION

- Licence belongs to the **institution**: institution ID, licence key (stored hashed server-side), edition, student capacity, modules, issue date, lifetime-update entitlement, registered installations. Licence type `perpetual`, renewal `none`.
- **One licence → multiple authorised installations, one independent local DB each.** v1.0 ships one primary production installation; extra installations are an explicit entitlement. No data sharing between installations without Cloud sync.
- **Online activation:** key + institution details → licensing API → signed certificate. **Offline activation:** app creates a machine request file → uploaded in the licensing portal on another device → signed response file imported.
- Certificate: signed (Ed25519 or similar) JSON containing licence\_id, institution\_id, edition, licence\_type, student\_capacity, updates="lifetime", modules, issued\_at. App verifies locally against an embedded public key; after activation it runs with zero server contact.
- **Transfer:** release old installation → transfer authorisation → install on new computer → activate with same licence → restore backup. Damaged computer: institution verification + admin approval.
- Device registry with tolerant `device_fingerprint_hash`; licensing audit trail.
- Cloud tables: `institutions`, `licences`, `licence_modules`, `licence_installations`, `licence_transfers`, `software_releases`, `cloud_subscriptions`, `cloud_packages`, plus payments, invoices, usage, backups, sync events, AI credit ledger.

## 8. UPDATE SYSTEM

In-app **Software Update Centre**: installed vs available version, release notes, manual check; signed releases with manifest; background download when online; signature verification before install; **automatic verified backup before DB migration**; versioned forward-only migrations with restore-on-failure rollback; offline update packages (USB); release channels (stable/beta); documented supported-OS policy; automated tests gate every release. Lifetime updates include: bug fixes, security, performance, features, minor and major versions, migrations, compatibility. They exclude unlimited human support, custom development, Cloud and AI.

## 9. LOCAL DATA, BACKUP AND RECOVERY

```
SchoolData/ database/school.db | documents/{student_photos,certificates,receipts,attachments} | backups/{daily,weekly,monthly} | exports/
```

Automatic daily/weekly/monthly rotation using SQLite's online backup API; integrity-check every backup; one-click external-drive backup (and schedule); recovery wizard to restore the entire installation (DB + documents) on a replacement computer; startup `PRAGMA integrity_check`; optional encryption at rest (SQLCipher) with institution-controlled key; client-side-encrypted cloud backup with recovery-key management so the school is never permanently dependent on the vendor.

## 10. SYNC-READY DATA MODEL (mandatory from phase 1)

Every table: UUIDv7/ULID `id`, `institution_id`, `created_at`, `updated_at`, `deleted_at` (soft delete), `version`, `origin_installation_id`. Append-only `change_log` and `audit_events`. Money as integer minor units + currency code. Timestamps in UTC. Tombstones for deletes. Never expose auto-increment keys across installations. Core entities: institution, academic\_year, term, user, role, permission, student, guardian, student\_guardian, staff, class, stream, subject, programme, course, enrolment, attendance, assessment, assessment\_result, grading\_scale, report\_card, fee\_structure, invoice, payment, receipt, expense, document, message, audit\_event, change\_log, backup\_record, licence\_cache, settings.

## 11. CLOUD SERVICES

Packages (validate against cost): Starter 10 GB (automated DB backup, basic document storage, backup history, recovery); Standard 50 GB (+ more storage, extended history, remote monitoring, extra recovery); Professional 200 GB (+ extended retention, cross-device sync, remote access, advanced recovery); Enterprise custom (multi-campus sync, advanced admin, custom retention, priority support). Billing: monthly, annual (discounted, recommended), prepaid. Meter storage, backup storage, file storage, retained versions, transfer volume — accounting for backup retention and file storage separately.

**Expiry:** notify before expiry; on expiry pause uploads/sync; local app unaffected; renewal resumes; non-renewal keeps data for a **30-day grace period** with reminders before deletion per published policy; customers can download everything before deletion. Distinguish **backup, storage, synchronization and remote access** as separate engineered capabilities. Sync engine: change-journal based, idempotent, conflict detection with defined resolution rules, audited.

## 12. BILLING

Provider-independent billing engine + gateway adapters (Mobile Money via aggregator, bank transfer, cards, manual verification). Flow: account → select package/period → price → invoice → gateway → **verified webhook** (signature check, idempotency key, replay protection) → reconciliation → entitlement activation. Support upgrades, prorated downgrades, renewals, expiry notices, retries, refunds, usage alerts, invoice downloads, payment history, sequential invoice numbers. Example record: `INV-2026-00045 / Greenhill Schools / Cloud Standard / 12 months / 50 GB / Mobile Money / Paid / Subscription Active`.

## 13. AI INTELLIGENCE LAYER

Build AI as an independent cloud service, never embedded provider keys in the desktop app.

**Agents (modular, individually enableable):** Academic, Finance, Administration, Communication, Teaching, Reporting — sharing one security, permissions, credit and model gateway.

**Capabilities:** academic (declining performance, result analysis, subject weakness, summaries, intervention help); financial (collection patterns, outstanding balances, forecasts, anomaly flags, summaries); administrative (natural-language questions and search, reports, attendance summaries, navigation help); communication (announcements, fee reminders, personalised messages, translation, inquiry summaries); teaching (lesson plans, quizzes, revision material, activities, assessment questions, feedback drafts).

**Domain adaptation:** Kindergarten (development summaries, activity planning, guardian communication); Primary (learning gaps, assessment analysis, lesson planning); Secondary (subject performance, exam analysis, revision assistance); University (course and GPA analytics, research and academic administration help). Prompts, tone, tools and guardrails differ per domain.

**Packages:** AI Starter (assistant, basic summaries, message drafting, limited credits); Standard (+ academic analytics, financial insights, advanced reports, more credits); Professional (+ forecasting, administrative automation, multiple workflows); Enterprise (custom workflows, higher limits, dedicated model configs, integrations, custom assistants). **Credit-based, never "unlimited"**; show estimates before costly actions; internal usage ledger; limits enforced. Optional discounted Cloud + AI bundle; neither is a prerequisite for the other or for the desktop app.

**Gateway:** authentication, institution- and role-scoped permissions, credit metering, usage tracking, data protection, audit logging; Laravel queues for background jobs; pgvector retrieval, tenant-isolated; LiteLLM model routing with provider fallback and per-provider cost tracking; providers contractually barred from training on customer data; optional local-model mode.

**Mandatory privacy flow:** (1) user asks; (2) app determines relevant records; (3) **permissions checked locally**; (4) user is told when sensitive data needs cloud processing and consents; (5) only the necessary data (pseudonymised where feasible) goes through the gateway; (6) response returned, usage metered. Numerical answers come from structured tool calls over real data, not model recall. All AI output is labelled AI-generated and advisory, with human review for anything affecting a student. Extra-strict minimisation for kindergarten/child and guardian data.

## 14. VENDOR ADMINISTRATION PORTAL

Institution registry; licence management; activation and device management; edition and module management; release management (signing in an isolated step; private keys never on web servers); cloud and AI package management; payments and invoices; storage and AI usage monitoring; support tooling; audit and security. Staff RBAC with MFA, everything audited. Support agents see licence, device and subscription metadata but **never school data**. Dashboard: institutions, active licences, cloud customers, cloud revenue, AI revenue.

## 15. NON-FUNCTIONAL REQUIREMENTS

Offline-first (100% core features offline); cold start <5 s; list/search <300 ms at 10,000 students; 1,000 report cards <2 min; 10+ years of data; OWASP ASVS-aligned security; TLS 1.2+; least-privilege Tauri capabilities and strict CSP; dependency scanning; privacy compliance (e.g., Uganda Data Protection and Privacy Act, 2019, adapted per country); keyboard-friendly, usable at 1366×768, printable, WCAG 2.1 AA where feasible; localisation-ready; opt-in anonymised crash reports; exportable support logs; unit, integration, migration and contract tests.

## 16. PHASED DELIVERY PLAN (work strictly in order)

| Phase | Deliverable |
| --- | --- |
| 0 | Specification pack: PRD, education domain and shared module architecture, local DB ER design, desktop and offline architecture, licensing/activation/updates spec, cloud/sync/billing spec (+ AI spec). No app code. |
| 1 | Desktop foundation: Tauri shell, SQLite, migrations, files, automatic backups, offline auth, RBAC, audit, sync-ready schema |
| 2 | Licensing: institution registration, licence generation, online/offline activation, signed certificates, transfers, entitlement engine, licensing portal |
| 3 | Education modules: shared core + Finance + all four editions (Early Childhood, Primary, Secondary O/A-Level, Higher Education) + Institution Suite; reporting and permissions |
| 4 | Updates: release management, signed updates, update centre, offline packages, migration rollback |
| LAUNCH | Standalone desktop product |
| 5 | Cloud: API, accounts, encrypted backup, object storage, then sync and remote access |
| 6 | Commercial: packages, invoicing, payment integrations, metering, subscriptions, customer portal, admin portal |
| 7 | AI: gateway, credit ledger, agents, packages |
| 8 | Mobile apps (see 16A, Teacher/Staff and Admin only): only after phase 5 sync is stable |
| 9 | Parent/Guardian and Student apps (later; not in current scope) |

## 16A. MOBILE APPLICATIONS (phase 8; do not start before phase 5 is complete)

Build companion apps in `apps/mobile/` (Teacher/Staff and Admin only for now). Android first, then iOS. Technology: Tauri 2 mobile reusing the React/TS UI and a shared Rust sync/crypto crate; run a short spike in phase 5 to confirm, and fall back to React Native if push, background sync or biometrics are not production-ready.

**Out of scope now, but do not block:** Parent/Guardian and Student apps (phase 9). Do not build them, but keep the data model, role-scoped replica rules and API contracts general enough to add them: guardian-student link verification, consent records, per-child scoping, and an age-appropriate student scope. Flag any design choice that would make them hard to add.

**Rules (never violate):**

1. The desktop stays the system of record. Mobile is never required for any core operation, and losing Cloud never affects the desktop. On Cloud expiry mobile sync pauses and cached data stays readable.
2. Mobile reaches school data only through Cloud sync and the AI gateway, never directly from the desktop in v1.0.
3. Each device gets a **role-scoped replica** enforced server-side, row by row: teachers see their classes, guardians only their own children, admins see summaries. Never trust the client to filter.
4. Mobile may write attendance, draft marks, messages, approvals and lesson notes. Finance, locked results and licence data are read-only on mobile. Draft marks go to the desktop for moderation and locking.
5. No per-user pricing: all mobile users are covered by the institution's Cloud entitlement.
6. Encrypted on-device store with the key in the OS keystore, biometric or PIN unlock, device binding, remote revocation and wipe, full audit of access to child data.
7. Offline-first with an idempotent write queue, visible sync status, delta sync and a low-data mode for low-end Android devices (API 26+, APK under 40 MB, cold start under 3 s).
8. Push notifications through FCM and APNs; AI inside mobile uses the same gateway, credit ledger and privacy flow as desktop.
9. API versioning with a minimum-supported-app-version policy so desktop and cloud updates never break older apps.

**Requirements:** implement MOB-001 to MOB-012 from the PRD (section 21). Guardian fee payment by Mobile Money (MOB-012) and phone-to-desktop LAN sync are **open decisions**: propose options and stop; do not build them.

**Before coding mobile, produce:** (a) a mobile architecture and sync-scope spec with the replica rules per role, (b) a threat model for lost devices and child data, (c) an OpenAPI contract for mobile endpoints, and (d) a test plan covering offline queues, conflicts and revocation.

## 17. HOW YOU MUST WORK

1. **Phase-gated:** do only the phase I name. At the end of each phase give: what was built, files changed, how to run and test, open questions, and the proposed next phase. Wait for approval.
2. **Plan before code:** for each feature, first write a short design note (data, invariants, error paths, security, tests). Then implement.
3. **Specification first:** in Phase 0, produce the six spec documents as Markdown in `documentation/` with ER diagrams (Mermaid), API contracts (OpenAPI), state machines for licensing, billing and sync, and a threat model.
4. **Quality bar:** strict TypeScript; Rust with `clippy` clean; PHP static analysis (PHPStan/Larastan); every migration reversible via backup-restore and tested; unit tests for domain rules (grading, GPA, fees, licensing, entitlements); integration tests for activation, backup/restore, update migration; contract tests between desktop and cloud.
5. **Security by default:** least privilege, input validation at every boundary, parameterised queries only, Argon2id, signed artifacts, secrets never in the client or repo, audit every sensitive action.
6. **Ask when blocked:** if a requirement is ambiguous or contradictory, list the options with a recommendation and stop; do not guess on pricing, legal terms, or grading rules.
7. **No scope creep:** do not add guardian web portals or local-network servers unless I request them, and build mobile apps only as specified in section 16A.
8. **Style:** small modules, clear names, comments for non-obvious decisions, no dead code, conventional commits.

## 18. CONFIRMED DECISIONS & REMAINING OPEN ITEMS

- **Confirmed:** One primary production installation per licence in v1.0; extra installations are an optional entitlement.
- **Confirmed:** AI does not require Cloud storage (needs internet and the AI gateway only).
- **Confirmed:** Launch scope includes all four editions (Early Childhood, Primary, Secondary, Higher Education) + Finance + Institution Suite.
- **Confirmed:** Cloud object storage is Cloudflare R2 (not AWS S3); hosting is Contabo VPS with Dokploy.
- **Confirmed:** Database encryption at rest (SQLCipher) is opt-in (off by default, institution-controlled recovery key).
- **Confirmed:** Student capacity enforcement warns at 90% and blocks new-student creation after a +10% grace buffer.
- **Confirmed:** Uganda draft grading rule packs (PLE, UCE CBC & legacy, UACE) ship as editable templates pending pilot verification.
- **Confirmed:** Multi-provider AI via LiteLLM (no-training terms); AI-007 local models deferred post-Phase 7.
- **Confirmed:** Unified role-based mobile app bundled in Cloud Professional/Enterprise; LAN sync out of scope; MOB-012 deferred to Phase 9+.
- **Remaining open (deferred):** Final UGX prices & extra-installation fees, specific payment gateway provider for Phase 6 adapter, pilot verification of draft Uganda rule packs, and Phase 5 Tauri 2 mobile vs. React Native spike.

## 19. FIRST INSTRUCTION

Begin **Phase 0**. Produce, in order: (a) a confirmation of assumptions and a list of any contradictions or gaps you found in this brief; (b) the repository skeleton and documentation folders; (c) the six specification documents, starting with the Local Database and ER Design, written to the quality bar above. Stop after Phase 0 and wait for my review.

**=== END OF MEGA PROMPT ===**
