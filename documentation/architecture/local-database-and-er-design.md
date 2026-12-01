# Local Database & Entity-Relationship Design

**Document ID:** EMP-SPEC-03  
**Phase:** 0 (Specification Pack — drafted first per Part B §19)  
**Target Engine:** SQLite 3.45+ (via Rust `rusqlite` / `sqlx` in Tauri 2; optional SQLCipher 4.x)  
**Primary Requirements:** FR-001..103, DSK-001..007, BAK-001..005, LIC-001..009, UPD-004, PRD §15–16

---

## 1. Engine Configuration & Runtime Invariants

Every connection opened by the Rust local engine (`apps/desktop/src-tauri/src/`) **must** execute the following initialization sequence before any query:

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA synchronous = FULL;
PRAGMA busy_timeout = 5000;
PRAGMA temp_store = MEMORY;
PRAGMA cache_size = -32768; -- 32 MiB page cache
```

### Startup & Safety Rules
1. **Startup Integrity Check (`DSK-006`):** On application cold start, Rust executes `PRAGMA quick_check;` on fast path and `PRAGMA integrity_check;` after ungraceful shutdown markers or prior to backups/migrations. Any failure halts normal writes and launches the Recovery Wizard (`BAK-004`).
2. **Rust-Only Ownership (`DSK-001`):** React/TypeScript frontend code **never** imports a SQLite driver or opens `school.db`. All reads and writes go through typed Rust IPC commands enforcing RBAC and validation.
3. **Opt-In Encryption at Rest (`DSK-005`):**
   - **Default:** Unencrypted standard SQLite WAL database (`school.db`) for minimal setup friction and straightforward offline recovery.
   - **Opt-In:** Institution Admin may enable SQLCipher encryption from Security Settings. Enabling triggers: (a) Argon2id key derivation from institution passphrase + generation of a 256-bit random master key wrapped by a printable/exportable **Recovery Key**, (b) atomic `sqlcipher_export()` into a new encrypted database file, (c) verification via `PRAGMA integrity_check`, and (d) secure swap. No vendor key escrow exists.
4. **WAL Checkpoint Policy:** Passive WAL checkpoints run periodically; `PRAGMA wal_checkpoint(TRUNCATE)` runs after major batch imports or pre-migration backups.
5. **Backups (`BAK-001`):** Backups always use SQLite's Online Backup API (`sqlite3_backup_init` / `sqlite3_backup_step`), never a raw OS file copy of a live `.db`/`.db-wal` pair.

---

## 2. Universal Sync-Ready Schema Conventions (PRD §16)

Every domain table (i.e., all institutional records eligible for backup inspection, audit, or Phase 5/8 Cloud synchronization) **must** follow these conventions from Day 1:

| Column | SQLite Type | Constraint / Default | Purpose |
| --- | --- | --- | --- |
| `id` | `TEXT` | `PRIMARY KEY NOT NULL` | **UUIDv7** (time-ordered, globally unique across offline installations & mobile replicas; never expose auto-increment `rowid`) |
| `institution_id` | `TEXT` | `NOT NULL` | UUIDv7 of owning institution (supports future multi-campus / cloud multi-tenancy cleanly) |
| `created_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 (`YYYY-MM-DDTHH:MM:SS.sssZ`) |
| `updated_at` | `TEXT` | `NOT NULL` | UTC ISO-8601; updated on every mutation |
| `deleted_at` | `TEXT` | `NULL` | Soft-delete tombstone timestamp (UTC ISO-8601); hard deletes prohibited on synced entities |
| `version` | `INTEGER` | `NOT NULL DEFAULT 1` | Monotonic optimistic-concurrency & sync version incremented on every update |
| `origin_installation_id` | `TEXT` | `NOT NULL` | UUIDv7 of the desktop installation (or mobile device ID in Phase 8) that originated the current state |

### Data Type Conventions
- **Money:** Stored strictly as `INTEGER` minor units (e.g., UGX whole shillings or cents for decimal currencies) paired with `currency_code TEXT NOT NULL DEFAULT 'UGX'`. Floating-point (`REAL`) is **forbidden** for financial quantities.
- **Dates & Times:** Stored in UTC ISO-8601 (`TEXT`). Calendar-only dates (e.g., `date_of_birth`, `attendance_date`) use `YYYY-MM-DD`. Display conversion uses `institutions.timezone` (default `'Africa/Kampala'`).
- **Marks / Scores / Credits:** Stored as fixed-point `INTEGER` scaled by `100` (e.g., `8550` = `85.50`) or `NUMERIC` with explicit rounding rules in the Rust grading engine.

---

## 3. Domain Entity-Relationship Diagrams

Diagrams are split across four domain views so each remains readable. All `erDiagram` blocks omit universal sync columns (`institution_id`, `created_at`, `updated_at`, `deleted_at`, `version`, `origin_installation_id`) for visual clarity; those columns exist in every table DDL in Section 4.

### 3.1 Foundation, Security & People

