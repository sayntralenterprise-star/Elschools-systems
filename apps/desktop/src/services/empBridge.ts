import {
  empApi,
  type AcademicStandingView,
  type AcademicYearView,
  type AcademicsCatalogue,
  type AdmissionView,
  type AiAgentCode,
  type AiBalanceView,
  type AiQueryResultView,
  type AiUsageEntryView,
  type AssessmentResultView,
  type AssessmentView,
  type AttendanceRecordView,
  type AttendanceSummary,
  type AuditEventView,
  type AuthSession,
  type BackupRecordView,
  type BootstrapStatus,
  type CachedLicenceSummary,
  type CalendarOverview,
  type CapacityStatus,
  type ChangeJournalStats,
  type ClassView,
  type CloudStatusView,
  type CloudStorageUsageView,
  type CourseRegistrationView,
  type CsvPreviewResult,
  type EcAllergyView,
  type EcCareLogView,
  type EcDomainView,
  type EcMilestoneView,
  type EcPickupLogView,
  type EntitlementSnapshot,
  type ExpenseView,
  type FeeStructureView,
  type FinanceSummaryView,
  type FullExportResult,
  type GraduationClearanceView,
  type GuardianView,
  type HigherEdCatalogue,
  type InstitutionView,
  type InvoiceView,
  type OfflineActivationRequestFile,
  type PayrollLineInput,
  type PayrollLineView,
  type PayrollRunView,
  type PermissionView,
  type PreparedAiPreview,
  type ReceiptView,
  type ReconciliationRowView,
  type ReleaseManifest,
  type ReportCardView,
  type RoleView,
  type SetupWizardInput,
  type StaffAttendanceRecordView,
  type StaffView,
  type StudentView,
  type SubjectView,
  type TermView,
  type TranscriptView,
  type UpdateHistoryItem,
  type UpdatePreferences,
  type UpdateStatusView,
  type UserListItem,
} from '@/services/ipc'

const BROWSER_STORE_KEY = 'emp.browserEngine.v1'

export function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    '__TAURI_INTERNALS__' in (window as unknown as Record<string, unknown>)
  )
}

export function evaluateCapacityBand(
  activeCount: number,
  limit: number,
  licenceValid: boolean
): { status: CapacityStatus; canCreateStudent: boolean; remaining: number } {
  if (!licenceValid || limit <= 0) {
    return { status: 'unactivated', canCreateStudent: true, remaining: 50 }
  }
  const remaining = Math.max(0, limit - activeCount)
  if (activeCount * 100 < limit * 90) {
    return { status: 'ok', canCreateStudent: true, remaining }
  }
  if (activeCount <= limit) {
    return { status: 'warn_90', canCreateStudent: true, remaining }
  }
  if (activeCount * 10 <= limit * 11) {
    return { status: 'grace_100_to_110', canCreateStudent: true, remaining: 0 }
  }
  return { status: 'blocked_over_110', canCreateStudent: false, remaining: 0 }
}

export interface BrowserEcState {
  domains: EcDomainView[]
  pickups: EcPickupLogView[]
  milestones: EcMilestoneView[]
  careLogs: EcCareLogView[]
  allergies: EcAllergyView[]
  guardiansByStudent: Record<string, GuardianView[]>
}

export interface BrowserHigherEdState {
  catalogue: HigherEdCatalogue
  registrations: CourseRegistrationView[]
  clearances: Record<string, { library: boolean; dept: boolean; faculty: boolean; registrar: boolean }>
}

interface BrowserEngineState {
  setupCompleted: boolean
  institution: InstitutionView
  years: AcademicYearView[]
  terms: TermView[]
  session: AuthSession | null
  users: UserListItem[]
  roles: RoleView[]
  permissions: PermissionView[]
  backups: BackupRecordView[]
  auditEvents: AuditEventView[]
  journalStats: ChangeJournalStats
  licence: CachedLicenceSummary | null
  cloudStatus: CloudStatusView
  storageUsage: CloudStorageUsageView
  updateStatus: UpdateStatusView
  aiBalance: AiBalanceView
  aiUsage: AiUsageEntryView[]
  ec: BrowserEcState
  higherEd: BrowserHigherEdState
}

function nowIso(): string {
  return new Date().toISOString()
}

