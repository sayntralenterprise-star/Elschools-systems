use crate::audit::{new_id, now_utc, record_audit_event};
use crate::auth::{hash_password, AuthSession};
use crate::changelog::record_change_log;
use crate::db::IntegrityReport;
use crate::error::{EmpError, EmpResult};
use crate::paths::SchoolDataPaths;
use crate::rbac::{get_user_permissions, get_user_role_codes, seed_institution_roles};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Debug, Clone, Serialize)]
pub struct InstitutionView {
    pub id: String,
    pub name: String,
    pub registration_number: Option<String>,
    pub country_code: String,
    pub edition_scope: String,
    pub currency_code: String,
    pub timezone: String,
    pub locale: String,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub physical_address: Option<String>,
    pub setup_completed_at: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AcademicYearView {
    pub id: String,
    pub name: String,
    pub start_date: String,
    pub end_date: String,
    pub is_active: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct TermView {
    pub id: String,
    pub academic_year_id: String,
    pub name: String,
    pub sequence_no: i64,
    pub start_date: String,
    pub end_date: String,
    pub is_active: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct BootstrapStatus {
    pub setup_completed: bool,
    pub bundled_edition: Option<String>,
    pub institution: Option<InstitutionView>,
    pub active_year: Option<AcademicYearView>,
    pub active_term: Option<TermView>,
    pub integrity: IntegrityReport,
    pub db_path: String,
    pub installation_id: String,
    pub journal_mode: String,
    pub foreign_keys_enabled: bool,
}

#[derive(Debug, Clone, Deserialize)]
pub struct SetupWizardInput {
    pub institution_name: String,
    pub registration_number: Option<String>,
    pub country_code: String,
    pub edition_scope: String,
    pub currency_code: String,
    pub timezone: String,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub physical_address: Option<String>,
    pub academic_year_name: String,
    pub academic_year_start: String,
    pub academic_year_end: String,
    pub term_name: String,
    pub term_start: String,
    pub term_end: String,
    pub admin_full_name: String,
    pub admin_username: String,
    pub admin_password: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct CalendarOverview {
    pub years: Vec<AcademicYearView>,
    pub terms: Vec<TermView>,
}

pub fn get_institution(conn: &Connection) -> EmpResult<Option<InstitutionView>> {
    let row = conn
        .query_row(
            "SELECT id, name, registration_number, country_code, edition_scope, currency_code,
                    timezone, locale, phone, email, physical_address, setup_completed_at
             FROM institutions
             WHERE deleted_at IS NULL
             ORDER BY created_at ASC
             LIMIT 1",
            [],
            |r| {
                Ok(InstitutionView {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    registration_number: r.get(2)?,
                    country_code: r.get(3)?,
                    edition_scope: r.get(4)?,
                    currency_code: r.get(5)?,
                    timezone: r.get(6)?,
                    locale: r.get(7)?,
                    phone: r.get(8)?,
                    email: r.get(9)?,
                    physical_address: r.get(10)?,
                    setup_completed_at: r.get(11)?,
                })
            },
        )
        .optional()?;
    Ok(row)
}

pub fn get_active_period(
    conn: &Connection,
) -> EmpResult<(Option<AcademicYearView>, Option<TermView>)> {
    let year = conn
        .query_row(
            "SELECT id, name, start_date, end_date, is_active
             FROM academic_years
             WHERE is_active = 1 AND deleted_at IS NULL
             LIMIT 1",
            [],
            |r| {
                Ok(AcademicYearView {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    start_date: r.get(2)?,
                    end_date: r.get(3)?,
                    is_active: r.get::<_, i64>(4)? == 1,
                })
            },
        )
        .optional()?;

    let term = conn
        .query_row(
            "SELECT id, academic_year_id, name, sequence_no, start_date, end_date, is_active
             FROM terms
             WHERE is_active = 1 AND deleted_at IS NULL
             LIMIT 1",
            [],
            |r| {
                Ok(TermView {
                    id: r.get(0)?,
                    academic_year_id: r.get(1)?,
                    name: r.get(2)?,
                    sequence_no: r.get(3)?,
                    start_date: r.get(4)?,
                    end_date: r.get(5)?,
                    is_active: r.get::<_, i64>(6)? == 1,
                })
            },
        )
        .optional()?;

    Ok((year, term))
}

pub fn complete_setup_with_paths(
    conn: &mut Connection,
    paths: &SchoolDataPaths,
    origin_installation_id: &str,
    input: &SetupWizardInput,
) -> EmpResult<(InstitutionView, AuthSession)> {
    if let Some(locked_edition) = paths.bundled_edition() {
        if input.edition_scope != locked_edition {
            return Err(EmpError::validation(format!(
                "This installer is locked to edition '{locked_edition}'. Selected scope '{}' does not match.",
                input.edition_scope
            )));
        }
    }
    complete_setup(conn, origin_installation_id, input)
}

pub fn complete_setup(
    conn: &mut Connection,
    origin_installation_id: &str,
    input: &SetupWizardInput,
) -> EmpResult<(InstitutionView, AuthSession)> {
    if get_institution(conn)?.is_some() {
        return Err(EmpError::Conflict {
            message: "Institution setup has already been completed on this database.".into(),
            user_action: "Sign in with your administrator account.".into(),
        });
    }

    if input.institution_name.trim().is_empty() {
        return Err(EmpError::validation_field(
            "institution_name",
            "Institution name is required",
            "Please enter your institution's name.",
        ));
    }
    if input.admin_username.trim().len() < 3 {
        return Err(EmpError::validation_field(
            "admin_username",
            "Username must be at least 3 characters",
            "Invalid administrator username.",
        ));
    }
    let valid_editions = [
        "early_childhood",
        "primary",
        "secondary",
        "higher_ed",
        "institution_suite",
    ];
    if !valid_editions.contains(&input.edition_scope.as_str()) {
        return Err(EmpError::validation("Unsupported edition scope."));
    }

    let password_hash = hash_password(&input.admin_password)?;
    let now = now_utc();
    let inst_id = new_id();
    let year_id = new_id();
    let term_id = new_id();
    let user_id = new_id();

    let tx = conn.transaction()?;

    tx.execute(
        "INSERT INTO institutions (
            id, institution_id, name, registration_number, country_code, edition_scope,
            currency_code, timezone, locale, phone, email, physical_address, setup_completed_at,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, 'en-UG', ?8, ?9, ?10, ?11, ?11, ?11, 1, ?12)",
        params![
            inst_id,
            input.institution_name.trim(),
            input.registration_number,
            input.country_code.trim().to_uppercase(),
            input.edition_scope,
            input.currency_code.trim().to_uppercase(),
            input.timezone.trim(),
            input.phone,
            input.email,
            input.physical_address,
            now,
            origin_installation_id
        ],
    )?;

    tx.execute(
        "INSERT INTO academic_years (
            id, institution_id, name, start_date, end_date, is_active,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, 1, ?6, ?6, 1, ?7)",
        params![
            year_id,
            inst_id,
            input.academic_year_name.trim(),
            input.academic_year_start,
            input.academic_year_end,
            now,
            origin_installation_id
        ],
    )?;

    tx.execute(
        "INSERT INTO terms (
            id, institution_id, academic_year_id, name, sequence_no, start_date, end_date, is_active,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, 1, ?5, ?6, 1, ?7, ?7, 1, ?8)",
        params![
            term_id,
            inst_id,
            year_id,
            input.term_name.trim(),
            input.term_start,
            input.term_end,
            now,
            origin_installation_id
        ],
    )?;

    let owner_role_id = seed_institution_roles(&tx, &inst_id, origin_installation_id)?;
    crate::grading::seed_default_rule_packs(&tx, &inst_id, origin_installation_id)?;

    tx.execute(
        "INSERT INTO users (
            id, institution_id, username, full_name, email, phone, password_hash,
            is_active, failed_login_attempts, must_change_password, last_login_at,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, 0, 0, ?8, ?8, ?8, 1, ?9)",
        params![
            user_id,
            inst_id,
            input.admin_username.trim(),
            input.admin_full_name.trim(),
            input.email,
            input.phone,
            password_hash,
            now,
            origin_installation_id
        ],
    )?;

