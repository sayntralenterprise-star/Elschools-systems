use emp_core::ai::{
    execute_ai_query, get_ai_balance, index_ai_knowledge_doc, list_ai_usage, prepare_ai_request,
    AiQueryResultView, ExecuteAiInput, PrepareAiInput, PreparedAiPreview,
};
use emp_core::academics::{
    amend_locked_result, check_graduation_clearance, compute_academic_standing, create_assessment,
    create_class, create_course, create_department, create_faculty, create_programme,
    create_subject, create_subject_combination, generate_report_card, issue_transcript,
    list_assessment_results, list_assessments, list_catalogue, list_higher_ed_catalogue,
    list_report_cards, list_subject_combinations, lock_assessment_results, record_course_grade,
    register_student_course, save_assessment_results, add_course_prerequisite, AcademicStandingView,
    AcademicsCatalogue, AssessmentResultView, AssessmentView, ClassView, CourseRegistrationView,
    CourseView, CreateAssessmentInput, CreateProgrammeInput, DepartmentView, FacultyView,
    GraduationClearanceView, HigherEdCatalogue, NewCourseInput, NewSubjectInput, ProgrammeView,
    ReportCardView, ResultEntryInput, SubjectCombinationView, SubjectView, TranscriptView,
};
use emp_core::attendance::{
    attendance_summary, ec_record_pickup as core_ec_record_pickup, list_attendance_by_date,
    list_ec_pickups, list_staff_attendance as core_list_staff_attendance,
    mark_student_attendance_batch, staff_attendance_close_day as core_staff_attendance_close_day,
    staff_attendance_correct as core_staff_attendance_correct,
    staff_check_in as core_staff_check_in, staff_check_out as core_staff_check_out,
    AttendanceRecordView, AttendanceSummary, EcPickupInput, EcPickupLogView,
    MarkAttendanceBatchInput, StaffAttendanceRecordView,
};
use emp_core::audit::{list_audit_events, AuditEventView};
use emp_core::auth::{
    change_own_password, create_user, generate_admin_recovery_code, list_users, login,
    recover_password_offline, reset_user_password, AuthSession, CreateUserInput, UserListItem,
};
use emp_core::backup::{
    create_verified_backup, export_external_bundle, list_backups, restore_from_backup_file,
    BackupRecordView,
};
use emp_core::changelog::{get_change_journal_stats, ChangeJournalStats};
use emp_core::cloud::{
    configure_cloud_connection, create_encrypted_cloud_snapshot, decrypt_and_restore_cloud_snapshot,
    fetch_cloud_storage_usage, generate_recovery_key, get_cloud_status, refresh_cloud_entitlements,
    resolve_sync_conflict as core_resolve_sync_conflict, sync_pull_changes, sync_push_pending,
    CloudBackupSnapshotResult, CloudStatusView, CloudStorageUsageView, SyncPullResultView,
    SyncPushResultView,
};
use emp_core::communication::{
    create_message, create_template, list_messages, list_templates, MessageTemplateView,
    MessageView,
};
use emp_core::db::{check_integrity, get_foreign_keys_enabled, get_journal_mode};
use emp_core::early_childhood::{
    add_health_allergy, list_daily_care_logs, list_developmental_domains, list_health_allergies,
    list_milestone_observations, record_daily_care_log, record_milestone_observation,
    AddAllergyInput, EcAllergyView, EcCareLogView, EcDomainView, EcMilestoneView,
    RecordCareLogInput, RecordMilestoneInput,
};
use emp_core::entitlements::{evaluate_entitlements, EntitlementSnapshot};
use emp_core::error::{EmpError, EmpResult};
use emp_core::export::{export_full_institution_archive, FullExportResult};
use emp_core::finance::{
    create_fee_structure, create_invoice, get_finance_summary, get_student_fee_statement,
    list_expenses, list_fee_structures, list_invoices, reconcile_statement_csv, record_expense,
    record_payment, void_financial_record, CreateInvoiceInput, ExpenseView, FeeStructureView,
    FinanceSummaryView, InvoiceView, ReceiptView, ReconciliationRowView, RecordExpenseInput,
    RecordPaymentInput, StudentFeeStatement,
};
use emp_core::grading::{list_rule_packs, seed_default_rule_packs, GradingRulePackView};
use emp_core::institution::{
    complete_setup_with_paths, create_academic_year, create_term, get_active_period,
    get_institution, list_calendar, set_active_period, AcademicYearView, BootstrapStatus,
    CalendarOverview, InstitutionView, NewTermInput, SetupWizardInput, TermView,
};
use emp_core::licensing::{
    activate_online, generate_offline_request, import_offline_response, CachedLicenceSummary,
    OfflineActivationRequestFile,
};
use emp_core::payroll::{
    approve_payroll_run as core_approve_payroll_run, close_payroll_run as core_close_payroll_run,
    list_payroll_lines as core_list_payroll_lines, list_payroll_runs as core_list_payroll_runs,
    mark_payroll_paid as core_mark_payroll_paid, save_draft_payroll_run as core_save_draft_payroll_run,
    PayrollLineInput, PayrollLineView, PayrollRunView,
};
use emp_core::people::{
    commit_students_csv, create_admission, create_and_link_guardian, create_staff, create_student,
    enrol_admission, global_search, list_admissions, list_staff, list_student_guardians,
    list_students, preview_students_csv, record_student_transition, AdmissionView,
    CreateAdmissionInput, CreateAndLinkGuardianInput, CreateStaffInput, CreateStudentInput,
    CsvPreviewResult, GlobalSearchHit, GuardianView, StaffView, StudentTransitionInput, StudentView,
};
use emp_core::rbac::{
    create_custom_role, get_user_permissions, get_user_role_codes, list_permissions, list_roles,
    require_permission, update_role_permissions, update_user_roles, CreateRoleInput,
    PermissionView, RoleView, UpdateRolePermissionsInput, UpdateUserRolesInput,
};
use emp_core::state::AppState;
use emp_core::updates::{
    check_for_updates, download_and_stage_update, get_update_status, prepare_safe_update_install,
    rollback_pre_update_backup, save_update_preferences, stage_offline_update_package,
    ReleaseManifest, UpdateCheckResult, UpdateHistoryItem, UpdatePreferences, UpdateStatusView,
};
use serde::Deserialize;
use std::path::PathBuf;
use tauri::State;