```mermaid
erDiagram
    INSTITUTIONS ||--o{ ACADEMIC_YEARS : has
    ACADEMIC_YEARS ||--o{ TERMS : contains
    INSTITUTIONS ||--o{ USERS : employs
    USERS ||--o{ USER_ROLES : assigned
    ROLES ||--o{ USER_ROLES : grants
    ROLES ||--o{ ROLE_PERMISSIONS : contains
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : defines
    INSTITUTIONS ||--o{ STUDENTS : enrolls
    INSTITUTIONS ||--o{ GUARDIANS : registers
    STUDENTS ||--o{ STUDENT_GUARDIANS : linked
    GUARDIANS ||--o{ STUDENT_GUARDIANS : cares_for
    INSTITUTIONS ||--o{ STAFF : employs
    USERS |o--o| STAFF : links_to
    STUDENTS ||--o{ ADMISSIONS : originates_from
    STUDENTS ||--o{ STUDENT_ENROLMENTS : placed_in
    ACADEMIC_YEARS ||--o{ STUDENT_ENROLMENTS : scopes
    STUDENTS ||--o{ STUDENT_HISTORY_EVENTS : records
```

### 3.2 Attendance, Academics & Four Edition Engines

```mermaid
erDiagram
    STUDENTS ||--o{ STUDENT_ATTENDANCE : marks
    STAFF ||--o{ STAFF_ATTENDANCE : marks
    STUDENTS ||--o{ EC_PICKUP_LOGS : picked_up
    GUARDIANS ||--o{ EC_PICKUP_LOGS : authorised_by
    STUDENTS ||--o{ EC_MILESTONE_OBSERVATIONS : observed
    EC_DEVELOPMENTAL_DOMAINS ||--o{ EC_MILESTONE_OBSERVATIONS : categorises
    STUDENTS ||--o{ EC_DAILY_CARE_LOGS : logged
    STUDENTS ||--o{ EC_HEALTH_ALLERGIES : alerts
    CLASSES ||--o{ STREAMS : subdivides
    CLASSES ||--o{ SUBJECT_ALLOCATIONS : teaches
    SUBJECTS ||--o{ SUBJECT_ALLOCATIONS : assigned
    STAFF ||--o{ SUBJECT_ALLOCATIONS : instructs
    GRADING_RULE_PACKS ||--o{ GRADING_SCALES : defines
    ASSESSMENTS ||--o{ ASSESSMENT_RESULTS : produces
    STUDENTS ||--o{ ASSESSMENT_RESULTS : earns
    TERMS ||--o{ REPORT_CARDS : issues
    STUDENTS ||--o{ REPORT_CARDS : receives
    FACULTIES ||--o{ DEPARTMENTS : owns
    DEPARTMENTS ||--o{ PROGRAMMES : offers
    PROGRAMMES ||--o{ COURSES : includes
    STUDENTS ||--o{ COURSE_REGISTRATIONS : registers
    COURSES ||--o{ COURSE_REGISTRATIONS : enrolled_in
```

### 3.3 Finance (Immutable Ledger), Communication & Documents

```mermaid
erDiagram
    FEE_STRUCTURES ||--o{ INVOICE_LINES : bills
    STUDENTS ||--o{ INVOICES : billed_to
    INVOICES ||--o{ INVOICE_LINES : itemises
    STUDENTS ||--o{ FEE_ADJUSTMENTS : receives
    INVOICES ||--o{ PAYMENTS : settled_by
    PAYMENTS ||--|| RECEIPTS : issues
    INVOICES ||--o{ VOID_EVENTS : voided_by
    PAYMENTS ||--o{ VOID_EVENTS : reversed_by
    EXPENSES }o--|| BUDGETS : charged_against
    STATEMENT_RECONCILIATIONS ||--o{ PAYMENTS : matches
    MESSAGE_TEMPLATES ||--o{ MESSAGES : formats
    STUDENTS ||--o{ DOCUMENTS : attaches
    RECEIPTS ||--o{ DOCUMENTS : archives
```

### 3.4 Audit, Change-Tracking, Licensing & Backups

```mermaid
erDiagram
    INSTITUTIONS ||--|| LICENCE_CACHE : holds
    INSTITUTIONS ||--o{ AUDIT_EVENTS : logs
    INSTITUTIONS ||--o{ CHANGE_LOG : journals
    INSTITUTIONS ||--o{ BACKUP_RECORDS : snapshots
    INSTITUTIONS ||--|| SYNC_STATE : tracks
    USERS ||--o{ AUDIT_EVENTS : actor
```

---

## 4. Complete Table Definitions

> Note: Unless marked `(local-only)`, every table includes the 7 universal sync-ready columns (`id`, `institution_id`, `created_at`, `updated_at`, `deleted_at`, `version`, `origin_installation_id`).

### 4.1 Foundation & Security

1. **`institutions`**
   - `id`, `name TEXT NOT NULL`, `registration_number TEXT`, `country_code TEXT NOT NULL DEFAULT 'UG'`, `edition_scope TEXT NOT NULL` (`early_childhood | primary | secondary | higher_ed | institution_suite`), `currency_code TEXT NOT NULL DEFAULT 'UGX'`, `timezone TEXT NOT NULL DEFAULT 'Africa/Kampala'`, `locale TEXT NOT NULL DEFAULT 'en-UG'`, `phone TEXT`, `email TEXT`, `physical_address TEXT`, `logo_document_id TEXT`, `setup_completed_at TEXT`, + sync columns.
2. **`academic_years`**
   - `id`, `name TEXT NOT NULL` (e.g. `'2026'`), `start_date TEXT NOT NULL`, `end_date TEXT NOT NULL`, `is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0,1))`, + sync columns.
   - Index: `UNIQUE(institution_id, name) WHERE deleted_at IS NULL`.