    let ur_id = new_id();
    tx.execute(
        "INSERT INTO user_roles (
            id, institution_id, user_id, role_id,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?5, 1, ?6)",
        params![ur_id, inst_id, user_id, owner_role_id, now, origin_installation_id],
    )?;

    let summary = json!({
        "institution_name": input.institution_name.trim(),
        "edition_scope": input.edition_scope,
        "admin_username": input.admin_username.trim()
    });
    record_audit_event(
        &tx,
        &inst_id,
        Some(&user_id),
        input.admin_username.trim(),
        "create",
        "institution",
        Some(&inst_id),
        &summary,
        origin_installation_id,
    )?;
    record_change_log(
        &tx,
        &inst_id,
        "institutions",
        &inst_id,
        "INSERT",
        1,
        &summary,
        origin_installation_id,
        Some(&user_id),
    )?;

    tx.commit()?;

    let institution = get_institution(conn)?.ok_or_else(|| {
        EmpError::Internal("Institution missing immediately after setup commit".into())
    })?;
    let roles = get_user_role_codes(conn, &user_id)?;
    let mut permissions: Vec<String> = get_user_permissions(conn, &user_id)?.into_iter().collect();
    permissions.sort();

    let session = AuthSession {
        user_id,
        institution_id: inst_id,
        username: input.admin_username.trim().to_string(),
        full_name: input.admin_full_name.trim().to_string(),
        roles,
        permissions,
        must_change_password: false,
    };

    Ok((institution, session))
}