#[derive(Debug, Deserialize)]
pub struct LoginInput {
    pub username: String,
    pub password: String,
}

#[derive(Debug, Deserialize)]
pub struct ResetPasswordInput {
    pub target_user_id: String,
    pub new_password: String,
}

#[derive(Debug, Deserialize)]
pub struct ChangeOwnPasswordInput {
    pub current_password: String,
    pub new_password: String,
}

#[derive(Debug, Deserialize)]
pub struct OfflineRecoveryInput {
    pub username: String,
    pub recovery_secret: String,
    pub new_password: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateYearInput {
    pub name: String,
    pub start_date: String,
    pub end_date: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateTermInput {
    pub academic_year_id: String,
    pub name: String,
    pub sequence_no: i64,
    pub start_date: String,
    pub end_date: String,
}

#[derive(Debug, Deserialize)]
pub struct SetActivePeriodInput {
    pub academic_year_id: String,
    pub term_id: String,
}

#[derive(Debug, Deserialize)]
pub struct OfflineRequestInput {
    pub licence_key: String,
    pub institution_name: String,
}

#[derive(Debug, Deserialize)]
pub struct OnlineActivateInput {
    pub api_base_url: String,
    pub licence_key: String,
    pub institution_name: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateClassInput {
    pub edition: String,
    pub code: String,
    pub name: String,
    pub level_order: i64,
}

#[derive(Debug, Deserialize)]
pub struct CreateSubjectInput {
    pub edition: String,
    pub code: String,
    pub name: String,
    pub is_compulsory: bool,
    pub subject_group: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct AmendLockedResultInput {
    pub result_id: String,
    pub new_score_x100: i64,
    pub reason: String,
}

#[derive(Debug, Deserialize)]
pub struct GenerateReportCardInput {
    pub student_id: String,
    pub teacher_comment: Option<String>,
    pub headteacher_comment: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateCombinationInput {
    pub code: String,
    pub name: String,
    pub level: String,
    pub subject_ids: Vec<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateCodeNameInput {
    pub code: String,
    pub name: String,
    pub parent_id: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateCourseInput {
    pub department_id: String,
    pub code: String,
    pub title: String,
    pub credit_units_x100: i64,
    pub is_core: bool,
}

#[derive(Debug, Deserialize)]
pub struct AddPrereqInput {
    pub course_id: String,
    pub prerequisite_course_id: String,
    pub min_grade_points_x100: i64,
}

#[derive(Debug, Deserialize)]
pub struct RegisterCourseInput {
    pub student_id: String,
    pub course_id: String,
    pub programme_id: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct RecordCourseGradeInput {
    pub registration_id: String,
    pub score_x100: i64,
}

#[derive(Debug, Deserialize)]
pub struct CreateFeeStructureInput {
    pub edition: String,
    pub item_name: String,
    pub amount_minor: i64,
    pub is_mandatory: bool,
}

#[derive(Debug, Deserialize)]
pub struct VoidFinancialInput {
    pub target_type: String,
    pub target_id: String,
    pub reason: String,
}

#[derive(Debug, Deserialize)]
pub struct ReconcileCsvInput {
    pub source_type: String,
    pub provider_name: String,
    pub csv_text: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateTemplateInput {
    pub code: String,
    pub title: String,
    pub channel: String,
    pub body_template: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateMessageInput {
    pub recipient_type: String,
    pub channel: String,
    pub subject: Option<String>,
    pub body: String,
}

#[tauri::command]
pub fn institution_get_bootstrap_status(state: State<'_, AppState>) -> EmpResult<BootstrapStatus> {
    let integrity = state
        .integrity_report
        .lock()
        .map_err(|_| EmpError::Internal("Integrity lock poisoned".into()))?
        .clone();

    if !integrity.ok {
        return Ok(BootstrapStatus {
            setup_completed: false,
            bundled_edition: state.paths.bundled_edition(),
            institution: None,
            active_year: None,
            active_term: None,
            integrity,
            db_path: state.paths.db_file().to_string_lossy().to_string(),
            installation_id: state.installation_id.clone(),
            journal_mode: "unknown".into(),
            foreign_keys_enabled: false,
        });
    }

    let conn = state.open_db()?;
    let institution = get_institution(&conn)?;
    if let Some(ref inst) = institution {
        let _ = seed_default_rule_packs(&conn, &inst.id, &state.installation_id);
    }
    let (active_year, active_term) = get_active_period(&conn)?;
    let journal_mode = get_journal_mode(&conn)?;
    let foreign_keys_enabled = get_foreign_keys_enabled(&conn)?;

    Ok(BootstrapStatus {
        setup_completed: institution
            .as_ref()
            .and_then(|i| i.setup_completed_at.as_ref())
            .is_some(),
        bundled_edition: state.paths.bundled_edition(),
        institution,
        active_year,
        active_term,
        integrity,
        db_path: state.paths.db_file().to_string_lossy().to_string(),
        installation_id: state.installation_id.clone(),
        journal_mode,
        foreign_keys_enabled,
    })
}

#[tauri::command]
pub fn institution_complete_setup(
    state: State<'_, AppState>,
    input: SetupWizardInput,
) -> EmpResult<(InstitutionView, AuthSession)> {
    let mut conn = state.open_db()?;
    let (inst, session) =
        complete_setup_with_paths(&mut conn, &state.paths, &state.installation_id, &input)?;
    state.set_session(Some(session.clone()))?;
    Ok((inst, session))
}

#[tauri::command]
pub fn auth_get_session(state: State<'_, AppState>) -> EmpResult<Option<AuthSession>> {
    let guard = state
        .session
        .lock()
        .map_err(|_| EmpError::Internal("Session lock poisoned".into()))?;
    Ok(guard.clone())
}

#[tauri::command]
pub fn auth_login(state: State<'_, AppState>, input: LoginInput) -> EmpResult<AuthSession> {
    let conn = state.open_db()?;
    let session = login(&conn, &input.username, &input.password, &state.installation_id)?;
    state.set_session(Some(session.clone()))?;
    Ok(session)
}

#[tauri::command]
pub fn auth_logout(state: State<'_, AppState>) -> EmpResult<()> {
    state.set_session(None)
}

#[tauri::command]
pub fn auth_change_password(
    state: State<'_, AppState>,
    input: ChangeOwnPasswordInput,
) -> EmpResult<AuthSession> {
    let mut session = state.current_session()?;
    let conn = state.open_db()?;
    change_own_password(
        &conn,
        &session,
        &state.installation_id,
        &input.current_password,
        &input.new_password,
    )?;
    session.must_change_password = false;
    state.set_session(Some(session.clone()))?;
    Ok(session)
}

#[tauri::command]
pub fn auth_generate_recovery_code(state: State<'_, AppState>) -> EmpResult<String> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "users.manage")?;
    generate_admin_recovery_code(&conn, &state.paths, &session, &state.installation_id)
}

#[tauri::command]
pub fn auth_recover_password_offline(
    state: State<'_, AppState>,
    input: OfflineRecoveryInput,
) -> EmpResult<()> {
    let conn = state.open_db()?;
    recover_password_offline(
        &conn,
        &state.paths,
        &state.installation_id,
        &input.username,
        &input.recovery_secret,
        &input.new_password,
    )
}

#[tauri::command]
pub fn calendar_list(state: State<'_, AppState>) -> EmpResult<CalendarOverview> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    list_calendar(&conn)
}

#[tauri::command]
pub fn calendar_create_year(
    state: State<'_, AppState>,
    input: CreateYearInput,
) -> EmpResult<AcademicYearView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "calendar.manage")?;
    create_academic_year(
        &conn,
        &session,
        &state.installation_id,
        &input.name,
        &input.start_date,
        &input.end_date,
    )
}

#[tauri::command]
pub fn calendar_create_term(
    state: State<'_, AppState>,
    input: CreateTermInput,
) -> EmpResult<TermView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "calendar.manage")?;
    create_term(
        &conn,
        &session,
        &state.installation_id,
        &NewTermInput {
            academic_year_id: &input.academic_year_id,
            name: &input.name,
            sequence_no: input.sequence_no,
            start_date: &input.start_date,
            end_date: &input.end_date,
        },
    )
}

#[tauri::command]
pub fn calendar_set_active_period(
    state: State<'_, AppState>,
    input: SetActivePeriodInput,
) -> EmpResult<()> {
    let session = state.current_session()?;
    let mut conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "calendar.manage")?;
    set_active_period(
        &mut conn,
        &session,
        &state.installation_id,
        &input.academic_year_id,
        &input.term_id,
    )
}

fn refresh_active_session(
    state: &AppState,
    conn: &rusqlite::Connection,
) -> EmpResult<()> {
    let mut session = state.current_session()?;
    let roles = get_user_role_codes(conn, &session.user_id)?;
    let mut permissions: Vec<String> = get_user_permissions(conn, &session.user_id)?
        .into_iter()
        .collect();
    permissions.sort();
    session.roles = roles;
    session.permissions = permissions;
    state.set_session(Some(session))
}

#[tauri::command]
pub fn users_list(state: State<'_, AppState>) -> EmpResult<Vec<UserListItem>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "users.manage")?;
    list_users(&conn)
}

#[tauri::command]
pub fn roles_list(state: State<'_, AppState>) -> EmpResult<Vec<RoleView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "users.manage")?;
    list_roles(&conn)
}

#[tauri::command]
pub fn permissions_list(state: State<'_, AppState>) -> EmpResult<Vec<PermissionView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "users.manage")?;
    list_permissions(&conn)
}

#[tauri::command]
pub fn roles_create(
    state: State<'_, AppState>,
    input: CreateRoleInput,
) -> EmpResult<RoleView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "users.manage")?;
    create_custom_role(
        &conn,
        &session.institution_id,
        &session.user_id,
        &session.username,
        &state.installation_id,
        &input,
    )
}

#[tauri::command]
pub fn roles_update_permissions(
    state: State<'_, AppState>,
    input: UpdateRolePermissionsInput,
) -> EmpResult<RoleView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "users.manage")?;
    let updated = update_role_permissions(
        &conn,
        &session.institution_id,
        &session.user_id,
        &session.username,
        &state.installation_id,
        &input,
    )?;
    refresh_active_session(&state, &conn)?;
    Ok(updated)
}

#[tauri::command]
pub fn users_update_roles(
    state: State<'_, AppState>,
    input: UpdateUserRolesInput,
) -> EmpResult<()> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "users.manage")?;
    update_user_roles(
        &conn,
        &session.institution_id,
        &session.user_id,
        &session.username,
        &state.installation_id,
        &input,
    )?;
    if input.target_user_id == session.user_id {
        refresh_active_session(&state, &conn)?;
    }
    Ok(())
}