3. **`terms`**
   - `id`, `academic_year_id TEXT NOT NULL REFERENCES academic_years(id)`, `name TEXT NOT NULL` (e.g. `'Term 1'`, `'Semester 1'`), `sequence_no INTEGER NOT NULL`, `start_date TEXT NOT NULL`, `end_date TEXT NOT NULL`, `is_active INTEGER NOT NULL DEFAULT 0`, + sync columns.
4. **`users`**
   - `id`, `username TEXT NOT NULL`, `full_name TEXT NOT NULL`, `email TEXT`, `phone TEXT`, `password_hash TEXT NOT NULL` (Argon2id PHC string), `is_active INTEGER NOT NULL DEFAULT 1`, `failed_login_attempts INTEGER NOT NULL DEFAULT 0`, `locked_until TEXT`, `last_login_at TEXT`, `must_change_password INTEGER NOT NULL DEFAULT 0`, `staff_id TEXT REFERENCES staff(id)`, + sync columns.
   - Index: `UNIQUE(institution_id, username) WHERE deleted_at IS NULL`.
5. **`roles`**, **`permissions`**, **`role_permissions`**, **`user_roles`**
   - `roles`: `id`, `code TEXT NOT NULL`, `name TEXT NOT NULL`, `is_system_role INTEGER NOT NULL DEFAULT 0`, `description TEXT`, + sync columns.
   - `permissions`: `id`, `code TEXT NOT NULL UNIQUE` (e.g. `finance.payment.create`, `academics.marks.lock`, `system.export.full`), `module TEXT NOT NULL`, `description TEXT`.
   - `role_permissions`: `id`, `role_id TEXT NOT NULL REFERENCES roles(id)`, `permission_id TEXT NOT NULL REFERENCES permissions(id)`, + sync columns.
   - `user_roles`: `id`, `user_id TEXT NOT NULL REFERENCES users(id)`, `role_id TEXT NOT NULL REFERENCES roles(id)`, + sync columns.
6. **`settings`**
   - `id`, `scope TEXT NOT NULL` (`institution | edition | user | system`), `scope_id TEXT`, `key TEXT NOT NULL`, `value_json TEXT NOT NULL`, + sync columns.
7. **`licence_cache`** *(local-only, signed)*
   - `id TEXT PRIMARY KEY`, `institution_id TEXT NOT NULL`, `installation_id TEXT NOT NULL`, `licence_id TEXT NOT NULL`, `certificate_json TEXT NOT NULL`, `signature_b64 TEXT NOT NULL`, `device_fingerprint_hash TEXT NOT NULL`, `activated_at TEXT NOT NULL`, `last_verified_at TEXT NOT NULL`, `cloud_entitlement_json TEXT`, `ai_entitlement_json TEXT`, `entitlement_cached_at TEXT`.
8. **`audit_events`** *(append-only; SQLite `BEFORE UPDATE` / `BEFORE DELETE` triggers raise `ABORT`)*
   - `id TEXT PRIMARY KEY`, `institution_id TEXT NOT NULL`, `actor_user_id TEXT`, `actor_username TEXT NOT NULL`, `event_type TEXT NOT NULL` (`create|update|delete|login|login_failed|export|restore|licence|marks_lock|void`), `entity_type TEXT NOT NULL`, `entity_id TEXT`, `summary_json TEXT NOT NULL` (before/after diff summary; never raw passwords), `origin_installation_id TEXT NOT NULL`, `occurred_at TEXT NOT NULL`.
   - Index: `(institution_id, occurred_at DESC)`, `(entity_type, entity_id)`.
9. **`change_log`** *(append-only sync journal; immutable triggers)*
   - `seq INTEGER PRIMARY KEY AUTOINCREMENT` *(strictly local monotonic ordering; never synced externally)*, `id TEXT NOT NULL UNIQUE` (UUIDv7), `institution_id TEXT NOT NULL`, `entity_table TEXT NOT NULL`, `entity_id TEXT NOT NULL`, `operation TEXT NOT NULL CHECK (operation IN ('INSERT','UPDATE','DELETE'))`, `entity_version INTEGER NOT NULL`, `payload_json TEXT NOT NULL`, `payload_sha256 TEXT NOT NULL`, `origin_installation_id TEXT NOT NULL`, `changed_by_user_id TEXT`, `occurred_at TEXT NOT NULL`, `sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending','acked','conflict'))`, `synced_at TEXT`.
   - Index: `(sync_status, seq)`, `(entity_table, entity_id)`.
10. **`backup_records`** *(local-only)*
    - `id TEXT PRIMARY KEY`, `institution_id TEXT NOT NULL`, `tier TEXT NOT NULL CHECK (tier IN ('daily','weekly','monthly','manual','pre_migration','external'))`, `file_path TEXT NOT NULL`, `size_bytes INTEGER NOT NULL`, `sha256 TEXT NOT NULL`, `integrity_status TEXT NOT NULL CHECK (integrity_status IN ('verified','failed'))`, `restore_tested_at TEXT`, `is_encrypted INTEGER NOT NULL DEFAULT 0`, `created_at TEXT NOT NULL`.
11. **`sync_state`** *(local-only)*
    - `id TEXT PRIMARY KEY`, `institution_id TEXT NOT NULL`, `installation_id TEXT NOT NULL`, `last_pushed_seq INTEGER NOT NULL DEFAULT 0`, `last_pull_cursor TEXT`, `last_successful_sync_at TEXT`, `sync_enabled INTEGER NOT NULL DEFAULT 0`.

### 4.2 People & Admissions

