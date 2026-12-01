use crate::audit::{new_id, now_utc, record_audit_event};
use crate::auth::AuthSession;
use crate::changelog::record_change_log;
use crate::entitlements::{assert_can_create_student, evaluate_entitlements, CapacityStatus};
use crate::error::{EmpError, EmpResult};
use crate::paths::SchoolDataPaths;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Debug, Clone, Serialize)]
pub struct StudentView {
    pub id: String,
    pub admission_no: String,
    pub first_name: String,
    pub last_name: String,
    pub other_names: Option<String>,
    pub date_of_birth: Option<String>,
    pub gender: Option<String>,
    pub edition: String,
    pub status: String,
    pub admission_date: String,
    pub class_id: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateStudentInput {
    pub admission_no: Option<String>,
    pub first_name: String,
    pub last_name: String,
    pub other_names: Option<String>,
    pub date_of_birth: Option<String>,
    pub gender: Option<String>,
    pub edition: String,
    pub class_id: Option<String>,
    pub admission_date: String,
    pub medical_notes: Option<String>,
    pub special_needs_notes: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct GuardianView {
    pub id: String,
    pub full_name: String,
    pub phone_primary: String,
    pub email: Option<String>,
    pub relationship: Option<String>,
    pub is_pickup_authorised: bool,
    pub is_financially_responsible: bool,
    pub verification_status: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateAndLinkGuardianInput {
    pub student_id: String,
    pub full_name: String,
    pub phone_primary: String,
    pub email: Option<String>,
    pub relationship: String,
    pub is_primary_contact: bool,
    pub is_pickup_authorised: bool,
    pub is_financially_responsible: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct StaffView {
    pub id: String,
    pub staff_no: String,
    pub full_name: String,
    pub role_category: String,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub status: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateStaffInput {
    pub staff_no: Option<String>,
    pub full_name: String,
    pub role_category: String,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub qualifications: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AdmissionView {
    pub id: String,
    pub application_no: String,
    pub first_name: String,
    pub last_name: String,
    pub target_edition: String,
    pub status: String,
    pub admitted_student_id: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateAdmissionInput {
    pub first_name: String,
    pub last_name: String,
    pub date_of_birth: Option<String>,
    pub gender: Option<String>,
    pub target_edition: String,
    pub target_class_or_programme_id: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CsvStudentPreviewRow {
    pub line_number: usize,
    pub first_name: String,
    pub last_name: String,
    pub edition: String,
    pub gender: Option<String>,
    pub date_of_birth: Option<String>,
    pub valid: bool,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct CsvPreviewResult {
    pub valid_count: usize,
    pub error_count: usize,
    pub rows: Vec<CsvStudentPreviewRow>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct StudentTransitionInput {
    pub student_id: String,
    pub event_type: String,
    pub target_class_id: Option<String>,
    pub target_academic_year_id: Option<String>,
    pub reason: String,
    pub effective_date: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct GlobalSearchHit {
    pub entity_type: String,
    pub entity_id: String,
    pub display_title: String,
    pub secondary_text: String,
}

fn next_admission_no(conn: &Connection, institution_id: &str) -> EmpResult<String> {
    let count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM students WHERE institution_id = ?1",
        params![institution_id],
        |r| r.get(0),
    )?;
    let year = chrono::Utc::now().format("%Y");
    Ok(format!("EMP-{year}-{:04}", count + 1))
}

pub fn index_search_entry(
    conn: &Connection,
    entity_type: &str,
    entity_id: &str,
    display_title: &str,
    secondary_text: &str,
) -> EmpResult<()> {
    conn.execute(
        "DELETE FROM global_search_fts WHERE entity_type = ?1 AND entity_id = ?2",
        params![entity_type, entity_id],
    )?;
    conn.execute(
        "INSERT INTO global_search_fts (entity_type, entity_id, display_title, secondary_text)
         VALUES (?1, ?2, ?3, ?4)",
        params![entity_type, entity_id, display_title, secondary_text],
    )?;
    Ok(())
}

pub fn global_search(conn: &Connection, query: &str, limit: i64) -> EmpResult<Vec<GlobalSearchHit>> {
    let clean: String = query
        .trim()
        .chars()
        .filter(|c| c.is_alphanumeric() || c.is_whitespace() || *c == '-' || *c == '_')
        .collect();
    if clean.is_empty() {
        return Ok(Vec::new());
    }
    let fts_query = clean
        .split_whitespace()
        .map(|tok| format!("{tok}*"))
        .collect::<Vec<_>>()
        .join(" ");

    let mut stmt = conn.prepare(
        "SELECT entity_type, entity_id, display_title, secondary_text
         FROM global_search_fts
         WHERE global_search_fts MATCH ?1
         LIMIT ?2",
    )?;
    let rows = stmt.query_map(params![fts_query, limit.clamp(1, 50)], |r| {
        Ok(GlobalSearchHit {
            entity_type: r.get(0)?,
            entity_id: r.get(1)?,
            display_title: r.get(2)?,
            secondary_text: r.get(3)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn create_student(
    conn: &Connection,
    paths: &SchoolDataPaths,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &CreateStudentInput,
) -> EmpResult<StudentView> {
    if input.first_name.trim().is_empty() || input.last_name.trim().is_empty() {
        return Err(EmpError::validation("Student first and last name are required."));
    }

    // LIC-005: If a licence is active, enforce capacity block only above +10% grace buffer.
    let ent = evaluate_entitlements(conn, paths)?;
    if ent.capacity_status != CapacityStatus::Unactivated {
        assert_can_create_student(&ent)?;
    }

    let id = new_id();
    let now = now_utc();
    let admission_no = match input.admission_no.as_deref().map(str::trim) {
        Some(v) if !v.is_empty() => v.to_string(),
        _ => next_admission_no(conn, &session.institution_id)?,
    };

    conn.execute(
        "INSERT INTO students (
            id, institution_id, admission_no, first_name, last_name, other_names,
            date_of_birth, gender, edition, status, medical_notes, special_needs_notes,
            admission_date, created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'active', ?10, ?11, ?12, ?13, ?13, 1, ?14)",
        params![
            id,
            session.institution_id,
            admission_no,
            input.first_name.trim(),
            input.last_name.trim(),
            input.other_names,
            input.date_of_birth,
            input.gender,
            input.edition,
            input.medical_notes,
            input.special_needs_notes,
            input.admission_date,
            now,
            origin_installation_id
        ],
    )?;

    if let Some(ref class_id) = input.class_id.as_deref().filter(|s| !s.trim().is_empty()) {
        if let Ok(year_id) = conn.query_row(
            "SELECT id FROM academic_years WHERE institution_id = ?1 AND is_active = 1 AND deleted_at IS NULL LIMIT 1",
            params![session.institution_id],
            |r| r.get::<_, String>(0),
        ) {
            let term_id: Option<String> = conn
                .query_row(
                    "SELECT id FROM terms WHERE institution_id = ?1 AND is_active = 1 AND deleted_at IS NULL LIMIT 1",
                    params![session.institution_id],
                    |r| r.get(0),
                )
                .ok();
            conn.execute(
                "INSERT INTO student_enrolments (
                    id, institution_id, student_id, academic_year_id, term_id, edition, class_id,
                    enrolment_status, created_at, updated_at, version, origin_installation_id
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'active', ?8, ?8, 1, ?9)",
                params![
                    new_id(),
                    session.institution_id,
                    id,
                    year_id,
                    term_id,
                    input.edition,
                    class_id,
                    now,
                    origin_installation_id
                ],
            )?;
        }
    }

    let full_name = format!("{} {}", input.first_name.trim(), input.last_name.trim());
    index_search_entry(
        conn,
        "student",
        &id,
        &full_name,
        &format!("{admission_no} · {}", input.edition),
    )?;

    let summary = json!({
        "admission_no": admission_no,
        "full_name": full_name,
        "edition": input.edition
    });
    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "create",
        "student",
        Some(&id),
        &summary,
        origin_installation_id,
    )?;
    record_change_log(
        conn,
        &session.institution_id,
        "students",
        &id,
        "INSERT",
        1,
        &summary,
        origin_installation_id,
        Some(&session.user_id),
    )?;

    Ok(StudentView {
        id,
        admission_no,
        first_name: input.first_name.trim().to_string(),
        last_name: input.last_name.trim().to_string(),
        other_names: input.other_names.clone(),
        date_of_birth: input.date_of_birth.clone(),
        gender: input.gender.clone(),
        edition: input.edition.clone(),
        status: "active".into(),
        admission_date: input.admission_date.clone(),
        class_id: input.class_id.clone(),
    })
}

pub fn list_students(conn: &Connection, edition_filter: Option<&str>) -> EmpResult<Vec<StudentView>> {
    let sql = if edition_filter.is_some_and(|e| !e.is_empty() && e != "all") {
        "SELECT s.id, s.admission_no, s.first_name, s.last_name, s.other_names, s.date_of_birth,
                s.gender, s.edition, s.status, s.admission_date,
                (SELECT e.class_id FROM student_enrolments e WHERE e.student_id = s.id AND e.deleted_at IS NULL ORDER BY e.created_at DESC LIMIT 1)
         FROM students s
         WHERE s.deleted_at IS NULL AND s.edition = ?1
         ORDER BY s.last_name ASC, s.first_name ASC
         LIMIT 500"
    } else {
        "SELECT s.id, s.admission_no, s.first_name, s.last_name, s.other_names, s.date_of_birth,
                s.gender, s.edition, s.status, s.admission_date,
                (SELECT e.class_id FROM student_enrolments e WHERE e.student_id = s.id AND e.deleted_at IS NULL ORDER BY e.created_at DESC LIMIT 1)
         FROM students s
         WHERE s.deleted_at IS NULL
         ORDER BY s.last_name ASC, s.first_name ASC
         LIMIT 500"
    };

    let mut stmt = conn.prepare(sql)?;
    let map_row = |r: &rusqlite::Row<'_>| -> rusqlite::Result<StudentView> {
        Ok(StudentView {
            id: r.get(0)?,
            admission_no: r.get(1)?,
            first_name: r.get(2)?,
            last_name: r.get(3)?,
            other_names: r.get(4)?,
            date_of_birth: r.get(5)?,
            gender: r.get(6)?,
            edition: r.get(7)?,
            status: r.get(8)?,
            admission_date: r.get(9)?,
            class_id: r.get(10)?,
        })
    };

    let mut out = Vec::new();
    if let Some(ed) = edition_filter.filter(|e| !e.is_empty() && *e != "all") {
        for r in stmt.query_map(params![ed], map_row)? {
            out.push(r?);
        }
    } else {
        for r in stmt.query_map([], map_row)? {
            out.push(r?);
        }
    }
    Ok(out)
}

pub fn create_and_link_guardian(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &CreateAndLinkGuardianInput,
) -> EmpResult<GuardianView> {
    if input.full_name.trim().is_empty() || input.phone_primary.trim().is_empty() {
        return Err(EmpError::validation("Guardian full name and primary phone are required."));
    }
    let guardian_id = new_id();
    let link_id = new_id();
    let now = now_utc();

    conn.execute(
        "INSERT INTO guardians (
            id, institution_id, full_name, phone_primary, email,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, 1, ?7)",
        params![
            guardian_id,
            session.institution_id,
            input.full_name.trim(),
            input.phone_primary.trim(),
            input.email,
            now,
            origin_installation_id
        ],
    )?;

    conn.execute(
        "INSERT INTO student_guardians (
            id, institution_id, student_id, guardian_id, relationship,
            is_primary_contact, is_pickup_authorised, is_financially_responsible,
            verification_status, consent_recorded_at, created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'school_verified', ?9, ?9, ?9, 1, ?10)",
        params![
            link_id,
            session.institution_id,
            input.student_id,
            guardian_id,
            input.relationship.trim(),
            i64::from(input.is_primary_contact),
            i64::from(input.is_pickup_authorised),
            i64::from(input.is_financially_responsible),
            now,
            origin_installation_id
        ],
    )?;

    index_search_entry(
        conn,
        "guardian",
        &guardian_id,
        input.full_name.trim(),
        input.phone_primary.trim(),
    )?;

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "create",
        "guardian",
        Some(&guardian_id),
        &json!({ "student_id": input.student_id, "pickup_authorised": input.is_pickup_authorised }),
        origin_installation_id,
    )?;

    Ok(GuardianView {
        id: guardian_id,
        full_name: input.full_name.trim().to_string(),
        phone_primary: input.phone_primary.trim().to_string(),
        email: input.email.clone(),
        relationship: Some(input.relationship.trim().to_string()),
        is_pickup_authorised: input.is_pickup_authorised,
        is_financially_responsible: input.is_financially_responsible,
        verification_status: "school_verified".into(),
    })
}

pub fn list_student_guardians(conn: &Connection, student_id: &str) -> EmpResult<Vec<GuardianView>> {
    let mut stmt = conn.prepare(
        "SELECT g.id, g.full_name, g.phone_primary, g.email, sg.relationship,
                sg.is_pickup_authorised, sg.is_financially_responsible, sg.verification_status
         FROM guardians g
         INNER JOIN student_guardians sg ON sg.guardian_id = g.id AND sg.deleted_at IS NULL
         WHERE sg.student_id = ?1 AND g.deleted_at IS NULL
         ORDER BY sg.is_primary_contact DESC, g.full_name ASC",
    )?;
    let rows = stmt.query_map(params![student_id], |r| {
        Ok(GuardianView {
            id: r.get(0)?,
            full_name: r.get(1)?,
            phone_primary: r.get(2)?,
            email: r.get(3)?,
            relationship: r.get(4)?,
            is_pickup_authorised: r.get::<_, i64>(5)? == 1,
            is_financially_responsible: r.get::<_, i64>(6)? == 1,
            verification_status: r.get(7)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn create_staff(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &CreateStaffInput,
) -> EmpResult<StaffView> {
    if input.full_name.trim().is_empty() {
        return Err(EmpError::validation("Staff full name is required."));
    }
    let id = new_id();
    let now = now_utc();
    let count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM staff WHERE institution_id = ?1",
        params![session.institution_id],
        |r| r.get(0),
    )?;
    let staff_no = match input.staff_no.as_deref().map(str::trim) {
        Some(v) if !v.is_empty() => v.to_string(),
        _ => format!("STF-{:04}", count + 1),
    };

    conn.execute(
        "INSERT INTO staff (
            id, institution_id, staff_no, full_name, phone, email, role_category,
            qualifications, status, created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'active', ?9, ?9, 1, ?10)",
        params![
            id,
            session.institution_id,
            staff_no,
            input.full_name.trim(),
            input.phone,
            input.email,
            input.role_category,
            input.qualifications,
            now,
            origin_installation_id
        ],
    )?;

    index_search_entry(
        conn,
        "staff",
        &id,
        input.full_name.trim(),
        &format!("{staff_no} · {}", input.role_category),
    )?;

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "create",
        "staff",
        Some(&id),
        &json!({ "staff_no": staff_no, "full_name": input.full_name.trim() }),
        origin_installation_id,
    )?;

    Ok(StaffView {
        id,
        staff_no,
        full_name: input.full_name.trim().to_string(),
        role_category: input.role_category.clone(),
        phone: input.phone.clone(),
        email: input.email.clone(),
        status: "active".into(),
    })
}

pub fn list_staff(conn: &Connection) -> EmpResult<Vec<StaffView>> {
    let mut stmt = conn.prepare(
        "SELECT id, staff_no, full_name, role_category, phone, email, status
         FROM staff WHERE deleted_at IS NULL ORDER BY full_name ASC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(StaffView {
            id: r.get(0)?,
            staff_no: r.get(1)?,
            full_name: r.get(2)?,
            role_category: r.get(3)?,
            phone: r.get(4)?,
            email: r.get(5)?,
            status: r.get(6)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn create_admission(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &CreateAdmissionInput,
) -> EmpResult<AdmissionView> {
    if input.first_name.trim().is_empty() || input.last_name.trim().is_empty() {
        return Err(EmpError::validation("Applicant first and last name are required."));
    }
    let id = new_id();
    let now = now_utc();
    let count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM admissions WHERE institution_id = ?1",
        params![session.institution_id],
        |r| r.get(0),
    )?;
    let app_no = format!("APP-{}-{:04}", chrono::Utc::now().format("%Y"), count + 1);

    conn.execute(
        "INSERT INTO admissions (
            id, institution_id, application_no, first_name, last_name, date_of_birth,
            gender, target_edition, target_class_or_programme_id, status, notes,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'applied', ?10, ?11, ?11, 1, ?12)",
        params![
            id,
            session.institution_id,
            app_no,
            input.first_name.trim(),
            input.last_name.trim(),
            input.date_of_birth,
            input.gender,
            input.target_edition,
            input.target_class_or_programme_id,
            input.notes,
            now,
            origin_installation_id
        ],
    )?;

    Ok(AdmissionView {
        id,
        application_no: app_no,
        first_name: input.first_name.trim().to_string(),
        last_name: input.last_name.trim().to_string(),
        target_edition: input.target_edition.clone(),
        status: "applied".into(),
        admitted_student_id: None,
    })
}

pub fn list_admissions(conn: &Connection) -> EmpResult<Vec<AdmissionView>> {
    let mut stmt = conn.prepare(
        "SELECT id, application_no, first_name, last_name, target_edition, status, admitted_student_id
         FROM admissions WHERE deleted_at IS NULL ORDER BY created_at DESC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(AdmissionView {
            id: r.get(0)?,
            application_no: r.get(1)?,
            first_name: r.get(2)?,
            last_name: r.get(3)?,
            target_edition: r.get(4)?,
            status: r.get(5)?,
            admitted_student_id: r.get(6)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn enrol_admission(
    conn: &Connection,
    paths: &SchoolDataPaths,
    session: &AuthSession,
    origin_installation_id: &str,
    admission_id: &str,
) -> EmpResult<StudentView> {
    #[allow(clippy::type_complexity)]
    let row: (String, String, Option<String>, Option<String>, String, Option<String>, String) = conn
        .query_row(
            "SELECT first_name, last_name, date_of_birth, gender, target_edition,
                    target_class_or_programme_id, status
             FROM admissions WHERE id = ?1 AND deleted_at IS NULL",
            params![admission_id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?)),
        )
        .map_err(|_| EmpError::NotFound {
            message: "Admission application not found.".into(),
        })?;

    if row.6 == "enrolled" {
        return Err(EmpError::Conflict {
            message: "Applicant has already been enrolled.".into(),
            user_action: "Locate the student in the Students directory.".into(),
        });
    }

    let student = create_student(
        conn,
        paths,
        session,
        origin_installation_id,
        &CreateStudentInput {
            admission_no: None,
            first_name: row.0,
            last_name: row.1,
            other_names: None,
            date_of_birth: row.2,
            gender: row.3,
            edition: row.4,
            class_id: row.5,
            admission_date: chrono::Utc::now().format("%Y-%m-%d").to_string(),
            medical_notes: None,
            special_needs_notes: None,
        },
    )?;

    conn.execute(
        "UPDATE admissions
         SET status = 'enrolled', admitted_student_id = ?1, updated_at = ?2, version = version + 1
         WHERE id = ?3",
        params![student.id, now_utc(), admission_id],
    )?;

    Ok(student)
}

pub fn preview_students_csv(csv_text: &str) -> EmpResult<CsvPreviewResult> {
    let mut reader = csv::ReaderBuilder::new()
        .trim(csv::Trim::All)
        .from_reader(csv_text.as_bytes());
    let mut rows = Vec::new();
    let mut valid_count = 0usize;
    let mut error_count = 0usize;

    let valid_editions = ["early_childhood", "primary", "secondary", "higher_ed"];

    for (idx, rec) in reader.records().enumerate() {
        let line_number = idx + 2;
        match rec {
            Ok(r) => {
                let first_name = r.get(0).unwrap_or("").trim().to_string();
                let last_name = r.get(1).unwrap_or("").trim().to_string();
                let edition = r.get(2).unwrap_or("").trim().to_lowercase();
                let gender = r.get(3).map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
                let dob = r.get(4).map(|s| s.trim().to_string()).filter(|s| !s.is_empty());

                let mut err = None;
                if first_name.is_empty() || last_name.is_empty() {
                    err = Some("first_name and last_name are required".into());
                } else if !valid_editions.contains(&edition.as_str()) {
                    err = Some(format!("Invalid edition '{edition}'"));
                }

                let valid = err.is_none();
                if valid {
                    valid_count += 1;
                } else {
                    error_count += 1;
                }
                rows.push(CsvStudentPreviewRow {
                    line_number,
                    first_name,
                    last_name,
                    edition,
                    gender,
                    date_of_birth: dob,
                    valid,
                    error: err,
                });
            }
            Err(e) => {
                error_count += 1;
                rows.push(CsvStudentPreviewRow {
                    line_number,
                    first_name: String::new(),
                    last_name: String::new(),
                    edition: String::new(),
                    gender: None,
                    date_of_birth: None,
                    valid: false,
                    error: Some(e.to_string()),
                });
            }
        }
    }

    Ok(CsvPreviewResult {
        valid_count,
        error_count,
        rows,
    })
}

pub fn commit_students_csv(
    conn: &mut Connection,
    paths: &SchoolDataPaths,
    session: &AuthSession,
    origin_installation_id: &str,
    csv_text: &str,
) -> EmpResult<Vec<StudentView>> {
    let preview = preview_students_csv(csv_text)?;
    if preview.error_count > 0 {
        return Err(EmpError::validation(format!(
            "CSV contains {} invalid row(s). Fix errors before committing.",
            preview.error_count
        )));
    }
    let tx = conn.transaction()?;
    let today = chrono::Utc::now().format("%Y-%m-%d").to_string();
    let mut created = Vec::new();
    for row in preview.rows {
        let st = create_student(
            &tx,
            paths,
            session,
            origin_installation_id,
            &CreateStudentInput {
                admission_no: None,
                first_name: row.first_name,
                last_name: row.last_name,
                other_names: None,
                date_of_birth: row.date_of_birth,
                gender: row.gender,
                edition: row.edition,
                class_id: None,
                admission_date: today.clone(),
                medical_notes: None,
                special_needs_notes: None,
            },
        )?;
        created.push(st);
    }
    tx.commit()?;
    Ok(created)
}

pub fn record_student_transition(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &StudentTransitionInput,
) -> EmpResult<()> {
    let now = now_utc();
    let new_status = match input.event_type.as_str() {
        "graduated" => Some("graduated"),
        "transferred_out" => Some("transferred"),
        "suspended" => Some("suspended"),
        "withdrawn" => Some("withdrawn"),
        "reinstated" => Some("active"),
        "promoted" | "repeated" | "transferred_in" => None,
        other => {
            return Err(EmpError::validation(format!(
                "Unsupported student transition event: {other}"
            )))
        }
    };

    if let Some(status) = new_status {
        conn.execute(
            "UPDATE students SET status = ?1, updated_at = ?2, version = version + 1 WHERE id = ?3",
            params![status, now, input.student_id],
        )?;
    }

    if let (Some(ref year_id), Some(ref class_id)) =
        (&input.target_academic_year_id, &input.target_class_id)
    {
        let edition: String = conn.query_row(
            "SELECT edition FROM students WHERE id = ?1",
            params![input.student_id],
            |r| r.get(0),
        )?;
        conn.execute(
            "INSERT INTO student_enrolments (
                id, institution_id, student_id, academic_year_id, edition, class_id,
                enrolment_status, created_at, updated_at, version, origin_installation_id
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'active', ?7, ?7, 1, ?8)",
            params![
                new_id(),
                session.institution_id,
                input.student_id,
                year_id,
                edition,
                class_id,
                now,
                origin_installation_id
            ],
        )?;
    }

    let hist_id = new_id();
    conn.execute(
        "INSERT INTO student_history_events (
            id, institution_id, student_id, event_type, to_state_json, reason,
            effective_date, recorded_by_user_id, created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9, 1, ?10)",
        params![
            hist_id,
            session.institution_id,
            input.student_id,
            input.event_type,
            json!({ "target_class_id": input.target_class_id, "new_status": new_status }).to_string(),
            input.reason,
            input.effective_date,
            session.user_id,
            now,
            origin_installation_id
        ],
    )?;

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "update",
        "student",
        Some(&input.student_id),
        &json!({ "event_type": input.event_type, "reason": input.reason }),
        origin_installation_id,
    )?;

    Ok(())
}