#[tauri::command]
pub fn users_create(
    state: State<'_, AppState>,
    input: CreateUserInput,
) -> EmpResult<UserListItem> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "users.manage")?;
    create_user(
        &conn,
        &session.institution_id,
        &session.user_id,
        &session.username,
        &state.installation_id,
        &input,
    )
}

#[tauri::command]
pub fn users_reset_password(
    state: State<'_, AppState>,
    input: ResetPasswordInput,
) -> EmpResult<()> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "users.manage")?;
    reset_user_password(
        &conn,
        &session.institution_id,
        &session.user_id,
        &session.username,
        &state.installation_id,
        &input.target_user_id,
        &input.new_password,
    )
}

#[tauri::command]
pub fn backup_list(state: State<'_, AppState>) -> EmpResult<Vec<BackupRecordView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "backup.manage")?;
    list_backups(&conn)
}

#[tauri::command]
pub fn backup_create_now(
    state: State<'_, AppState>,
    tier: Option<String>,
) -> EmpResult<BackupRecordView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "backup.manage")?;
    let chosen_tier = tier.unwrap_or_else(|| "daily".into());
    create_verified_backup(
        &state.paths,
        &conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        &state.installation_id,
        &chosen_tier,
    )
}

#[tauri::command]
pub fn backup_export_external(
    state: State<'_, AppState>,
    destination_dir: String,
) -> EmpResult<BackupRecordView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "backup.manage")?;
    let trimmed = destination_dir.trim();
    if trimmed.is_empty() {
        return Err(EmpError::validation("Destination directory path is required."));
    }
    export_external_bundle(
        &state.paths,
        &conn,
        &session.institution_id,
        &session.user_id,
        &session.username,
        &state.installation_id,
        &PathBuf::from(trimmed),
    )
}