12. **`admissions`**
    - `id`, `application_no TEXT NOT NULL`, `first_name TEXT NOT NULL`, `last_name TEXT NOT NULL`, `other_names TEXT`, `date_of_birth TEXT`, `gender TEXT`, `target_edition TEXT NOT NULL`, `target_class_or_programme_id TEXT`, `status TEXT NOT NULL CHECK (status IN ('enquiry','applied','admitted','enrolled','rejected','withdrawn'))`, `guardian_summary_json TEXT`, `notes TEXT`, `admitted_student_id TEXT REFERENCES students(id)`, + sync columns.
13. **`students`**
    - `id`, `admission_no TEXT NOT NULL`, `first_name TEXT NOT NULL`, `last_name TEXT NOT NULL`, `other_names TEXT`, `date_of_birth TEXT`, `gender TEXT CHECK (gender IN ('M','F','Other'))`, `nationality TEXT DEFAULT 'UG'`, `national_id_or_lin TEXT`, `edition TEXT NOT NULL CHECK (edition IN ('early_childhood','primary','secondary','higher_ed'))`, `status TEXT NOT NULL CHECK (status IN ('active','transferred','graduated','suspended','withdrawn'))`, `photo_document_id TEXT`, `medical_notes TEXT`, `special_needs_notes TEXT`, `admission_date TEXT NOT NULL`, + sync columns.
    - Indexes: `UNIQUE(institution_id, admission_no) WHERE deleted_at IS NULL`, `(institution_id, status, edition)`, `(institution_id, last_name, first_name)`.
14. **`guardians`**
    - `id`, `full_name TEXT NOT NULL`, `phone_primary TEXT NOT NULL`, `phone_secondary TEXT`, `email TEXT`, `national_id TEXT`, `occupation TEXT`, `address TEXT`, `preferred_language TEXT DEFAULT 'en'`, + sync columns.
    - Index: `(institution_id, phone_primary)`.
15. **`student_guardians`** *(many-to-many; Phase 9 guardian-app ready)*
    - `id`, `student_id TEXT NOT NULL REFERENCES students(id)`, `guardian_id TEXT NOT NULL REFERENCES guardians(id)`, `relationship TEXT NOT NULL`, `is_primary_contact INTEGER NOT NULL DEFAULT 0`, `is_pickup_authorised INTEGER NOT NULL DEFAULT 0`, `is_financially_responsible INTEGER NOT NULL DEFAULT 0`, `verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified','school_verified','revoked'))`, `consent_recorded_at TEXT`, + sync columns.
    - Index: `UNIQUE(student_id, guardian_id) WHERE deleted_at IS NULL`.
16. **`staff`**
    - `id`, `staff_no TEXT NOT NULL`, `full_name TEXT NOT NULL`, `gender TEXT`, `phone TEXT`, `email TEXT`, `role_category TEXT NOT NULL` (`teacher|lecturer|caregiver|bursar|registrar|admin|support`), `qualifications TEXT`, `contract_type TEXT`, `hire_date TEXT`, `status TEXT NOT NULL DEFAULT 'active'`, `photo_document_id TEXT`, + sync columns.
17. **`student_enrolments`**
    - `id`, `student_id TEXT NOT NULL REFERENCES students(id)`, `academic_year_id TEXT NOT NULL REFERENCES academic_years(id)`, `term_id TEXT REFERENCES terms(id)`, `edition TEXT NOT NULL`, `class_id TEXT REFERENCES classes(id)`, `stream_id TEXT REFERENCES streams(id)`, `programme_id TEXT REFERENCES programmes(id)`, `year_of_study INTEGER`, `enrolment_status TEXT NOT NULL DEFAULT 'active'`, + sync columns.
    - Index: `(institution_id, academic_year_id, class_id, stream_id)`, `(student_id, academic_year_id)`.
18. **`student_history_events`**
    - `id`, `student_id TEXT NOT NULL REFERENCES students(id)`, `event_type TEXT NOT NULL CHECK (event_type IN ('promoted','repeated','transferred_in','transferred_out','graduated','suspended','reinstated','withdrawn'))`, `from_state_json TEXT`, `to_state_json TEXT`, `reason TEXT`, `effective_date TEXT NOT NULL`, `recorded_by_user_id TEXT NOT NULL`, + sync columns.

### 4.3 Attendance & Early Childhood Engine

19. **`student_attendance`**
    - `id`, `student_id TEXT NOT NULL REFERENCES students(id)`, `academic_year_id TEXT NOT NULL REFERENCES academic_years(id)`, `term_id TEXT REFERENCES terms(id)`, `class_id TEXT REFERENCES classes(id)`, `course_id TEXT REFERENCES courses(id)`, `attendance_date TEXT NOT NULL`, `session_code TEXT NOT NULL DEFAULT 'daily'` (`daily | morning | afternoon | period:<id>`), `status TEXT NOT NULL CHECK (status IN ('present','absent','late','excused'))`, `absence_reason TEXT`, `recorded_by_user_id TEXT NOT NULL`, + sync columns.
    - Index: `UNIQUE(student_id, attendance_date, session_code) WHERE deleted_at IS NULL`, `(institution_id, attendance_date, class_id)`.
20. **`staff_attendance`**
    - `id`, `staff_id TEXT NOT NULL REFERENCES staff(id)`, `attendance_date TEXT NOT NULL`, `status TEXT NOT NULL CHECK (status IN ('present','absent','late','leave'))`, `check_in_at TEXT`, `check_out_at TEXT`, `notes TEXT`, + sync columns.
