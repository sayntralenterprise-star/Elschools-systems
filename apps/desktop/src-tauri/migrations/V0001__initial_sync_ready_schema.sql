-- Education Management Platform (EMP)
-- Migration V0001: Initial Sync-Ready Schema (Foundation + Core Domain Skeleton)
-- Every synced entity includes: id (UUIDv7), institution_id, created_at, updated_at, deleted_at, version, origin_installation_id.

CREATE TABLE IF NOT EXISTS _schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    checksum_sha256 TEXT NOT NULL,
    applied_at TEXT NOT NULL
);

-- ============================================================================
-- 1. FOUNDATION & SECURITY
-- ============================================================================

CREATE TABLE IF NOT EXISTS institutions (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL,
    name TEXT NOT NULL,
    registration_number TEXT,
    country_code TEXT NOT NULL DEFAULT 'UG',
    edition_scope TEXT NOT NULL CHECK (edition_scope IN ('early_childhood', 'primary', 'secondary', 'higher_ed', 'institution_suite')),
    currency_code TEXT NOT NULL DEFAULT 'UGX',
    timezone TEXT NOT NULL DEFAULT 'Africa/Kampala',
    locale TEXT NOT NULL DEFAULT 'en-UG',
    phone TEXT,
    email TEXT,
    physical_address TEXT,
    logo_document_id TEXT,
    setup_completed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS academic_years (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    name TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_academic_years_name_unique
    ON academic_years(institution_id, name) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS terms (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    name TEXT NOT NULL,
    sequence_no INTEGER NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_terms_year ON terms(academic_year_id, sequence_no);

CREATE TABLE IF NOT EXISTS staff (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    staff_no TEXT NOT NULL,
    full_name TEXT NOT NULL,
    gender TEXT CHECK (gender IN ('M', 'F', 'Other') OR gender IS NULL),
    phone TEXT,
    email TEXT,
    role_category TEXT NOT NULL,
    qualifications TEXT,
    contract_type TEXT,
    hire_date TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    photo_document_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_no_unique
    ON staff(institution_id, staff_no) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    username TEXT NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    password_hash TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    failed_login_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    last_login_at TEXT,
    must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0, 1)),
    staff_id TEXT REFERENCES staff(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_unique
    ON users(institution_id, username) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS roles (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    is_system_role INTEGER NOT NULL DEFAULT 0 CHECK (is_system_role IN (0, 1)),
    description TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_roles_code_unique
    ON roles(institution_id, code) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS permissions (
    id TEXT PRIMARY KEY NOT NULL,
    code TEXT NOT NULL UNIQUE,
    module TEXT NOT NULL,
    description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS role_permissions (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    role_id TEXT NOT NULL REFERENCES roles(id),
    permission_id TEXT NOT NULL REFERENCES permissions(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_role_permissions_unique
    ON role_permissions(role_id, permission_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS user_roles (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    user_id TEXT NOT NULL REFERENCES users(id),
    role_id TEXT NOT NULL REFERENCES roles(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_roles_unique
    ON user_roles(user_id, role_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS settings (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL,
    scope TEXT NOT NULL CHECK (scope IN ('institution', 'edition', 'user', 'system')),
    scope_id TEXT,
    key TEXT NOT NULL,
    value_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_settings_scope_key
    ON settings(institution_id, scope, COALESCE(scope_id, ''), key) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS licence_cache (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL,
    installation_id TEXT NOT NULL,
    licence_id TEXT NOT NULL,
    certificate_json TEXT NOT NULL,
    signature_b64 TEXT NOT NULL,
    device_fingerprint_hash TEXT NOT NULL,
    activated_at TEXT NOT NULL,
    last_verified_at TEXT NOT NULL,
    cloud_entitlement_json TEXT,
    ai_entitlement_json TEXT,
    entitlement_cached_at TEXT
);

CREATE TABLE IF NOT EXISTS audit_events (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL,
    actor_user_id TEXT,
    actor_username TEXT NOT NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('create', 'update', 'delete', 'login', 'login_failed', 'export', 'restore', 'licence', 'marks_lock', 'void', 'migration')),
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    summary_json TEXT NOT NULL,
    origin_installation_id TEXT NOT NULL,
    occurred_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_events_occurred
    ON audit_events(institution_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_events_entity
    ON audit_events(entity_type, entity_id);

CREATE TRIGGER IF NOT EXISTS trg_audit_events_no_update
BEFORE UPDATE ON audit_events
BEGIN
    SELECT RAISE(ABORT, 'audit_events is immutable and append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_events_no_delete
BEFORE DELETE ON audit_events
BEGIN
    SELECT RAISE(ABORT, 'audit_events is immutable and append-only');
END;

CREATE TABLE IF NOT EXISTS change_log (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    institution_id TEXT NOT NULL,
    entity_table TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    operation TEXT NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE')),
    entity_version INTEGER NOT NULL,
    payload_json TEXT NOT NULL,
    payload_sha256 TEXT NOT NULL,
    origin_installation_id TEXT NOT NULL,
    changed_by_user_id TEXT,
    occurred_at TEXT NOT NULL,
    sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'acked', 'conflict')),
    synced_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_change_log_pending ON change_log(sync_status, seq);
CREATE INDEX IF NOT EXISTS idx_change_log_entity ON change_log(entity_table, entity_id);

CREATE TRIGGER IF NOT EXISTS trg_change_log_no_delete
BEFORE DELETE ON change_log
BEGIN
    SELECT RAISE(ABORT, 'change_log is append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_change_log_no_payload_update
BEFORE UPDATE ON change_log
WHEN NEW.id != OLD.id
  OR NEW.institution_id != OLD.institution_id
  OR NEW.entity_table != OLD.entity_table
  OR NEW.entity_id != OLD.entity_id
  OR NEW.operation != OLD.operation
  OR NEW.entity_version != OLD.entity_version
  OR NEW.payload_json != OLD.payload_json
  OR NEW.payload_sha256 != OLD.payload_sha256
  OR NEW.origin_installation_id != OLD.origin_installation_id
  OR COALESCE(NEW.changed_by_user_id, '') != COALESCE(OLD.changed_by_user_id, '')
  OR NEW.occurred_at != OLD.occurred_at
BEGIN
    SELECT RAISE(ABORT, 'change_log immutable fields cannot be modified');
END;

CREATE TABLE IF NOT EXISTS backup_records (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL,
    tier TEXT NOT NULL CHECK (tier IN ('daily', 'weekly', 'monthly', 'manual', 'pre_migration', 'external')),
    file_path TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    integrity_status TEXT NOT NULL CHECK (integrity_status IN ('verified', 'failed')),
    restore_tested_at TEXT,
    is_encrypted INTEGER NOT NULL DEFAULT 0 CHECK (is_encrypted IN (0, 1)),
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_backup_records_created ON backup_records(institution_id, created_at DESC);

CREATE TABLE IF NOT EXISTS sync_state (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL,
    installation_id TEXT NOT NULL,
    last_pushed_seq INTEGER NOT NULL DEFAULT 0,
    last_pull_cursor TEXT,
    last_successful_sync_at TEXT,
    sync_enabled INTEGER NOT NULL DEFAULT 0 CHECK (sync_enabled IN (0, 1))
);

CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    category TEXT NOT NULL CHECK (category IN ('student_photo', 'certificate', 'receipt', 'attachment', 'report_card', 'transcript', 'logo')),
    owner_entity_type TEXT NOT NULL,
    owner_entity_id TEXT NOT NULL,
    file_name TEXT NOT NULL,
    relative_path TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    cloud_object_key TEXT,
    uploaded_to_cloud_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

-- ============================================================================
-- 2. CORE SYNC-READY DOMAIN TABLES (PEOPLE, ACADEMICS, FINANCE SKELETON)
-- ============================================================================

CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    admission_no TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    other_names TEXT,
    date_of_birth TEXT,
    gender TEXT CHECK (gender IN ('M', 'F', 'Other') OR gender IS NULL),
    nationality TEXT DEFAULT 'UG',
    national_id_or_lin TEXT,
    edition TEXT NOT NULL CHECK (edition IN ('early_childhood', 'primary', 'secondary', 'higher_ed')),
    status TEXT NOT NULL CHECK (status IN ('active', 'transferred', 'graduated', 'suspended', 'withdrawn')),
    photo_document_id TEXT REFERENCES documents(id),
    medical_notes TEXT,
    special_needs_notes TEXT,
    admission_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_students_admission_unique
    ON students(institution_id, admission_no) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_students_status_edition
    ON students(institution_id, status, edition);
CREATE INDEX IF NOT EXISTS idx_students_name
    ON students(institution_id, last_name, first_name);

CREATE TABLE IF NOT EXISTS guardians (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    full_name TEXT NOT NULL,
    phone_primary TEXT NOT NULL,
    phone_secondary TEXT,
    email TEXT,
    national_id TEXT,
    occupation TEXT,
    address TEXT,
    preferred_language TEXT DEFAULT 'en',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_guardians_phone ON guardians(institution_id, phone_primary);

CREATE TABLE IF NOT EXISTS student_guardians (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    guardian_id TEXT NOT NULL REFERENCES guardians(id),
    relationship TEXT NOT NULL,
    is_primary_contact INTEGER NOT NULL DEFAULT 0 CHECK (is_primary_contact IN (0, 1)),
    is_pickup_authorised INTEGER NOT NULL DEFAULT 0 CHECK (is_pickup_authorised IN (0, 1)),
    is_financially_responsible INTEGER NOT NULL DEFAULT 0 CHECK (is_financially_responsible IN (0, 1)),
    verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'school_verified', 'revoked')),
    consent_recorded_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_student_guardians_unique
    ON student_guardians(student_id, guardian_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS classes (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    edition TEXT NOT NULL CHECK (edition IN ('early_childhood', 'primary', 'secondary', 'higher_ed')),
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    level_order INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS streams (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    class_id TEXT NOT NULL REFERENCES classes(id),
    name TEXT NOT NULL,
    class_teacher_staff_id TEXT REFERENCES staff(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subjects (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    edition TEXT NOT NULL CHECK (edition IN ('early_childhood', 'primary', 'secondary', 'higher_ed')),
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    is_compulsory INTEGER NOT NULL DEFAULT 1 CHECK (is_compulsory IN (0, 1)),
    subject_group TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS student_enrolments (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    term_id TEXT REFERENCES terms(id),
    edition TEXT NOT NULL,
    class_id TEXT REFERENCES classes(id),
    stream_id TEXT REFERENCES streams(id),
    programme_id TEXT,
    year_of_study INTEGER,
    enrolment_status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS student_attendance (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    term_id TEXT REFERENCES terms(id),
    class_id TEXT REFERENCES classes(id),
    course_id TEXT,
    attendance_date TEXT NOT NULL,
    session_code TEXT NOT NULL DEFAULT 'daily',
    status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused')),
    absence_reason TEXT,
    recorded_by_user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_student_attendance_unique
    ON student_attendance(student_id, attendance_date, session_code) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS fee_structures (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    term_id TEXT REFERENCES terms(id),
    edition TEXT NOT NULL,
    class_id TEXT REFERENCES classes(id),
    programme_id TEXT,
    item_name TEXT NOT NULL,
    amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
    currency_code TEXT NOT NULL DEFAULT 'UGX',
    is_mandatory INTEGER NOT NULL DEFAULT 1 CHECK (is_mandatory IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    invoice_no TEXT NOT NULL,
    student_id TEXT NOT NULL REFERENCES students(id),
    guardian_id TEXT REFERENCES guardians(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    term_id TEXT REFERENCES terms(id),
    issue_date TEXT NOT NULL,
    due_date TEXT,
    total_minor INTEGER NOT NULL CHECK (total_minor >= 0),
    paid_minor INTEGER NOT NULL DEFAULT 0 CHECK (paid_minor >= 0),
    currency_code TEXT NOT NULL DEFAULT 'UGX',
    status TEXT NOT NULL CHECK (status IN ('issued', 'partially_paid', 'paid', 'voided')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_no_unique
    ON invoices(institution_id, invoice_no) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    invoice_id TEXT NOT NULL REFERENCES invoices(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
    currency_code TEXT NOT NULL DEFAULT 'UGX',
    payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'bank_transfer', 'mobile_money', 'cheque', 'other')),
    external_reference TEXT,
    paid_at TEXT NOT NULL,
    recorded_by_user_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'posted' CHECK (status IN ('posted', 'voided')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS receipts (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    receipt_no TEXT NOT NULL,
    payment_id TEXT NOT NULL UNIQUE REFERENCES payments(id),
    issued_at TEXT NOT NULL,
    issued_by_user_id TEXT NOT NULL,
    pdf_document_id TEXT REFERENCES documents(id),
    status TEXT NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'voided')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_receipts_no_unique
    ON receipts(institution_id, receipt_no) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS void_events (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    target_type TEXT NOT NULL CHECK (target_type IN ('invoice', 'payment', 'receipt', 'expense')),
    target_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    voided_by_user_id TEXT NOT NULL,
    approved_by_user_id TEXT,
    voided_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

-- ============================================================================
-- 3. GLOBAL SEARCH FTS5 VIRTUAL TABLE (FR-008)
-- ============================================================================

CREATE VIRTUAL TABLE IF NOT EXISTS global_search_fts USING fts5(
    entity_type UNINDEXED,
    entity_id UNINDEXED,
    display_title,
    secondary_text,
    tokenize = 'unicode61'
);

-- ============================================================================
-- 4. CANONICAL SYSTEM PERMISSIONS SEED
-- ============================================================================

INSERT OR IGNORE INTO permissions (id, code, module, description) VALUES
    ('01936d00-0000-7000-8000-000000000001', 'institution.manage', 'foundation', 'Manage institution profile and settings'),
    ('01936d00-0000-7000-8000-000000000002', 'calendar.manage', 'foundation', 'Manage academic years, terms, and active period'),
    ('01936d00-0000-7000-8000-000000000003', 'users.manage', 'security', 'Create users, assign roles, and reset passwords'),
    ('01936d00-0000-7000-8000-000000000004', 'audit.read', 'security', 'Inspect immutable audit log and change journal'),
    ('01936d00-0000-7000-8000-000000000005', 'backup.manage', 'recovery', 'Create local backups and external drive bundles'),
    ('01936d00-0000-7000-8000-000000000006', 'backup.restore', 'recovery', 'Restore local database from verified backup'),
    ('01936d00-0000-7000-8000-000000000007', 'export.full', 'portability', 'Export complete institution data in open formats'),
    ('01936d00-0000-7000-8000-000000000008', 'students.read', 'people', 'View student and guardian records'),
    ('01936d00-0000-7000-8000-000000000009', 'students.write', 'people', 'Create and update student records'),
    ('01936d00-0000-7000-8000-000000000010', 'attendance.write', 'attendance', 'Record student and staff attendance'),
    ('01936d00-0000-7000-8000-000000000011', 'academics.marks.write', 'academics', 'Enter draft and submitted assessment marks'),
    ('01936d00-0000-7000-8000-000000000012', 'academics.marks.lock', 'academics', 'Moderate, lock, or amend locked marks'),
    ('01936d00-0000-7000-8000-000000000013', 'finance.read', 'finance', 'View fee structures, invoices, receipts, and reports'),
    ('01936d00-0000-7000-8000-000000000014', 'finance.write', 'finance', 'Issue invoices and record fee payments'),
    ('01936d00-0000-7000-8000-000000000015', 'finance.void', 'finance', 'Void invoices or payments with documented reason');