pub fn list_calendar(conn: &Connection) -> EmpResult<CalendarOverview> {
    let mut y_stmt = conn.prepare(
        "SELECT id, name, start_date, end_date, is_active
         FROM academic_years WHERE deleted_at IS NULL ORDER BY start_date DESC",
    )?;
    let years = y_stmt
        .query_map([], |r| {
            Ok(AcademicYearView {
                id: r.get(0)?,
                name: r.get(1)?,
                start_date: r.get(2)?,
                end_date: r.get(3)?,
                is_active: r.get::<_, i64>(4)? == 1,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut t_stmt = conn.prepare(
        "SELECT id, academic_year_id, name, sequence_no, start_date, end_date, is_active
         FROM terms WHERE deleted_at IS NULL ORDER BY start_date ASC, sequence_no ASC",
    )?;
    let terms = t_stmt
        .query_map([], |r| {
            Ok(TermView {
                id: r.get(0)?,
                academic_year_id: r.get(1)?,
                name: r.get(2)?,
                sequence_no: r.get(3)?,
                start_date: r.get(4)?,
                end_date: r.get(5)?,
                is_active: r.get::<_, i64>(6)? == 1,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(CalendarOverview { years, terms })
}

pub fn create_academic_year(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    name: &str,
    start_date: &str,
    end_date: &str,
) -> EmpResult<AcademicYearView> {
    if name.trim().is_empty() {
        return Err(EmpError::validation("Academic year name is required."));
    }
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO academic_years (
            id, institution_id, name, start_date, end_date, is_active,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6, ?6, 1, ?7)",
        params![
            id,
            session.institution_id,
            name.trim(),
            start_date,
            end_date,
            now,
            origin_installation_id
        ],
    )?;
    let summary = json!({ "name": name.trim(), "start_date": start_date, "end_date": end_date });
    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "create",
        "academic_year",
        Some(&id),
        &summary,
        origin_installation_id,
    )?;
    record_change_log(
        conn,
        &session.institution_id,
        "academic_years",
        &id,
        "INSERT",
        1,
        &summary,
        origin_installation_id,
        Some(&session.user_id),
    )?;
    Ok(AcademicYearView {
        id,
        name: name.trim().to_string(),
        start_date: start_date.to_string(),
        end_date: end_date.to_string(),
        is_active: false,
    })
}

#[derive(Debug, Clone)]
pub struct NewTermInput<'a> {
    pub academic_year_id: &'a str,
    pub name: &'a str,
    pub sequence_no: i64,
    pub start_date: &'a str,
    pub end_date: &'a str,
}

pub fn create_term(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &NewTermInput<'_>,
) -> EmpResult<TermView> {
    if input.name.trim().is_empty() {
        return Err(EmpError::validation("Term / semester name is required."));
    }
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO terms (
            id, institution_id, academic_year_id, name, sequence_no, start_date, end_date, is_active,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, ?8, ?8, 1, ?9)",
        params![
            id,
            session.institution_id,
            input.academic_year_id,
            input.name.trim(),
            input.sequence_no,
            input.start_date,
            input.end_date,
            now,
            origin_installation_id
        ],
    )?;
    let summary = json!({ "academic_year_id": input.academic_year_id, "name": input.name.trim() });
    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "create",
        "term",
        Some(&id),
        &summary,
        origin_installation_id,
    )?;
    record_change_log(
        conn,
        &session.institution_id,
        "terms",
        &id,
        "INSERT",
        1,
        &summary,
        origin_installation_id,
        Some(&session.user_id),
    )?;
    Ok(TermView {
        id,
        academic_year_id: input.academic_year_id.to_string(),
        name: input.name.trim().to_string(),
        sequence_no: input.sequence_no,
        start_date: input.start_date.to_string(),
        end_date: input.end_date.to_string(),
        is_active: false,
    })
}

pub fn set_active_period(
    conn: &mut Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    academic_year_id: &str,
    term_id: &str,
) -> EmpResult<()> {
    let now = now_utc();
    let tx = conn.transaction()?;
    tx.execute(
        "UPDATE academic_years SET is_active = CASE WHEN id = ?1 THEN 1 ELSE 0 END, updated_at = ?2
         WHERE institution_id = ?3 AND deleted_at IS NULL",
        params![academic_year_id, now, session.institution_id],
    )?;
    tx.execute(
        "UPDATE terms SET is_active = CASE WHEN id = ?1 THEN 1 ELSE 0 END, updated_at = ?2
         WHERE institution_id = ?3 AND deleted_at IS NULL",
        params![term_id, now, session.institution_id],
    )?;
    record_audit_event(
        &tx,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "update",
        "academic_calendar",
        Some(term_id),
        &json!({ "active_year_id": academic_year_id, "active_term_id": term_id }),
        origin_installation_id,
    )?;
    tx.commit()?;
    Ok(())
}