#[tauri::command]
pub fn backup_restore_from_file(
    state: State<'_, AppState>,
    source_path: String,
) -> EmpResult<()> {
    let integrity_ok = state
        .integrity_report
        .lock()
        .map_err(|_| EmpError::Internal("Integrity lock poisoned".into()))?
        .ok;

    let actor_username = if integrity_ok {
        let session = state.current_session()?;
        let conn = state.open_db()?;
        require_permission(&conn, &session.user_id, "backup.restore")?;
        session.username
    } else {
        "emergency_recovery".into()
    };

    let trimmed = source_path.trim();
    if trimmed.is_empty() {
        return Err(EmpError::validation("Backup file path is required."));
    }

    restore_from_backup_file(
        &state.paths,
        &PathBuf::from(trimmed),
        &actor_username,
        &state.installation_id,
    )?;

    let conn = state.open_db()?;
    let refreshed = check_integrity(&conn)?;
    let mut guard = state
        .integrity_report
        .lock()
        .map_err(|_| EmpError::Internal("Integrity lock poisoned".into()))?;
    *guard = refreshed;
    state.set_session(None)?;
    Ok(())
}

#[tauri::command]
pub fn export_full_institution_data(state: State<'_, AppState>) -> EmpResult<FullExportResult> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "export.full")?;
    export_full_institution_archive(
        &state.paths,
        &conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        &state.installation_id,
    )
}

#[tauri::command]
pub fn audit_list_events(
    state: State<'_, AppState>,
    event_type: Option<String>,
    limit: Option<i64>,
) -> EmpResult<Vec<AuditEventView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "audit.read")?;
    list_audit_events(&conn, event_type.as_deref(), limit.unwrap_or(100))
}

#[tauri::command]
pub fn sync_get_journal_stats(state: State<'_, AppState>) -> EmpResult<ChangeJournalStats> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    get_change_journal_stats(&conn)
}

#[tauri::command]
pub fn licence_get_status(state: State<'_, AppState>) -> EmpResult<EntitlementSnapshot> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    evaluate_entitlements(&conn, &state.paths)
}

#[tauri::command]
pub fn licence_generate_offline_request(
    state: State<'_, AppState>,
    input: OfflineRequestInput,
) -> EmpResult<OfflineActivationRequestFile> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "institution.manage")?;
    generate_offline_request(
        &input.licence_key,
        &input.institution_name,
        &state.installation_id,
        &state.paths,
    )
}

#[tauri::command]
pub fn licence_import_offline_response(
    state: State<'_, AppState>,
    envelope_json: String,
) -> EmpResult<CachedLicenceSummary> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "institution.manage")?;
    import_offline_response(
        &conn,
        &state.paths,
        &envelope_json,
        Some(&session.user_id),
        &session.username,
        &state.installation_id,
    )
}

#[tauri::command]
pub fn licence_activate_online(
    state: State<'_, AppState>,
    input: OnlineActivateInput,
) -> EmpResult<CachedLicenceSummary> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "institution.manage")?;
    activate_online(
        &conn,
        &state.paths,
        &input.api_base_url,
        &input.licence_key,
        &input.institution_name,
        &state.installation_id,
        Some(&session.user_id),
        &session.username,
    )
}

// ============================================================================
// PHASE 3: PEOPLE, ATTENDANCE, EARLY CHILDHOOD, ACADEMICS, HIGHER ED, FINANCE
// ============================================================================

#[tauri::command]
pub fn people_search_global(
    state: State<'_, AppState>,
    query: String,
    limit: Option<i64>,
) -> EmpResult<Vec<GlobalSearchHit>> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    global_search(&conn, &query, limit.unwrap_or(20))
}

#[tauri::command]
pub fn people_list_students(
    state: State<'_, AppState>,
    edition: Option<String>,
) -> EmpResult<Vec<StudentView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.read")?;
    list_students(&conn, edition.as_deref())
}

#[tauri::command]
pub fn people_create_student(
    state: State<'_, AppState>,
    input: CreateStudentInput,
) -> EmpResult<StudentView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.write")?;
    create_student(&conn, &state.paths, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn people_list_guardians(
    state: State<'_, AppState>,
    student_id: String,
) -> EmpResult<Vec<GuardianView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.read")?;
    list_student_guardians(&conn, &student_id)
}

#[tauri::command]
pub fn people_create_and_link_guardian(
    state: State<'_, AppState>,
    input: CreateAndLinkGuardianInput,
) -> EmpResult<GuardianView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.write")?;
    create_and_link_guardian(&conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn people_list_staff(state: State<'_, AppState>) -> EmpResult<Vec<StaffView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.read")?;
    list_staff(&conn)
}

#[tauri::command]
pub fn people_create_staff(
    state: State<'_, AppState>,
    input: CreateStaffInput,
) -> EmpResult<StaffView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "users.manage")?;
    create_staff(&conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn people_list_admissions(state: State<'_, AppState>) -> EmpResult<Vec<AdmissionView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.read")?;
    list_admissions(&conn)
}

#[tauri::command]
pub fn people_create_admission(
    state: State<'_, AppState>,
    input: CreateAdmissionInput,
) -> EmpResult<AdmissionView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.write")?;
    create_admission(&conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn people_enrol_admission(
    state: State<'_, AppState>,
    admission_id: String,
) -> EmpResult<StudentView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.write")?;
    enrol_admission(&conn, &state.paths, &session, &state.installation_id, &admission_id)
}

#[tauri::command]
pub fn people_preview_students_csv(
    state: State<'_, AppState>,
    csv_text: String,
) -> EmpResult<CsvPreviewResult> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.write")?;
    preview_students_csv(&csv_text)
}