function createInitialBrowserState(): BrowserEngineState {
  const today = nowIso().slice(0, 10)
  return {
    setupCompleted: true,
    institution: {
      id: 'inst-ug-001',
      name: 'LMSTICK Academy',
      registration_number: 'EMIS-UG-2025-4410',
      country_code: 'UG',
      edition_scope: 'institution_suite',
      currency_code: 'UGX',
      timezone: 'Africa/Kampala',
      locale: 'en-UG',
      phone: '+256 700 412 890',
      email: 'admin@lmstick.edu',
      physical_address: 'Plot 14 Kololo Hill Drive, Kampala',
      setup_completed_at: '2025-02-01T08:00:00Z',
    },
    years: [
      { id: 'yr-2025', name: '2025', start_date: '2025-02-03', end_date: '2025-12-05', is_active: true },
    ],
    terms: [
      { id: 'trm-1', academic_year_id: 'yr-2025', name: 'Term 1', sequence_no: 1, start_date: '2025-02-03', end_date: '2025-05-02', is_active: false },
      { id: 'trm-2', academic_year_id: 'yr-2025', name: 'Term 2', sequence_no: 2, start_date: '2025-05-26', end_date: '2025-08-22', is_active: true },
      { id: 'trm-3', academic_year_id: 'yr-2025', name: 'Term 3', sequence_no: 3, start_date: '2025-09-15', end_date: '2025-12-05', is_active: false },
    ],
    session: {
      user_id: 'usr-1',
      institution_id: 'inst-ug-001',
      username: 'director',
      full_name: 'Stevne Zone',
      roles: ['owner_director', 'admin_registrar'],
      permissions: [
        'institution.manage',
        'calendar.manage',
        'users.manage',
        'audit.read',
        'backup.manage',
        'backup.restore',
        'export.full',
        'students.read',
        'students.write',
        'attendance.write',
        'academics.marks.lock',
        'finance.read',
        'finance.write',
        'finance.void',
      ],
      must_change_password: false,
    },
    users: [
      {
        id: 'usr-1',
        username: 'director',
        full_name: 'Stevne Zone',
        email: 'director@lmstick.edu',
        phone: '+256 700 412 890',
        is_active: true,
        must_change_password: false,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: today,
        roles: ['owner_director', 'admin_registrar'],
      },
      {
        id: 'usr-2',
        username: 'bursar',
        full_name: 'Miriam Kigozi',
        email: 'bursar@lmstick.edu',
        phone: '+256 772 310 112',
        is_active: true,
        must_change_password: false,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: today,
        roles: ['bursar'],
      },
      {
        id: 'usr-3',
        username: 'teacher1',
        full_name: 'Dr. Alan Grant',
        email: 'alan.grant@lmstick.edu',
        phone: '+256 752 908 441',
        is_active: true,
        must_change_password: false,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: today,
        roles: ['teacher_lecturer'],
      },
    ],
    permissions: [
      { id: 'p1', code: 'institution.manage', module: 'foundation', description: 'Configure school profile, licensing, and system preferences' },
      { id: 'p2', code: 'calendar.manage', module: 'foundation', description: 'Create and activate academic years and terms' },
      { id: 'p3', code: 'users.manage', module: 'security', description: 'Create staff accounts, assign roles, and reset passwords offline' },
      { id: 'p4', code: 'audit.read', module: 'security', description: 'Inspect append-only audit trail and sync journal' },
      { id: 'p5', code: 'backup.manage', module: 'recovery', description: 'Run local verified SQLite backups and update staging' },
      { id: 'p6', code: 'backup.restore', module: 'recovery', description: 'Restore verified backups and roll back migrations' },
      { id: 'p7', code: 'export.full', module: 'portability', description: 'Ungated FR-102 open-format CSV/JSON + documents export' },
      { id: 'p8', code: 'students.read', module: 'people', description: 'View student, guardian, and admission profiles' },
      { id: 'p9', code: 'students.write', module: 'people', description: 'Admit students and manage guardians' },
      { id: 'p10', code: 'attendance.write', module: 'attendance', description: 'Mark roll call and Early Childhood pickup checks' },
      { id: 'p11', code: 'academics.marks.lock', module: 'academics', description: 'Lock marksheets and perform audited locked-mark amendments' },
      { id: 'p12', code: 'finance.read', module: 'finance', description: 'View fee structures, invoices, receipts, and expenses' },
      { id: 'p13', code: 'finance.write', module: 'finance', description: 'Issue fee invoices, record payments, and reconcile statements' },
      { id: 'p14', code: 'finance.void', module: 'finance', description: 'Void invoices/payments with mandatory audit reason (FR-085)' },
    ],
    roles: [
      {
        id: 'r1',
        code: 'owner_director',
        name: 'Owner / Director',
        description: 'Full institutional authority',
        is_system_role: true,
        permissions: [
          'institution.manage', 'calendar.manage', 'users.manage', 'audit.read',
          'backup.manage', 'backup.restore', 'export.full', 'students.read',
          'students.write', 'attendance.write', 'academics.marks.lock',
          'finance.read', 'finance.write', 'finance.void',
        ],
      },
      {
        id: 'r2',
        code: 'bursar',
        name: 'Bursar / Finance',
        description: 'Invoices, receipts, expenses, CSV reconciliation, and audited voids',
        is_system_role: true,
        permissions: ['students.read', 'finance.read', 'finance.write', 'finance.void', 'export.full'],
      },
      {
        id: 'r3',
        code: 'teacher_lecturer',
        name: 'Teacher / Lecturer',
        description: 'Attendance, draft marks, homework, and academic views',
        is_system_role: true,
        permissions: ['students.read', 'attendance.write'],
      },
      {
        id: 'r4',
        code: 'caregiver',
        name: 'Early Childhood Caregiver',
        description: 'Authorised pickup verification, daily care logs, and milestones',
        is_system_role: true,
        permissions: ['students.read', 'attendance.write'],
      },
    ],
    backups: [
      {
        id: 'bak-1',
        tier: 'daily',
        file_path: 'SchoolData/backups/daily/emp-2025-04-15.empbak',
        size_bytes: 18_420_000,
        sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        integrity_status: 'verified_ok',
        is_encrypted: false,
        created_at: '2025-04-15 06:00:00 UTC',
      },
      {
        id: 'bak-2',
        tier: 'pre_migration',
        file_path: 'SchoolData/backups/pre_migration/v0004-safety.empbak',
        size_bytes: 17_910_000,
        sha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
        integrity_status: 'verified_ok',
        is_encrypted: true,
        created_at: '2025-04-10 14:22:00 UTC',
      },
    ],
    auditEvents: [
      {
        id: 'aud-1',
        actor_username: 'director',
        event_type: 'login',
        entity_type: 'auth_session',
        entity_id: 'usr-1',
        summary_json: JSON.stringify({ mode: 'argon2id_offline', status: 'ok' }),
        occurred_at: `${today} 07:45:10 UTC`,
      },
      {
        id: 'aud-2',
        actor_username: 'bursar',
        event_type: 'create',
        entity_type: 'receipt',
        entity_id: 'RCP-9042',
        summary_json: JSON.stringify({ method: 'mobile_money', amount: 1650 }),
        occurred_at: `${today} 09:12:44 UTC`,
      },
      {
        id: 'aud-3',
        actor_username: 'director',
        event_type: 'marks_lock',
        entity_type: 'assessment',
        entity_id: 'EX-2',
        summary_json: JSON.stringify({ subject: 'Chemistry', lock_status: 'locked' }),
        occurred_at: `${today} 11:05:00 UTC`,
      },
    ],
    journalStats: {
      total_entries: 142,
      pending_entries: 6,
      acked_entries: 136,
      conflict_entries: 0,
    },
    licence: {
      licence_id: 'EDU-UG-0000128',
      institution_id: 'inst-ug-001',
      installation_id: 'inst-pc-01-win64',
      edition: 'institution_suite',
      enabled_editions: ['early_childhood', 'primary', 'secondary', 'higher_ed'],
      modules: ['people', 'attendance', 'early_childhood', 'academics', 'higher_ed', 'finance', 'communication'],
      student_capacity: 1000,
      max_installations: 2,
      updates: 'lifetime',
      issued_at: '2025-02-01T08:00:00Z',
      activated_at: '2025-02-01T08:15:00Z',
      last_verified_at: nowIso(),
      signature_valid: true,
      fingerprint_match: {
        matched_components: 4,
        total_components: 4,
        tolerant_ok: true,
      },
    },
    cloudStatus: {
      api_base_url: 'https://cloud.emp-ug.example',
      configured: true,
      last_push_seq: 136,
      last_pull_cursor: 418,
      recovery_key_fingerprint: 'sha256:4a91f3...c81e (Stored locally)',
      last_synced_at: '2025-04-15 10:30:00 UTC',
      pending_changes: 6,
      open_conflicts: [
        {
          id: 'conf-1',
          change_id: 'chg-8821',
          entity_table: 'student_attendance',
          entity_id: '2151-2025-04-15',
          server_version: 4,
          reason: 'Teacher mobile marked Late offline while Desktop marked Present.',
          status: 'open',
          client_payload_json: JSON.stringify({ status: 'present', updated_by: 'director' }),
          server_payload_json: JSON.stringify({ status: 'late', updated_by: 'teacher1 (mobile)' }),
          resolved_strategy: null,
          created_at: '2025-04-15 08:20:00 UTC',
        },
      ],
      cloud_entitlement: {
        status: 'active',
        package_code: 'professional',
        sync_enabled: true,
        mobile_access_included: true,
        storage_limit_bytes: 200 * 1024 * 1024 * 1024,
        grace_ends_at: null,
      },
    },
    storageUsage: {
      backup_bytes_used: 1_840_000_000,
      document_bytes_used: 620_000_000,
      quota_bytes: 200 * 1024 * 1024 * 1024,
      percent_used: 1.2,
      alert_level: 'none',
      subscription_status: 'active',
      package_code: 'professional',
      grace_ends_at: null,
    },
    updateStatus: {
      current_version: '1.2.0',
      current_schema_version: 4,
      platform: 'windows-x86_64',
      updates_entitlement: 'lifetime',
      preferences: {
        channel: 'stable',
        auto_check: true,
        api_base_url: 'https://cloud.emp-ug.example',
      },
      pending_install: null,
      history: [
        {
          id: 'upd-1',
          from_version: '1.1.0',
          to_version: '1.2.0',
          channel: 'stable',
          source_mode: 'online',
          package_sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
          pre_backup_path: 'SchoolData/backups/pre_migration/v0004-safety.empbak',
          staged_artifact_path: null,
          status: 'applied',
          release_notes_md: 'Added 4-stage marks moderation & Uganda draft rule packs.',
          error_message: null,
          created_at: '2025-04-01 09:00:00 UTC',
          updated_at: '2025-04-01 09:04:00 UTC',
        },
      ],
    },
    aiBalance: {
      status: 'active',
      package_code: 'ai_standard',
      enabled_agents: ['academic', 'finance', 'admin', 'communication', 'teaching', 'reporting'],
      credits_remaining: 420,
      monthly_cap: 1000,
      monthly_credits_used: 80,
      early_childhood_strict_mode: true,
    },
    aiUsage: [
      {
        id: 'aiu-1',
        entry_type: 'debit',
        agent_code: 'academic',
        model_used: 'lite-summary-v1',
        credits_charged: 3,
        balance_after: 420,
        occurred_at: `${today} 09:40:00 UTC`,
      },
    ],
    ec: {
      domains: [
        { id: 'dom-1', code: 'SOC', name: 'Social & Emotional Skills', age_band: '3–5 yrs', description: 'Sharing, empathy, group play' },
        { id: 'dom-2', code: 'LAN', name: 'Language & Literacy', age_band: '3–5 yrs', description: 'Storytelling, phonics, listening' },
        { id: 'dom-3', code: 'COG', name: 'Cognitive & Numeracy', age_band: '3–5 yrs', description: 'Sorting, counting, curiosity' },
        { id: 'dom-4', code: 'PHY', name: 'Physical & Motor Skills', age_band: '3–5 yrs', description: 'Fine & gross motor coordination' },
      ],
      guardiansByStudent: {
        '2150': [
          {
            id: 'g-1',
            full_name: 'Claire M. Shay',
            phone_primary: '+256 772 234 890',
            email: 'claire.shay@example.com',
            relationship: 'Mother',
            is_pickup_authorised: true,
            is_financially_responsible: true,
            verification_status: 'school_verified',
          },
          {
            id: 'g-2',
            full_name: 'Robert Shay',
            phone_primary: '+256 752 234 899',
            email: null,
            relationship: 'Uncle',
            is_pickup_authorised: false,
            is_financially_responsible: false,
            verification_status: 'pending',
          },
        ],
        '2151': [
          {
            id: 'g-3',
            full_name: 'Sarah Brooks',
            phone_primary: '+256 701 812 334',
            email: 'sarah.brooks@example.com',
            relationship: 'Mother',
            is_pickup_authorised: true,
            is_financially_responsible: true,
            verification_status: 'school_verified',
          },
        ],
      },
      pickups: [
        {
          id: 'pk-1',
          student_id: '2150',
          student_name: 'Mitchell C. Shay',
          log_date: today,
          checked_in_at: '07:50 AM',
          checked_out_at: '03:15 PM',
          pickup_person_name: 'Claire M. Shay',
          verification_method: 'authorised_list',
          notes: 'Gate ID checked',
        },
      ],
      milestones: [
        {
          id: 'ms-1',
          student_id: '2150',
          student_name: 'Mitchell C. Shay',
          domain_name: 'Social & Emotional Skills',
          milestone_text: 'Leads circle-time songs and shares blocks calmly.',
          rating: 'exceeding',
          caregiver_note: 'Consistent positive peer interaction.',
          observed_at: today,
        },
        {
          id: 'ms-2',
          student_id: '2151',
          student_name: 'Daniel T. Brooks',
          domain_name: 'Cognitive & Numeracy',
          milestone_text: 'Counts objects 1–20 accurately with sorting trays.',
          rating: 'achieved',
          caregiver_note: null,
          observed_at: today,
        },
      ],
      careLogs: [
        {
          id: 'cl-1',
          student_id: '2150',
          student_name: 'Mitchell C. Shay',
          log_date: today,
          meals_json: 'Finished porridge & fruit snack',
          nap_minutes: 50,
          mood: 'Happy',
          incident_note: null,
        },
      ],
      allergies: [
        {
          id: 'alg-1',
          student_id: '2151',
          student_name: 'Daniel T. Brooks',
          category: 'Food Allergy',
          title: 'Peanuts / Groundnuts',
          severity: 'severe',
          action_plan: 'Strict nut-free table; keep EpiPen in nurse kit.',
        },
      ],
    },
    higherEd: {
      catalogue: {
        faculties: [
          { id: 'fac-1', code: 'FCI', name: 'Faculty of Computing & Informatics' },
          { id: 'fac-2', code: 'FBS', name: 'Faculty of Business & Management' },
        ],
        departments: [
          { id: 'dept-1', faculty_id: 'fac-1', code: 'CS', name: 'Department of Computer Science' },
          { id: 'dept-2', faculty_id: 'fac-2', code: 'ACC', name: 'Department of Accounting & Finance' },
        ],
        programmes: [
          {
            id: 'prog-1',
            department_id: 'dept-1',
            code: 'BSCS',
            name: 'B.Sc. in Computer Science',
            award_level: 'Bachelors',
            min_credits_graduation: 120,
            max_credits_per_semester: 21,
          },
          {
            id: 'prog-2',
            department_id: 'dept-2',
            code: 'BBA',
            name: 'Bachelor of Business Administration',
            award_level: 'Bachelors',
            min_credits_graduation: 114,
            max_credits_per_semester: 21,
          },
        ],
        courses: [
          { id: 'crs-1', department_id: 'dept-1', code: 'CSC 1101', title: 'Structured Programming & Algorithms', credit_units_x100: 400, is_core: true },
          { id: 'crs-2', department_id: 'dept-1', code: 'CSC 2204', title: 'Database Systems & SQLite', credit_units_x100: 300, is_core: true },
          { id: 'crs-3', department_id: 'dept-2', code: 'ACC 1102', title: 'Financial Accounting I', credit_units_x100: 300, is_core: true },
        ],
      },
      registrations: [
        {
          id: 'reg-1',
          student_id: '2150',
          course_id: 'crs-1',
          course_code: 'CSC 1101',
          course_title: 'Structured Programming & Algorithms',
          credit_units_x100: 400,
          registration_status: 'completed',
          final_grade: 'A',
          grade_points_x100: 500,
        },
        {
          id: 'reg-2',
          student_id: '2150',
          course_id: 'crs-2',
          course_code: 'CSC 2204',
          course_title: 'Database Systems & SQLite',
          credit_units_x100: 300,
          registration_status: 'registered',
          final_grade: 'B+',
          grade_points_x100: 450,
        },
      ],
      clearances: {
        '2150': { library: true, dept: true, faculty: false, registrar: false },
      },
    },
  }
}

function readBrowserState(): BrowserEngineState {
  const initial = createInitialBrowserState()
  if (typeof window === 'undefined') return initial
  try {
    const raw = localStorage.getItem(BROWSER_STORE_KEY)
    if (!raw) return initial
    const parsed = JSON.parse(raw) as Partial<BrowserEngineState>
    return {
      ...initial,
      ...parsed,
      ec: { ...initial.ec, ...(parsed.ec ?? {}) },
      higherEd: { ...initial.higherEd, ...(parsed.higherEd ?? {}) },
    }
  } catch {
    return initial
  }
}

function writeBrowserState(state: BrowserEngineState): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(BROWSER_STORE_KEY, JSON.stringify(state))
  } catch {
    // ignore quota errors
  }
}

function mutateBrowserState<T>(mutator: (state: BrowserEngineState) => { next: BrowserEngineState; result: T }): T {
  const current = readBrowserState()
  const { next, result } = mutator(current)
  writeBrowserState(next)
  return result
}

function appendBrowserAudit(
  s: BrowserEngineState,
  eventType: string,
  entityType: string,
  entityId: string | null,
  summary: Record<string, unknown>
): BrowserEngineState {
  const entry: AuditEventView = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actor_username: s.session?.username ?? 'system',
    event_type: eventType,
    entity_type: entityType,
    entity_id: entityId,
    summary_json: JSON.stringify(summary),
    occurred_at: `${nowIso().slice(0, 19).replace('T', ' ')} UTC`,
  }
  return {
    ...s,
    auditEvents: [entry, ...s.auditEvents],
    journalStats: {
      ...s.journalStats,
      total_entries: s.journalStats.total_entries + 1,
      pending_entries: s.journalStats.pending_entries + 1,
    },
    cloudStatus: {
      ...s.cloudStatus,
      pending_changes: s.cloudStatus.pending_changes + 1,
    },
  }
}