21. **`ec_pickup_logs`** *(Early Childhood FR-022)*
    - `id`, `student_id TEXT NOT NULL REFERENCES students(id)`, `log_date TEXT NOT NULL`, `checked_in_at TEXT`, `checked_in_by_name TEXT`, `checked_out_at TEXT`, `guardian_id TEXT REFERENCES guardians(id)`, `pickup_person_name TEXT`, `pickup_person_id_ref TEXT`, `verification_method TEXT` (`authorised_list | guardian_id | temp_code`), `verified_by_staff_id TEXT REFERENCES staff(id)`, `notes TEXT`, + sync columns.
22. **`ec_developmental_domains`** & **`ec_milestone_observations`** *(FR-040)*
    - `ec_developmental_domains`: `id`, `code TEXT NOT NULL`, `name TEXT NOT NULL`, `age_band TEXT`, `description TEXT`, + sync columns.
    - `ec_milestone_observations`: `id`, `student_id TEXT NOT NULL REFERENCES students(id)`, `term_id TEXT NOT NULL REFERENCES terms(id)`, `domain_id TEXT NOT NULL REFERENCES ec_developmental_domains(id)`, `milestone_text TEXT NOT NULL`, `rating TEXT NOT NULL CHECK (rating IN ('emerging','developing','achieved','exceeding'))`, `caregiver_note TEXT`, `observed_at TEXT NOT NULL`, `observed_by_staff_id TEXT REFERENCES staff(id)`, + sync columns.
23. **`ec_daily_care_logs`** *(FR-041)*
    - `id`, `student_id TEXT NOT NULL REFERENCES students(id)`, `log_date TEXT NOT NULL`, `meals_json TEXT`, `nap_minutes INTEGER`, `toileting_note TEXT`, `mood TEXT`, `incident_note TEXT`, `recorded_by_staff_id TEXT REFERENCES staff(id)`, + sync columns.
24. **`ec_health_allergies`** *(FR-041)*
    - `id`, `student_id TEXT NOT NULL REFERENCES students(id)`, `category TEXT NOT NULL CHECK (category IN ('allergy','medication','condition','dietary'))`, `title TEXT NOT NULL`, `severity TEXT CHECK (severity IN ('low','moderate','severe'))`, `action_plan TEXT`, `is_active INTEGER NOT NULL DEFAULT 1`, + sync columns.
25. **`ec_activity_plans`** *(FR-043)*
    - `id`, `term_id TEXT NOT NULL REFERENCES terms(id)`, `class_id TEXT REFERENCES classes(id)`, `activity_date TEXT NOT NULL`, `title TEXT NOT NULL`, `domain_id TEXT REFERENCES ec_developmental_domains(id)`, `materials_note TEXT`, `created_by_staff_id TEXT REFERENCES staff(id)`, + sync columns.

### 4.4 Academics, Assessment & Edition Engines

26. **`classes`** & **`streams`**
    - `classes`: `id`, `edition TEXT NOT NULL`, `code TEXT NOT NULL`, `name TEXT NOT NULL` (e.g. `'Baby Class'`, `'P.1'`, `'S.1'`, `'S.5'`), `level_order INTEGER NOT NULL`, + sync columns.
    - `streams`: `id`, `class_id TEXT NOT NULL REFERENCES classes(id)`, `name TEXT NOT NULL` (e.g. `'East'`, `'Science'`), `class_teacher_staff_id TEXT REFERENCES staff(id)`, + sync columns.
27. **`subjects`** & **`subject_allocations`**
    - `subjects`: `id`, `edition TEXT NOT NULL`, `code TEXT NOT NULL`, `name TEXT NOT NULL`, `is_compulsory INTEGER NOT NULL DEFAULT 1`, `subject_group TEXT` (`core | elective | subsidiary | general_paper`), + sync columns.
    - `subject_allocations`: `id`, `academic_year_id TEXT NOT NULL REFERENCES academic_years(id)`, `class_id TEXT NOT NULL REFERENCES classes(id)`, `stream_id TEXT REFERENCES streams(id)`, `subject_id TEXT NOT NULL REFERENCES subjects(id)`, `staff_id TEXT NOT NULL REFERENCES staff(id)`, + sync columns.
28. **`grading_rule_packs`** & **`grading_scales`**
    - `grading_rule_packs`: `id`, `code TEXT NOT NULL`, `name TEXT NOT NULL`, `country_code TEXT NOT NULL DEFAULT 'UG'`, `edition TEXT NOT NULL`, `rule_status TEXT NOT NULL DEFAULT 'draft_unverified' CHECK (rule_status IN ('draft_unverified','institution_verified','custom'))`, `rules_json TEXT NOT NULL` (weights, aggregate rules, division/GPA formula), `is_active INTEGER NOT NULL DEFAULT 1`, + sync columns.
    - `grading_scales`: `id`, `rule_pack_id TEXT NOT NULL REFERENCES grading_rule_packs(id)`, `grade_label TEXT NOT NULL` (e.g. `'D1'`, `'A'`, `'C3'`), `min_score_x100 INTEGER NOT NULL`, `max_score_x100 INTEGER NOT NULL`, `points_x100 INTEGER`, `descriptor TEXT`, + sync columns.
