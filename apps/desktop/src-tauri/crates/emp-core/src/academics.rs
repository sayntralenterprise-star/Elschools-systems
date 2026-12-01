use crate::audit::{new_id, now_utc, record_audit_event};
use crate::auth::AuthSession;
use crate::changelog::record_change_log;
use crate::error::{EmpError, EmpResult};
use crate::grading::{evaluate_higher_ed_gpa, score_to_higher_ed_grade, score_to_ug_nine_point};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Debug, Clone, Serialize)]
pub struct ClassView {
    pub id: String,
    pub edition: String,
    pub code: String,
    pub name: String,
    pub level_order: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct SubjectView {
    pub id: String,
    pub edition: String,
    pub code: String,
    pub name: String,
    pub is_compulsory: bool,
    pub subject_group: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AcademicsCatalogue {
    pub classes: Vec<ClassView>,
    pub subjects: Vec<SubjectView>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AssessmentView {
    pub id: String,
    pub name: String,
    pub edition: String,
    pub class_id: Option<String>,
    pub subject_id: Option<String>,
    pub assessment_type: String,
    pub max_score_x100: i64,
    pub weight_percent_x100: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateAssessmentInput {
    pub edition: String,
    pub class_id: Option<String>,
    pub subject_id: Option<String>,
    pub name: String,
    pub assessment_type: String,
    pub max_score_x100: i64,
    pub weight_percent_x100: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ResultEntryInput {
    pub student_id: String,
    pub raw_score_x100: Option<i64>,
    pub is_absent: bool,
    pub teacher_remark: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AssessmentResultView {
    pub id: String,
    pub assessment_id: String,
    pub student_id: String,
    pub student_name: String,
    pub raw_score_x100: Option<i64>,
    pub is_absent: bool,
    pub teacher_remark: Option<String>,
    pub lock_status: String,
    pub amendment_reason: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ReportCardView {
    pub id: String,
    pub student_id: String,
    pub student_name: String,
    pub edition: String,
    pub summary_json: String,
    pub status: String,
    pub published_at: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct SubjectCombinationView {
    pub id: String,
    pub code: String,
    pub name: String,
    pub level: String,
    pub subject_ids_json: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct FacultyView {
    pub id: String,
    pub code: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct DepartmentView {
    pub id: String,
    pub faculty_id: String,
    pub code: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct ProgrammeView {
    pub id: String,
    pub department_id: String,
    pub code: String,
    pub name: String,
    pub award_level: String,
    pub min_credits_graduation: i64,
    pub max_credits_per_semester: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct CourseView {
    pub id: String,
    pub department_id: String,
    pub code: String,
    pub title: String,
    pub credit_units_x100: i64,
    pub is_core: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct HigherEdCatalogue {
    pub faculties: Vec<FacultyView>,
    pub departments: Vec<DepartmentView>,
    pub programmes: Vec<ProgrammeView>,
    pub courses: Vec<CourseView>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateProgrammeInput {
    pub department_id: String,
    pub code: String,
    pub name: String,
    pub award_level: String,
    pub duration_semesters: i64,
    pub min_credits_graduation: i64,
    pub max_credits_per_semester: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct CourseRegistrationView {
    pub id: String,
    pub student_id: String,
    pub course_id: String,
    pub course_code: String,
    pub course_title: String,
    pub credit_units_x100: i64,
    pub registration_status: String,
    pub final_grade: Option<String>,
    pub grade_points_x100: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AcademicStandingView {
    pub student_id: String,
    pub semester_gpa_x100: i64,
    pub cgpa_x100: i64,
    pub credits_earned_x100: i64,
    pub standing: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct GraduationClearanceView {
    pub student_id: String,
    pub programme_id: String,
    pub credits_completed_x100: i64,
    pub min_credits_required_x100: i64,
    pub unpaid_balance_minor: i64,
    pub finance_cleared: bool,
    pub academic_cleared: bool,
    pub overall_status: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct TranscriptView {
    pub id: String,
    pub student_id: String,
    pub cgpa_x100: i64,
    pub credits_earned_x100: i64,
    pub snapshot_json: String,
    pub issued_at: String,
}

fn active_year_term(conn: &Connection, institution_id: &str) -> EmpResult<(String, String)> {
    let year_id: String = conn
        .query_row(
            "SELECT id FROM academic_years WHERE institution_id = ?1 AND is_active = 1 AND deleted_at IS NULL LIMIT 1",
            params![institution_id],
            |r| r.get(0),
        )
        .map_err(|_| EmpError::validation("No active academic year found."))?;
    let term_id: String = conn
        .query_row(
            "SELECT id FROM terms WHERE institution_id = ?1 AND is_active = 1 AND deleted_at IS NULL LIMIT 1",
            params![institution_id],
            |r| r.get(0),
        )
        .map_err(|_| EmpError::validation("No active term / semester found."))?;
    Ok((year_id, term_id))
}

pub fn create_class(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    edition: &str,
    code: &str,
    name: &str,
    level_order: i64,
) -> EmpResult<ClassView> {
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO classes (
            id, institution_id, edition, code, name, level_order,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, 1, ?8)",
        params![
            id,
            session.institution_id,
            edition,
            code.trim(),
            name.trim(),
            level_order,
            now,
            origin_installation_id
        ],
    )?;
    Ok(ClassView {
        id,
        edition: edition.to_string(),
        code: code.trim().to_string(),
        name: name.trim().to_string(),
        level_order,
    })
}

pub struct NewSubjectInput<'a> {
    pub edition: &'a str,
    pub code: &'a str,
    pub name: &'a str,
    pub is_compulsory: bool,
    pub subject_group: Option<&'a str>,
}

pub fn create_subject(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &NewSubjectInput<'_>,
) -> EmpResult<SubjectView> {
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO subjects (
            id, institution_id, edition, code, name, is_compulsory, subject_group,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, 1, ?9)",
        params![
            id,
            session.institution_id,
            input.edition,
            input.code.trim(),
            input.name.trim(),
            i64::from(input.is_compulsory),
            input.subject_group,
            now,
            origin_installation_id
        ],
    )?;
    Ok(SubjectView {
        id,
        edition: input.edition.to_string(),
        code: input.code.trim().to_string(),
        name: input.name.trim().to_string(),
        is_compulsory: input.is_compulsory,
        subject_group: input.subject_group.map(ToString::to_string),
    })
}

pub fn list_catalogue(conn: &Connection) -> EmpResult<AcademicsCatalogue> {
    let mut c_stmt = conn.prepare(
        "SELECT id, edition, code, name, level_order FROM classes WHERE deleted_at IS NULL ORDER BY level_order ASC, name ASC",
    )?;
    let classes = c_stmt
        .query_map([], |r| {
            Ok(ClassView {
                id: r.get(0)?,
                edition: r.get(1)?,
                code: r.get(2)?,
                name: r.get(3)?,
                level_order: r.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut s_stmt = conn.prepare(
        "SELECT id, edition, code, name, is_compulsory, subject_group FROM subjects WHERE deleted_at IS NULL ORDER BY name ASC",
    )?;
    let subjects = s_stmt
        .query_map([], |r| {
            Ok(SubjectView {
                id: r.get(0)?,
                edition: r.get(1)?,
                code: r.get(2)?,
                name: r.get(3)?,
                is_compulsory: r.get::<_, i64>(4)? == 1,
                subject_group: r.get(5)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(AcademicsCatalogue { classes, subjects })
}

pub fn create_assessment(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &CreateAssessmentInput,
) -> EmpResult<AssessmentView> {
    if input.name.trim().is_empty() {
        return Err(EmpError::validation("Assessment name is required."));
    }
    let (year_id, term_id) = active_year_term(conn, &session.institution_id)?;
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO assessments (
            id, institution_id, academic_year_id, term_id, edition, class_id, subject_id,
            name, assessment_type, max_score_x100, weight_percent_x100,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12, 1, ?13)",
        params![
            id,
            session.institution_id,
            year_id,
            term_id,
            input.edition,
            input.class_id,
            input.subject_id,
            input.name.trim(),
            input.assessment_type,
            input.max_score_x100,
            input.weight_percent_x100,
            now,
            origin_installation_id
        ],
    )?;
    Ok(AssessmentView {
        id,
        name: input.name.trim().to_string(),
        edition: input.edition.clone(),
        class_id: input.class_id.clone(),
        subject_id: input.subject_id.clone(),
        assessment_type: input.assessment_type.clone(),
        max_score_x100: input.max_score_x100,
        weight_percent_x100: input.weight_percent_x100,
    })
}

pub fn list_assessments(conn: &Connection) -> EmpResult<Vec<AssessmentView>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, edition, class_id, subject_id, assessment_type, max_score_x100, weight_percent_x100
         FROM assessments WHERE deleted_at IS NULL ORDER BY created_at DESC",
    )?;
    let rows = stmt
        .query_map([], |r| {
            Ok(AssessmentView {
                id: r.get(0)?,
                name: r.get(1)?,
                edition: r.get(2)?,
                class_id: r.get(3)?,
                subject_id: r.get(4)?,
                assessment_type: r.get(5)?,
                max_score_x100: r.get(6)?,
                weight_percent_x100: r.get(7)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

pub fn save_assessment_results(
    conn: &mut Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    assessment_id: &str,
    entries: &[ResultEntryInput],
) -> EmpResult<Vec<AssessmentResultView>> {
    let max_score_x100: i64 = conn
        .query_row(
            "SELECT max_score_x100 FROM assessments WHERE id = ?1 AND deleted_at IS NULL",
            params![assessment_id],
            |r| r.get(0),
        )
        .map_err(|_| EmpError::NotFound {
            message: "Assessment not found.".into(),
        })?;

    let now = now_utc();
    let tx = conn.transaction()?;

    for entry in entries {
        if let Some(score) = entry.raw_score_x100 {
            if score < 0 || score > max_score_x100 {
                return Err(EmpError::validation(format!(
                    "Score {} exceeds maximum allowed ({}).",
                    score, max_score_x100
                )));
            }
        }

        let existing: Option<(String, String)> = tx
            .query_row(
                "SELECT id, lock_status FROM assessment_results
                 WHERE assessment_id = ?1 AND student_id = ?2 AND deleted_at IS NULL",
                params![assessment_id, entry.student_id],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()?;

        if let Some((res_id, lock_status)) = existing {
            if lock_status == "locked" {
                return Err(EmpError::Forbidden {
                    message: "Assessment results are locked after moderation.".into(),
                    user_action: "Use an authorised moderator/headteacher account with an amendment reason.".into(),
                });
            }
            tx.execute(
                "UPDATE assessment_results
                 SET raw_score_x100 = ?1, is_absent = ?2, teacher_remark = ?3,
                     updated_at = ?4, version = version + 1
                 WHERE id = ?5",
                params![
                    entry.raw_score_x100,
                    i64::from(entry.is_absent),
                    entry.teacher_remark,
                    now,
                    res_id
                ],
            )?;
        } else {
            tx.execute(
                "INSERT INTO assessment_results (
                    id, institution_id, assessment_id, student_id, raw_score_x100, is_absent,
                    teacher_remark, lock_status, entered_by_user_id,
                    created_at, updated_at, version, origin_installation_id
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'draft', ?8, ?9, ?9, 1, ?10)",
                params![
                    new_id(),
                    session.institution_id,
                    assessment_id,
                    entry.student_id,
                    entry.raw_score_x100,
                    i64::from(entry.is_absent),
                    entry.teacher_remark,
                    session.user_id,
                    now,
                    origin_installation_id
                ],
            )?;
        }
    }

    tx.commit()?;
    list_assessment_results(conn, assessment_id)
}

pub fn list_assessment_results(
    conn: &Connection,
    assessment_id: &str,
) -> EmpResult<Vec<AssessmentResultView>> {
    let mut stmt = conn.prepare(
        "SELECT r.id, r.assessment_id, r.student_id, (s.first_name || ' ' || s.last_name),
                r.raw_score_x100, r.is_absent, r.teacher_remark, r.lock_status, r.amendment_reason
         FROM assessment_results r
         INNER JOIN students s ON s.id = r.student_id
         WHERE r.assessment_id = ?1 AND r.deleted_at IS NULL
         ORDER BY s.last_name ASC, s.first_name ASC",
    )?;
    let rows = stmt
        .query_map(params![assessment_id], |r| {
            Ok(AssessmentResultView {
                id: r.get(0)?,
                assessment_id: r.get(1)?,
                student_id: r.get(2)?,
                student_name: r.get(3)?,
                raw_score_x100: r.get(4)?,
                is_absent: r.get::<_, i64>(5)? == 1,
                teacher_remark: r.get(6)?,
                lock_status: r.get(7)?,
                amendment_reason: r.get(8)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

pub fn lock_assessment_results(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    assessment_id: &str,
    target_status: &str,
) -> EmpResult<usize> {
    if !["submitted", "moderated", "locked"].contains(&target_status) {
        return Err(EmpError::validation("Invalid lock status transition."));
    }
    let now = now_utc();
    let count = conn.execute(
        "UPDATE assessment_results
         SET lock_status = ?1,
             locked_by_user_id = CASE WHEN ?1 = 'locked' THEN ?2 ELSE locked_by_user_id END,
             locked_at = CASE WHEN ?1 = 'locked' THEN ?3 ELSE locked_at END,
             updated_at = ?3,
             version = version + 1
         WHERE assessment_id = ?4 AND deleted_at IS NULL",
        params![target_status, session.user_id, now, assessment_id],
    )?;

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "marks_lock",
        "assessment",
        Some(assessment_id),
        &json!({ "lock_status": target_status, "rows_affected": count }),
        origin_installation_id,
    )?;

    Ok(count)
}

pub fn amend_locked_result(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    result_id: &str,
    new_score_x100: i64,
    amendment_reason: &str,
) -> EmpResult<()> {
    let clean_reason = amendment_reason.trim();
    if clean_reason.is_empty() {
        return Err(EmpError::validation(
            "An explicit amendment reason is required to modify locked marks.",
        ));
    }
    let old_score: Option<i64> = conn
        .query_row(
            "SELECT raw_score_x100 FROM assessment_results WHERE id = ?1 AND deleted_at IS NULL",
            params![result_id],
            |r| r.get(0),
        )
        .map_err(|_| EmpError::NotFound {
            message: "Assessment result not found.".into(),
        })?;

    let now = now_utc();
    conn.execute(
        "UPDATE assessment_results
         SET raw_score_x100 = ?1, amendment_reason = ?2, updated_at = ?3, version = version + 1
         WHERE id = ?4",
        params![new_score_x100, clean_reason, now, result_id],
    )?;

    let summary = json!({
        "old_score_x100": old_score,
        "new_score_x100": new_score_x100,
        "reason": clean_reason
    });
    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "marks_lock",
        "assessment_result",
        Some(result_id),
        &summary,
        origin_installation_id,
    )?;
    record_change_log(
        conn,
        &session.institution_id,
        "assessment_results",
        result_id,
        "UPDATE",
        2,
        &summary,
        origin_installation_id,
        Some(&session.user_id),
    )?;
    Ok(())
}

pub fn generate_report_card(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    student_id: &str,
    teacher_comment: Option<&str>,
    headteacher_comment: Option<&str>,
) -> EmpResult<ReportCardView> {
    let (year_id, term_id) = active_year_term(conn, &session.institution_id)?;
    let (student_name, edition): (String, String) = conn
        .query_row(
            "SELECT (first_name || ' ' || last_name), edition FROM students WHERE id = ?1 AND deleted_at IS NULL",
            params![student_id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .map_err(|_| EmpError::NotFound {
            message: "Student not found.".into(),
        })?;

    let mut stmt = conn.prepare(
        "SELECT COALESCE(sub.name, a.name), r.raw_score_x100, a.max_score_x100
         FROM assessment_results r
         INNER JOIN assessments a ON a.id = r.assessment_id
         LEFT JOIN subjects sub ON sub.id = a.subject_id
         WHERE r.student_id = ?1 AND a.term_id = ?2 AND r.deleted_at IS NULL",
    )?;
    let mut subject_rows = Vec::new();
    let mut total_x100 = 0i64;
    let mut count = 0i64;
    let rows = stmt.query_map(params![student_id, term_id], |r| {
        Ok((
            r.get::<_, String>(0)?,
            r.get::<_, Option<i64>>(1)?,
            r.get::<_, i64>(2)?,
        ))
    })?;
    for row in rows {
        let (subj, raw_opt, max_x100) = row?;
        let raw = raw_opt.unwrap_or(0);
        let pct_x100 = if max_x100 > 0 {
            (raw * 10000) / max_x100
        } else {
            0
        };
        let (grade, pts) = score_to_ug_nine_point(pct_x100);
        total_x100 += pct_x100;
        count += 1;
        subject_rows.push(json!({
            "subject": subj,
            "percentage_x100": pct_x100,
            "grade": grade,
            "points": pts
        }));
    }

    let average_x100 = if count > 0 { total_x100 / count } else { 0 };
    let summary_json = serde_json::to_string(&json!({
        "student_name": student_name,
        "edition": edition,
        "subjects": subject_rows,
        "average_x100": average_x100,
        "teacher_comment": teacher_comment,
        "headteacher_comment": headteacher_comment,
        "rule_pack_notice": "Computed with configurable institution draft pack"
    }))?;

    let now = now_utc();
    let existing_id: Option<String> = conn
        .query_row(
            "SELECT id FROM report_cards WHERE student_id = ?1 AND academic_year_id = ?2 AND term_id = ?3 AND deleted_at IS NULL",
            params![student_id, year_id, term_id],
            |r| r.get(0),
        )
        .optional()?;

    let rc_id = if let Some(id) = existing_id {
        conn.execute(
            "UPDATE report_cards SET summary_json = ?1, status = 'published', published_at = ?2, updated_at = ?2, version = version + 1 WHERE id = ?3",
            params![summary_json, now, id],
        )?;
        id
    } else {
        let id = new_id();
        conn.execute(
            "INSERT INTO report_cards (
                id, institution_id, student_id, academic_year_id, term_id, edition,
                summary_json, status, published_at, created_at, updated_at, version, origin_installation_id
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'published', ?8, ?8, ?8, 1, ?9)",
            params![
                id,
                session.institution_id,
                student_id,
                year_id,
                term_id,
                edition,
                summary_json,
                now,
                origin_installation_id
            ],
        )?;
        id
    };

    Ok(ReportCardView {
        id: rc_id,
        student_id: student_id.to_string(),
        student_name,
        edition,
        summary_json,
        status: "published".into(),
        published_at: Some(now),
    })
}

pub fn list_report_cards(conn: &Connection) -> EmpResult<Vec<ReportCardView>> {
    let mut stmt = conn.prepare(
        "SELECT rc.id, rc.student_id, (s.first_name || ' ' || s.last_name), rc.edition,
                rc.summary_json, rc.status, rc.published_at
         FROM report_cards rc
         INNER JOIN students s ON s.id = rc.student_id
         WHERE rc.deleted_at IS NULL
         ORDER BY rc.created_at DESC",
    )?;
    let rows = stmt
        .query_map([], |r| {
            Ok(ReportCardView {
                id: r.get(0)?,
                student_id: r.get(1)?,
                student_name: r.get(2)?,
                edition: r.get(3)?,
                summary_json: r.get(4)?,
                status: r.get(5)?,
                published_at: r.get(6)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

pub fn create_subject_combination(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    code: &str,
    name: &str,
    level: &str,
    subject_ids: &[String],
) -> EmpResult<SubjectCombinationView> {
    let id = new_id();
    let now = now_utc();
    let subject_ids_json = serde_json::to_string(subject_ids)?;
    conn.execute(
        "INSERT INTO secondary_subject_combinations (
            id, institution_id, code, name, level, subject_ids_json,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, 1, ?8)",
        params![
            id,
            session.institution_id,
            code.trim(),
            name.trim(),
            level,
            subject_ids_json,
            now,
            origin_installation_id
        ],
    )?;
    Ok(SubjectCombinationView {
        id,
        code: code.trim().to_string(),
        name: name.trim().to_string(),
        level: level.to_string(),
        subject_ids_json,
    })
}

pub fn list_subject_combinations(conn: &Connection) -> EmpResult<Vec<SubjectCombinationView>> {
    let mut stmt = conn.prepare(
        "SELECT id, code, name, level, subject_ids_json
         FROM secondary_subject_combinations WHERE deleted_at IS NULL ORDER BY code ASC",
    )?;
    let rows = stmt
        .query_map([], |r| {
            Ok(SubjectCombinationView {
                id: r.get(0)?,
                code: r.get(1)?,
                name: r.get(2)?,
                level: r.get(3)?,
                subject_ids_json: r.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

// ============================================================================
// HIGHER EDUCATION ENGINE (FR-070..073)
// ============================================================================

pub fn create_faculty(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    code: &str,
    name: &str,
) -> EmpResult<FacultyView> {
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO faculties (id, institution_id, code, name, created_at, updated_at, version, origin_installation_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?5, 1, ?6)",
        params![id, session.institution_id, code.trim(), name.trim(), now, origin_installation_id],
    )?;
    Ok(FacultyView {
        id,
        code: code.trim().to_string(),
        name: name.trim().to_string(),
    })
}

pub fn create_department(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    faculty_id: &str,
    code: &str,
    name: &str,
) -> EmpResult<DepartmentView> {
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO departments (id, institution_id, faculty_id, code, name, created_at, updated_at, version, origin_installation_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, 1, ?7)",
        params![id, session.institution_id, faculty_id, code.trim(), name.trim(), now, origin_installation_id],
    )?;
    Ok(DepartmentView {
        id,
        faculty_id: faculty_id.to_string(),
        code: code.trim().to_string(),
        name: name.trim().to_string(),
    })
}

pub fn create_programme(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &CreateProgrammeInput,
) -> EmpResult<ProgrammeView> {
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO programmes (
            id, institution_id, department_id, code, name, award_level,
            duration_semesters, min_credits_graduation, max_credits_per_semester,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, 1, ?11)",
        params![
            id,
            session.institution_id,
            input.department_id,
            input.code.trim(),
            input.name.trim(),
            input.award_level,
            input.duration_semesters,
            input.min_credits_graduation,
            input.max_credits_per_semester,
            now,
            origin_installation_id
        ],
    )?;
    Ok(ProgrammeView {
        id,
        department_id: input.department_id.clone(),
        code: input.code.trim().to_string(),
        name: input.name.trim().to_string(),
        award_level: input.award_level.clone(),
        min_credits_graduation: input.min_credits_graduation,
        max_credits_per_semester: input.max_credits_per_semester,
    })
}

pub struct NewCourseInput<'a> {
    pub department_id: &'a str,
    pub code: &'a str,
    pub title: &'a str,
    pub credit_units_x100: i64,
    pub is_core: bool,
}

pub fn create_course(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &NewCourseInput<'_>,
) -> EmpResult<CourseView> {
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO courses (
            id, institution_id, department_id, code, title, credit_units_x100, is_core,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, 1, ?9)",
        params![
            id,
            session.institution_id,
            input.department_id,
            input.code.trim(),
            input.title.trim(),
            input.credit_units_x100,
            i64::from(input.is_core),
            now,
            origin_installation_id
        ],
    )?;
    Ok(CourseView {
        id,
        department_id: input.department_id.to_string(),
        code: input.code.trim().to_string(),
        title: input.title.trim().to_string(),
        credit_units_x100: input.credit_units_x100,
        is_core: input.is_core,
    })
}

pub fn add_course_prerequisite(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    course_id: &str,
    prerequisite_course_id: &str,
    min_grade_points_x100: i64,
) -> EmpResult<()> {
    if course_id == prerequisite_course_id {
        return Err(EmpError::validation("A course cannot be a prerequisite of itself."));
    }
    let now = now_utc();
    conn.execute(
        "INSERT INTO course_prerequisites (
            id, institution_id, course_id, prerequisite_course_id, min_grade_points_x100,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, 1, ?7)",
        params![
            new_id(),
            session.institution_id,
            course_id,
            prerequisite_course_id,
            min_grade_points_x100,
            now,
            origin_installation_id
        ],
    )?;
    Ok(())
}

pub fn list_higher_ed_catalogue(conn: &Connection) -> EmpResult<HigherEdCatalogue> {
    let faculties = conn
        .prepare("SELECT id, code, name FROM faculties WHERE deleted_at IS NULL ORDER BY code ASC")?
        .query_map([], |r| {
            Ok(FacultyView {
                id: r.get(0)?,
                code: r.get(1)?,
                name: r.get(2)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let departments = conn
        .prepare("SELECT id, faculty_id, code, name FROM departments WHERE deleted_at IS NULL ORDER BY code ASC")?
        .query_map([], |r| {
            Ok(DepartmentView {
                id: r.get(0)?,
                faculty_id: r.get(1)?,
                code: r.get(2)?,
                name: r.get(3)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let programmes = conn
        .prepare("SELECT id, department_id, code, name, award_level, min_credits_graduation, max_credits_per_semester FROM programmes WHERE deleted_at IS NULL ORDER BY code ASC")?
        .query_map([], |r| {
            Ok(ProgrammeView {
                id: r.get(0)?,
                department_id: r.get(1)?,
                code: r.get(2)?,
                name: r.get(3)?,
                award_level: r.get(4)?,
                min_credits_graduation: r.get(5)?,
                max_credits_per_semester: r.get(6)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let courses = conn
        .prepare("SELECT id, department_id, code, title, credit_units_x100, is_core FROM courses WHERE deleted_at IS NULL ORDER BY code ASC")?
        .query_map([], |r| {
            Ok(CourseView {
                id: r.get(0)?,
                department_id: r.get(1)?,
                code: r.get(2)?,
                title: r.get(3)?,
                credit_units_x100: r.get(4)?,
                is_core: r.get::<_, i64>(5)? == 1,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(HigherEdCatalogue {
        faculties,
        departments,
        programmes,
        courses,
    })
}

/// Registers a Higher Ed student for a course after checking:
/// (1) all `course_prerequisites` completed with `>= min_grade_points_x100`, and
/// (2) total semester credits <= `programmes.max_credits_per_semester` (if `programme_id` provided).
pub fn register_student_course(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    student_id: &str,
    course_id: &str,
    programme_id: Option<&str>,
) -> EmpResult<CourseRegistrationView> {
    let (year_id, term_id) = active_year_term(conn, &session.institution_id)?;
    let (course_code, course_title, course_cu_x100): (String, String, i64) = conn
        .query_row(
            "SELECT code, title, credit_units_x100 FROM courses WHERE id = ?1 AND deleted_at IS NULL",
            params![course_id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .map_err(|_| EmpError::NotFound {
            message: "Course not found.".into(),
        })?;

    // Check prerequisites
    let mut pre_stmt = conn.prepare(
        "SELECT cp.prerequisite_course_id, c.code, cp.min_grade_points_x100
         FROM course_prerequisites cp
         INNER JOIN courses c ON c.id = cp.prerequisite_course_id
         WHERE cp.course_id = ?1 AND cp.deleted_at IS NULL",
    )?;
    let prereqs = pre_stmt
        .query_map(params![course_id], |r| {
            Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, i64>(2)?))
        })?
        .collect::<Result<Vec<_>, _>>()?;

    for (pre_id, pre_code, min_gp) in prereqs {
        let passed: Option<i64> = conn
            .query_row(
                "SELECT grade_points_x100 FROM course_registrations
                 WHERE student_id = ?1 AND course_id = ?2 AND registration_status = 'completed'
                   AND deleted_at IS NULL
                 ORDER BY grade_points_x100 DESC LIMIT 1",
                params![student_id, pre_id],
                |r| r.get(0),
            )
            .optional()?
            .flatten();

        if passed.unwrap_or(-1) < min_gp {
            return Err(EmpError::Forbidden {
                message: format!(
                    "Prerequisite {pre_code} not satisfied (requires grade points >= {:.2}).",
                    (min_gp as f64) / 100.0
                ),
                user_action: "Student must complete the prerequisite course first.".into(),
            });
        }
    }

    // Check semester credit load limit
    if let Some(prog_id) = programme_id.filter(|s| !s.trim().is_empty()) {
        let max_cu: i64 = conn.query_row(
            "SELECT max_credits_per_semester FROM programmes WHERE id = ?1 AND deleted_at IS NULL",
            params![prog_id],
            |r| r.get(0),
        )?;
        let current_cu_x100: i64 = conn.query_row(
            "SELECT COALESCE(SUM(c.credit_units_x100), 0)
             FROM course_registrations cr
             INNER JOIN courses c ON c.id = cr.course_id
             WHERE cr.student_id = ?1 AND cr.term_id = ?2
               AND cr.registration_status IN ('registered', 'completed')
               AND cr.deleted_at IS NULL",
            params![student_id, term_id],
            |r| r.get(0),
        )?;
        if current_cu_x100 + course_cu_x100 > max_cu * 100 {
            return Err(EmpError::Forbidden {
                message: format!(
                    "Semester credit load exceeded: registering {} ({:.1} CU) pushes total to {:.1} CU above max {} CU.",
                    course_code,
                    (course_cu_x100 as f64) / 100.0,
                    ((current_cu_x100 + course_cu_x100) as f64) / 100.0,
                    max_cu
                ),
                user_action: "Drop a course or obtain Dean credit-overload approval.".into(),
            });
        }
    }

    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO course_registrations (
            id, institution_id, student_id, academic_year_id, term_id, course_id,
            registration_status, created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'registered', ?7, ?7, 1, ?8)",
        params![
            id,
            session.institution_id,
            student_id,
            year_id,
            term_id,
            course_id,
            now,
            origin_installation_id
        ],
    )?;

    Ok(CourseRegistrationView {
        id,
        student_id: student_id.to_string(),
        course_id: course_id.to_string(),
        course_code,
        course_title,
        credit_units_x100: course_cu_x100,
        registration_status: "registered".into(),
        final_grade: None,
        grade_points_x100: None,
    })
}

pub fn record_course_grade(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    registration_id: &str,
    score_x100: i64,
) -> EmpResult<CourseRegistrationView> {
    let (grade, gp_x100) = score_to_higher_ed_grade(score_x100);
    let status = if gp_x100 >= 200 { "completed" } else { "failed" };
    let now = now_utc();

    let updated = conn.execute(
        "UPDATE course_registrations
         SET registration_status = ?1, final_grade = ?2, grade_points_x100 = ?3,
             updated_at = ?4, version = version + 1
         WHERE id = ?5 AND deleted_at IS NULL",
        params![status, grade, gp_x100, now, registration_id],
    )?;
    if updated == 0 {
        return Err(EmpError::NotFound {
            message: "Course registration not found.".into(),
        });
    }

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "update",
        "course_registration",
        Some(registration_id),
        &json!({ "score_x100": score_x100, "grade": grade, "grade_points_x100": gp_x100 }),
        origin_installation_id,
    )?;

    let row = conn.query_row(
        "SELECT cr.id, cr.student_id, cr.course_id, c.code, c.title, c.credit_units_x100,
                cr.registration_status, cr.final_grade, cr.grade_points_x100
         FROM course_registrations cr
         INNER JOIN courses c ON c.id = cr.course_id
         WHERE cr.id = ?1",
        params![registration_id],
        |r| {
            Ok(CourseRegistrationView {
                id: r.get(0)?,
                student_id: r.get(1)?,
                course_id: r.get(2)?,
                course_code: r.get(3)?,
                course_title: r.get(4)?,
                credit_units_x100: r.get(5)?,
                registration_status: r.get(6)?,
                final_grade: r.get(7)?,
                grade_points_x100: r.get(8)?,
            })
        },
    )?;
    Ok(row)
}

pub fn compute_academic_standing(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    student_id: &str,
) -> EmpResult<AcademicStandingView> {
    let (year_id, term_id) = active_year_term(conn, &session.institution_id)?;

    let mut term_stmt = conn.prepare(
        "SELECT c.credit_units_x100, cr.grade_points_x100
         FROM course_registrations cr
         INNER JOIN courses c ON c.id = cr.course_id
         WHERE cr.student_id = ?1 AND cr.term_id = ?2
           AND cr.grade_points_x100 IS NOT NULL AND cr.deleted_at IS NULL",
    )?;
    let term_pairs = term_stmt
        .query_map(params![student_id, term_id], |r| {
            Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?))
        })?
        .collect::<Result<Vec<_>, _>>()?;
    let term_gpa = evaluate_higher_ed_gpa(&term_pairs);

    let mut cum_stmt = conn.prepare(
        "SELECT c.credit_units_x100, cr.grade_points_x100
         FROM course_registrations cr
         INNER JOIN courses c ON c.id = cr.course_id
         WHERE cr.student_id = ?1 AND cr.grade_points_x100 IS NOT NULL AND cr.deleted_at IS NULL",
    )?;
    let cum_pairs = cum_stmt
        .query_map(params![student_id], |r| {
            Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?))
        })?
        .collect::<Result<Vec<_>, _>>()?;
    let cum_gpa = evaluate_higher_ed_gpa(&cum_pairs);

    let earned_cu_x100: i64 = conn.query_row(
        "SELECT COALESCE(SUM(c.credit_units_x100), 0)
         FROM course_registrations cr
         INNER JOIN courses c ON c.id = cr.course_id
         WHERE cr.student_id = ?1 AND cr.registration_status = 'completed' AND cr.deleted_at IS NULL",
        params![student_id],
        |r| r.get(0),
    )?;

    let now = now_utc();
    conn.execute(
        "INSERT INTO academic_standings (
            id, institution_id, student_id, academic_year_id, term_id,
            semester_gpa_x100, cgpa_x100, credits_earned_x100, standing,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, 1, ?11)",
        params![
            new_id(),
            session.institution_id,
            student_id,
            year_id,
            term_id,
            term_gpa.gpa_x100,
            cum_gpa.gpa_x100,
            earned_cu_x100,
            cum_gpa.standing,
            now,
            origin_installation_id
        ],
    )?;

    Ok(AcademicStandingView {
        student_id: student_id.to_string(),
        semester_gpa_x100: term_gpa.gpa_x100,
        cgpa_x100: cum_gpa.gpa_x100,
        credits_earned_x100: earned_cu_x100,
        standing: cum_gpa.standing,
    })
}

pub fn check_graduation_clearance(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    student_id: &str,
    programme_id: &str,
) -> EmpResult<GraduationClearanceView> {
    let min_cu: i64 = conn
        .query_row(
            "SELECT min_credits_graduation FROM programmes WHERE id = ?1 AND deleted_at IS NULL",
            params![programme_id],
            |r| r.get(0),
        )
        .map_err(|_| EmpError::NotFound {
            message: "Programme not found.".into(),
        })?;

    let credits_completed_x100: i64 = conn.query_row(
        "SELECT COALESCE(SUM(c.credit_units_x100), 0)
         FROM course_registrations cr
         INNER JOIN courses c ON c.id = cr.course_id
         WHERE cr.student_id = ?1 AND cr.registration_status = 'completed' AND cr.deleted_at IS NULL",
        params![student_id],
        |r| r.get(0),
    )?;

    let unpaid_balance_minor: i64 = conn.query_row(
        "SELECT COALESCE(SUM(total_minor - paid_minor), 0)
         FROM invoices
         WHERE student_id = ?1 AND status != 'voided' AND deleted_at IS NULL",
        params![student_id],
        |r| r.get(0),
    )?;

    let academic_cleared = credits_completed_x100 >= min_cu * 100;
    let finance_cleared = unpaid_balance_minor <= 0;
    let overall_status = match (academic_cleared, finance_cleared) {
        (true, true) => "cleared",
        (false, true) => "blocked_credits",
        (true, false) => "blocked_finance",
        (false, false) => "blocked_both",
    };

    let now = now_utc();
    conn.execute(
        "INSERT INTO graduation_clearances (
            id, institution_id, student_id, programme_id, credits_completed_x100,
            finance_cleared, academic_cleared, overall_status, evaluated_at,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9, ?9, 1, ?10)",
        params![
            new_id(),
            session.institution_id,
            student_id,
            programme_id,
            credits_completed_x100,
            i64::from(finance_cleared),
            i64::from(academic_cleared),
            overall_status,
            now,
            origin_installation_id
        ],
    )?;

    Ok(GraduationClearanceView {
        student_id: student_id.to_string(),
        programme_id: programme_id.to_string(),
        credits_completed_x100,
        min_credits_required_x100: min_cu * 100,
        unpaid_balance_minor,
        finance_cleared,
        academic_cleared,
        overall_status: overall_status.to_string(),
    })
}

pub fn issue_transcript(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    student_id: &str,
    programme_id: Option<&str>,
) -> EmpResult<TranscriptView> {
    let standing = compute_academic_standing(conn, session, origin_installation_id, student_id)?;
    let mut stmt = conn.prepare(
        "SELECT c.code, c.title, c.credit_units_x100, cr.final_grade, cr.grade_points_x100
         FROM course_registrations cr
         INNER JOIN courses c ON c.id = cr.course_id
         WHERE cr.student_id = ?1 AND cr.deleted_at IS NULL
         ORDER BY cr.created_at ASC",
    )?;
    let courses: Vec<serde_json::Value> = stmt
        .query_map(params![student_id], |r| {
            Ok(json!({
                "code": r.get::<_, String>(0)?,
                "title": r.get::<_, String>(1)?,
                "credit_units_x100": r.get::<_, i64>(2)?,
                "final_grade": r.get::<_, Option<String>>(3)?,
                "grade_points_x100": r.get::<_, Option<i64>>(4)?
            }))
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let id = new_id();
    let now = now_utc();
    let snapshot_json = serde_json::to_string(&json!({
        "cgpa_x100": standing.cgpa_x100,
        "credits_earned_x100": standing.credits_earned_x100,
        "standing": standing.standing,
        "courses": courses
    }))?;

    conn.execute(
        "INSERT INTO transcripts (
            id, institution_id, student_id, programme_id, cgpa_x100, credits_earned_x100,
            snapshot_json, issued_at, created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, ?8, 1, ?9)",
        params![
            id,
            session.institution_id,
            student_id,
            programme_id,
            standing.cgpa_x100,
            standing.credits_earned_x100,
            snapshot_json,
            now,
            origin_installation_id
        ],
    )?;

    Ok(TranscriptView {
        id,
        student_id: student_id.to_string(),
        cgpa_x100: standing.cgpa_x100,
        credits_earned_x100: standing.credits_earned_x100,
        snapshot_json,
        issued_at: now,
    })
}