#[tauri::command]
pub fn people_commit_students_csv(
    state: State<'_, AppState>,
    csv_text: String,
) -> EmpResult<Vec<StudentView>> {
    let session = state.current_session()?;
    let mut conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.write")?;
    commit_students_csv(&mut conn, &state.paths, &session, &state.installation_id, &csv_text)
}

#[tauri::command]
pub fn people_transition_student(
    state: State<'_, AppState>,
    input: StudentTransitionInput,
) -> EmpResult<()> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.write")?;
    record_student_transition(&conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn attendance_mark_batch(
    state: State<'_, AppState>,
    input: MarkAttendanceBatchInput,
) -> EmpResult<usize> {
    let session = state.current_session()?;
    let mut conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "attendance.write")?;
    mark_student_attendance_batch(&mut conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn attendance_list_by_date(
    state: State<'_, AppState>,
    attendance_date: String,
) -> EmpResult<Vec<AttendanceRecordView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.read")?;
    list_attendance_by_date(&conn, &attendance_date)
}

#[tauri::command]
pub fn attendance_get_summary(
    state: State<'_, AppState>,
    attendance_date: String,
) -> EmpResult<AttendanceSummary> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.read")?;
    attendance_summary(&conn, &attendance_date)
}

#[tauri::command]
pub fn ec_list_domains(state: State<'_, AppState>) -> EmpResult<Vec<EcDomainView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.read")?;
    list_developmental_domains(&conn)
}

#[tauri::command]
pub fn ec_record_pickup(
    state: State<'_, AppState>,
    input: EcPickupInput,
) -> EmpResult<EcPickupLogView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "attendance.write")?;
    core_ec_record_pickup(&conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn ec_list_pickups(
    state: State<'_, AppState>,
    log_date: String,
) -> EmpResult<Vec<EcPickupLogView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.read")?;
    list_ec_pickups(&conn, &log_date)
}

#[tauri::command]
pub fn ec_record_milestone(
    state: State<'_, AppState>,
    input: RecordMilestoneInput,
) -> EmpResult<EcMilestoneView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "attendance.write")?;
    record_milestone_observation(&conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn ec_list_milestones(state: State<'_, AppState>) -> EmpResult<Vec<EcMilestoneView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.read")?;
    list_milestone_observations(&conn)
}

#[tauri::command]
pub fn ec_record_care_log(
    state: State<'_, AppState>,
    input: RecordCareLogInput,
) -> EmpResult<EcCareLogView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "attendance.write")?;
    record_daily_care_log(&conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn ec_list_care_logs(state: State<'_, AppState>) -> EmpResult<Vec<EcCareLogView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.read")?;
    list_daily_care_logs(&conn)
}

#[tauri::command]
pub fn ec_add_allergy(
    state: State<'_, AppState>,
    input: AddAllergyInput,
) -> EmpResult<EcAllergyView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.write")?;
    add_health_allergy(&conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn ec_list_allergies(state: State<'_, AppState>) -> EmpResult<Vec<EcAllergyView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.read")?;
    list_health_allergies(&conn)
}

#[tauri::command]
pub fn academics_list_rule_packs(
    state: State<'_, AppState>,
) -> EmpResult<Vec<GradingRulePackView>> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    list_rule_packs(&conn)
}

#[tauri::command]
pub fn academics_list_catalogue(state: State<'_, AppState>) -> EmpResult<AcademicsCatalogue> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    list_catalogue(&conn)
}

#[tauri::command]
pub fn academics_create_class(
    state: State<'_, AppState>,
    input: CreateClassInput,
) -> EmpResult<ClassView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "calendar.manage")?;
    create_class(
        &conn,
        &session,
        &state.installation_id,
        &input.edition,
        &input.code,
        &input.name,
        input.level_order,
    )
}

#[tauri::command]
pub fn academics_create_subject(
    state: State<'_, AppState>,
    input: CreateSubjectInput,
) -> EmpResult<SubjectView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "calendar.manage")?;
    create_subject(
        &conn,
        &session,
        &state.installation_id,
        &NewSubjectInput {
            edition: &input.edition,
            code: &input.code,
            name: &input.name,
            is_compulsory: input.is_compulsory,
            subject_group: input.subject_group.as_deref(),
        },
    )
}

#[tauri::command]
pub fn academics_create_assessment(
    state: State<'_, AppState>,
    input: CreateAssessmentInput,
) -> EmpResult<AssessmentView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "academics.marks.write")?;
    create_assessment(&conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn academics_list_assessments(state: State<'_, AppState>) -> EmpResult<Vec<AssessmentView>> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    list_assessments(&conn)
}

#[tauri::command]
pub fn academics_save_results(
    state: State<'_, AppState>,
    assessment_id: String,
    entries: Vec<ResultEntryInput>,
) -> EmpResult<Vec<AssessmentResultView>> {
    let session = state.current_session()?;
    let mut conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "academics.marks.write")?;
    save_assessment_results(
        &mut conn,
        &session,
        &state.installation_id,
        &assessment_id,
        &entries,
    )
}

#[tauri::command]
pub fn academics_list_results(
    state: State<'_, AppState>,
    assessment_id: String,
) -> EmpResult<Vec<AssessmentResultView>> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    list_assessment_results(&conn, &assessment_id)
}

#[tauri::command]
pub fn academics_lock_assessment(
    state: State<'_, AppState>,
    assessment_id: String,
    target_status: String,
) -> EmpResult<usize> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "academics.marks.lock")?;
    lock_assessment_results(
        &conn,
        &session,
        &state.installation_id,
        &assessment_id,
        &target_status,
    )
}

#[tauri::command]
pub fn academics_amend_locked_result(
    state: State<'_, AppState>,
    input: AmendLockedResultInput,
) -> EmpResult<()> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "academics.marks.lock")?;
    amend_locked_result(
        &conn,
        &session,
        &state.installation_id,
        &input.result_id,
        input.new_score_x100,
        &input.reason,
    )
}