29. **`assessments`** & **`assessment_results`** *(FR-031, FR-032)*
    - `assessments`: `id`, `academic_year_id TEXT NOT NULL REFERENCES academic_years(id)`, `term_id TEXT NOT NULL REFERENCES terms(id)`, `edition TEXT NOT NULL`, `class_id TEXT REFERENCES classes(id)`, `subject_id TEXT REFERENCES subjects(id)`, `course_id TEXT REFERENCES courses(id)`, `name TEXT NOT NULL`, `assessment_type TEXT NOT NULL CHECK (assessment_type IN ('continuous','midterm','end_of_term','practical','project','exam'))`, `max_score_x100 INTEGER NOT NULL`, `weight_percent_x100 INTEGER NOT NULL`, `rule_pack_id TEXT REFERENCES grading_rule_packs(id)`, + sync columns.
    - `assessment_results`: `id`, `assessment_id TEXT NOT NULL REFERENCES assessments(id)`, `student_id TEXT NOT NULL REFERENCES students(id)`, `raw_score_x100 INTEGER`, `is_absent INTEGER NOT NULL DEFAULT 0`, `teacher_remark TEXT`, `lock_status TEXT NOT NULL DEFAULT 'draft' CHECK (lock_status IN ('draft','submitted','moderated','locked'))`, `entered_by_user_id TEXT NOT NULL`, `locked_by_user_id TEXT`, `locked_at TEXT`, `amendment_reason TEXT`, + sync columns.
    - Index: `UNIQUE(assessment_id, student_id) WHERE deleted_at IS NULL`, `(student_id, assessment_id)`.
30. **`report_cards`** *(FR-033, FR-051)*
    - `id`, `student_id TEXT NOT NULL REFERENCES students(id)`, `academic_year_id TEXT NOT NULL REFERENCES academic_years(id)`, `term_id TEXT NOT NULL REFERENCES terms(id)`, `edition TEXT NOT NULL`, `rule_pack_id TEXT REFERENCES grading_rule_packs(id)`, `summary_json TEXT NOT NULL` (frozen subject marks, aggregates, division, class teacher & headteacher comments), `status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published'))`, `pdf_document_id TEXT REFERENCES documents(id)`, `published_at TEXT`, + sync columns.
31. **`lesson_plans`** & **`timetables`**
    - `lesson_plans`: `id`, `staff_id TEXT NOT NULL REFERENCES staff(id)`, `term_id TEXT NOT NULL REFERENCES terms(id)`, `class_id TEXT REFERENCES classes(id)`, `subject_id TEXT REFERENCES subjects(id)`, `course_id TEXT REFERENCES courses(id)`, `title TEXT NOT NULL`, `plan_date TEXT`, `content_markdown TEXT NOT NULL`, `attachment_document_id TEXT REFERENCES documents(id)`, + sync columns.
    - `timetables`: `id`, `term_id TEXT NOT NULL REFERENCES terms(id)`, `class_id TEXT REFERENCES classes(id)`, `stream_id TEXT REFERENCES streams(id)`, `course_id TEXT REFERENCES courses(id)`, `day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7)`, `start_time TEXT NOT NULL`, `end_time TEXT NOT NULL`, `subject_id TEXT REFERENCES subjects(id)`, `staff_id TEXT REFERENCES staff(id)`, `room_name TEXT`, + sync columns.
32. **Secondary-Specific (`FR-060..063`):**
    - `secondary_subject_combinations`: `id`, `code TEXT NOT NULL` (e.g. `'PCM/ICT'`, `'HEG/SubMath'`), `name TEXT NOT NULL`, `level TEXT NOT NULL CHECK (level IN ('o_level','a_level'))`, `subject_ids_json TEXT NOT NULL`, + sync columns.
    - `student_subject_allocations`: `id`, `student_id TEXT NOT NULL REFERENCES students(id)`, `academic_year_id TEXT NOT NULL REFERENCES academic_years(id)`, `combination_id TEXT REFERENCES secondary_subject_combinations(id)`, `subject_id TEXT NOT NULL REFERENCES subjects(id)`, `is_elective INTEGER NOT NULL DEFAULT 0`, + sync columns.
    - `national_exam_registrations` & `national_exam_results`: `id`, `student_id TEXT NOT NULL REFERENCES students(id)`, `academic_year_id TEXT NOT NULL REFERENCES academic_years(id)`, `exam_body TEXT NOT NULL DEFAULT 'UNEB'`, `exam_level TEXT NOT NULL CHECK (exam_level IN ('PLE','UCE','UACE'))`, `index_number TEXT`, `subjects_json TEXT NOT NULL`, `results_json TEXT`, `aggregate_or_points TEXT`, `division_or_grade TEXT`, + sync columns.
