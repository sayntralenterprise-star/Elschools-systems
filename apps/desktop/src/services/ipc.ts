import { invoke } from "@tauri-apps/api/core";

export interface EmpErrorPayload {
  code: string;
  message: string;
  user_action: string;
  field_errors: Record<string, string>;
}

export interface IntegrityReport {
  ok: boolean;
  details: string[];
}

export interface InstitutionView {
  id: string;
  name: string;
  registration_number: string | null;
  country_code: string;
  edition_scope:
    | "early_childhood"
    | "primary"
    | "secondary"
    | "higher_ed"
    | "institution_suite";
  currency_code: string;
  timezone: string;
  locale: string;
  phone: string | null;
  email: string | null;
  physical_address: string | null;
  setup_completed_at: string | null;
}

export interface AcademicYearView {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export interface TermView {
  id: string;
  academic_year_id: string;
  name: string;
  sequence_no: number;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export interface BootstrapStatus {
  setup_completed: boolean;
  bundled_edition: InstitutionView["edition_scope"] | null;
  institution: InstitutionView | null;
  active_year: AcademicYearView | null;
  active_term: TermView | null;
  integrity: IntegrityReport;
  db_path: string;
  installation_id: string;
  journal_mode: string;
  foreign_keys_enabled: boolean;
}

export interface AuthSession {
  user_id: string;
  institution_id: string;
  username: string;
  full_name: string;
  roles: string[];
  permissions: string[];
  must_change_password: boolean;
}

export interface SetupWizardInput {
  institution_name: string;
  registration_number: string | null;
  country_code: string;
  edition_scope: InstitutionView["edition_scope"];
  currency_code: string;
  timezone: string;
  phone: string | null;
  email: string | null;
  physical_address: string | null;
  academic_year_name: string;
  academic_year_start: string;
  academic_year_end: string;
  term_name: string;
  term_start: string;
  term_end: string;
  admin_full_name: string;
  admin_username: string;
  admin_password: string;
}

export interface CalendarOverview {
  years: AcademicYearView[];
  terms: TermView[];
}

export interface UserListItem {
  id: string;
  username: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  is_active: boolean;
  must_change_password: boolean;
  failed_login_attempts: number;
  locked_until: string | null;
  last_login_at: string | null;
  roles: string[];
}

export interface RoleView {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_system_role: boolean;
  permissions: string[];
}

export interface PermissionView {
  id: string;
  code: string;
  module: string;
  description: string;
}

export interface BackupRecordView {
  id: string;
  tier: string;
  file_path: string;
  size_bytes: number;
  sha256: string;
  integrity_status: string;
  is_encrypted: boolean;
  created_at: string;
}

export interface FullExportResult {
  archive_path: string;
  size_bytes: number;
  table_row_counts: Record<string, number>;
  document_count: number;
  exported_at: string;
}

export interface AuditEventView {
  id: string;
  actor_username: string;
  event_type: string;
  entity_type: string;
  entity_id: string | null;
  summary_json: string;
  occurred_at: string;
}

export interface ChangeJournalStats {
  total_entries: number;
  pending_entries: number;
  acked_entries: number;
  conflict_entries: number;
}

export type CapacityStatus =
  | "unactivated"
  | "ok"
  | "warn_90"
  | "grace_100_to_110"
  | "blocked_over_110";

export interface FingerprintMatch {
  matched_components: number;
  total_components: number;
  tolerant_ok: boolean;
}

export interface CachedLicenceSummary {
  licence_id: string;
  institution_id: string;
  installation_id: string;
  edition: string;
  enabled_editions: string[];
  modules: string[];
  student_capacity: number;
  max_installations: number;
  updates: string;
  issued_at: string;
  activated_at: string;
  last_verified_at: string;
  signature_valid: boolean;
  fingerprint_match: FingerprintMatch;
}

export interface EntitlementSnapshot {
  licence_valid: boolean;
  licence: CachedLicenceSummary | null;
  edition: string | null;
  enabled_editions: string[];
  enabled_modules: string[];
  student_capacity_limit: number;
  active_student_count: number;
  capacity_remaining: number;
  capacity_status: CapacityStatus;
  can_create_student: boolean;
  fingerprint_matched: boolean;
  cloud_active: boolean;
  cloud_package: string;
  mobile_access_included: boolean;
  ai_active: boolean;
  ai_agents: string[];
  ai_credits_remaining: number;
}

export interface OfflineActivationRequestFile {
  schema_version: number;
  licence_key: string;
  institution_name: string;
  installation_id: string;
  device_fingerprint_hash: string;
  machine_label: string;
  generated_at: string;
}

export interface GlobalSearchHit {
  entity_type: string;
  entity_id: string;
  display_title: string;
  secondary_text: string;
}

export interface StudentView {
  id: string;
  admission_no: string;
  first_name: string;
  last_name: string;
  other_names: string | null;
  date_of_birth: string | null;
  gender: string | null;
  edition: string;
  status: string;
  admission_date: string;
  class_id: string | null;
}

export interface GuardianView {
  id: string;
  full_name: string;
  phone_primary: string;
  email: string | null;
  relationship: string | null;
  is_pickup_authorised: boolean;
  is_financially_responsible: boolean;
  verification_status: string;
}

export interface StaffView {
  id: string;
  staff_no: string;
  full_name: string;
  role_category: string;
  phone: string | null;
  email: string | null;
  status: string;
}

export interface AdmissionView {
  id: string;
  application_no: string;
  first_name: string;
  last_name: string;
  target_edition: string;
  status: string;
  admitted_student_id: string | null;
}

export interface CsvPreviewResult {
  valid_count: number;
  error_count: number;
  rows: Array<{
    line_number: number;
    first_name: string;
    last_name: string;
    edition: string;
    gender: string | null;
    date_of_birth: string | null;
    valid: boolean;
    error: string | null;
  }>;
}

export interface AttendanceRecordView {
  id: string;
  student_id: string;
  student_name: string;
  admission_no: string;
  attendance_date: string;
  session_code: string;
  status: string;
  absence_reason: string | null;
}

export interface StaffAttendanceRecordView {
  id: string;
  staff_id: string;
  staff_name: string;
  staff_no: string;
  attendance_date: string;
  status: "present" | "late" | "absent" | "leave";
  check_in_at: string | null;
  check_out_at: string | null;
  notes: string | null;
}

export interface PayrollLineInput {
  staff_id: string;
  staff_no: string;
  staff_name: string;
  role_title: string;
  department: string;
  base_salary_minor: number;
  allowances_minor: number;
  bonus_minor: number;
  unpaid_absence_days: number;
  absence_deduction_minor: number;
  paye_minor: number;
  nssf_employee_minor: number;
  nssf_employer_minor: number;
  lst_minor: number;
  loan_deduction_minor: number;
  other_deductions_minor: number;
  gross_pay_minor: number;
  net_pay_minor: number;
  adjustment_reason: string | null;
}

export interface PayrollRunView {
  id: string;
  period_month: string;
  status: "draft" | "approved" | "paid" | "closed";
  payment_method: string | null;
  expense_id: string | null;
  approved_at: string | null;
  paid_at: string | null;
  closed_at: string | null;
  total_gross_minor: number;
  total_deductions_minor: number;
  total_net_minor: number;
  line_count: number;
}

export interface PayrollLineView extends PayrollLineInput {
  id: string;
  payroll_run_id: string;
}

export interface AttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
}

export interface EcDomainView {
  id: string;
  code: string;
  name: string;
  age_band: string | null;
  description: string | null;
}

export interface EcPickupLogView {
  id: string;
  student_id: string;
  student_name: string;
  log_date: string;
  checked_in_at: string | null;
  checked_out_at: string | null;
  pickup_person_name: string | null;
  verification_method: string | null;
  notes: string | null;
}

export interface EcMilestoneView {
  id: string;
  student_id: string;
  student_name: string;
  domain_name: string;
  milestone_text: string;
  rating: string;
  caregiver_note: string | null;
  observed_at: string;
}

export interface EcCareLogView {
  id: string;
  student_id: string;
  student_name: string;
  log_date: string;
  meals_json: string | null;
  nap_minutes: number | null;
  mood: string | null;
  incident_note: string | null;
}

export interface EcAllergyView {
  id: string;
  student_id: string;
  student_name: string;
  category: string;
  title: string;
  severity: string | null;
  action_plan: string | null;
}

export interface GradingRulePackView {
  id: string;
  code: string;
  name: string;
  country_code: string;
  edition: string;
  rule_status: string;
  rules_json: string;
  is_active: boolean;
}

export interface ClassView {
  id: string;
  edition: string;
  code: string;
  name: string;
  level_order: number;
}

export interface SubjectView {
  id: string;
  edition: string;
  code: string;
  name: string;
  is_compulsory: boolean;
  subject_group: string | null;
}

export interface AcademicsCatalogue {
  classes: ClassView[];
  subjects: SubjectView[];
}

export interface AssessmentView {
  id: string;
  name: string;
  edition: string;
  class_id: string | null;
  subject_id: string | null;
  assessment_type: string;
  max_score_x100: number;
  weight_percent_x100: number;
}

export interface AssessmentResultView {
  id: string;
  assessment_id: string;
  student_id: string;
  student_name: string;
  raw_score_x100: number | null;
  is_absent: boolean;
  teacher_remark: string | null;
  lock_status: string;
  amendment_reason: string | null;
}

export interface ReportCardView {
  id: string;
  student_id: string;
  student_name: string;
  edition: string;
  summary_json: string;
  status: string;
  published_at: string | null;
}

export interface SubjectCombinationView {
  id: string;
  code: string;
  name: string;
  level: string;
  subject_ids_json: string;
}

export interface HigherEdCatalogue {
  faculties: Array<{ id: string; code: string; name: string }>;
  departments: Array<{ id: string; faculty_id: string; code: string; name: string }>;
  programmes: Array<{
    id: string;
    department_id: string;
    code: string;
    name: string;
    award_level: string;
    min_credits_graduation: number;
    max_credits_per_semester: number;
  }>;
  courses: Array<{
    id: string;
    department_id: string;
    code: string;
    title: string;
    credit_units_x100: number;
    is_core: boolean;
  }>;
}

export interface CourseRegistrationView {
  id: string;
  student_id: string;
  course_id: string;
  course_code: string;
  course_title: string;
  credit_units_x100: number;
  registration_status: string;
  final_grade: string | null;
  grade_points_x100: number | null;
}

export interface AcademicStandingView {
  student_id: string;
  semester_gpa_x100: number;
  cgpa_x100: number;
  credits_earned_x100: number;
  standing: string;
}

export interface GraduationClearanceView {
  student_id: string;
  programme_id: string;
  credits_completed_x100: number;
  min_credits_required_x100: number;
  unpaid_balance_minor: number;
  finance_cleared: boolean;
  academic_cleared: boolean;
  overall_status: string;
}

export interface TranscriptView {
  id: string;
  student_id: string;
  cgpa_x100: number;
  credits_earned_x100: number;
  snapshot_json: string;
  issued_at: string;
}

export interface FeeStructureView {
  id: string;
  edition: string;
  item_name: string;
  amount_minor: number;
  currency_code: string;
  is_mandatory: boolean;
}

export interface InvoiceView {
  id: string;
  invoice_no: string;
  student_id: string;
  student_name: string;
  issue_date: string;
  due_date: string | null;
  total_minor: number;
  paid_minor: number;
  balance_minor: number;
  currency_code: string;
  status: string;
}

export interface ReceiptView {
  receipt_id: string;
  receipt_no: string;
  payment_id: string;
  invoice_id: string;
  amount_minor: number;
  currency_code: string;
  payment_method: string;
  external_reference: string | null;
  issued_at: string;
}

export interface FinanceSummaryView {
  currency_code: string;
  total_billed_minor: number;
  total_collected_minor: number;
  total_outstanding_minor: number;
  total_expenses_minor: number;
}

export interface ExpenseView {
  id: string;
  category: string;
  payee: string;
  description: string;
  amount_minor: number;
  currency_code: string;
  expense_date: string;
  status: string;
}

export interface ReconciliationRowView {
  id: string;
  external_tx_id: string;
  tx_amount_minor: number;
  tx_date: string;
  match_status: string;
  matched_payment_id: string | null;
}

export interface MessageTemplateView {
  id: string;
  code: string;
  title: string;
  channel: string;
  body_template: string;
}

export interface MessageView {
  id: string;
  recipient_type: string;
  channel: string;
  subject: string | null;
  body: string;
  dispatch_status: string;
  created_at: string;
}

export interface ReleaseManifest {
  version: string;
  channel: "stable" | "beta" | string;
  platform: string;
  min_os: string;
  min_schema_version: number;
  download_url: string;
  sha256: string;
  size_bytes: number;
  release_notes_md: string;
  published_at: string;
  key_id: string;
  signature: string;
  update_available?: boolean | null;
}

export interface UpdatePreferences {
  channel: "stable" | "beta" | string;
  auto_check: boolean;
  api_base_url: string;
}

export interface UpdateHistoryItem {
  id: string;
  from_version: string;
  to_version: string;
  channel: string;
  source_mode: string;
  package_sha256: string;
  pre_backup_path: string | null;
  staged_artifact_path: string | null;
  status: string;
  release_notes_md: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface UpdateCheckResult {
  current_version: string;
  update_available: boolean;
  manifest: ReleaseManifest;
}

export interface PendingInstallHandoff {
  history_id: string;
  from_version: string;
  to_version: string;
  channel: string;
  staged_artifact_path: string;
  package_sha256: string;
  pre_backup_path: string;
  prepared_at: string;
}

export interface UpdateStatusView {
  current_version: string;
  current_schema_version: number;
  platform: string;
  updates_entitlement: string;
  preferences: UpdatePreferences;
  history: UpdateHistoryItem[];
  pending_install: PendingInstallHandoff | null;
}

export interface CloudSyncConflictItem {
  id: string;
  change_id: string;
  entity_table: string;
  entity_id: string;
  server_version: number;
  reason: string;
  status: string;
  client_payload_json: string;
  server_payload_json: string;
  resolved_strategy: string | null;
  created_at: string;
}

export interface CloudStatusView {
  api_base_url: string;
  configured: boolean;
  last_push_seq: number;
  last_pull_cursor: number;
  recovery_key_fingerprint: string | null;
  last_synced_at: string | null;
  pending_changes: number;
  open_conflicts: CloudSyncConflictItem[];
  cloud_entitlement: {
    status?: string;
    package_code?: string;
    sync_enabled?: boolean;
    mobile_access_included?: boolean;
    storage_limit_bytes?: number;
    grace_ends_at?: string | null;
  };
}

export interface CloudBackupSnapshotResult {
  encrypted_file_path: string;
  plaintext_size_bytes: number;
  ciphertext_size_bytes: number;
  ciphertext_sha256: string;
  encryption_algorithm: string;
  recovery_key_fingerprint: string;
}

export interface CloudStorageUsageView {
  backup_bytes_used: number;
  document_bytes_used: number;
  quota_bytes: number;
  percent_used: number;
  alert_level: string;
  subscription_status: string;
  package_code: string;
  grace_ends_at: string | null;
}

export interface SyncPushResultView {
  pushed_count: number;
  acked_change_ids: string[];
  conflicts: Array<{
    conflict_id: string;
    change_id: string;
    entity_table: string;
    entity_id: string;
    server_version: number;
    reason: string;
  }>;
  new_cursor: string;
}

export interface SyncPullResultView {
  changes_count: number;
  next_cursor: string;
  has_more: boolean;
}

export type AiAgentCode =
  | "academic"
  | "finance"
  | "admin"
  | "communication"
  | "teaching"
  | "reporting";

export interface PreparedAiPreview {
  agent_code: AiAgentCode | string;
  edition_domain: string;
  redacted_prompt: string;
  redaction_count: number;
  structured_context_json: Record<string, unknown>;
  estimated_credits: number;
  requires_ec_acknowledgement: boolean;
  data_disclosure_summary: string;
}

export interface AiQueryResultView {
  response_text: string;
  ai_generated_advisory: boolean;
  credits_charged: number;
  credits_remaining: number;
  model_tier: string;
  model_used: string;
  retrieved_sources: string[];
}

export interface AiBalanceView {
  status: string;
  package_code: string;
  enabled_agents: string[];
  credits_remaining: number;
  monthly_cap: number | null;
  monthly_credits_used: number;
  early_childhood_strict_mode: boolean;
}

export interface AiUsageEntryView {
  id: string;
  entry_type: string;
  agent_code: string;
  model_used: string | null;
  credits_charged: number;
  balance_after: number;
  occurred_at: string;
}

export function canAccessAiAgent(
  session: AuthSession | null,
  agentCode: AiAgentCode,
): boolean {
  if (!session) return false;
  switch (agentCode) {
    case "academic":
    case "teaching":
      return hasPermission(session, "students.read");
    case "finance":
      return hasPermission(session, "finance.read");
    case "reporting":
      return (
        hasPermission(session, "audit.read") ||
        hasPermission(session, "institution.manage")
      );
    case "admin":
    case "communication":
      return true;
  }
}

export function describeStorageAlert(alertLevel: string): {
  label: string;
  tone: "emerald" | "amber" | "rose";
} {
  switch (alertLevel) {
    case "over_quota":
      return { label: "Over Quota (>= 100%)", tone: "rose" };
    case "warn_95":
      return { label: "Critical Quota (>= 95%)", tone: "rose" };
    case "warn_80":
      return { label: "Warning (>= 80%)", tone: "amber" };
    default:
      return { label: "Healthy Quota", tone: "emerald" };
  }
}

export function describeUpdateStatus(status: string): {
  label: string;
  tone: "emerald" | "amber" | "rose" | "slate";
} {
  switch (status) {
    case "verified":
      return { label: "Signature & SHA-256 Verified", tone: "emerald" };
    case "pre_backup_ready":
      return { label: "Pre-Update Backup Ready", tone: "amber" };
    case "quarantined":
      return { label: "Quarantined (Checksum Failed)", tone: "rose" };
    case "rolled_back":
      return { label: "Rolled Back Safely", tone: "slate" };
    case "applied":
      return { label: "Applied", tone: "emerald" };
    default:
      return { label: status, tone: "rose" };
  }
}

export function formatEmpError(err: unknown): string {
  if (typeof err === "string") {
    return err;
  }
  if (err && typeof err === "object") {
    const maybe = err as Partial<EmpErrorPayload>;
    if (typeof maybe.message === "string") {
      return maybe.user_action
        ? `${maybe.message} ${maybe.user_action}`
        : maybe.message;
    }
  }
  return "An unexpected local engine error occurred.";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatMoney(amountMinor: number, currency = "UGX"): string {
  return `${currency} ${amountMinor.toLocaleString("en-UG")}`;
}

export function formatFixedX100(valueX100: number): string {
  return (valueX100 / 100).toFixed(2);
}

export function hasPermission(session: AuthSession | null, code: string): boolean {
  if (!session) return false;
  return session.permissions.includes(code);
}

export function describeCapacityStatus(status: CapacityStatus): {
  label: string;
  tone: "slate" | "emerald" | "amber" | "rose";
} {
  switch (status) {
    case "unactivated":
      return { label: "Not Activated", tone: "slate" };
    case "ok":
      return { label: "Within Tier Capacity", tone: "emerald" };
    case "warn_90":
      return { label: "Approaching Limit (>= 90%)", tone: "amber" };
    case "grace_100_to_110":
      return { label: "In +10% Grace Buffer", tone: "amber" };
    case "blocked_over_110":
      return { label: "Over +10% Grace (New Admissions Paused)", tone: "rose" };
  }
}

export const empApi = {
  getBootstrapStatus: () => invoke<BootstrapStatus>("institution_get_bootstrap_status"),
  completeSetup: (input: SetupWizardInput) =>
    invoke<[InstitutionView, AuthSession]>("institution_complete_setup", { input }),
  getSession: () => invoke<AuthSession | null>("auth_get_session"),
  login: (username: string, password: string) =>
    invoke<AuthSession>("auth_login", { input: { username, password } }),
  logout: () => invoke<void>("auth_logout"),
  changeOwnPassword: (current_password: string, new_password: string) =>
    invoke<AuthSession>("auth_change_password", {
      input: { current_password, new_password },
    }),
  generateAdminRecoveryCode: () =>
    invoke<string>("auth_generate_recovery_code"),
  recoverPasswordOffline: (
    username: string,
    recovery_secret: string,
    new_password: string,
  ) =>
    invoke<void>("auth_recover_password_offline", {
      input: { username, recovery_secret, new_password },
    }),
  listCalendar: () => invoke<CalendarOverview>("calendar_list"),
  createYear: (name: string, start_date: string, end_date: string) =>
    invoke<AcademicYearView>("calendar_create_year", {
      input: { name, start_date, end_date },
    }),
  createTerm: (
    academic_year_id: string,
    name: string,
    sequence_no: number,
    start_date: string,
    end_date: string,
  ) =>
    invoke<TermView>("calendar_create_term", {
      input: { academic_year_id, name, sequence_no, start_date, end_date },
    }),
  setActivePeriod: (academic_year_id: string, term_id: string) =>
    invoke<void>("calendar_set_active_period", {
      input: { academic_year_id, term_id },
    }),
  listUsers: () => invoke<UserListItem[]>("users_list"),
  listRoles: () => invoke<RoleView[]>("roles_list"),
  listPermissions: () => invoke<PermissionView[]>("permissions_list"),
  createRole: (input: {
    name: string;
    code?: string | null;
    description?: string | null;
    permissions: string[];
  }) => invoke<RoleView>("roles_create", { input }),
  updateRolePermissions: (role_id: string, permissions: string[]) =>
    invoke<RoleView>("roles_update_permissions", {
      input: { role_id, permissions },
    }),
  createUser: (input: {
    username: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    password: string;
    role_code: string;
  }) => invoke<UserListItem>("users_create", { input }),
  updateUserRoles: (target_user_id: string, role_codes: string[]) =>
    invoke<void>("users_update_roles", {
      input: { target_user_id, role_codes },
    }),
  resetUserPassword: (target_user_id: string, new_password: string) =>
    invoke<void>("users_reset_password", {
      input: { target_user_id, new_password },
    }),
  listBackups: () => invoke<BackupRecordView[]>("backup_list"),
  createBackupNow: (tier?: string) =>
    invoke<BackupRecordView>("backup_create_now", { tier: tier ?? "daily" }),
  exportExternalBackup: (destination_dir: string) =>
    invoke<BackupRecordView>("backup_export_external", {
      destinationDir: destination_dir,
    }),
  restoreFromBackupFile: (source_path: string) =>
    invoke<void>("backup_restore_from_file", { sourcePath: source_path }),
  exportFullInstitutionData: () =>
    invoke<FullExportResult>("export_full_institution_data"),
  listAuditEvents: (event_type?: string, limit = 100) =>
    invoke<AuditEventView[]>("audit_list_events", {
      eventType: event_type ?? null,
      limit,
    }),
  getChangeJournalStats: () =>
    invoke<ChangeJournalStats>("sync_get_journal_stats"),
  getLicenceStatus: () =>
    invoke<EntitlementSnapshot>("licence_get_status"),
  generateOfflineRequest: (licence_key: string, institution_name: string) =>
    invoke<OfflineActivationRequestFile>("licence_generate_offline_request", {
      input: { licence_key, institution_name },
    }),
  importOfflineResponse: (envelope_json: string) =>
    invoke<CachedLicenceSummary>("licence_import_offline_response", {
      envelopeJson: envelope_json,
    }),
  activateOnline: (
    api_base_url: string,
    licence_key: string,
    institution_name: string,
  ) =>
    invoke<CachedLicenceSummary>("licence_activate_online", {
      input: { api_base_url, licence_key, institution_name },
    }),

  // Phase 3: People & Global Search
  searchGlobal: (query: string) =>
    invoke<GlobalSearchHit[]>("people_search_global", { query, limit: 15 }),
  listStudents: (edition?: string) =>
    invoke<StudentView[]>("people_list_students", { edition: edition ?? null }),
  createStudent: (input: {
    admission_no: string | null;
    first_name: string;
    last_name: string;
    other_names: string | null;
    date_of_birth: string | null;
    gender: string | null;
    edition: string;
    class_id: string | null;
    admission_date: string;
    medical_notes: string | null;
    special_needs_notes: string | null;
  }) => invoke<StudentView>("people_create_student", { input }),
  listGuardians: (student_id: string) =>
    invoke<GuardianView[]>("people_list_guardians", { studentId: student_id }),
  createAndLinkGuardian: (input: {
    student_id: string;
    full_name: string;
    phone_primary: string;
    email: string | null;
    relationship: string;
    is_primary_contact: boolean;
    is_pickup_authorised: boolean;
    is_financially_responsible: boolean;
  }) => invoke<GuardianView>("people_create_and_link_guardian", { input }),
  listStaff: () => invoke<StaffView[]>("people_list_staff"),
  createStaff: (input: {
    staff_no: string | null;
    full_name: string;
    role_category: string;
    phone: string | null;
    email: string | null;
    qualifications: string | null;
  }) => invoke<StaffView>("people_create_staff", { input }),
  listAdmissions: () => invoke<AdmissionView[]>("people_list_admissions"),
  createAdmission: (input: {
    first_name: string;
    last_name: string;
    date_of_birth: string | null;
    gender: string | null;
    target_edition: string;
    target_class_or_programme_id: string | null;
    notes: string | null;
  }) => invoke<AdmissionView>("people_create_admission", { input }),
  enrolAdmission: (admission_id: string) =>
    invoke<StudentView>("people_enrol_admission", { admissionId: admission_id }),
  previewStudentsCsv: (csv_text: string) =>
    invoke<CsvPreviewResult>("people_preview_students_csv", { csvText: csv_text }),
  commitStudentsCsv: (csv_text: string) =>
    invoke<StudentView[]>("people_commit_students_csv", { csvText: csv_text }),
  transitionStudent: (input: {
    student_id: string;
    event_type: string;
    target_class_id: string | null;
    target_academic_year_id: string | null;
    reason: string;
    effective_date: string;
  }) => invoke<void>("people_transition_student", { input }),

  // Attendance
  markAttendanceBatch: (input: {
    attendance_date: string;
    session_code: string | null;
    class_id: string | null;
    marks: Array<{ student_id: string; status: string; absence_reason: string | null }>;
  }) => invoke<number>("attendance_mark_batch", { input }),
  listAttendanceByDate: (attendance_date: string) =>
    invoke<AttendanceRecordView[]>("attendance_list_by_date", { attendanceDate: attendance_date }),
  getAttendanceSummary: (attendance_date: string) =>
    invoke<AttendanceSummary>("attendance_get_summary", { attendanceDate: attendance_date }),
  staffAttendanceCheckIn: (input: {
    staff_id: string;
    attendance_date: string;
    check_in_at: string;
    status: string;
    notes: string | null;
  }) =>
    invoke<StaffAttendanceRecordView>("staff_attendance_check_in", {
      staffId: input.staff_id,
      attendanceDate: input.attendance_date,
      checkInAt: input.check_in_at,
      status: input.status,
      notes: input.notes,
    }),
  staffAttendanceCheckOut: (input: {
    staff_id: string;
    attendance_date: string;
    check_out_at: string;
    notes: string | null;
  }) =>
    invoke<StaffAttendanceRecordView>("staff_attendance_check_out", {
      staffId: input.staff_id,
      attendanceDate: input.attendance_date,
      checkOutAt: input.check_out_at,
      notes: input.notes,
    }),
  staffAttendanceList: (dateOrMonthPrefix: string) =>
    invoke<StaffAttendanceRecordView[]>("staff_attendance_list", {
      dateOrMonthPrefix,
    }),
  staffAttendanceCorrect: (input: {
    staff_id: string;
    attendance_date: string;
    status: string;
    check_in_at: string | null;
    check_out_at: string | null;
    reason: string;
  }) =>
    invoke<StaffAttendanceRecordView>("staff_attendance_correct", {
      staffId: input.staff_id,
      attendanceDate: input.attendance_date,
      status: input.status,
      checkInAt: input.check_in_at,
      checkOutAt: input.check_out_at,
      reason: input.reason,
    }),
  staffAttendanceCloseDay: (attendance_date: string, on_leave_staff_ids: string[]) =>
    invoke<number>("staff_attendance_close_day", {
      attendanceDate: attendance_date,
      onLeaveStaffIds: on_leave_staff_ids,
    }),
  payrollSaveDraftRun: (period_month: string, lines: PayrollLineInput[]) =>
    invoke<PayrollRunView>("payroll_save_draft_run", {
      periodMonth: period_month,
      lines,
    }),
  payrollListRuns: () => invoke<PayrollRunView[]>("payroll_list_runs"),
  payrollListLines: (run_id: string) =>
    invoke<PayrollLineView[]>("payroll_list_lines", { runId: run_id }),
  payrollApproveRun: (run_id: string) =>
    invoke<PayrollRunView>("payroll_approve_run", { runId: run_id }),
  payrollMarkPaid: (run_id: string, payment_method: string) =>
    invoke<PayrollRunView>("payroll_mark_paid", {
      runId: run_id,
      paymentMethod: payment_method,
    }),
  payrollCloseRun: (run_id: string) =>
    invoke<PayrollRunView>("payroll_close_run", { runId: run_id }),

  // Early Childhood
  listEcDomains: () => invoke<EcDomainView[]>("ec_list_domains"),
  recordEcPickup: (input: {
    student_id: string;
    log_date: string;
    action: string;
    guardian_id: string | null;
    pickup_person_name: string | null;
    pickup_person_id_ref: string | null;
    verification_method: string | null;
    notes: string | null;
  }) => invoke<EcPickupLogView>("ec_record_pickup", { input }),
  listEcPickups: (log_date: string) =>
    invoke<EcPickupLogView[]>("ec_list_pickups", { logDate: log_date }),
  recordEcMilestone: (input: {
    student_id: string;
    term_id: string;
    domain_id: string;
    milestone_text: string;
    rating: string;
    caregiver_note: string | null;
    observed_at: string;
  }) => invoke<EcMilestoneView>("ec_record_milestone", { input }),
  listEcMilestones: () => invoke<EcMilestoneView[]>("ec_list_milestones"),
  recordEcCareLog: (input: {
    student_id: string;
    log_date: string;
    meals_note: string | null;
    nap_minutes: number | null;
    toileting_note: string | null;
    mood: string | null;
    incident_note: string | null;
  }) => invoke<EcCareLogView>("ec_record_care_log", { input }),
  listEcCareLogs: () => invoke<EcCareLogView[]>("ec_list_care_logs"),
  addEcAllergy: (input: {
    student_id: string;
    category: string;
    title: string;
    severity: string | null;
    action_plan: string | null;
  }) => invoke<EcAllergyView>("ec_add_allergy", { input }),
  listEcAllergies: () => invoke<EcAllergyView[]>("ec_list_allergies"),

  // Academics & Secondary
  listRulePacks: () => invoke<GradingRulePackView[]>("academics_list_rule_packs"),
  listAcademicsCatalogue: () => invoke<AcademicsCatalogue>("academics_list_catalogue"),
  createClass: (input: {
    edition: string;
    code: string;
    name: string;
    level_order: number;
  }) => invoke<ClassView>("academics_create_class", { input }),
  createSubject: (input: {
    edition: string;
    code: string;
    name: string;
    is_compulsory: boolean;
    subject_group: string | null;
  }) => invoke<SubjectView>("academics_create_subject", { input }),
  createAssessment: (input: {
    edition: string;
    class_id: string | null;
    subject_id: string | null;
    name: string;
    assessment_type: string;
    max_score_x100: number;
    weight_percent_x100: number;
  }) => invoke<AssessmentView>("academics_create_assessment", { input }),
  listAssessments: () => invoke<AssessmentView[]>("academics_list_assessments"),
  saveAssessmentResults: (
    assessment_id: string,
    entries: Array<{
      student_id: string;
      raw_score_x100: number | null;
      is_absent: boolean;
      teacher_remark: string | null;
    }>,
  ) =>
    invoke<AssessmentResultView[]>("academics_save_results", {
      assessmentId: assessment_id,
      entries,
    }),
  listAssessmentResults: (assessment_id: string) =>
    invoke<AssessmentResultView[]>("academics_list_results", {
      assessmentId: assessment_id,
    }),
  lockAssessment: (assessment_id: string, target_status: string) =>
    invoke<number>("academics_lock_assessment", {
      assessmentId: assessment_id,
      targetStatus: target_status,
    }),
  amendLockedResult: (result_id: string, new_score_x100: number, reason: string) =>
    invoke<void>("academics_amend_locked_result", {
      input: { result_id, new_score_x100, reason },
    }),
  generateReportCard: (
    student_id: string,
    teacher_comment: string | null,
    headteacher_comment: string | null,
  ) =>
    invoke<ReportCardView>("academics_generate_report_card", {
      input: { student_id, teacher_comment, headteacher_comment },
    }),
  listReportCards: () => invoke<ReportCardView[]>("academics_list_report_cards"),
  createCombination: (input: {
    code: string;
    name: string;
    level: string;
    subject_ids: string[];
  }) => invoke<SubjectCombinationView>("academics_create_combination", { input }),
  listCombinations: () =>
    invoke<SubjectCombinationView[]>("academics_list_combinations"),

  // Higher Education
  listHigherEdCatalogue: () => invoke<HigherEdCatalogue>("he_list_catalogue"),
  createFaculty: (code: string, name: string) =>
    invoke("he_create_faculty", { input: { code, name, parent_id: null } }),
  createDepartment: (faculty_id: string, code: string, name: string) =>
    invoke("he_create_department", { input: { code, name, parent_id: faculty_id } }),
  createProgramme: (input: {
    department_id: string;
    code: string;
    name: string;
    award_level: string;
    duration_semesters: number;
    min_credits_graduation: number;
    max_credits_per_semester: number;
  }) => invoke("he_create_programme", { input }),
  createCourse: (input: {
    department_id: string;
    code: string;
    title: string;
    credit_units_x100: number;
    is_core: boolean;
  }) => invoke("he_create_course", { input }),
  registerCourse: (
    student_id: string,
    course_id: string,
    programme_id: string | null,
  ) =>
    invoke<CourseRegistrationView>("he_register_course", {
      input: { student_id, course_id, programme_id },
    }),
  recordCourseGrade: (registration_id: string, score_x100: number) =>
    invoke<CourseRegistrationView>("he_record_course_grade", {
      input: { registration_id, score_x100 },
    }),
  computeStanding: (student_id: string) =>
    invoke<AcademicStandingView>("he_compute_standing", { studentId: student_id }),
  checkGraduationClearance: (student_id: string, programme_id: string) =>
    invoke<GraduationClearanceView>("he_check_graduation_clearance", {
      studentId: student_id,
      programmeId: programme_id,
    }),
  issueTranscript: (student_id: string, programme_id: string | null) =>
    invoke<TranscriptView>("he_issue_transcript", {
      studentId: student_id,
      programmeId: programme_id,
    }),

  // Finance & Communication
  listFeeStructures: () =>
    invoke<FeeStructureView[]>("finance_list_fee_structures"),
  createFeeStructure: (input: {
    edition: string;
    item_name: string;
    amount_minor: number;
    is_mandatory: boolean;
  }) => invoke<FeeStructureView>("finance_create_fee_structure", { input }),
  createInvoice: (input: {
    student_id: string;
    guardian_id: string | null;
    due_date: string | null;
    lines: Array<{
      fee_structure_id: string | null;
      description: string;
      quantity: number;
      unit_amount_minor: number;
    }>;
  }) => invoke<InvoiceView>("finance_create_invoice", { input }),
  listInvoices: () => invoke<InvoiceView[]>("finance_list_invoices"),
  recordPayment: (input: {
    invoice_id: string;
    amount_minor: number;
    payment_method: string;
    external_reference: string | null;
  }) => invoke<ReceiptView>("finance_record_payment", { input }),
  voidFinancialRecord: (
    target_type: string,
    target_id: string,
    reason: string,
  ) =>
    invoke<void>("finance_void_record", {
      input: { target_type, target_id, reason },
    }),
  getFinanceSummary: () =>
    invoke<FinanceSummaryView>("finance_get_summary"),
  recordExpense: (input: {
    category: string;
    payee: string;
    description: string;
    amount_minor: number;
    payment_method: string;
    expense_date: string;
    is_petty_cash: boolean;
  }) => invoke<ExpenseView>("finance_record_expense", { input }),
  listExpenses: () => invoke<ExpenseView[]>("finance_list_expenses"),
  reconcileCsv: (
    source_type: string,
    provider_name: string,
    csv_text: string,
  ) =>
    invoke<ReconciliationRowView[]>("finance_reconcile_csv", {
      input: { source_type, provider_name, csv_text },
    }),
  listMessageTemplates: () =>
    invoke<MessageTemplateView[]>("comms_list_templates"),
  createMessageTemplate: (input: {
    code: string;
    title: string;
    channel: string;
    body_template: string;
  }) => invoke<MessageTemplateView>("comms_create_template", { input }),
  listMessages: () => invoke<MessageView[]>("comms_list_messages"),
  createMessage: (input: {
    recipient_type: string;
    channel: string;
    subject: string | null;
    body: string;
  }) => invoke<MessageView>("comms_create_message", { input }),

  // Updates (UPD-001..007)
  getUpdateStatus: () => invoke<UpdateStatusView>("updates_get_status"),
  saveUpdatePreferences: (input: UpdatePreferences) =>
    invoke<UpdatePreferences>("updates_save_preferences", { input }),
  checkOnlineUpdates: (api_base_url?: string, channel?: string) =>
    invoke<UpdateCheckResult>("updates_check_online", {
      apiBaseUrl: api_base_url ?? null,
      channel: channel ?? null,
    }),
  downloadAndStageUpdate: (manifest: ReleaseManifest) =>
    invoke<UpdateHistoryItem>("updates_download_and_stage", { manifest }),
  stageOfflineUpdatePackage: (package_path: string) =>
    invoke<UpdateHistoryItem>("updates_stage_offline_package", {
      packagePath: package_path,
    }),
  prepareSafeUpdateInstall: (history_id: string) =>
    invoke<UpdateHistoryItem>("updates_prepare_install", {
      historyId: history_id,
    }),
  rollbackPreUpdateBackup: (history_id: string) =>
    invoke<void>("updates_rollback_pre_update", {
      historyId: history_id,
    }),

  // Cloud Backups, Cloudflare R2 Metering, & Sync Engine (CLD-001..006)
  getCloudStatus: () => invoke<CloudStatusView>("cloud_get_status"),
  configureCloudConnection: (api_base_url: string, installation_jwt: string) =>
    invoke<void>("cloud_configure", {
      apiBaseUrl: api_base_url,
      installationJwt: installation_jwt,
    }),
  generateRecoveryKey: () => invoke<string>("cloud_generate_recovery_key"),
  refreshCloudEntitlements: () =>
    invoke<Record<string, unknown>>("cloud_refresh_entitlements"),
  createEncryptedCloudSnapshot: (recovery_key: string) =>
    invoke<CloudBackupSnapshotResult>("cloud_create_local_encrypted_backup", {
      recoveryKey: recovery_key,
    }),
  decryptAndRestoreCloudBackup: (
    encrypted_file_path: string,
    recovery_key: string,
  ) =>
    invoke<void>("cloud_decrypt_and_restore_backup", {
      encryptedFilePath: encrypted_file_path,
      recoveryKey: recovery_key,
    }),
  getCloudStorageUsage: () =>
    invoke<CloudStorageUsageView>("cloud_get_storage_usage"),
  syncPushPending: () => invoke<SyncPushResultView>("cloud_sync_push"),
  syncPullChanges: () => invoke<SyncPullResultView>("cloud_sync_pull"),
  resolveSyncConflict: (conflict_id: string, strategy: "keep_server" | "accept_client") =>
    invoke<void>("cloud_resolve_conflict", {
      conflictId: conflict_id,
      strategy,
    }),

  // AI Intelligence Layer (6-step local privacy flow, AI-001..007)
  prepareAiPreview: (input: {
    agent_code: string;
    edition_domain: string;
    prompt: string;
  }) => invoke<PreparedAiPreview>("ai_prepare_preview", { input }),
  executeAiQuery: (input: {
    agent_code: string;
    edition_domain: string;
    prompt: string;
    user_consented: boolean;
    child_privacy_acknowledged: boolean;
  }) => invoke<AiQueryResultView>("ai_execute_query", { input }),
  getAiBalance: () => invoke<AiBalanceView>("ai_get_balance"),
  listAiUsage: () =>
    invoke<{ entries: AiUsageEntryView[] }>("ai_list_usage"),
  indexAiDocument: (
    document_title: string,
    edition_domain: string,
    content: string,
  ) =>
    invoke<{ chunks_indexed: number; document_title: string }>(
      "ai_index_document",
      { documentTitle: document_title, editionDomain: edition_domain, content },
    ),
};