#[tauri::command]
pub fn academics_generate_report_card(
    state: State<'_, AppState>,
    input: GenerateReportCardInput,
) -> EmpResult<ReportCardView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "academics.marks.write")?;
    generate_report_card(
        &conn,
        &session,
        &state.installation_id,
        &input.student_id,
        input.teacher_comment.as_deref(),
        input.headteacher_comment.as_deref(),
    )
}

#[tauri::command]
pub fn academics_list_report_cards(state: State<'_, AppState>) -> EmpResult<Vec<ReportCardView>> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    list_report_cards(&conn)
}

#[tauri::command]
pub fn academics_create_combination(
    state: State<'_, AppState>,
    input: CreateCombinationInput,
) -> EmpResult<SubjectCombinationView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "calendar.manage")?;
    create_subject_combination(
        &conn,
        &session,
        &state.installation_id,
        &input.code,
        &input.name,
        &input.level,
        &input.subject_ids,
    )
}

#[tauri::command]
pub fn academics_list_combinations(
    state: State<'_, AppState>,
) -> EmpResult<Vec<SubjectCombinationView>> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    list_subject_combinations(&conn)
}

#[tauri::command]
pub fn he_list_catalogue(state: State<'_, AppState>) -> EmpResult<HigherEdCatalogue> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    list_higher_ed_catalogue(&conn)
}

#[tauri::command]
pub fn he_create_faculty(
    state: State<'_, AppState>,
    input: CreateCodeNameInput,
) -> EmpResult<FacultyView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "calendar.manage")?;
    create_faculty(&conn, &session, &state.installation_id, &input.code, &input.name)
}

#[tauri::command]
pub fn he_create_department(
    state: State<'_, AppState>,
    input: CreateCodeNameInput,
) -> EmpResult<DepartmentView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "calendar.manage")?;
    let fac_id = input
        .parent_id
        .ok_or_else(|| EmpError::validation("Faculty ID is required."))?;
    create_department(
        &conn,
        &session,
        &state.installation_id,
        &fac_id,
        &input.code,
        &input.name,
    )
}

#[tauri::command]
pub fn he_create_programme(
    state: State<'_, AppState>,
    input: CreateProgrammeInput,
) -> EmpResult<ProgrammeView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "calendar.manage")?;
    create_programme(&conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn he_create_course(
    state: State<'_, AppState>,
    input: CreateCourseInput,
) -> EmpResult<CourseView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "calendar.manage")?;
    create_course(
        &conn,
        &session,
        &state.installation_id,
        &NewCourseInput {
            department_id: &input.department_id,
            code: &input.code,
            title: &input.title,
            credit_units_x100: input.credit_units_x100,
            is_core: input.is_core,
        },
    )
}

#[tauri::command]
pub fn he_add_prerequisite(state: State<'_, AppState>, input: AddPrereqInput) -> EmpResult<()> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "calendar.manage")?;
    add_course_prerequisite(
        &conn,
        &session,
        &state.installation_id,
        &input.course_id,
        &input.prerequisite_course_id,
        input.min_grade_points_x100,
    )
}

#[tauri::command]
pub fn he_register_course(
    state: State<'_, AppState>,
    input: RegisterCourseInput,
) -> EmpResult<CourseRegistrationView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "academics.marks.write")?;
    register_student_course(
        &conn,
        &session,
        &state.installation_id,
        &input.student_id,
        &input.course_id,
        input.programme_id.as_deref(),
    )
}

#[tauri::command]
pub fn he_record_course_grade(
    state: State<'_, AppState>,
    input: RecordCourseGradeInput,
) -> EmpResult<CourseRegistrationView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "academics.marks.write")?;
    record_course_grade(
        &conn,
        &session,
        &state.installation_id,
        &input.registration_id,
        input.score_x100,
    )
}

#[tauri::command]
pub fn he_compute_standing(
    state: State<'_, AppState>,
    student_id: String,
) -> EmpResult<AcademicStandingView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "academics.marks.write")?;
    compute_academic_standing(&conn, &session, &state.installation_id, &student_id)
}

#[tauri::command]
pub fn he_check_graduation_clearance(
    state: State<'_, AppState>,
    student_id: String,
    programme_id: String,
) -> EmpResult<GraduationClearanceView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "students.read")?;
    check_graduation_clearance(
        &conn,
        &session,
        &state.installation_id,
        &student_id,
        &programme_id,
    )
}

#[tauri::command]
pub fn he_issue_transcript(
    state: State<'_, AppState>,
    student_id: String,
    programme_id: Option<String>,
) -> EmpResult<TranscriptView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "academics.marks.lock")?;
    issue_transcript(
        &conn,
        &session,
        &state.installation_id,
        &student_id,
        programme_id.as_deref(),
    )
}

#[tauri::command]
pub fn finance_list_fee_structures(state: State<'_, AppState>) -> EmpResult<Vec<FeeStructureView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.read")?;
    list_fee_structures(&conn)
}

#[tauri::command]
pub fn finance_create_fee_structure(
    state: State<'_, AppState>,
    input: CreateFeeStructureInput,
) -> EmpResult<FeeStructureView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.write")?;
    create_fee_structure(
        &conn,
        &session,
        &state.installation_id,
        &input.edition,
        &input.item_name,
        input.amount_minor,
        input.is_mandatory,
    )
}