33. **Higher Education-Specific (`FR-070..074`):**
    - `faculties`: `id`, `code TEXT NOT NULL`, `name TEXT NOT NULL`, `dean_staff_id TEXT REFERENCES staff(id)`, + sync columns.
    - `departments`: `id`, `faculty_id TEXT NOT NULL REFERENCES faculties(id)`, `code TEXT NOT NULL`, `name TEXT NOT NULL`, `hod_staff_id TEXT REFERENCES staff(id)`, + sync columns.
    - `programmes`: `id`, `department_id TEXT NOT NULL REFERENCES departments(id)`, `code TEXT NOT NULL`, `name TEXT NOT NULL`, `award_level TEXT NOT NULL` (`certificate|diploma|bachelors|masters|phd`), `duration_semesters INTEGER NOT NULL`, `min_credits_graduation INTEGER NOT NULL`, `max_credits_per_semester INTEGER NOT NULL`, + sync columns.
    - `courses`: `id`, `department_id TEXT NOT NULL REFERENCES departments(id)`, `code TEXT NOT NULL`, `title TEXT NOT NULL`, `credit_units_x100 INTEGER NOT NULL`, `is_core INTEGER NOT NULL DEFAULT 1`, + sync columns.
    - `course_prerequisites`: `id`, `course_id TEXT NOT NULL REFERENCES courses(id)`, `prerequisite_course_id TEXT NOT NULL REFERENCES courses(id)`, `min_grade_points_x100 INTEGER`, + sync columns.
    - `course_registrations`: `id`, `student_id TEXT NOT NULL REFERENCES students(id)`, `academic_year_id TEXT NOT NULL REFERENCES academic_years(id)`, `term_id TEXT NOT NULL REFERENCES terms(id)`, `course_id TEXT NOT NULL REFERENCES courses(id)`, `registration_status TEXT NOT NULL DEFAULT 'registered' CHECK (registration_status IN ('registered','dropped','completed','failed','retake'))`, `final_grade TEXT`, `grade_points_x100 INTEGER`, + sync columns.
    - `academic_standings`, `graduation_clearances`, `transcripts`: store per-semester GPA, cumulative CGPA (`x100`), standing (`normal|probation|discontinued|deans_list`), departmental/bursar/library clearance flags, and frozen transcript snapshots + PDF `document_id`.

### 4.5 Finance (Immutable Ledger)

> **Invariant (`FR-085`):** Invoices, payments, and receipts are **never silently edited or deleted**. Corrections create an explicit `void_events` row and (if needed) a replacement record.

34. **`fee_structures`**: `id`, `academic_year_id TEXT NOT NULL REFERENCES academic_years(id)`, `term_id TEXT REFERENCES terms(id)`, `edition TEXT NOT NULL`, `class_id TEXT REFERENCES classes(id)`, `programme_id TEXT REFERENCES programmes(id)`, `item_name TEXT NOT NULL`, `amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0)`, `currency_code TEXT NOT NULL DEFAULT 'UGX'`, `is_mandatory INTEGER NOT NULL DEFAULT 1`, + sync columns.
35. **`fee_adjustments`**: `id`, `student_id TEXT NOT NULL REFERENCES students(id)`, `academic_year_id TEXT NOT NULL REFERENCES academic_years(id)`, `term_id TEXT REFERENCES terms(id)`, `adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('discount','bursary','scholarship','penalty'))`, `amount_minor INTEGER NOT NULL`, `currency_code TEXT NOT NULL DEFAULT 'UGX'`, `reason TEXT NOT NULL`, `approved_by_user_id TEXT NOT NULL`, + sync columns.
36. **`invoices`** & **`invoice_lines`**:
    - `invoices`: `id`, `invoice_no TEXT NOT NULL`, `student_id TEXT NOT NULL REFERENCES students(id)`, `guardian_id TEXT REFERENCES guardians(id)`, `academic_year_id TEXT NOT NULL REFERENCES academic_years(id)`, `term_id TEXT REFERENCES terms(id)`, `issue_date TEXT NOT NULL`, `due_date TEXT`, `total_minor INTEGER NOT NULL`, `paid_minor INTEGER NOT NULL DEFAULT 0`, `currency_code TEXT NOT NULL DEFAULT 'UGX'`, `status TEXT NOT NULL CHECK (status IN ('issued','partially_paid','paid','voided'))`, + sync columns.
    - `invoice_lines`: `id`, `invoice_id TEXT NOT NULL REFERENCES invoices(id)`, `fee_structure_id TEXT REFERENCES fee_structures(id)`, `description TEXT NOT NULL`, `quantity INTEGER NOT NULL DEFAULT 1`, `unit_amount_minor INTEGER NOT NULL`, `line_total_minor INTEGER NOT NULL`, + sync columns.
37. **`payments`** & **`receipts`**:
    - `payments`: `id`, `invoice_id TEXT NOT NULL REFERENCES invoices(id)`, `student_id TEXT NOT NULL REFERENCES students(id)`, `amount_minor INTEGER NOT NULL CHECK (amount_minor > 0)`, `currency_code TEXT NOT NULL DEFAULT 'UGX'`, `payment_method TEXT NOT NULL CHECK (payment_method IN ('cash','bank_transfer','mobile_money','cheque','other'))`, `external_reference TEXT` (e.g. MTN/Airtel MoMo TxID), `paid_at TEXT NOT NULL`, `recorded_by_user_id TEXT NOT NULL`, `status TEXT NOT NULL DEFAULT 'posted' CHECK (status IN ('posted','voided'))`, `reconciliation_id TEXT REFERENCES statement_reconciliations(id)`, + sync columns.
    - `receipts`: `id`, `receipt_no TEXT NOT NULL`, `payment_id TEXT NOT NULL UNIQUE REFERENCES payments(id)`, `issued_at TEXT NOT NULL`, `issued_by_user_id TEXT NOT NULL`, `pdf_document_id TEXT REFERENCES documents(id)`, `status TEXT NOT NULL DEFAULT 'valid' CHECK (status IN ('valid','voided'))`, + sync columns.
