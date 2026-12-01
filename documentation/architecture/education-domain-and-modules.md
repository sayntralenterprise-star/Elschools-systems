# Education Domain & Shared Module Architecture

**Document ID:** EMP-SPEC-02  
**Phase:** 0 (Specification Pack)  
**Scope (v1.0 Confirmed):** Shared Core + Finance + **All Four Editions** (Early Childhood, Primary, Secondary O/A-Level, Higher Education) + Institution Suite  
**Primary Requirements:** FR-001..103, LIC-005, MOB-004, MOB-007, PRD §5–6, §20–21

---

## 1. Modular Architecture: Shared Core vs. Edition Engines

EMP avoids duplicating people, finance, attendance, or document pipelines by enforcing a strict two-tier domain architecture inside both the Rust backend (`apps/desktop/src-tauri/src/modules/`) and the React frontend (`apps/desktop/src/modules/`).

```mermaid
flowchart TD
    CORE["Shared Core (Foundation, People, Attendance, Finance, Comms, Documents, Export)"]
    ENT["Entitlement Engine (has_edition, has_module, capacity_status, cloud_active, ai_active)"]
    CORE --> ENT
    ENT --> EC["Early Childhood Engine (FR-040..043, FR-022)"]
    ENT --> PRI["Primary Engine (FR-050..052)"]
    ENT --> SEC["Secondary O/A-Level Engine (FR-060..063)"]
    ENT --> HE["Higher Education Engine (FR-070..074)"]
```

### 1.1 Module Ownership Matrix

| Layer | Modules | Owned Entities |
| --- | --- | --- |
| **Shared Core** | Foundation, Auth/RBAC, Audit, People, Attendance, Finance, Communication, Documents, Report Builder, Full Data Export | `institutions`, `academic_years`, `terms`, `users`, `roles`, `students`, `guardians`, `student_guardians`, `staff`, `student_attendance`, `invoices`, `payments`, `receipts`, `void_events`, `expenses`, `documents`, `messages` |
| **Early Childhood Engine** | Developmental Domains, Milestones, Daily Care, Health/Allergy Alerts, Authorised Pickup, Activity Calendar | `ec_developmental_domains`, `ec_milestone_observations`, `ec_daily_care_logs`, `ec_health_allergies`, `ec_pickup_logs`, `ec_activity_plans` |
| **Primary Engine** | Classes/Streams, Subjects, Marks & Competency Assessments, Teacher/Headteacher Commented Report Cards, PLE Candidate Records | `classes`, `streams`, `subjects`, `assessments`, `assessment_results`, `report_cards`, `national_exam_registrations` (`PLE`) |
| **Secondary Engine** | O-Level & A-Level Subject Combinations, Compulsory/Elective Allocation, UCE (CBC & Legacy) + UACE Rule Packs, UNEB Candidate Data | `secondary_subject_combinations`, `student_subject_allocations`, `grading_rule_packs`, `national_exam_registrations` (`UCE`, `UACE`), `national_exam_results` |
| **Higher Education Engine** | Faculties, Departments, Programmes, Credit Units, Prerequisite & Credit-Load Registration, GPA/CGPA, Academic Standing, Transcripts, Graduation Clearance | `faculties`, `departments`, `programmes`, `courses`, `course_prerequisites`, `course_registrations`, `academic_standings`, `graduation_clearances`, `transcripts` |
| **Institution Suite** | Multi-edition unified shell under one institution licence | Enables 2–4 edition engines simultaneously against shared `students`, `staff`, `guardians`, and `finance` ledger |

---

## 2. Entitlement Engine (`EMP-ENT`)

Every UI route and every Rust command handler checks the **Entitlement Engine** before enabling edition-specific or commercial features. **Licence, Cloud, and AI entitlements are strictly isolated.**

### 2.1 Public Interface (Rust & TypeScript Contract)

```text
EntitlementSnapshot:
  licence_valid: boolean          // verified offline via Ed25519 signature
  edition: "early_childhood" | "primary" | "secondary" | "higher_ed" | "institution_suite"
  enabled_editions: Edition[]
  enabled_modules: ModuleCode[]
  student_capacity_limit: integer // e.g., 300, 1000, 3000, or custom
  active_student_count: integer   // COUNT(*) FROM students WHERE status = 'active' AND deleted_at IS NULL
  capacity_remaining: integer
  capacity_status: "ok" | "warn_90" | "grace_100_to_110" | "blocked_over_110"
  cloud_active: boolean           // independent of licence_valid for local core
  cloud_package: "none" | "starter" | "standard" | "professional" | "enterprise"
  mobile_access_included: boolean // true iff cloud_package IN ("professional", "enterprise") and cloud_active
  ai_active: boolean              // independent of cloud_active
  ai_agents: AiAgentCode[]
```