#[tauri::command]
pub fn finance_create_invoice(
    state: State<'_, AppState>,
    input: CreateInvoiceInput,
) -> EmpResult<InvoiceView> {
    let session = state.current_session()?;
    let mut conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.write")?;
    create_invoice(&mut conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn finance_list_invoices(state: State<'_, AppState>) -> EmpResult<Vec<InvoiceView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.read")?;
    list_invoices(&conn)
}

#[tauri::command]
pub fn finance_record_payment(
    state: State<'_, AppState>,
    input: RecordPaymentInput,
) -> EmpResult<ReceiptView> {
    let session = state.current_session()?;
    let mut conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.write")?;
    record_payment(&mut conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn finance_void_record(
    state: State<'_, AppState>,
    input: VoidFinancialInput,
) -> EmpResult<()> {
    let session = state.current_session()?;
    let mut conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.void")?;
    void_financial_record(
        &mut conn,
        &session,
        &state.installation_id,
        &input.target_type,
        &input.target_id,
        &input.reason,
    )
}

#[tauri::command]
pub fn finance_get_summary(state: State<'_, AppState>) -> EmpResult<FinanceSummaryView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.read")?;
    get_finance_summary(&conn, &session.institution_id)
}

#[tauri::command]
pub fn finance_get_student_statement(
    state: State<'_, AppState>,
    student_id: String,
) -> EmpResult<StudentFeeStatement> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.read")?;
    get_student_fee_statement(&conn, &session.institution_id, &student_id)
}

#[tauri::command]
pub fn finance_record_expense(
    state: State<'_, AppState>,
    input: RecordExpenseInput,
) -> EmpResult<ExpenseView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.write")?;
    record_expense(&conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn finance_list_expenses(state: State<'_, AppState>) -> EmpResult<Vec<ExpenseView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.read")?;
    list_expenses(&conn)
}

#[tauri::command]
pub fn finance_reconcile_csv(
    state: State<'_, AppState>,
    input: ReconcileCsvInput,
) -> EmpResult<Vec<ReconciliationRowView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.write")?;
    reconcile_statement_csv(
        &conn,
        &session,
        &state.installation_id,
        &input.source_type,
        &input.provider_name,
        &input.csv_text,
    )
}

#[tauri::command]
pub fn comms_list_templates(state: State<'_, AppState>) -> EmpResult<Vec<MessageTemplateView>> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    list_templates(&conn)
}

#[tauri::command]
pub fn comms_create_template(
    state: State<'_, AppState>,
    input: CreateTemplateInput,
) -> EmpResult<MessageTemplateView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "institution.manage")?;
    create_template(
        &conn,
        &session,
        &state.installation_id,
        &input.code,
        &input.title,
        &input.channel,
        &input.body_template,
    )
}

#[tauri::command]
pub fn comms_list_messages(state: State<'_, AppState>) -> EmpResult<Vec<MessageView>> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    list_messages(&conn)
}

#[tauri::command]
pub fn comms_create_message(
    state: State<'_, AppState>,
    input: CreateMessageInput,
) -> EmpResult<MessageView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    create_message(
        &conn,
        &session,
        &state.installation_id,
        &input.recipient_type,
        &input.channel,
        input.subject.as_deref(),
        &input.body,
    )
}

#[tauri::command]
pub fn updates_get_status(state: State<'_, AppState>) -> EmpResult<UpdateStatusView> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    get_update_status(&state.paths, &conn)
}

#[tauri::command]
pub fn updates_save_preferences(
    state: State<'_, AppState>,
    input: UpdatePreferences,
) -> EmpResult<UpdatePreferences> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "backup.manage")?;
    save_update_preferences(&conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn updates_check_online(
    state: State<'_, AppState>,
    api_base_url: Option<String>,
    channel: Option<String>,
) -> EmpResult<UpdateCheckResult> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    check_for_updates(&conn, api_base_url.as_deref(), channel.as_deref())
}

#[tauri::command]
pub fn updates_download_and_stage(
    state: State<'_, AppState>,
    manifest: ReleaseManifest,
) -> EmpResult<UpdateHistoryItem> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "backup.manage")?;
    download_and_stage_update(
        &state.paths,
        &conn,
        &session,
        &state.installation_id,
        &manifest,
    )
}

#[tauri::command]
pub fn updates_stage_offline_package(
    state: State<'_, AppState>,
    package_path: String,
) -> EmpResult<UpdateHistoryItem> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "backup.manage")?;
    stage_offline_update_package(
        &state.paths,
        &conn,
        &session,
        &state.installation_id,
        PathBuf::from(package_path.trim()).as_path(),
    )
}

#[tauri::command]
pub fn updates_prepare_install(
    state: State<'_, AppState>,
    history_id: String,
) -> EmpResult<UpdateHistoryItem> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "backup.manage")?;
    prepare_safe_update_install(
        &state.paths,
        &conn,
        &session,
        &state.installation_id,
        &history_id,
    )
}

#[tauri::command]
pub fn updates_rollback_pre_update(
    state: State<'_, AppState>,
    history_id: String,
) -> EmpResult<()> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "backup.restore")?;
    drop(conn);
    rollback_pre_update_backup(&state.paths, &session, &state.installation_id, &history_id)
}

#[tauri::command]
pub fn cloud_get_status(state: State<'_, AppState>) -> EmpResult<CloudStatusView> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    get_cloud_status(&conn)
}

#[tauri::command]
pub fn cloud_configure(
    state: State<'_, AppState>,
    api_base_url: String,
    installation_jwt: String,
) -> EmpResult<()> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "institution.manage")?;
    configure_cloud_connection(&conn, &session, &api_base_url, &installation_jwt)
}

#[tauri::command]
pub fn cloud_generate_recovery_key(state: State<'_, AppState>) -> EmpResult<String> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "backup.manage")?;
    Ok(generate_recovery_key())
}

#[tauri::command]
pub fn cloud_refresh_entitlements(state: State<'_, AppState>) -> EmpResult<serde_json::Value> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    refresh_cloud_entitlements(&conn)
}

#[tauri::command]
pub fn cloud_create_local_encrypted_backup(
    state: State<'_, AppState>,
    recovery_key: String,
) -> EmpResult<CloudBackupSnapshotResult> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "backup.manage")?;
    create_encrypted_cloud_snapshot(
        &state.paths,
        &conn,
        &session,
        &state.installation_id,
        &recovery_key,
    )
}

#[tauri::command]
pub fn cloud_decrypt_and_restore_backup(
    state: State<'_, AppState>,
    encrypted_file_path: String,
    recovery_key: String,
) -> EmpResult<()> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "backup.restore")?;
    drop(conn);
    decrypt_and_restore_cloud_snapshot(
        &state.paths,
        PathBuf::from(encrypted_file_path.trim()).as_path(),
        &recovery_key,
        &session,
        &state.installation_id,
    )
}