38. **`void_events`**: `id`, `target_type TEXT NOT NULL CHECK (target_type IN ('invoice','payment','receipt','expense'))`, `target_id TEXT NOT NULL`, `reason TEXT NOT NULL`, `voided_by_user_id TEXT NOT NULL`, `approved_by_user_id TEXT`, `voided_at TEXT NOT NULL`, + sync columns.
39. **`expenses`**, **`budgets`**, **`statement_reconciliations`**:
    - `budgets`: `id`, `academic_year_id TEXT NOT NULL REFERENCES academic_years(id)`, `category TEXT NOT NULL`, `allocated_minor INTEGER NOT NULL`, `currency_code TEXT NOT NULL DEFAULT 'UGX'`, + sync columns.
    - `expenses`: `id`, `budget_id TEXT REFERENCES budgets(id)`, `category TEXT NOT NULL`, `payee TEXT NOT NULL`, `description TEXT NOT NULL`, `amount_minor INTEGER NOT NULL CHECK (amount_minor > 0)`, `currency_code TEXT NOT NULL DEFAULT 'UGX'`, `payment_method TEXT NOT NULL`, `expense_date TEXT NOT NULL`, `is_petty_cash INTEGER NOT NULL DEFAULT 0`, `status TEXT NOT NULL DEFAULT 'posted' CHECK (status IN ('posted','voided'))`, `recorded_by_user_id TEXT NOT NULL`, + sync columns.
    - `statement_reconciliations`: `id`, `source_type TEXT NOT NULL CHECK (source_type IN ('mobile_money','bank'))`, `provider_name TEXT NOT NULL`, `statement_period TEXT NOT NULL`, `external_tx_id TEXT NOT NULL`, `tx_amount_minor INTEGER NOT NULL`, `currency_code TEXT NOT NULL DEFAULT 'UGX'`, `tx_date TEXT NOT NULL`, `match_status TEXT NOT NULL CHECK (match_status IN ('unmatched','matched','disputed'))`, `matched_payment_id TEXT REFERENCES payments(id)`, + sync columns.

### 4.6 Communication & Documents

40. **`message_templates`** & **`messages`** *(FR-090..091)*
    - `message_templates`: `id`, `code TEXT NOT NULL`, `title TEXT NOT NULL`, `channel TEXT NOT NULL CHECK (channel IN ('print','sms','whatsapp','email'))`, `body_template TEXT NOT NULL`, + sync columns.
    - `messages`: `id`, `template_id TEXT REFERENCES message_templates(id)`, `recipient_type TEXT NOT NULL CHECK (recipient_type IN ('guardian','staff','student','broadcast'))`, `recipient_id TEXT`, `channel TEXT NOT NULL`, `subject TEXT`, `body TEXT NOT NULL`, `dispatch_status TEXT NOT NULL DEFAULT 'draft' CHECK (dispatch_status IN ('draft','exported','queued','sent','failed'))`, `sent_at TEXT`, + sync columns.
41. **`documents`** *(FR-100)*
    - `id`, `category TEXT NOT NULL CHECK (category IN ('student_photo','certificate','receipt','attachment','report_card','transcript','logo'))`, `owner_entity_type TEXT NOT NULL`, `owner_entity_id TEXT NOT NULL`, `file_name TEXT NOT NULL`, `relative_path TEXT NOT NULL` (relative to `SchoolData/documents/`), `mime_type TEXT NOT NULL`, `size_bytes INTEGER NOT NULL`, `sha256 TEXT NOT NULL`, `cloud_object_key TEXT`, `uploaded_to_cloud_at TEXT`, + sync columns.

---

## 5. Indexing & Performance Strategy (NFR: `<300 ms` at `10,000+` Students)

1. **Covering & Partial Indexes:** All unique natural keys (`admission_no`, `invoice_no`, `receipt_no`, `username`) use partial unique indexes (`WHERE deleted_at IS NULL`) so soft-deleted rows never block re-use while preserving tombstones.
2. **Global Search (`FR-008`):** Virtual FTS5 table `global_search_fts` indexing `(entity_type, entity_id, display_title, secondary_text)` maintained via Rust transactional hooks or SQLite triggers for `students`, `guardians`, `staff`, and `receipts`. Prefix queries (`unicode61`) execute in `<15 ms` at `50,000` rows.
3. **10-Year Archive Scaling:** Queries on `student_attendance`, `assessment_results`, `invoices`, and `payments` always filter by `(institution_id, academic_year_id)` or `(institution_id, attendance_date)` via composite indexes, keeping working-set B-tree scans constant across 10+ years of historical data.
4. **Pagination:** Keyset pagination (`WHERE (sort_key, id) > (?, ?)`) on large grids (`10,000+` students) instead of `OFFSET`.

---

## 6. Migration & Rollback Policy (`UPD-004`)

1. **Forward-Only Versioned Migrations:** SQL files live in `apps/desktop/src-tauri/migrations/` named `V{NNNN}__{slug}.sql` (e.g., `V0001__initial_schema.sql`), compiled into the Rust binary via `include_str!`.
2. **Pre-Migration Mandatory Verified Backup:** Whenever `pending_migrations > 0` at startup or after an update:
   - Execute `PRAGMA wal_checkpoint(TRUNCATE)`.
   - Take a `pre_migration` backup via SQLite Online Backup API into `SchoolData/backups/pre_migration/`.
   - Run `PRAGMA integrity_check` on the backup file and record SHA-256 in `backup_records`. If backup verification fails, **abort migration** and keep the existing binary/DB safe.
3. **Transactional Execution:** Each migration runs inside `BEGIN IMMEDIATE ... COMMIT` (tracking applied checksums in `_schema_migrations`).
4. **Automatic Rollback on Failure:** If any migration fails, Rust rolls back the active transaction, restores the verified `pre_migration` snapshot automatically if any partial state occurred, logs an `audit_events` entry, and surfaces an actionable error screen rather than leaving a corrupted database.