### 2.2 Confirmed Capacity Enforcement Rule (`LIC-005`)

| Active Students vs. Tier Cap | `capacity_status` | System Behaviour |
| --- | --- | --- |
| `< 90%` of cap | `ok` | Normal operation. |
| `90% – 100%` of cap | `warn_90` | Soft banner warning in Admissions/Dashboard with one-time band-upgrade link. Creation allowed. |
| `> 100%` up to `110%` (+10% grace buffer) | `grace_100_to_110` | Persistent upgrade notice; **new student creation still allowed** within the +10% grace buffer. |
| `> 110%` of cap | `blocked_over_110` | **Only new student creation** (`students` insert / `admissions` enrol) is blocked. Reading, editing, attendance, marks, finance, printing, backups, and **Full Data Export (`FR-102`)** remain 100% unlocked. |

> **Per-User Pricing Prohibition:** The Entitlement Engine has **no** `max_users`, `max_teachers`, or `max_logins` check. Institutions may create unlimited staff/user accounts.

---

## 3. Core Domain Workflows & Invariants

### 3.1 Admissions & People (`FR-010..016`)
- **Workflow:** `enquiry` → `applied` → `admitted` → `enrolled` (creates `students` row + initial `student_enrolments` row atomically).
- **Admission Number Rules:** Configurable institution pattern (e.g. `EMP-{YYYY}-{SEQ:04}`) generated inside a serialized Rust transaction; manual override permitted with uniqueness check.
- **Bulk Import (`FR-014`):** CSV/XLSX parser outputs a dry-run preview listing valid rows, warnings, and row-level errors before committing inside one transaction.
- **Transfers, Promotion & Graduation (`FR-015`):** Batch promotion wizard advances `student_enrolments` into the target `academic_year_id` and `class_id` while writing immutable `student_history_events` so prior years' report cards and fee statements remain intact.

### 3.2 Attendance & Early Childhood Pickup (`FR-020..022`)
- **Daily/Period Marking:** One-click mark-all-present with fast keyboard toggle (`P` / `A` / `L` / `E`).
- **Early Childhood Pickup (`FR-022`):** Check-out requires selecting a guardian from `student_guardians` where `is_pickup_authorised = 1` (or entering an admin-verified temporary pickup authorisation with ID reference), writing an immutable `ec_pickup_logs` entry.

### 3.3 Assessment, Moderation & Locking (`FR-031..033`)
- **Workflow:** `draft` (teacher entry) → `submitted` (teacher marks complete) → `moderated` (HOD/Dean review) → `locked` (Headteacher/Registrar lock prior to report-card generation).
- **Amendment Invariant:** Once `lock_status = 'locked'`, teachers cannot edit marks directly. Unlocking or amending requires an authorised role (`academics.marks.amend_locked`), mandatory `amendment_reason`, and writes both an `audit_events` row and a `change_log` entry.

### 3.4 Finance Ledger (`FR-080..085`)
- **No Silent Mutations:** Issued invoices, posted payments, and valid receipts are **immutable**. Corrections require a `void_events` row with `reason`, updating status to `'voided'` while preserving the original financial trail and issuing a corrected invoice/payment if needed.
- **Balance Invariant:** `student_balance = SUM(issued/partially_paid invoices.total_minor) - SUM(fee_adjustments) - SUM(posted payments.amount_minor)` computed deterministically in integer minor units (`UGX` default).
- **Statement Reconciliation (`FR-084`):** CSV import of Mobile Money (MTN/Airtel) or bank statements matches `external_tx_id` and amount against `payments.external_reference`, flagging unmatched or disputed items for bursar review.

### 3.5 Full Data Export (`FR-102`, Business Rule 5)
- Available to Administrators at all times with **zero licence, cloud, or capacity gates**.
- Exports a timestamped ZIP/folder in `SchoolData/exports/` containing: (a) UTF-8 CSVs per domain table, (b) complete `institution_export.json` manifest with schema version, and (c) copy of `SchoolData/documents/`.

---

## 4. Configurable Uganda Draft Rule Packs (`FR-031`, `FR-051`, `FR-061`)

> **Important Notice:** All Uganda national rule packs shipped in v1.0 are marked **`rule_status: "draft_unverified"`**. They are stored as editable JSON data packs in `grading_rule_packs` (never hard-coded in Rust/UI logic) so pilot schools can verify or adjust thresholds, weights, and divisions before publication.

### 4.1 Rule Pack JSON Schema (Conceptual)

