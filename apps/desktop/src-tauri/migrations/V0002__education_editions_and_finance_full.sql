-- Education Management Platform (EMP)
-- Migration V0002: Full Phase 3 Education Editions (EC, Primary, Secondary, Higher Ed), Finance & Communication

-- ============================================================================
-- 1. PEOPLE & ATTENDANCE EXTENSIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS admissions (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    application_no TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    other_names TEXT,
    date_of_birth TEXT,
    gender TEXT CHECK (gender IN ('M', 'F', 'Other') OR gender IS NULL),
    target_edition TEXT NOT NULL CHECK (target_edition IN ('early_childhood', 'primary', 'secondary', 'higher_ed')),
    target_class_or_programme_id TEXT,
    status TEXT NOT NULL CHECK (status IN ('enquiry', 'applied', 'admitted', 'enrolled', 'rejected', 'withdrawn')),
    guardian_summary_json TEXT,
    notes TEXT,
    admitted_student_id TEXT REFERENCES students(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_admissions_app_no
    ON admissions(institution_id, application_no) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS student_history_events (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    event_type TEXT NOT NULL CHECK (event_type IN ('promoted', 'repeated', 'transferred_in', 'transferred_out', 'graduated', 'suspended', 'reinstated', 'withdrawn')),
    from_state_json TEXT,
    to_state_json TEXT,
    reason TEXT,
    effective_date TEXT NOT NULL,
    recorded_by_user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS staff_attendance (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    staff_id TEXT NOT NULL REFERENCES staff(id),
    attendance_date TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late', 'leave')),
    check_in_at TEXT,
    check_out_at TEXT,
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_attendance_unique
    ON staff_attendance(staff_id, attendance_date) WHERE deleted_at IS NULL;

-- ============================================================================
-- 2. EARLY CHILDHOOD ENGINE (FR-022, FR-040..043)
-- ============================================================================

CREATE TABLE IF NOT EXISTS ec_pickup_logs (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    log_date TEXT NOT NULL,
    checked_in_at TEXT,
    checked_in_by_name TEXT,
    checked_out_at TEXT,
    guardian_id TEXT REFERENCES guardians(id),
    pickup_person_name TEXT,
    pickup_person_id_ref TEXT,
    verification_method TEXT CHECK (verification_method IN ('authorised_list', 'guardian_id', 'temp_code') OR verification_method IS NULL),
    verified_by_staff_id TEXT REFERENCES staff(id),
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ec_developmental_domains (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    age_band TEXT,
    description TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_domains_code
    ON ec_developmental_domains(institution_id, code) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS ec_milestone_observations (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    term_id TEXT NOT NULL REFERENCES terms(id),
    domain_id TEXT NOT NULL REFERENCES ec_developmental_domains(id),
    milestone_text TEXT NOT NULL,
    rating TEXT NOT NULL CHECK (rating IN ('emerging', 'developing', 'achieved', 'exceeding')),
    caregiver_note TEXT,
    observed_at TEXT NOT NULL,
    observed_by_staff_id TEXT REFERENCES staff(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ec_daily_care_logs (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    log_date TEXT NOT NULL,
    meals_json TEXT,
    nap_minutes INTEGER,
    toileting_note TEXT,
    mood TEXT,
    incident_note TEXT,
    recorded_by_staff_id TEXT REFERENCES staff(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ec_health_allergies (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    category TEXT NOT NULL CHECK (category IN ('allergy', 'medication', 'condition', 'dietary')),
    title TEXT NOT NULL,
    severity TEXT CHECK (severity IN ('low', 'moderate', 'severe') OR severity IS NULL),
    action_plan TEXT,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ec_activity_plans (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    term_id TEXT NOT NULL REFERENCES terms(id),
    class_id TEXT REFERENCES classes(id),
    activity_date TEXT NOT NULL,
    title TEXT NOT NULL,
    domain_id TEXT REFERENCES ec_developmental_domains(id),
    materials_note TEXT,
    created_by_staff_id TEXT REFERENCES staff(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

-- ============================================================================
-- 3. ACADEMICS, ASSESSMENT, PRIMARY & SECONDARY ENGINES
-- ============================================================================

CREATE TABLE IF NOT EXISTS subject_allocations (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    class_id TEXT NOT NULL REFERENCES classes(id),
    stream_id TEXT REFERENCES streams(id),
    subject_id TEXT NOT NULL REFERENCES subjects(id),
    staff_id TEXT NOT NULL REFERENCES staff(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS grading_rule_packs (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    country_code TEXT NOT NULL DEFAULT 'UG',
    edition TEXT NOT NULL CHECK (edition IN ('early_childhood', 'primary', 'secondary', 'higher_ed')),
    rule_status TEXT NOT NULL DEFAULT 'draft_unverified' CHECK (rule_status IN ('draft_unverified', 'institution_verified', 'custom')),
    rules_json TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_grading_rule_packs_code
    ON grading_rule_packs(institution_id, code) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS grading_scales (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    rule_pack_id TEXT NOT NULL REFERENCES grading_rule_packs(id),
    grade_label TEXT NOT NULL,
    min_score_x100 INTEGER NOT NULL,
    max_score_x100 INTEGER NOT NULL,
    points_x100 INTEGER,
    descriptor TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assessments (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    term_id TEXT NOT NULL REFERENCES terms(id),
    edition TEXT NOT NULL CHECK (edition IN ('early_childhood', 'primary', 'secondary', 'higher_ed')),
    class_id TEXT REFERENCES classes(id),
    subject_id TEXT REFERENCES subjects(id),
    course_id TEXT,
    name TEXT NOT NULL,
    assessment_type TEXT NOT NULL CHECK (assessment_type IN ('continuous', 'midterm', 'end_of_term', 'practical', 'project', 'exam')),
    max_score_x100 INTEGER NOT NULL CHECK (max_score_x100 > 0),
    weight_percent_x100 INTEGER NOT NULL CHECK (weight_percent_x100 > 0),
    rule_pack_id TEXT REFERENCES grading_rule_packs(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assessment_results (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    assessment_id TEXT NOT NULL REFERENCES assessments(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    raw_score_x100 INTEGER,
    is_absent INTEGER NOT NULL DEFAULT 0 CHECK (is_absent IN (0, 1)),
    teacher_remark TEXT,
    lock_status TEXT NOT NULL DEFAULT 'draft' CHECK (lock_status IN ('draft', 'submitted', 'moderated', 'locked')),
    entered_by_user_id TEXT NOT NULL,
    locked_by_user_id TEXT,
    locked_at TEXT,
    amendment_reason TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_assessment_results_unique
    ON assessment_results(assessment_id, student_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS report_cards (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    term_id TEXT NOT NULL REFERENCES terms(id),
    edition TEXT NOT NULL,
    rule_pack_id TEXT REFERENCES grading_rule_packs(id),
    summary_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
    pdf_document_id TEXT REFERENCES documents(id),
    published_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_report_cards_unique
    ON report_cards(student_id, academic_year_id, term_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS lesson_plans (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    staff_id TEXT NOT NULL REFERENCES staff(id),
    term_id TEXT NOT NULL REFERENCES terms(id),
    class_id TEXT REFERENCES classes(id),
    subject_id TEXT REFERENCES subjects(id),
    course_id TEXT,
    title TEXT NOT NULL,
    plan_date TEXT,
    content_markdown TEXT NOT NULL,
    attachment_document_id TEXT REFERENCES documents(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS timetables (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    term_id TEXT NOT NULL REFERENCES terms(id),
    class_id TEXT REFERENCES classes(id),
    stream_id TEXT REFERENCES streams(id),
    course_id TEXT,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    subject_id TEXT REFERENCES subjects(id),
    staff_id TEXT REFERENCES staff(id),
    room_name TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS secondary_subject_combinations (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    level TEXT NOT NULL CHECK (level IN ('o_level', 'a_level')),
    subject_ids_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS student_subject_allocations (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    combination_id TEXT REFERENCES secondary_subject_combinations(id),
    subject_id TEXT NOT NULL REFERENCES subjects(id),
    is_elective INTEGER NOT NULL DEFAULT 0 CHECK (is_elective IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS national_exam_registrations (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    exam_body TEXT NOT NULL DEFAULT 'UNEB',
    exam_level TEXT NOT NULL CHECK (exam_level IN ('PLE', 'UCE', 'UACE')),
    index_number TEXT,
    subjects_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS national_exam_results (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    registration_id TEXT NOT NULL REFERENCES national_exam_registrations(id),
    results_json TEXT NOT NULL,
    aggregate_or_points TEXT,
    division_or_grade TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

-- ============================================================================
-- 4. HIGHER EDUCATION ENGINE (FR-070..074)
-- ============================================================================

CREATE TABLE IF NOT EXISTS faculties (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    dean_staff_id TEXT REFERENCES staff(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS departments (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    faculty_id TEXT NOT NULL REFERENCES faculties(id),
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    hod_staff_id TEXT REFERENCES staff(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS programmes (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    department_id TEXT NOT NULL REFERENCES departments(id),
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    award_level TEXT NOT NULL CHECK (award_level IN ('certificate', 'diploma', 'bachelors', 'masters', 'phd')),
    duration_semesters INTEGER NOT NULL,
    min_credits_graduation INTEGER NOT NULL,
    max_credits_per_semester INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    department_id TEXT NOT NULL REFERENCES departments(id),
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    credit_units_x100 INTEGER NOT NULL CHECK (credit_units_x100 > 0),
    is_core INTEGER NOT NULL DEFAULT 1 CHECK (is_core IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_courses_code_unique
    ON courses(institution_id, code) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS course_prerequisites (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    course_id TEXT NOT NULL REFERENCES courses(id),
    prerequisite_course_id TEXT NOT NULL REFERENCES courses(id),
    min_grade_points_x100 INTEGER NOT NULL DEFAULT 200,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_course_prereq_unique
    ON course_prerequisites(course_id, prerequisite_course_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS course_registrations (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    term_id TEXT NOT NULL REFERENCES terms(id),
    course_id TEXT NOT NULL REFERENCES courses(id),
    registration_status TEXT NOT NULL DEFAULT 'registered' CHECK (registration_status IN ('registered', 'dropped', 'completed', 'failed', 'retake')),
    final_grade TEXT,
    grade_points_x100 INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_course_reg_unique
    ON course_registrations(student_id, term_id, course_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS academic_standings (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    term_id TEXT NOT NULL REFERENCES terms(id),
    semester_gpa_x100 INTEGER NOT NULL,
    cgpa_x100 INTEGER NOT NULL,
    credits_earned_x100 INTEGER NOT NULL,
    standing TEXT NOT NULL CHECK (standing IN ('deans_list', 'normal', 'probation', 'discontinued')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS graduation_clearances (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    programme_id TEXT NOT NULL REFERENCES programmes(id),
    credits_completed_x100 INTEGER NOT NULL,
    finance_cleared INTEGER NOT NULL DEFAULT 0 CHECK (finance_cleared IN (0, 1)),
    academic_cleared INTEGER NOT NULL DEFAULT 0 CHECK (academic_cleared IN (0, 1)),
    overall_status TEXT NOT NULL CHECK (overall_status IN ('eligible', 'blocked_credits', 'blocked_finance', 'blocked_both', 'cleared')),
    evaluated_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transcripts (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    programme_id TEXT REFERENCES programmes(id),
    cgpa_x100 INTEGER NOT NULL,
    credits_earned_x100 INTEGER NOT NULL,
    snapshot_json TEXT NOT NULL,
    issued_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

-- ============================================================================
-- 5. FINANCE EXTENSIONS & COMMUNICATION (FR-080..090)
-- ============================================================================

CREATE TABLE IF NOT EXISTS fee_adjustments (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    term_id TEXT REFERENCES terms(id),
    adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('discount', 'bursary', 'scholarship', 'penalty')),
    amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
    currency_code TEXT NOT NULL DEFAULT 'UGX',
    reason TEXT NOT NULL,
    approved_by_user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS invoice_lines (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    invoice_id TEXT NOT NULL REFERENCES invoices(id),
    fee_structure_id TEXT REFERENCES fee_structures(id),
    description TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_amount_minor INTEGER NOT NULL CHECK (unit_amount_minor >= 0),
    line_total_minor INTEGER NOT NULL CHECK (line_total_minor >= 0),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
    category TEXT NOT NULL,
    allocated_minor INTEGER NOT NULL CHECK (allocated_minor >= 0),
    currency_code TEXT NOT NULL DEFAULT 'UGX',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    budget_id TEXT REFERENCES budgets(id),
    category TEXT NOT NULL,
    payee TEXT NOT NULL,
    description TEXT NOT NULL,
    amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
    currency_code TEXT NOT NULL DEFAULT 'UGX',
    payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'bank_transfer', 'mobile_money', 'cheque', 'petty_cash')),
    expense_date TEXT NOT NULL,
    is_petty_cash INTEGER NOT NULL DEFAULT 0 CHECK (is_petty_cash IN (0, 1)),
    status TEXT NOT NULL DEFAULT 'posted' CHECK (status IN ('posted', 'voided')),
    recorded_by_user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS statement_reconciliations (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    source_type TEXT NOT NULL CHECK (source_type IN ('mobile_money', 'bank')),
    provider_name TEXT NOT NULL,
    statement_period TEXT NOT NULL,
    external_tx_id TEXT NOT NULL,
    tx_amount_minor INTEGER NOT NULL,
    currency_code TEXT NOT NULL DEFAULT 'UGX',
    tx_date TEXT NOT NULL,
    match_status TEXT NOT NULL CHECK (match_status IN ('unmatched', 'matched', 'disputed')),
    matched_payment_id TEXT REFERENCES payments(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS message_templates (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('print', 'sms', 'whatsapp', 'email')),
    body_template TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    template_id TEXT REFERENCES message_templates(id),
    recipient_type TEXT NOT NULL CHECK (recipient_type IN ('guardian', 'staff', 'student', 'broadcast')),
    recipient_id TEXT,
    channel TEXT NOT NULL CHECK (channel IN ('print', 'sms', 'whatsapp', 'email')),
    subject TEXT,
    body TEXT NOT NULL,
    dispatch_status TEXT NOT NULL DEFAULT 'draft' CHECK (dispatch_status IN ('draft', 'exported', 'queued', 'sent', 'failed')),
    sent_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);