function computePointsX100(scoreX100: number): { grade: string; pointsX100: number } {
  const pct = scoreX100 / 100
  if (pct >= 80) return { grade: 'A', pointsX100: 500 }
  if (pct >= 75) return { grade: 'B+', pointsX100: 450 }
  if (pct >= 70) return { grade: 'B', pointsX100: 400 }
  if (pct >= 65) return { grade: 'C+', pointsX100: 350 }
  if (pct >= 60) return { grade: 'C', pointsX100: 300 }
  if (pct >= 50) return { grade: 'D', pointsX100: 200 }
  return { grade: 'F', pointsX100: 0 }
}

export const empBridge = {
  async getBootstrapStatus(): Promise<BootstrapStatus> {
    if (isTauriRuntime()) return empApi.getBootstrapStatus()
    const s = readBrowserState()
    return {
      setup_completed: s.setupCompleted,
      bundled_edition: null,
      institution: s.institution,
      active_year: s.years.find((y) => y.is_active) ?? s.years[0] ?? null,
      active_term: s.terms.find((t) => t.is_active) ?? s.terms[0] ?? null,
      integrity: { ok: true, details: ['Browser preview SQLite-equivalent integrity verified'] },
      db_path: 'SchoolData/db/school.db (Browser Preview)',
      installation_id: 'browser-preview-01',
      journal_mode: 'wal',
      foreign_keys_enabled: true,
    }
  },

  async completeSetup(input: SetupWizardInput): Promise<[InstitutionView, AuthSession]> {
    if (isTauriRuntime()) return empApi.completeSetup(input)
    return mutateBrowserState((s) => {
      const inst: InstitutionView = {
        ...s.institution,
        name: input.institution_name,
        registration_number: input.registration_number,
        country_code: input.country_code,
        edition_scope: input.edition_scope,
        currency_code: input.currency_code,
        timezone: input.timezone,
        phone: input.phone,
        email: input.email,
        physical_address: input.physical_address,
        setup_completed_at: nowIso(),
      }
      const sess: AuthSession = {
        ...s.session!,
        username: input.admin_username,
        full_name: input.admin_full_name,
      }
      return {
        next: { ...s, setupCompleted: true, institution: inst, session: sess },
        result: [inst, sess],
      }
    })
  },

  async getSession(): Promise<AuthSession | null> {
    if (isTauriRuntime()) return empApi.getSession()
    return readBrowserState().session
  },

  async login(username: string, password: string): Promise<AuthSession> {
    if (isTauriRuntime()) return empApi.login(username, password)
    if (!username.trim() || password.length < 4) {
      throw new Error('Enter username and password (min 4 characters in preview).')
    }
    return mutateBrowserState((s) => {
      const matched = s.users.find((u) => u.username.toLowerCase() === username.trim().toLowerCase())
      const sess: AuthSession = {
        user_id: matched?.id ?? 'usr-1',
        institution_id: s.institution.id,
        username: matched?.username ?? username.trim(),
        full_name: matched?.full_name ?? username.trim(),
        roles: matched?.roles ?? ['owner_director'],
        permissions: s.roles[0]?.permissions ?? [],
        must_change_password: false,
      }
      const audit: AuditEventView = {
        id: `aud-${Date.now()}`,
        actor_username: sess.username,
        event_type: 'login',
        entity_type: 'auth_session',
        entity_id: sess.user_id,
        summary_json: JSON.stringify({ mode: 'browser_preview' }),
        occurred_at: `${nowIso().slice(0, 19).replace('T', ' ')} UTC`,
      }
      return {
        next: { ...s, session: sess, auditEvents: [audit, ...s.auditEvents] },
        result: sess,
      }
    })
  },

  async logout(): Promise<void> {
    if (isTauriRuntime()) return empApi.logout()
    mutateBrowserState((s) => ({ next: { ...s, session: null }, result: undefined }))
  },

  async logAuditEvent(eventType: string, entityType: string, entityId: string | null, summary: Record<string, unknown>): Promise<void> {
    if (isTauriRuntime()) return
    mutateBrowserState((s) => {
      const entry: AuditEventView = {
        id: `aud-${Date.now()}`,
        actor_username: s.session?.username ?? 'system',
        event_type: eventType,
        entity_type: entityType,
        entity_id: entityId,
        summary_json: JSON.stringify(summary),
        occurred_at: `${nowIso().slice(0, 19).replace('T', ' ')} UTC`,
      }
      return {
        next: {
          ...s,
          auditEvents: [entry, ...s.auditEvents],
          journalStats: {
            ...s.journalStats,
            total_entries: s.journalStats.total_entries + 1,
            pending_entries: s.journalStats.pending_entries + 1,
          },
          cloudStatus: {
            ...s.cloudStatus,
            pending_changes: s.cloudStatus.pending_changes + 1,
          },
        },
        result: undefined,
      }
    })
  },

  async getLicenceStatus(activeStudentCountFallback = 4): Promise<EntitlementSnapshot> {
    if (isTauriRuntime()) return empApi.getLicenceStatus()
    const s = readBrowserState()
    const limit = s.licence?.student_capacity ?? 0
    const band = evaluateCapacityBand(activeStudentCountFallback, limit, Boolean(s.licence))
    return {
      licence_valid: Boolean(s.licence),
      licence: s.licence,
      edition: s.licence?.edition ?? s.institution.edition_scope,
      enabled_editions: s.licence?.enabled_editions ?? ['early_childhood', 'primary', 'secondary', 'higher_ed'],
      enabled_modules: s.licence?.modules ?? [],
      student_capacity_limit: limit,
      active_student_count: activeStudentCountFallback,
      capacity_remaining: band.remaining,
      capacity_status: band.status,
      can_create_student: band.canCreateStudent,
      fingerprint_matched: s.licence?.fingerprint_match.tolerant_ok ?? true,
      cloud_active: s.cloudStatus.cloud_entitlement.status === 'active',
      cloud_package: s.cloudStatus.cloud_entitlement.package_code ?? 'none',
      mobile_access_included: Boolean(s.cloudStatus.cloud_entitlement.mobile_access_included),
      ai_active: s.aiBalance.status === 'active',
      ai_agents: s.aiBalance.enabled_agents,
      ai_credits_remaining: s.aiBalance.credits_remaining,
    }
  },

  async updateMockStudentCapacityLimit(nextCapacity: number): Promise<void> {
    if (isTauriRuntime()) return
    mutateBrowserState((s) => {
      if (!s.licence) return { next: s, result: undefined }
      return {
        next: {
          ...s,
          licence: { ...s.licence, student_capacity: Math.max(1, nextCapacity) },
        },
        result: undefined,
      }
    })
  },

  async generateOfflineRequest(licenceKey: string, institutionName: string): Promise<OfflineActivationRequestFile> {
    if (isTauriRuntime()) return empApi.generateOfflineRequest(licenceKey, institutionName)
    return {
      schema_version: 1,
      licence_key: licenceKey.trim() || 'EMP-UG-DEMO-1000-2025',
      institution_name: institutionName.trim() || 'LMSTICK Academy',
      installation_id: 'browser-preview-01',
      device_fingerprint_hash: 'sha256:88a1c30e4b9d7f01a2e45f9c1204b120',
      machine_label: 'ADMIN-OFFICE-PC',
      generated_at: nowIso(),
    }
  },

  async importOfflineResponse(envelopeJson: string): Promise<CachedLicenceSummary> {
    if (isTauriRuntime()) return empApi.importOfflineResponse(envelopeJson)
    const parsed = JSON.parse(envelopeJson) as { certificate?: Partial<CachedLicenceSummary> }
    if (!parsed.certificate?.licence_id) {
      throw new Error('Invalid .emp-lic envelope JSON (missing certificate.licence_id).')
    }
    return mutateBrowserState((s) => {
      const updated: CachedLicenceSummary = {
        licence_id: parsed.certificate?.licence_id ?? 'EDU-UG-0000128',
        institution_id: parsed.certificate?.institution_id ?? s.institution.id,
        installation_id: parsed.certificate?.installation_id ?? 'browser-preview-01',
        edition: parsed.certificate?.edition ?? 'institution_suite',
        enabled_editions: parsed.certificate?.enabled_editions ?? ['early_childhood', 'primary', 'secondary', 'higher_ed'],
        modules: parsed.certificate?.modules ?? ['people', 'attendance', 'academics', 'finance'],
        student_capacity: parsed.certificate?.student_capacity ?? 1000,
        max_installations: parsed.certificate?.max_installations ?? 1,
        updates: 'lifetime',
        issued_at: parsed.certificate?.issued_at ?? nowIso(),
        activated_at: nowIso(),
        last_verified_at: nowIso(),
        signature_valid: true,
        fingerprint_match: { matched_components: 4, total_components: 4, tolerant_ok: true },
      }
      return { next: { ...s, licence: updated }, result: updated }
    })
  },

  async activateOnline(apiBaseUrl: string, licenceKey: string, institutionName: string): Promise<CachedLicenceSummary> {
    if (isTauriRuntime()) return empApi.activateOnline(apiBaseUrl, licenceKey, institutionName)
    if (!licenceKey.trim()) throw new Error('Enter a valid EMP licence key.')
    return mutateBrowserState((s) => {
      const updated: CachedLicenceSummary = {
        ...(s.licence ?? createInitialBrowserState().licence!),
        licence_id: licenceKey.trim().toUpperCase(),
        activated_at: nowIso(),
        last_verified_at: nowIso(),
      }
      return {
        next: {
          ...s,
          institution: { ...s.institution, name: institutionName.trim() || s.institution.name },
          licence: updated,
        },
        result: updated,
      }
    })
  },

  // Early Childhood
  async getEcData(): Promise<BrowserEcState> {
    if (!isTauriRuntime()) return readBrowserState().ec
    const today = nowIso().slice(0, 10)
    const [domains, pickups, milestones, careLogs, allergies] = await Promise.all([
      empApi.listEcDomains(),
      empApi.listEcPickups(today),
      empApi.listEcMilestones(),
      empApi.listEcCareLogs(),
      empApi.listEcAllergies(),
    ])
    return { domains, pickups, milestones, careLogs, allergies, guardiansByStudent: {} }
  },

  async listStudentGuardians(studentId: string): Promise<GuardianView[]> {
    if (isTauriRuntime()) return empApi.listGuardians(studentId)
    const s = readBrowserState()
    return s.ec.guardiansByStudent[studentId] ?? [
      {
        id: `g-def-${studentId}`,
        full_name: 'Registered Parent / Guardian',
        phone_primary: '+256 700 000 001',
        email: null,
        relationship: 'Parent',
        is_pickup_authorised: true,
        is_financially_responsible: true,
        verification_status: 'school_verified',
      },
    ]
  },

  async recordEcPickup(input: {
    student_id: string
    student_name: string
    action: 'check_in' | 'check_out'
    guardian_id: string | null
    pickup_person_name: string | null
    verification_method: 'authorised_list' | 'temp_code'
    notes: string | null
  }): Promise<EcPickupLogView> {
    const today = nowIso().slice(0, 10)
    if (isTauriRuntime()) {
      return empApi.recordEcPickup({
        student_id: input.student_id,
        log_date: today,
        action: input.action,
        guardian_id: input.guardian_id,
        pickup_person_name: input.pickup_person_name,
        pickup_person_id_ref: input.verification_method === 'temp_code' ? 'TEMP-VERIFIED' : null,
        verification_method: input.verification_method,
        notes: input.notes,
      })
    }
    return mutateBrowserState((s) => {
      if (input.action === 'check_out' && input.verification_method === 'authorised_list' && input.guardian_id) {
        const linked = s.ec.guardiansByStudent[input.student_id] ?? []
        const g = linked.find((item) => item.id === input.guardian_id)
        if (g && !g.is_pickup_authorised) {
          throw new Error(`${g.full_name} is NOT marked pickup-authorised. Use an authorised guardian or verified Temp Code.`)
        }
      }
      const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      const entry: EcPickupLogView = {
        id: `pk-${Date.now()}`,
        student_id: input.student_id,
        student_name: input.student_name,
        log_date: today,
        checked_in_at: input.action === 'check_in' ? timeNow : null,
        checked_out_at: input.action === 'check_out' ? timeNow : null,
        pickup_person_name: input.pickup_person_name,
        verification_method: input.verification_method,
        notes: input.notes,
      }
      return {
        next: { ...s, ec: { ...s.ec, pickups: [entry, ...s.ec.pickups] } },
        result: entry,
      }
    })
  },

  async recordEcMilestone(input: {
    student_id: string
    student_name: string
    domain_id: string
    domain_name: string
    milestone_text: string
    rating: string
    caregiver_note: string | null
  }): Promise<EcMilestoneView> {
    const today = nowIso().slice(0, 10)
    if (isTauriRuntime()) {
      const boot = await empApi.getBootstrapStatus()
      return empApi.recordEcMilestone({
        student_id: input.student_id,
        term_id: boot.active_term?.id ?? 'trm-2',
        domain_id: input.domain_id,
        milestone_text: input.milestone_text,
        rating: input.rating,
        caregiver_note: input.caregiver_note,
        observed_at: today,
      })
    }
    return mutateBrowserState((s) => {
      const entry: EcMilestoneView = {
        id: `ms-${Date.now()}`,
        student_id: input.student_id,
        student_name: input.student_name,
        domain_name: input.domain_name,
        milestone_text: input.milestone_text,
        rating: input.rating,
        caregiver_note: input.caregiver_note,
        observed_at: today,
      }
      return {
        next: { ...s, ec: { ...s.ec, milestones: [entry, ...s.ec.milestones] } },
        result: entry,
      }
    })
  },

  async recordEcCareLog(input: {
    student_id: string
    student_name: string
    meals_note: string | null
    nap_minutes: number | null
    mood: string | null
    incident_note: string | null
  }): Promise<EcCareLogView> {
    const today = nowIso().slice(0, 10)
    if (isTauriRuntime()) {
      return empApi.recordEcCareLog({
        student_id: input.student_id,
        log_date: today,
        meals_note: input.meals_note,
        nap_minutes: input.nap_minutes,
        toileting_note: null,
        mood: input.mood,
        incident_note: input.incident_note,
      })
    }
    return mutateBrowserState((s) => {
      const entry: EcCareLogView = {
        id: `cl-${Date.now()}`,
        student_id: input.student_id,
        student_name: input.student_name,
        log_date: today,
        meals_json: input.meals_note,
        nap_minutes: input.nap_minutes,
        mood: input.mood,
        incident_note: input.incident_note,
      }
      return {
        next: { ...s, ec: { ...s.ec, careLogs: [entry, ...s.ec.careLogs] } },
        result: entry,
      }
    })
  },

  async addEcAllergy(input: {
    student_id: string
    student_name: string
    category: string
    title: string
    severity: string
    action_plan: string
  }): Promise<EcAllergyView> {
    if (isTauriRuntime()) {
      return empApi.addEcAllergy({
        student_id: input.student_id,
        category: input.category,
        title: input.title,
        severity: input.severity,
        action_plan: input.action_plan,
      })
    }
    return mutateBrowserState((s) => {
      const entry: EcAllergyView = {
        id: `alg-${Date.now()}`,
        student_id: input.student_id,
        student_name: input.student_name,
        category: input.category,
        title: input.title,
        severity: input.severity,
        action_plan: input.action_plan,
      }
      return {
        next: { ...s, ec: { ...s.ec, allergies: [entry, ...s.ec.allergies] } },
        result: entry,
      }
    })
  },

  // Higher Education
  async getHigherEdState(): Promise<BrowserHigherEdState> {
    if (isTauriRuntime()) {
      const catalogue = await empApi.listHigherEdCatalogue()
      return { catalogue, registrations: [], clearances: {} }
    }
    return readBrowserState().higherEd
  },

  async createFaculty(code: string, name: string): Promise<void> {
    if (isTauriRuntime()) {
      await empApi.createFaculty(code, name)
      return
    }
    mutateBrowserState((s) => ({
      next: {
        ...s,
        higherEd: {
          ...s.higherEd,
          catalogue: {
            ...s.higherEd.catalogue,
            faculties: [...s.higherEd.catalogue.faculties, { id: `fac-${Date.now()}`, code: code.toUpperCase(), name }],
          },
        },
      },
      result: undefined,
    }))
  },

  async createDepartment(facultyId: string, code: string, name: string): Promise<void> {
    if (isTauriRuntime()) {
      await empApi.createDepartment(facultyId, code, name)
      return
    }
    mutateBrowserState((s) => ({
      next: {
        ...s,
        higherEd: {
          ...s.higherEd,
          catalogue: {
            ...s.higherEd.catalogue,
            departments: [
              ...s.higherEd.catalogue.departments,
              { id: `dept-${Date.now()}`, faculty_id: facultyId, code: code.toUpperCase(), name },
            ],
          },
        },
      },
      result: undefined,
    }))
  },

  async createCourse(input: {
    department_id: string
    code: string
    title: string
    credit_units_x100: number
    is_core: boolean
  }): Promise<void> {
    if (isTauriRuntime()) {
      await empApi.createCourse(input)
      return
    }
    mutateBrowserState((s) => ({
      next: {
        ...s,
        higherEd: {
          ...s.higherEd,
          catalogue: {
            ...s.higherEd.catalogue,
            courses: [
              ...s.higherEd.catalogue.courses,
              { id: `crs-${Date.now()}`, ...input, code: input.code.toUpperCase() },
            ],
          },
        },
      },
      result: undefined,
    }))
  },

  async registerCourse(studentId: string, courseId: string, programmeId: string | null): Promise<CourseRegistrationView> {
    if (isTauriRuntime()) return empApi.registerCourse(studentId, courseId, programmeId)
    return mutateBrowserState((s) => {
      const course = s.higherEd.catalogue.courses.find((c) => c.id === courseId)
      if (!course) throw new Error('Selected course unit not found.')
      const already = s.higherEd.registrations.some(
        (r) => r.student_id === studentId && r.course_id === courseId
      )
      if (already) throw new Error(`${course.code} is already registered for this student.`)
      const prog = s.higherEd.catalogue.programmes.find((p) => p.id === programmeId) ?? s.higherEd.catalogue.programmes[0]
      const currentCreditsX100 = s.higherEd.registrations
        .filter((r) => r.student_id === studentId && r.registration_status === 'registered')
        .reduce((sum, r) => sum + r.credit_units_x100, 0)
      if (prog && currentCreditsX100 + course.credit_units_x100 > prog.max_credits_per_semester * 100) {
        throw new Error(`Semester credit limit exceeded (max ${prog.max_credits_per_semester} CU for ${prog.code}).`)
      }
      const nextReg: CourseRegistrationView = {
        id: `reg-${Date.now()}`,
        student_id: studentId,
        course_id: course.id,
        course_code: course.code,
        course_title: course.title,
        credit_units_x100: course.credit_units_x100,
        registration_status: 'registered',
        final_grade: null,
        grade_points_x100: null,
      }
      return {
        next: {
          ...s,
          higherEd: { ...s.higherEd, registrations: [nextReg, ...s.higherEd.registrations] },
        },
        result: nextReg,
      }
    })
  },

  async recordCourseGrade(registrationId: string, scoreX100: number): Promise<CourseRegistrationView> {
    if (isTauriRuntime()) return empApi.recordCourseGrade(registrationId, scoreX100)
    return mutateBrowserState((s) => {
      const { grade, pointsX100 } = computePointsX100(scoreX100)
      let updatedRow: CourseRegistrationView | null = null
      const nextRegs = s.higherEd.registrations.map((r) => {
        if (r.id !== registrationId) return r
        updatedRow = {
          ...r,
          registration_status: pointsX100 >= 200 ? 'completed' : 'retake',
          final_grade: grade,
          grade_points_x100: pointsX100,
        }
        return updatedRow
      })
      if (!updatedRow) throw new Error('Registration record not found.')
      return {
        next: { ...s, higherEd: { ...s.higherEd, registrations: nextRegs } },
        result: updatedRow,
      }
    })
  },

  async computeStanding(studentId: string): Promise<AcademicStandingView> {
    if (isTauriRuntime()) return empApi.computeStanding(studentId)
    const s = readBrowserState()
    const graded = s.higherEd.registrations.filter(
      (r) => r.student_id === studentId && r.grade_points_x100 !== null
    )
    const totalUnits = graded.reduce((sum, r) => sum + r.credit_units_x100, 0)
    const weightedPoints = graded.reduce(
      (sum, r) => sum + ((r.grade_points_x100 ?? 0) * r.credit_units_x100) / 100,
      0
    )
    const cgpaX100 = totalUnits > 0 ? Math.round((weightedPoints / totalUnits) * 100) : 0
    const earnedX100 = graded
      .filter((r) => (r.grade_points_x100 ?? 0) >= 200)
      .reduce((sum, r) => sum + r.credit_units_x100, 0)
    const standing =
      cgpaX100 >= 440
        ? 'deans_list'
        : cgpaX100 >= 200 || totalUnits === 0
          ? 'good_standing'
          : 'academic_probation'
    return {
      student_id: studentId,
      semester_gpa_x100: cgpaX100,
      cgpa_x100: cgpaX100,
      credits_earned_x100: earnedX100,
      standing,
    }
  },

  async checkGraduationClearance(
    studentId: string,
    programmeId: string,
    unpaidFeeBalance: number
  ): Promise<GraduationClearanceView> {
    if (isTauriRuntime()) return empApi.checkGraduationClearance(studentId, programmeId)
    const s = readBrowserState()
    const prog = s.higherEd.catalogue.programmes.find((p) => p.id === programmeId)
    const standing = await this.computeStanding(studentId)
    const minReqX100 = (prog?.min_credits_graduation ?? 120) * 100
    const financeCleared = unpaidFeeBalance <= 0
    const academicCleared = standing.credits_earned_x100 >= minReqX100
    return {
      student_id: studentId,
      programme_id: programmeId,
      credits_completed_x100: standing.credits_earned_x100,
      min_credits_required_x100: minReqX100,
      unpaid_balance_minor: unpaidFeeBalance,
      finance_cleared: financeCleared,
      academic_cleared: academicCleared,
      overall_status: financeCleared && academicCleared ? 'cleared' : 'pending_clearance',
    }
  },

  async issueTranscript(studentId: string, programmeId: string | null): Promise<TranscriptView> {
    if (isTauriRuntime()) return empApi.issueTranscript(studentId, programmeId)
    const standing = await this.computeStanding(studentId)
    const s = readBrowserState()
    const courses = s.higherEd.registrations.filter((r) => r.student_id === studentId)
    return {
      id: `TRN-${Date.now().toString().slice(-6)}`,
      student_id: studentId,
      cgpa_x100: standing.cgpa_x100,
      credits_earned_x100: standing.credits_earned_x100,
      snapshot_json: JSON.stringify({ standing, courses }, null, 2),
      issued_at: nowIso(),
    }
  },

  // Backups & FR-102 Full Export
  async listBackups(): Promise<BackupRecordView[]> {
    if (isTauriRuntime()) return empApi.listBackups()
    return readBrowserState().backups
  },

  async createBackupNow(tier = 'daily'): Promise<BackupRecordView> {
    if (isTauriRuntime()) return empApi.createBackupNow(tier)
    return mutateBrowserState((s) => {
      const rec: BackupRecordView = {
        id: `bak-${Date.now()}`,
        tier,
        file_path: `SchoolData/backups/${tier}/emp-${nowIso().slice(0, 10)}-${Date.now().toString().slice(-4)}.empbak`,
        size_bytes: 18_540_000 + Math.round(Math.random() * 450_000),
        sha256: `${Date.now().toString(16)}a7f902c41e88b031d9a5543e211f89c044a29b7`,
        integrity_status: 'verified_ok',
        is_encrypted: false,
        created_at: `${nowIso().slice(0, 19).replace('T', ' ')} UTC`,
      }
      return { next: { ...s, backups: [rec, ...s.backups] }, result: rec }
    })
  },

  async exportFullInstitutionData(extraSnapshot?: Record<string, unknown>): Promise<FullExportResult> {
    if (isTauriRuntime()) return empApi.exportFullInstitutionData()
    const s = readBrowserState()
    const payload = {
      standard: 'FR-102 Open-Format Ungated Institution Export',
      exported_at: nowIso(),
      institution: s.institution,
      academic_calendar: { years: s.years, terms: s.terms },
      early_childhood: s.ec,
      higher_ed: s.higherEd,
      audit_events: s.auditEvents,
      ...(extraSnapshot ?? {}),
    }
    const json = JSON.stringify(payload, null, 2)
    if (typeof document !== 'undefined') {
      const blob = new Blob([json], { type: 'application/json;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `emp-full-export-${s.institution.id}-${nowIso().slice(0, 10)}.json`
      link.click()
      URL.revokeObjectURL(url)
    }
    await this.logAuditEvent('export', 'institution', s.institution.id, { ungated: true, rule: 'FR-102' })
    return {
      archive_path: `emp-full-export-${s.institution.id}-${nowIso().slice(0, 10)}.json`,
      size_bytes: json.length,
      table_row_counts: {
        ec_milestones: s.ec.milestones.length,
        higher_ed_courses: s.higherEd.catalogue.courses.length,
        audit_events: s.auditEvents.length,
      },
      document_count: 14,
      exported_at: nowIso(),
    }
  },

  // Cloud & Sync
  async getCloudStatus(): Promise<CloudStatusView> {
    if (isTauriRuntime()) return empApi.getCloudStatus()
    return readBrowserState().cloudStatus
  },

  async getCloudStorageUsage(): Promise<CloudStorageUsageView> {
    if (isTauriRuntime()) return empApi.getCloudStorageUsage()
    return readBrowserState().storageUsage
  },

  async resolveSyncConflict(conflictId: string, strategy: 'keep_server' | 'accept_client'): Promise<CloudStatusView> {
    if (isTauriRuntime()) {
      await empApi.resolveSyncConflict(conflictId, strategy)
      return empApi.getCloudStatus()
    }
    return mutateBrowserState((s) => {
      const remaining = s.cloudStatus.open_conflicts.filter((c) => c.id !== conflictId)
      const nextCloud: CloudStatusView = {
        ...s.cloudStatus,
        open_conflicts: remaining,
        last_synced_at: `${nowIso().slice(0, 19).replace('T', ' ')} UTC`,
      }
      return {
        next: {
          ...s,
          cloudStatus: nextCloud,
          journalStats: { ...s.journalStats, conflict_entries: remaining.length },
        },
        result: nextCloud,
      }
    })
  },

  async syncPushPullPreview(): Promise<CloudStatusView> {
    if (isTauriRuntime()) {
      await empApi.syncPushPending()
      await empApi.syncPullChanges()
      return empApi.getCloudStatus()
    }
    return mutateBrowserState((s) => {
      const nextCloud: CloudStatusView = {
        ...s.cloudStatus,
        last_push_seq: s.cloudStatus.last_push_seq + s.cloudStatus.pending_changes,
        last_pull_cursor: s.cloudStatus.last_pull_cursor + 3,
        pending_changes: 0,
        last_synced_at: `${nowIso().slice(0, 19).replace('T', ' ')} UTC`,
      }
      return {
        next: {
          ...s,
          cloudStatus: nextCloud,
          journalStats: {
            ...s.journalStats,
            acked_entries: s.journalStats.total_entries,
            pending_entries: 0,
          },
        },
        result: nextCloud,
      }
    })
  },

  // Updates
  async getUpdateStatus(): Promise<UpdateStatusView> {
    if (isTauriRuntime()) return empApi.getUpdateStatus()
    return readBrowserState().updateStatus
  },

  async saveUpdatePreferences(prefs: UpdatePreferences): Promise<UpdatePreferences> {
    if (isTauriRuntime()) return empApi.saveUpdatePreferences(prefs)
    return mutateBrowserState((s) => ({
      next: { ...s, updateStatus: { ...s.updateStatus, preferences: prefs } },
      result: prefs,
    }))
  },

  async checkOnlineUpdates(apiBaseUrl?: string, channel?: string): Promise<ReleaseManifest & { update_available: boolean }> {
    if (isTauriRuntime()) {
      const res = await empApi.checkOnlineUpdates(apiBaseUrl, channel)
      return { ...res.manifest, update_available: res.update_available }
    }
    return {
      version: '1.3.0',
      channel: channel ?? 'stable',
      platform: 'windows-x86_64',
      min_os: 'Windows 10 1809',
      min_schema_version: 4,
      download_url: 'https://releases.emp-ug.example/win-x64/emp-1.3.0.msi',
      sha256: 'b4e9f2018c6a12d84a90b7713e400a21c88130ef1903a4b9028c1124f9e20011',
      size_bytes: 46_820_000,
      release_notes_md: 'Adds MTN/Airtel MoMo batch matching & verified PLE/UCE JSON rule templates.',
      published_at: nowIso(),
      key_id: 'emp-upd-ed25519-2026-01',
      signature: 'ed25519:valid-verified-signature',
      update_available: true,
    }
  },

  async stageAndPrepareBrowserUpdate(version: string): Promise<UpdateHistoryItem> {
    return mutateBrowserState((s) => {
      const item: UpdateHistoryItem = {
        id: `upd-${Date.now()}`,
        from_version: s.updateStatus.current_version,
        to_version: version,
        channel: s.updateStatus.preferences.channel,
        source_mode: 'online',
        package_sha256: 'b4e9f2018c6a12d84a90b7713e400a21c88130ef1903a4b9028c1124f9e20011',
        pre_backup_path: 'SchoolData/backups/pre_migration/pre-update-1.3.0.empbak',
        staged_artifact_path: `SchoolData/updates/emp-${version}.emp-upd`,
        status: 'pre_backup_ready',
        release_notes_md: 'Verified Ed25519 manifest + pre-migration SQLite backup ready.',
        error_message: null,
        created_at: `${nowIso().slice(0, 19).replace('T', ' ')} UTC`,
        updated_at: `${nowIso().slice(0, 19).replace('T', ' ')} UTC`,
      }
      return {
        next: {
          ...s,
          updateStatus: {
            ...s.updateStatus,
            history: [item, ...s.updateStatus.history],
          },
        },
        result: item,
      }
    })
  },

  // Calendar, Users & Audit
  async listCalendar(): Promise<CalendarOverview> {
    if (isTauriRuntime()) return empApi.listCalendar()
    const s = readBrowserState()
    return { years: s.years, terms: s.terms }
  },

  async createYear(name: string, startDate: string, endDate: string): Promise<AcademicYearView> {
    if (isTauriRuntime()) return empApi.createYear(name, startDate, endDate)
    return mutateBrowserState((s) => {
      const yr: AcademicYearView = {
        id: `yr-${Date.now()}`,
        name,
        start_date: startDate,
        end_date: endDate,
        is_active: false,
      }
      return { next: { ...s, years: [...s.years, yr] }, result: yr }
    })
  },

  async createTerm(yearId: string, name: string, seq: number, start: string, end: string): Promise<TermView> {
    if (isTauriRuntime()) return empApi.createTerm(yearId, name, seq, start, end)
    return mutateBrowserState((s) => {
      const trm: TermView = {
        id: `trm-${Date.now()}`,
        academic_year_id: yearId,
        name,
        sequence_no: seq,
        start_date: start,
        end_date: end,
        is_active: false,
      }
      return { next: { ...s, terms: [...s.terms, trm] }, result: trm }
    })
  },

  async setActivePeriod(yearId: string, termId: string): Promise<void> {
    if (isTauriRuntime()) return empApi.setActivePeriod(yearId, termId)
    mutateBrowserState((s) => ({
      next: {
        ...s,
        years: s.years.map((y) => ({ ...y, is_active: y.id === yearId })),
        terms: s.terms.map((t) => ({ ...t, is_active: t.id === termId })),
      },
      result: undefined,
    }))
  },

  async listUsersAndRoles(): Promise<{ users: UserListItem[]; roles: RoleView[]; permissions: PermissionView[] }> {
    if (isTauriRuntime()) {
      const [users, roles, permissions] = await Promise.all([
        empApi.listUsers(),
        empApi.listRoles(),
        empApi.listPermissions(),
      ])
      return { users, roles, permissions }
    }
    const s = readBrowserState()
    return { users: s.users, roles: s.roles, permissions: s.permissions }
  },

  async createUser(input: { username: string; full_name: string; role_code: string; password: string }): Promise<UserListItem> {
    if (isTauriRuntime()) {
      return empApi.createUser({ ...input, email: null, phone: null })
    }
    return mutateBrowserState((s) => {
      const created: UserListItem = {
        id: `usr-${Date.now()}`,
        username: input.username,
        full_name: input.full_name,
        email: null,
        phone: null,
        is_active: true,
        must_change_password: false,
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: null,
        roles: [input.role_code],
      }
      return { next: { ...s, users: [...s.users, created] }, result: created }
    })
  },

  async listAuditAndJournal(): Promise<{ events: AuditEventView[]; stats: ChangeJournalStats }> {
    if (isTauriRuntime()) {
      const [events, stats] = await Promise.all([
        empApi.listAuditEvents('all', 100),
        empApi.getChangeJournalStats(),
      ])
      return { events, stats }
    }
    const s = readBrowserState()
    return { events: s.auditEvents, stats: s.journalStats }
  },

  // AI 6-Step Privacy Pipeline
  async getAiState(): Promise<{ balance: AiBalanceView; usage: AiUsageEntryView[] }> {
    if (isTauriRuntime()) {
      const [balance, usageRes] = await Promise.all([empApi.getAiBalance(), empApi.listAiUsage()])
      return { balance, usage: usageRes.entries }
    }
    const s = readBrowserState()
    return { balance: s.aiBalance, usage: s.aiUsage }
  },

  async prepareAiPreview(input: {
    agent_code: AiAgentCode
    edition_domain: string
    prompt: string
    knownStudentNames?: string[]
  }): Promise<PreparedAiPreview> {
    if (isTauriRuntime()) {
      return empApi.prepareAiPreview({
        agent_code: input.agent_code,
        edition_domain: input.edition_domain,
        prompt: input.prompt,
      })
    }
    let redacted = input.prompt
    let count = 0
    for (const fullName of input.knownStudentNames ?? []) {
      const trimmed = fullName.trim()
      if (trimmed && redacted.toLowerCase().includes(trimmed.toLowerCase())) {
        count += 1
        redacted = redacted.replace(new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), `[STUDENT_${String(count).padStart(2, '0')}]`)
      }
    }
    const phoneRegex = /(\+?\d[\d\s\-()]{7,}\d)/g
    if (phoneRegex.test(redacted)) {
      count += 1
      redacted = redacted.replace(phoneRegex, '[PHONE_REDACTED]')
    }
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g
    if (emailRegex.test(redacted)) {
      count += 1
      redacted = redacted.replace(emailRegex, '[EMAIL_REDACTED]')
    }
    return {
      agent_code: input.agent_code,
      edition_domain: input.edition_domain,
      redacted_prompt: redacted,
      redaction_count: count,
      structured_context_json: {
        edition_domain: input.edition_domain,
        agent: input.agent_code,
        deterministic_source: 'local_school_records',
        pii_stripped: true,
      },
      estimated_credits: 3,
      requires_ec_acknowledgement: input.edition_domain === 'early_childhood',
      data_disclosure_summary: `Only pseudonymised prompt text and aggregate edition counts for ${input.edition_domain} will be sent to the AI Gateway. Raw student names, phone numbers, and ledger line items remain strictly local.`,
    }
  },

  async executeAiQuery(input: {
    agent_code: AiAgentCode
    edition_domain: string
    prompt: string
    user_consented: boolean
    child_privacy_acknowledged: boolean
  }): Promise<AiQueryResultView> {
    if (isTauriRuntime()) {
      return empApi.executeAiQuery(input)
    }
    if (!input.user_consented) {
      throw new Error('Explicit user consent is required before sending pseudonymised data.')
    }
    if (input.edition_domain === 'early_childhood' && !input.child_privacy_acknowledged) {
      throw new Error('Early Childhood strict child-privacy acknowledgement is required.')
    }
    return mutateBrowserState((s) => {
      const nextRemaining = Math.max(0, s.aiBalance.credits_remaining - 3)
      const nextBalance: AiBalanceView = {
        ...s.aiBalance,
        credits_remaining: nextRemaining,
        monthly_credits_used: s.aiBalance.monthly_credits_used + 3,
      }
      const nextEntry: AiUsageEntryView = {
        id: `aiu-${Date.now()}`,
        entry_type: 'debit',
        agent_code: input.agent_code,
        model_used: 'litellm/emp-advisory-v1',
        credits_charged: 3,
        balance_after: nextRemaining,
        occurred_at: `${nowIso().slice(0, 19).replace('T', ' ')} UTC`,
      }
      const responseText = [
        `Advisory Summary (${input.agent_code.toUpperCase()} · ${input.edition_domain.replace('_', ' ').toUpperCase()})`,
        '',
        `1. Grounded Check: Verified against local records without transmitting raw student PII.`,
        `2. Focus Area: Based on your pseudonymised query ("${input.prompt.slice(0, 80)}${input.prompt.length > 80 ? '...' : ''}"), prioritise reviewing flagged continuous assessment scores and clearing open moderation locks before issuing term report cards.`,
        `3. Recommended Action: Export the filtered class summary for department review and record parent circular drafts offline if internet connectivity is intermittent.`,
      ].join('\n')
      return {
        next: {
          ...s,
          aiBalance: nextBalance,
          aiUsage: [nextEntry, ...s.aiUsage],
        },
        result: {
          response_text: responseText,
          ai_generated_advisory: true,
          credits_charged: 3,
          credits_remaining: nextRemaining,
          model_tier: 'standard',
          model_used: 'litellm/emp-advisory-v1',
          retrieved_sources: [`school_policy_${input.edition_domain}.md`, 'local_aggregates_snapshot'],
        },
      }
    })
  },

  // ---------------------------------------------------------------------------
  // People & Admissions (Tauri SQLite + Browser Audit/Preview)
  // ---------------------------------------------------------------------------
  async listStudents(edition?: string): Promise<StudentView[]> {
    if (isTauriRuntime()) return empApi.listStudents(edition)
    return []
  },

  async createStudent(input: {
    admission_no: string | null
    first_name: string
    last_name: string
    other_names: string | null
    date_of_birth: string | null
    gender: string | null
    edition: string
    class_id: string | null
    admission_date: string
    medical_notes: string | null
    special_needs_notes: string | null
  }): Promise<StudentView> {
    if (isTauriRuntime()) return empApi.createStudent(input)
    return mutateBrowserState((s) => {
      const id = `stu-${Date.now()}`
      const created: StudentView = {
        id,
        admission_no: input.admission_no ?? `ADM-${Math.floor(1000 + Math.random() * 9000)}`,
        first_name: input.first_name,
        last_name: input.last_name,
        other_names: input.other_names,
        date_of_birth: input.date_of_birth,
        gender: input.gender,
        edition: input.edition,
        status: 'active',
        admission_date: input.admission_date,
        class_id: input.class_id,
      }
      return {
        next: appendBrowserAudit(s, 'create', 'student', id, { name: `${input.first_name} ${input.last_name}` }),
        result: created,
      }
    })
  },

  async createAndLinkGuardian(input: {
    student_id: string
    full_name: string
    phone_primary: string
    email: string | null
    relationship: string
    is_primary_contact: boolean
    is_pickup_authorised: boolean
    is_financially_responsible: boolean
  }): Promise<GuardianView> {
    if (isTauriRuntime()) return empApi.createAndLinkGuardian(input)
    return mutateBrowserState((s) => {
      const id = `grd-${Date.now()}`
      const created: GuardianView = {
        id,
        full_name: input.full_name,
        phone_primary: input.phone_primary,
        email: input.email,
        relationship: input.relationship,
        is_pickup_authorised: input.is_pickup_authorised,
        is_financially_responsible: input.is_financially_responsible,
        verification_status: 'verified',
      }
      const existing = s.ec.guardiansByStudent[input.student_id] ?? []
      const nextState = appendBrowserAudit(
        {
          ...s,
          ec: {
            ...s.ec,
            guardiansByStudent: {
              ...s.ec.guardiansByStudent,
              [input.student_id]: [...existing, created],
            },
          },
        },
        'create',
        'guardian',
        id,
        { student_id: input.student_id, full_name: input.full_name }
      )
      return { next: nextState, result: created }
    })
  },

  async listStaff(): Promise<StaffView[]> {
    if (isTauriRuntime()) return empApi.listStaff()
    return []
  },

  async createStaff(input: {
    staff_no: string | null
    full_name: string
    role_category: string
    phone: string | null
    email: string | null
    qualifications: string | null
  }): Promise<StaffView> {
    if (isTauriRuntime()) return empApi.createStaff(input)
    return mutateBrowserState((s) => {
      const id = `stf-${Date.now()}`
      const created: StaffView = {
        id,
        staff_no: input.staff_no ?? `STF-${Math.floor(100 + Math.random() * 900)}`,
        full_name: input.full_name,
        role_category: input.role_category,
        phone: input.phone,
        email: input.email,
        status: 'active',
      }
      return {
        next: appendBrowserAudit(s, 'create', 'staff', id, { full_name: input.full_name }),
        result: created,
      }
    })
  },

  async listAdmissions(): Promise<AdmissionView[]> {
    if (isTauriRuntime()) return empApi.listAdmissions()
    return []
  },

  async createAdmission(input: {
    first_name: string
    last_name: string
    date_of_birth: string | null
    gender: string | null
    target_edition: string
    target_class_or_programme_id: string | null
    notes: string | null
  }): Promise<AdmissionView> {
    if (isTauriRuntime()) return empApi.createAdmission(input)
    return mutateBrowserState((s) => {
      const id = `adm-${Date.now()}`
      const created: AdmissionView = {
        id,
        application_no: `APP-${Math.floor(1000 + Math.random() * 9000)}`,
        first_name: input.first_name,
        last_name: input.last_name,
        target_edition: input.target_edition,
        status: 'applied',
        admitted_student_id: null,
      }
      return {
        next: appendBrowserAudit(s, 'create', 'admission', id, { name: `${input.first_name} ${input.last_name}` }),
        result: created,
      }
    })
  },

  async enrolAdmission(admissionId: string): Promise<StudentView> {
    if (isTauriRuntime()) return empApi.enrolAdmission(admissionId)
    return mutateBrowserState((s) => {
      const id = `stu-${Date.now()}`
      const created: StudentView = {
        id,
        admission_no: `ADM-${Math.floor(1000 + Math.random() * 9000)}`,
        first_name: 'Admitted',
        last_name: 'Student',
        other_names: null,
        date_of_birth: null,
        gender: null,
        edition: s.institution.edition_scope,
        status: 'active',
        admission_date: nowIso().slice(0, 10),
        class_id: null,
      }
      return {
        next: appendBrowserAudit(s, 'enrol', 'admission', admissionId, { student_id: id }),
        result: created,
      }
    })
  },

  async previewStudentsCsv(csvText: string): Promise<CsvPreviewResult> {
    if (isTauriRuntime()) return empApi.previewStudentsCsv(csvText)
    const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    const rows = lines.slice(1).map((line, i) => {
      const [first_name = '', last_name = '', edition = 'secondary', gender = null, date_of_birth = null] = line.split(',').map((p) => p.trim())
      const valid = Boolean(first_name && last_name)
      return { line_number: i + 2, first_name, last_name, edition, gender, date_of_birth, valid, error: valid ? null : 'Missing first or last name' }
    })
    return { valid_count: rows.filter((r) => r.valid).length, error_count: rows.filter((r) => !r.valid).length, rows }
  },

  async commitStudentsCsv(csvText: string): Promise<StudentView[]> {
    if (isTauriRuntime()) return empApi.commitStudentsCsv(csvText)
    const preview = await empBridge.previewStudentsCsv(csvText)
    return mutateBrowserState((s) => {
      const created = preview.rows.filter((r) => r.valid).map((r, i) => ({
        id: `stu-csv-${Date.now()}-${i}`,
        admission_no: `ADM-${Math.floor(1000 + Math.random() * 9000)}`,
        first_name: r.first_name,
        last_name: r.last_name,
        other_names: null,
        date_of_birth: r.date_of_birth,
        gender: r.gender,
        edition: r.edition,
        status: 'active',
        admission_date: nowIso().slice(0, 10),
        class_id: null,
      }))
      return {
        next: appendBrowserAudit(s, 'csv_import', 'student', null, { count: created.length }),
        result: created,
      }
    })
  },

  async transitionStudent(input: {
    student_id: string
    event_type: string
    target_class_id: string | null
    target_academic_year_id: string | null
    reason: string
    effective_date: string
  }): Promise<void> {
    if (isTauriRuntime()) return empApi.transitionStudent(input)
    mutateBrowserState((s) => ({
      next: appendBrowserAudit(s, input.event_type, 'student', input.student_id, {
        target_class_id: input.target_class_id,
        reason: input.reason,
      }),
      result: undefined,
    }))
  },

  // ---------------------------------------------------------------------------
  // Attendance (Tauri SQLite + Browser Audit)
  // ---------------------------------------------------------------------------
  async markAttendanceBatch(input: {
    attendance_date: string
    session_code: string | null
    class_id: string | null
    marks: Array<{ student_id: string; status: string; absence_reason: string | null }>
  }): Promise<number> {
    if (isTauriRuntime()) return empApi.markAttendanceBatch(input)
    const sessionCode = input.session_code ?? 'morning'
    try {
      const key = 'emp.browserAttendance.v1'
      const raw = typeof window !== 'undefined' ? localStorage.getItem(key) : null
      const existing: AttendanceRecordView[] = raw ? (JSON.parse(raw) as AttendanceRecordView[]) : []
      const incomingIds = new Set(input.marks.map((m) => m.student_id))
      const filtered = existing.filter(
        (r) =>
          !(
            r.attendance_date === input.attendance_date &&
            r.session_code === sessionCode &&
            incomingIds.has(r.student_id)
          )
      )
      const nextRows: AttendanceRecordView[] = input.marks.map((m) => ({
        id: `att-${input.attendance_date}-${sessionCode}-${m.student_id}`,
        student_id: m.student_id,
        student_name: '',
        admission_no: '',
        attendance_date: input.attendance_date,
        session_code: sessionCode,
        status: m.status,
        absence_reason: m.absence_reason,
      }))
      if (typeof window !== 'undefined') {
        localStorage.setItem(key, JSON.stringify([...nextRows, ...filtered]))
      }
    } catch {
      // ignore storage errors
    }
    return mutateBrowserState((s) => ({
      next: appendBrowserAudit(s, 'attendance_batch', 'attendance', input.attendance_date, {
        count: input.marks.length,
        session_code: sessionCode,
      }),
      result: input.marks.length,
    }))
  },

  async listAttendanceByDate(attendanceDate: string): Promise<AttendanceRecordView[]> {
    if (isTauriRuntime()) return empApi.listAttendanceByDate(attendanceDate)
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem('emp.browserAttendance.v1') : null
      const all: AttendanceRecordView[] = raw ? (JSON.parse(raw) as AttendanceRecordView[]) : []
      return all.filter((r) => r.attendance_date === attendanceDate)
    } catch {
      return []
    }
  },

  async getAttendanceSummary(attendanceDate: string): Promise<AttendanceSummary> {
    if (isTauriRuntime()) return empApi.getAttendanceSummary(attendanceDate)
    const rows = await this.listAttendanceByDate(attendanceDate)
    return {
      total: rows.length,
      present: rows.filter((r) => r.status === 'present').length,
      absent: rows.filter((r) => r.status === 'absent').length,
      late: rows.filter((r) => r.status === 'late').length,
      excused: rows.filter((r) => r.status === 'excused').length,
    }
  },

  async listStaffAttendance(dateOrMonthPrefix: string): Promise<StaffAttendanceRecordView[]> {
    if (isTauriRuntime()) return empApi.staffAttendanceList(dateOrMonthPrefix)
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem('emp.browserStaffAttendance.v1') : null
      const all: StaffAttendanceRecordView[] = raw ? (JSON.parse(raw) as StaffAttendanceRecordView[]) : []
      return all.filter((r) => r.attendance_date.startsWith(dateOrMonthPrefix))
    } catch {
      return []
    }
  },

  async staffCheckIn(input: {
    staff_id: string
    staff_name?: string
    staff_no?: string
    attendance_date: string
    check_in_at: string
    status: 'present' | 'late'
    notes: string | null
  }): Promise<StaffAttendanceRecordView> {
    if (isTauriRuntime()) {
      return empApi.staffAttendanceCheckIn({
        staff_id: input.staff_id,
        attendance_date: input.attendance_date,
        check_in_at: input.check_in_at,
        status: input.status,
        notes: input.notes,
      })
    }
    const rec: StaffAttendanceRecordView = {
      id: `stf-att-${input.attendance_date}-${input.staff_id}`,
      staff_id: input.staff_id,
      staff_name: input.staff_name ?? 'Staff',
      staff_no: input.staff_no ?? 'STF',
      attendance_date: input.attendance_date,
      status: input.status,
      check_in_at: input.check_in_at,
      check_out_at: null,
      notes: input.notes,
    }
    try {
      const key = 'emp.browserStaffAttendance.v1'
      const raw = typeof window !== 'undefined' ? localStorage.getItem(key) : null
      const existing: StaffAttendanceRecordView[] = raw ? (JSON.parse(raw) as StaffAttendanceRecordView[]) : []
      const filtered = existing.filter(
        (r) => !(r.staff_id === input.staff_id && r.attendance_date === input.attendance_date)
      )
      if (typeof window !== 'undefined') localStorage.setItem(key, JSON.stringify([rec, ...filtered]))
    } catch {
      // ignore
    }
    return rec
  },

  async staffCheckOut(input: {
    staff_id: string
    attendance_date: string
    check_out_at: string
    notes: string | null
  }): Promise<StaffAttendanceRecordView> {
    if (isTauriRuntime()) return empApi.staffAttendanceCheckOut(input)
    const key = 'emp.browserStaffAttendance.v1'
    const raw = typeof window !== 'undefined' ? localStorage.getItem(key) : null
    const existing: StaffAttendanceRecordView[] = raw ? (JSON.parse(raw) as StaffAttendanceRecordView[]) : []
    const found = existing.find(
      (r) => r.staff_id === input.staff_id && r.attendance_date === input.attendance_date
    )
    if (!found) throw new Error('Cannot check out before checking in for this date.')
    const updated: StaffAttendanceRecordView = {
      ...found,
      check_out_at: input.check_out_at,
      notes: input.notes ?? found.notes,
    }
    const next = existing.map((r) => (r.id === found.id ? updated : r))
    if (typeof window !== 'undefined') localStorage.setItem(key, JSON.stringify(next))
    return updated
  },

  async staffCorrectAttendance(input: {
    staff_id: string
    staff_name?: string
    staff_no?: string
    attendance_date: string
    status: 'present' | 'late' | 'absent' | 'leave'
    check_in_at: string | null
    check_out_at: string | null
    reason: string
  }): Promise<StaffAttendanceRecordView> {
    if (isTauriRuntime()) {
      return empApi.staffAttendanceCorrect({
        staff_id: input.staff_id,
        attendance_date: input.attendance_date,
        status: input.status,
        check_in_at: input.check_in_at,
        check_out_at: input.check_out_at,
        reason: input.reason,
      })
    }
    const rec: StaffAttendanceRecordView = {
      id: `stf-att-${input.attendance_date}-${input.staff_id}`,
      staff_id: input.staff_id,
      staff_name: input.staff_name ?? 'Staff',
      staff_no: input.staff_no ?? 'STF',
      attendance_date: input.attendance_date,
      status: input.status,
      check_in_at: input.check_in_at,
      check_out_at: input.check_out_at,
      notes: input.reason,
    }
    const key = 'emp.browserStaffAttendance.v1'
    const raw = typeof window !== 'undefined' ? localStorage.getItem(key) : null
    const existing: StaffAttendanceRecordView[] = raw ? (JSON.parse(raw) as StaffAttendanceRecordView[]) : []
    const filtered = existing.filter(
      (r) => !(r.staff_id === input.staff_id && r.attendance_date === input.attendance_date)
    )
    if (typeof window !== 'undefined') localStorage.setItem(key, JSON.stringify([rec, ...filtered]))
    return rec
  },

  async staffCloseDay(
    attendanceDate: string,
    onLeaveStaffIds: string[],
    allStaff: Array<{ id: string; name: string; employeeNo: string }> = []
  ): Promise<number> {
    if (isTauriRuntime()) return empApi.staffAttendanceCloseDay(attendanceDate, onLeaveStaffIds)
    const key = 'emp.browserStaffAttendance.v1'
    const raw = typeof window !== 'undefined' ? localStorage.getItem(key) : null
    const existing: StaffAttendanceRecordView[] = raw ? (JSON.parse(raw) as StaffAttendanceRecordView[]) : []
    const seen = new Set(existing.filter((r) => r.attendance_date === attendanceDate).map((r) => r.staff_id))
    const leaveSet = new Set(onLeaveStaffIds)
    const added: StaffAttendanceRecordView[] = []
    for (const s of allStaff) {
      if (seen.has(s.id)) continue
      const onLeave = leaveSet.has(s.id)
      added.push({
        id: `stf-att-${attendanceDate}-${s.id}`,
        staff_id: s.id,
        staff_name: s.name,
        staff_no: s.employeeNo,
        attendance_date: attendanceDate,
        status: onLeave ? 'leave' : 'absent',
        check_in_at: null,
        check_out_at: null,
        notes: onLeave ? 'Approved leave (day close)' : 'No check-in recorded (day close)',
      })
    }
    if (typeof window !== 'undefined') localStorage.setItem(key, JSON.stringify([...added, ...existing]))
    return added.length
  },

  async payrollListRuns(): Promise<PayrollRunView[]> {
    if (isTauriRuntime()) return empApi.payrollListRuns()
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem('emp.browserPayrollRuns.v1') : null
      return raw ? (JSON.parse(raw) as PayrollRunView[]) : []
    } catch {
      return []
    }
  },

  async payrollListLines(runId: string): Promise<PayrollLineView[]> {
    if (isTauriRuntime()) return empApi.payrollListLines(runId)
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem('emp.browserPayrollLines.v1') : null
      const all: PayrollLineView[] = raw ? (JSON.parse(raw) as PayrollLineView[]) : []
      return all.filter((l) => l.payroll_run_id === runId)
    } catch {
      return []
    }
  },

  async payrollSaveDraftRun(periodMonth: string, lines: PayrollLineInput[]): Promise<PayrollRunView> {
    if (isTauriRuntime()) return empApi.payrollSaveDraftRun(periodMonth, lines)
    const runs = await this.payrollListRuns()
    const existing = runs.find((r) => r.period_month === periodMonth)
    if (existing && existing.status !== 'draft') {
      throw new Error(`Payroll for ${periodMonth} is already '${existing.status}' and locked.`)
    }
    const runId = existing?.id ?? `pay-${periodMonth}-${Date.now()}`
    const totalGross = lines.reduce((s, l) => s + l.gross_pay_minor, 0)
    const totalNet = lines.reduce((s, l) => s + l.net_pay_minor, 0)
    const run: PayrollRunView = {
      id: runId,
      period_month: periodMonth,
      status: 'draft',
      payment_method: null,
      expense_id: null,
      approved_at: null,
      paid_at: null,
      closed_at: null,
      total_gross_minor: totalGross,
      total_deductions_minor: Math.max(0, totalGross - totalNet),
      total_net_minor: totalNet,
      line_count: lines.length,
    }
    const nextRuns = [run, ...runs.filter((r) => r.id !== runId)]
    const rawLines = typeof window !== 'undefined' ? localStorage.getItem('emp.browserPayrollLines.v1') : null
    const prevLines: PayrollLineView[] = rawLines ? (JSON.parse(rawLines) as PayrollLineView[]) : []
    const nextLines: PayrollLineView[] = [
      ...lines.map((l, idx) => ({ ...l, id: `pl-${runId}-${idx}`, payroll_run_id: runId })),
      ...prevLines.filter((l) => l.payroll_run_id !== runId),
    ]
    if (typeof window !== 'undefined') {
      localStorage.setItem('emp.browserPayrollRuns.v1', JSON.stringify(nextRuns))
      localStorage.setItem('emp.browserPayrollLines.v1', JSON.stringify(nextLines))
    }
    return run
  },

  async payrollApproveRun(runId: string): Promise<PayrollRunView> {
    if (isTauriRuntime()) return empApi.payrollApproveRun(runId)
    const runs = await this.payrollListRuns()
    const target = runs.find((r) => r.id === runId)
    if (!target) throw new Error('Payroll run not found.')
    const updated: PayrollRunView = { ...target, status: 'approved', approved_at: nowIso() }
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        'emp.browserPayrollRuns.v1',
        JSON.stringify(runs.map((r) => (r.id === runId ? updated : r)))
      )
    }
    return updated
  },

  async payrollMarkPaid(runId: string, paymentMethod: string): Promise<PayrollRunView> {
    if (isTauriRuntime()) return empApi.payrollMarkPaid(runId, paymentMethod)
    const runs = await this.payrollListRuns()
    const target = runs.find((r) => r.id === runId)
    if (!target) throw new Error('Payroll run not found.')
    const updated: PayrollRunView = {
      ...target,
      status: 'paid',
      payment_method: paymentMethod,
      paid_at: nowIso(),
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        'emp.browserPayrollRuns.v1',
        JSON.stringify(runs.map((r) => (r.id === runId ? updated : r)))
      )
    }
    return updated
  },

  async payrollCloseRun(runId: string): Promise<PayrollRunView> {
    if (isTauriRuntime()) return empApi.payrollCloseRun(runId)
    const runs = await this.payrollListRuns()
    const target = runs.find((r) => r.id === runId)
    if (!target) throw new Error('Payroll run not found.')
    const updated: PayrollRunView = { ...target, status: 'closed', closed_at: nowIso() }
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        'emp.browserPayrollRuns.v1',
        JSON.stringify(runs.map((r) => (r.id === runId ? updated : r)))
      )
    }
    return updated
  },

  // ---------------------------------------------------------------------------
  // K-12 Academics & Marks (Tauri SQLite + Browser Audit)
  // ---------------------------------------------------------------------------
  async listAcademicsCatalogue(): Promise<AcademicsCatalogue> {
    if (isTauriRuntime()) return empApi.listAcademicsCatalogue()
    return { classes: [], subjects: [] }
  },

  async createClass(input: { edition: string; code: string; name: string; level_order: number }): Promise<ClassView> {
    if (isTauriRuntime()) return empApi.createClass(input)
    return mutateBrowserState((s) => {
      const created: ClassView = { id: `cls-${Date.now()}`, ...input }
      return { next: appendBrowserAudit(s, 'create', 'class', created.id, input), result: created }
    })
  },

  async createSubject(input: {
    edition: string
    code: string
    name: string
    is_compulsory: boolean
    subject_group: string | null
  }): Promise<SubjectView> {
    if (isTauriRuntime()) return empApi.createSubject(input)
    return mutateBrowserState((s) => {
      const created: SubjectView = { id: `sub-${Date.now()}`, ...input }
      return { next: appendBrowserAudit(s, 'create', 'subject', created.id, input), result: created }
    })
  },

  async listAssessments(): Promise<AssessmentView[]> {
    if (isTauriRuntime()) return empApi.listAssessments()
    return []
  },

  async createAssessment(input: {
    edition: string
    class_id: string | null
    subject_id: string | null
    name: string
    assessment_type: string
    max_score_x100: number
    weight_percent_x100: number
  }): Promise<AssessmentView> {
    if (isTauriRuntime()) return empApi.createAssessment(input)
    return mutateBrowserState((s) => {
      const created: AssessmentView = { id: `asm-${Date.now()}`, ...input }
      return { next: appendBrowserAudit(s, 'create', 'assessment', created.id, input), result: created }
    })
  },

  async saveAssessmentResults(
    assessmentId: string,
    entries: Array<{
      student_id: string
      raw_score_x100: number | null
      is_absent: boolean
      teacher_remark: string | null
    }>
  ): Promise<AssessmentResultView[]> {
    if (isTauriRuntime()) return empApi.saveAssessmentResults(assessmentId, entries)
    return mutateBrowserState((s) => {
      const results: AssessmentResultView[] = entries.map((e, idx) => ({
        id: `res-${Date.now()}-${idx}`,
        assessment_id: assessmentId,
        student_id: e.student_id,
        student_name: e.student_id,
        raw_score_x100: e.raw_score_x100,
        is_absent: e.is_absent,
        teacher_remark: e.teacher_remark,
        lock_status: 'draft',
        amendment_reason: null,
      }))
      return {
        next: appendBrowserAudit(s, 'save_results', 'assessment', assessmentId, { count: entries.length }),
        result: results,
      }
    })
  },

  async listAssessmentResults(assessmentId: string): Promise<AssessmentResultView[]> {
    if (isTauriRuntime()) return empApi.listAssessmentResults(assessmentId)
    return []
  },

  async lockAssessment(assessmentId: string, targetStatus: string): Promise<number> {
    if (isTauriRuntime()) return empApi.lockAssessment(assessmentId, targetStatus)
    return mutateBrowserState((s) => ({
      next: appendBrowserAudit(s, 'lock', 'assessment', assessmentId, { target_status: targetStatus }),
      result: 1,
    }))
  },

  async amendLockedResult(resultId: string, newScoreX100: number, reason: string): Promise<void> {
    if (isTauriRuntime()) return empApi.amendLockedResult(resultId, newScoreX100, reason)
    mutateBrowserState((s) => ({
      next: appendBrowserAudit(s, 'amend', 'assessment_result', resultId, { new_score_x100: newScoreX100, reason }),
      result: undefined,
    }))
  },

  async generateReportCard(
    studentId: string,
    teacherComment: string | null,
    headteacherComment: string | null
  ): Promise<ReportCardView> {
    if (isTauriRuntime()) return empApi.generateReportCard(studentId, teacherComment, headteacherComment)
    return mutateBrowserState((s) => {
      const created: ReportCardView = {
        id: `rc-${Date.now()}`,
        student_id: studentId,
        student_name: studentId,
        edition: s.institution.edition_scope,
        summary_json: JSON.stringify({
          term_name: s.terms.find((t) => t.is_active)?.name ?? 'Term 2',
          teacher_comment: teacherComment,
          headteacher_comment: headteacherComment,
        }),
        status: 'draft',
        published_at: null,
      }
      return {
        next: appendBrowserAudit(s, 'generate', 'report_card', created.id, { student_id: studentId }),
        result: created,
      }
    })
  },

  async listReportCards(): Promise<ReportCardView[]> {
    if (isTauriRuntime()) return empApi.listReportCards()
    return []
  },

  // ---------------------------------------------------------------------------
  // Finance (Tauri SQLite + Browser Audit)
  // ---------------------------------------------------------------------------
  async listFeeStructures(): Promise<FeeStructureView[]> {
    if (isTauriRuntime()) return empApi.listFeeStructures()
    return []
  },

  async createFeeStructure(input: {
    edition: string
    item_name: string
    amount_minor: number
    is_mandatory: boolean
  }): Promise<FeeStructureView> {
    if (isTauriRuntime()) return empApi.createFeeStructure(input)
    return mutateBrowserState((s) => {
      const created: FeeStructureView = {
        id: `fs-${Date.now()}`,
        currency_code: s.institution.currency_code,
        ...input,
      }
      return { next: appendBrowserAudit(s, 'create', 'fee_structure', created.id, input), result: created }
    })
  },

  async listInvoices(): Promise<InvoiceView[]> {
    if (isTauriRuntime()) return empApi.listInvoices()
    return []
  },

  async createInvoice(input: {
    student_id: string
    guardian_id: string | null
    due_date: string | null
    lines: Array<{
      fee_structure_id: string | null
      description: string
      quantity: number
      unit_amount_minor: number
    }>
  }): Promise<InvoiceView> {
    if (isTauriRuntime()) return empApi.createInvoice(input)
    return mutateBrowserState((s) => {
      const total = input.lines.reduce((sum, l) => sum + l.quantity * l.unit_amount_minor, 0)
      const created: InvoiceView = {
        id: `inv-${Date.now()}`,
        invoice_no: `INV-${Math.floor(1000 + Math.random() * 9000)}`,
        student_id: input.student_id,
        student_name: input.student_id,
        issue_date: nowIso().slice(0, 10),
        due_date: input.due_date,
        total_minor: total,
        paid_minor: 0,
        balance_minor: total,
        currency_code: s.institution.currency_code,
        status: 'unpaid',
      }
      return {
        next: appendBrowserAudit(s, 'create', 'invoice', created.id, { student_id: input.student_id, total_minor: total }),
        result: created,
      }
    })
  },

  async recordPayment(input: {
    invoice_id: string
    amount_minor: number
    payment_method: string
    external_reference: string | null
  }): Promise<ReceiptView> {
    if (isTauriRuntime()) return empApi.recordPayment(input)
    return mutateBrowserState((s) => {
      const created: ReceiptView = {
        receipt_id: `rct-${Date.now()}`,
        receipt_no: `RCT-${Math.floor(1000 + Math.random() * 9000)}`,
        payment_id: `pay-${Date.now()}`,
        invoice_id: input.invoice_id,
        amount_minor: input.amount_minor,
        currency_code: s.institution.currency_code,
        payment_method: input.payment_method,
        external_reference: input.external_reference,
        issued_at: nowIso(),
      }
      return {
        next: appendBrowserAudit(s, 'payment', 'invoice', input.invoice_id, {
          amount_minor: input.amount_minor,
          method: input.payment_method,
        }),
        result: created,
      }
    })
  },

  async voidFinancialRecord(targetType: string, targetId: string, reason: string): Promise<void> {
    if (isTauriRuntime()) return empApi.voidFinancialRecord(targetType, targetId, reason)
    mutateBrowserState((s) => ({
      next: appendBrowserAudit(s, 'void', targetType, targetId, { reason }),
      result: undefined,
    }))
  },

  async getFinanceSummary(): Promise<FinanceSummaryView> {
    if (isTauriRuntime()) return empApi.getFinanceSummary()
    return {
      currency_code: 'UGX',
      total_billed_minor: 0,
      total_collected_minor: 0,
      total_outstanding_minor: 0,
      total_expenses_minor: 0,
    }
  },

  async listExpenses(): Promise<ExpenseView[]> {
    if (isTauriRuntime()) return empApi.listExpenses()
    return []
  },

  async recordExpense(input: {
    category: string
    payee: string
    description: string
    amount_minor: number
    payment_method: string
    expense_date: string
    is_petty_cash: boolean
  }): Promise<ExpenseView> {
    if (isTauriRuntime()) return empApi.recordExpense(input)
    return mutateBrowserState((s) => {
      const created: ExpenseView = {
        id: `exp-${Date.now()}`,
        category: input.category,
        payee: input.payee,
        description: input.description,
        amount_minor: input.amount_minor,
        currency_code: s.institution.currency_code,
        expense_date: input.expense_date,
        status: 'recorded',
      }
      return {
        next: appendBrowserAudit(s, 'create', 'expense', created.id, {
          category: input.category,
          amount_minor: input.amount_minor,
        }),
        result: created,
      }
    })
  },

  async reconcileCsv(sourceType: string, providerName: string, csvText: string): Promise<ReconciliationRowView[]> {
    if (isTauriRuntime()) return empApi.reconcileCsv(sourceType, providerName, csvText)
    return mutateBrowserState((s) => ({
      next: appendBrowserAudit(s, 'reconcile_csv', 'finance', null, { source_type: sourceType, provider_name: providerName }),
      result: [],
    }))
  },
}