```json
{
  "pack_code": "UG_UCE_CBC_2024_DRAFT",
  "country_code": "UG",
  "edition": "secondary",
  "rule_status": "draft_unverified",
  "version": "1.0.0-draft",
  "components": [
    { "code": "CA", "label": "Continuous Assessment", "weight_percent": 20 },
    { "code": "EOC", "label": "End of Cycle / Term Exam", "weight_percent": 80 }
  ],
  "scale": [],
  "aggregation": { "method": "weighted_average", "pass_mark": 50 }
}
```

### 4.2 Draft Packs Included by Default

| Pack Code | Edition / Level | Draft Rule Summary (`status: draft_unverified`) |
| --- | --- | --- |
| `UG_PLE_DRAFT` | Primary (P.7 / Upper Primary) | 4 examinable subjects (English, Mathematics, Science, SST). 9-point scale: `D1` (90–100, 1 pt), `D2` (80–89, 2 pts), `C3`–`C6` (3–6 pts), `P7`–`P8` (7–8 pts), `F9` (9 pts). Total aggregate `4–36`; draft divisions: Div 1 (`4–12`), Div 2 (`13–23`), Div 3 (`24–29`), Div 4 (`30–34`), Ungraded (`35–36`). |
| `UG_UCE_CBC_DRAFT` | Secondary O-Level (New CBC) | Competency-based assessment combining `20%` school-based Continuous Assessment (activities of integration) + `80%` End-of-Cycle/Term exam. Achievement descriptors (`A` Exceptional, `B` Outstanding, `C` Satisfactory, `D` Basic, `E` Elementary). Editable descriptor cut-offs. |
| `UG_UCE_LEGACY_DRAFT` | Secondary O-Level (Legacy 9-Point) | Configurable best-8 subjects aggregate (`8–72`) using `D1–F9` scale, with compulsory English & Mathematics checks for Division I–IV/U. Retained for schools running legacy mock formats or historical transcript migration. |
| `UG_UACE_DRAFT` | Secondary A-Level | 3 Principal subjects + General Paper + 1 Subsidiary (Sub-Math or Sub-ICT). Principal grades `A` (6 pts), `B` (5), `C` (4), `D` (3), `E` (2), `O` (1), `F` (0); Subsidiary/GP `1` pt for pass (`D1–C6` / `O` equivalent). Max `20` points. |
| `UG_HIGHER_ED_GPA_DRAFT` | Higher Education | 5.0 GPA scale (`A` 80–100 = 5.0, `B+` 75–79 = 4.5, `B` 70–74 = 4.0, `C+` 65–69 = 3.5, `C` 60–64 = 3.0, `D+` 55–59 = 2.5, `D` 50–54 = 2.0, `F` <50 = 0.0). Configurable per university senate policy. |

---

## 5. Higher Education Academic Rules (`FR-070..074`)

1. **Course Registration Validation:** Before inserting `course_registrations`, Rust verifies:
   - All `course_prerequisites` have a `'completed'` registration meeting `min_grade_points_x100`.
   - Total registered credit units for the semester do not exceed `programmes.max_credits_per_semester` (unless an explicit Dean override is audited).
2. **GPA / CGPA Calculation:**
   $$\text{GPA} = \frac{\sum (\text{credit\_units} \times \text{grade\_points})}{\sum \text{credit\_units}}$$
   Computed in fixed-point integer arithmetic and rounded half-up to 2 decimal places (`x100` integer stored in `academic_standings`).
3. **Graduation Clearance:** Aggregates `min_credits_graduation`, core-course completion, zero unpaid `invoices` (`finance` clearance), and department/library sign-offs before issuing a locked `transcripts` record.

---

## 6. Mobile Readiness Invariants (Phase 8 & 9 Compatibility)

Even though mobile apps are not built until Phase 8, v1.0 domain models enforce four forward-compatibility rules:
1. **Desktop Write-Authority Separation:** Finance records (`invoices`, `payments`, `receipts`, `void_events`), `lock_status = 'locked'` assessment results, and `licence_cache` are **desktop-authoritative** and read-only on mobile.
2. **Draft Marks Workflow:** Mobile teachers can only create/update `assessment_results` with `lock_status IN ('draft', 'submitted')`; moderation and locking occur on desktop.
3. **Guardian Link Verification (`MOB-007` readiness):** `student_guardians` tracks `verification_status` (`unverified | school_verified | revoked`) and `consent_recorded_at` so Phase 9 Guardian mobile access never exposes unverified or revoked child links.
4. **Student Age-Appropriate Scope:** Higher Education `students` records carry `edition = 'higher_ed'` so Phase 9 student self-service scopes cleanly without exposing primary/kindergarten child accounts.