#[tauri::command]
pub fn cloud_get_storage_usage(state: State<'_, AppState>) -> EmpResult<CloudStorageUsageView> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    fetch_cloud_storage_usage(&conn)
}

#[tauri::command]
pub fn cloud_sync_push(state: State<'_, AppState>) -> EmpResult<SyncPushResultView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "backup.manage")?;
    sync_push_pending(&conn, &session, &state.installation_id)
}

#[tauri::command]
pub fn cloud_sync_pull(state: State<'_, AppState>) -> EmpResult<SyncPullResultView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    sync_pull_changes(&conn, &session)
}

#[tauri::command]
pub fn cloud_resolve_conflict(
    state: State<'_, AppState>,
    conflict_id: String,
    strategy: String,
) -> EmpResult<()> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "institution.manage")?;
    core_resolve_sync_conflict(&conn, &conflict_id, &strategy)
}

#[tauri::command]
pub fn ai_prepare_preview(
    state: State<'_, AppState>,
    input: PrepareAiInput,
) -> EmpResult<PreparedAiPreview> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    prepare_ai_request(&conn, &session, &input)
}

#[tauri::command]
pub fn ai_execute_query(
    state: State<'_, AppState>,
    input: ExecuteAiInput,
) -> EmpResult<AiQueryResultView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    execute_ai_query(&conn, &session, &state.installation_id, &input)
}

#[tauri::command]
pub fn ai_get_balance(state: State<'_, AppState>) -> EmpResult<serde_json::Value> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    get_ai_balance(&conn)
}

#[tauri::command]
pub fn ai_list_usage(state: State<'_, AppState>) -> EmpResult<serde_json::Value> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    list_ai_usage(&conn)
}

#[tauri::command]
pub fn ai_index_document(
    state: State<'_, AppState>,
    document_title: String,
    edition_domain: String,
    content: String,
) -> EmpResult<serde_json::Value> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "institution.manage")?;
    index_ai_knowledge_doc(&conn, &document_title, &edition_domain, &content)
}

#[tauri::command]
pub fn staff_attendance_check_in(
    state: State<'_, AppState>,
    staff_id: String,
    attendance_date: String,
    check_in_at: String,
    status: String,
    notes: Option<String>,
) -> EmpResult<StaffAttendanceRecordView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    core_staff_check_in(
        &conn,
        &session,
        &state.installation_id,
        &staff_id,
        &attendance_date,
        &check_in_at,
        &status,
        notes.as_deref(),
    )
}

#[tauri::command]
pub fn staff_attendance_check_out(
    state: State<'_, AppState>,
    staff_id: String,
    attendance_date: String,
    check_out_at: String,
    notes: Option<String>,
) -> EmpResult<StaffAttendanceRecordView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    core_staff_check_out(
        &conn,
        &session,
        &state.installation_id,
        &staff_id,
        &attendance_date,
        &check_out_at,
        notes.as_deref(),
    )
}

#[tauri::command]
pub fn staff_attendance_list(
    state: State<'_, AppState>,
    date_or_month_prefix: String,
) -> EmpResult<Vec<StaffAttendanceRecordView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    core_list_staff_attendance(&conn, &session.institution_id, &date_or_month_prefix)
}

#[tauri::command]
pub fn staff_attendance_correct(
    state: State<'_, AppState>,
    staff_id: String,
    attendance_date: String,
    status: String,
    check_in_at: Option<String>,
    check_out_at: Option<String>,
    reason: String,
) -> EmpResult<StaffAttendanceRecordView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    core_staff_attendance_correct(
        &conn,
        &session,
        &state.installation_id,
        &staff_id,
        &attendance_date,
        &status,
        check_in_at.as_deref(),
        check_out_at.as_deref(),
        &reason,
    )
}

#[tauri::command]
pub fn staff_attendance_close_day(
    state: State<'_, AppState>,
    attendance_date: String,
    on_leave_staff_ids: Vec<String>,
) -> EmpResult<usize> {
    let session = state.current_session()?;
    let mut conn = state.open_db()?;
    core_staff_attendance_close_day(
        &mut conn,
        &session,
        &state.installation_id,
        &attendance_date,
        &on_leave_staff_ids,
    )
}

#[tauri::command]
pub fn payroll_save_draft_run(
    state: State<'_, AppState>,
    period_month: String,
    lines: Vec<PayrollLineInput>,
) -> EmpResult<PayrollRunView> {
    let session = state.current_session()?;
    let mut conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.write")?;
    core_save_draft_payroll_run(
        &mut conn,
        &session,
        &state.installation_id,
        &period_month,
        &lines,
    )
}

#[tauri::command]
pub fn payroll_list_runs(state: State<'_, AppState>) -> EmpResult<Vec<PayrollRunView>> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    core_list_payroll_runs(&conn, &session.institution_id)
}

#[tauri::command]
pub fn payroll_list_lines(
    state: State<'_, AppState>,
    run_id: String,
) -> EmpResult<Vec<PayrollLineView>> {
    let _session = state.current_session()?;
    let conn = state.open_db()?;
    core_list_payroll_lines(&conn, &run_id)
}

#[tauri::command]
pub fn payroll_approve_run(
    state: State<'_, AppState>,
    run_id: String,
) -> EmpResult<PayrollRunView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.write")?;
    core_approve_payroll_run(&conn, &session, &state.installation_id, &run_id)
}

#[tauri::command]
pub fn payroll_mark_paid(
    state: State<'_, AppState>,
    run_id: String,
    payment_method: String,
) -> EmpResult<PayrollRunView> {
    let session = state.current_session()?;
    let mut conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.write")?;
    core_mark_payroll_paid(&mut conn, &session, &state.installation_id, &run_id, &payment_method)
}

#[tauri::command]
pub fn payroll_close_run(
    state: State<'_, AppState>,
    run_id: String,
) -> EmpResult<PayrollRunView> {
    let session = state.current_session()?;
    let conn = state.open_db()?;
    require_permission(&conn, &session.user_id, "finance.write")?;
    core_close_payroll_run(&conn, &session, &state.installation_id, &run_id)
}
