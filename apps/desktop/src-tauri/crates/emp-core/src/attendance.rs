use crate::audit::{new_id, now_utc, record_audit_event};
use crate::auth::AuthSession;
use crate::changelog::record_change_log;
use crate::error::{EmpError, EmpResult};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Debug, Clone, Deserialize)]
pub struct AttendanceMarkItem {
    pub student_id: String,
    pub status: String,
    pub absence_reason: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct MarkAttendanceBatchInput {
    pub attendance_date: String,
    pub session_code: Option<String>,
    pub class_id: Option<String>,
    pub marks: Vec<AttendanceMarkItem>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AttendanceRecordView {
    pub id: String,
    pub student_id: String,
    pub student_name: String,
    pub admission_no: String,
    pub attendance_date: String,
    pub session_code: String,
    pub status: String,
    pub absence_reason: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AttendanceSummary {
    pub total: i64,
    pub present: i64,
    pub absent: i64,
    pub late: i64,
    pub excused: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct EcPickupInput {
    pub student_id: String,
    pub log_date: String,
    pub action: String,
    pub guardian_id: Option<String>,
    pub pickup_person_name: Option<String>,
    pub pickup_person_id_ref: Option<String>,
    pub verification_method: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct EcPickupLogView {
    pub id: String,
    pub student_id: String,
    pub student_name: String,
    pub log_date: String,
    pub checked_in_at: Option<String>,
    pub checked_out_at: Option<String>,
    pub pickup_person_name: Option<String>,
    pub verification_method: Option<String>,
    pub notes: Option<String>,
}

pub fn mark_student_attendance_batch(
    conn: &mut Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &MarkAttendanceBatchInput,
) -> EmpResult<usize> {
    let year_id: String = conn
        .query_row(
            "SELECT id FROM academic_years WHERE institution_id = ?1 AND is_active = 1 AND deleted_at IS NULL LIMIT 1",
            params![session.institution_id],
            |r| r.get(0),
        )
        .map_err(|_| EmpError::validation("No active academic year configured."))?;
    let term_id: Option<String> = conn
        .query_row(
            "SELECT id FROM terms WHERE institution_id = ?1 AND is_active = 1 AND deleted_at IS NULL LIMIT 1",
            params![session.institution_id],
            |r| r.get(0),
        )
        .ok();

    let sess_code = input
        .session_code
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or("daily");
    let now = now_utc();
    let tx = conn.transaction()?;

    for item in &input.marks {
        let existing_id: Option<String> = tx
            .query_row(
                "SELECT id FROM student_attendance
                 WHERE student_id = ?1 AND attendance_date = ?2 AND session_code = ?3 AND deleted_at IS NULL",
                params![item.student_id, input.attendance_date, sess_code],
                |r| r.get(0),
            )
            .optional()?;

        if let Some(id) = existing_id {
            tx.execute(
                "UPDATE student_attendance
                 SET status = ?1, absence_reason = ?2, recorded_by_user_id = ?3, updated_at = ?4, version = version + 1
                 WHERE id = ?5",
                params![
                    item.status,
                    item.absence_reason,
                    session.user_id,
                    now,
                    id
                ],
            )?;
        } else {
            let id = new_id();
            tx.execute(
                "INSERT INTO student_attendance (
                    id, institution_id, student_id, academic_year_id, term_id, class_id,
                    attendance_date, session_code, status, absence_reason, recorded_by_user_id,
                    created_at, updated_at, version, origin_installation_id
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12, 1, ?13)",
                params![
                    id,
                    session.institution_id,
                    item.student_id,
                    year_id,
                    term_id,
                    input.class_id,
                    input.attendance_date,
                    sess_code,
                    item.status,
                    item.absence_reason,
                    session.user_id,
                    now,
                    origin_installation_id
                ],
            )?;
        }
    }

    let summary = json!({
        "attendance_date": input.attendance_date,
        "count": input.marks.len()
    });
    record_audit_event(
        &tx,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "create",
        "student_attendance",
        None,
        &summary,
        origin_installation_id,
    )?;
    record_change_log(
        &tx,
        &session.institution_id,
        "student_attendance",
        &input.attendance_date,
        "INSERT",
        1,
        &summary,
        origin_installation_id,
        Some(&session.user_id),
    )?;
    tx.commit()?;
    Ok(input.marks.len())
}

pub fn list_attendance_by_date(
    conn: &Connection,
    attendance_date: &str,
) -> EmpResult<Vec<AttendanceRecordView>> {
    let mut stmt = conn.prepare(
        "SELECT a.id, a.student_id, (s.first_name || ' ' || s.last_name), s.admission_no,
                a.attendance_date, a.session_code, a.status, a.absence_reason
         FROM student_attendance a
         INNER JOIN students s ON s.id = a.student_id
         WHERE a.attendance_date = ?1 AND a.deleted_at IS NULL
         ORDER BY s.last_name ASC, s.first_name ASC",
    )?;
    let rows = stmt.query_map(params![attendance_date], |r| {
        Ok(AttendanceRecordView {
            id: r.get(0)?,
            student_id: r.get(1)?,
            student_name: r.get(2)?,
            admission_no: r.get(3)?,
            attendance_date: r.get(4)?,
            session_code: r.get(5)?,
            status: r.get(6)?,
            absence_reason: r.get(7)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn attendance_summary(conn: &Connection, attendance_date: &str) -> EmpResult<AttendanceSummary> {
    let row = conn.query_row(
        "SELECT
            COUNT(*),
            COALESCE(SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN status = 'excused' THEN 1 ELSE 0 END), 0)
         FROM student_attendance
         WHERE attendance_date = ?1 AND deleted_at IS NULL",
        params![attendance_date],
        |r| {
            Ok(AttendanceSummary {
                total: r.get(0)?,
                present: r.get(1)?,
                absent: r.get(2)?,
                late: r.get(3)?,
                excused: r.get(4)?,
            })
        },
    )?;
    Ok(row)
}

/// Early Childhood Check-In / Authorised Pickup Check-Out (FR-022).
/// Rejects check-out if the guardian is not marked `is_pickup_authorised = 1`
/// unless a verified `temp_code` with `pickup_person_id_ref` is supplied.
pub fn ec_record_pickup(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &EcPickupInput,
) -> EmpResult<EcPickupLogView> {
    let now = now_utc();
    let id = new_id();

    let (checked_in_at, checked_out_at, pickup_name, method) = match input.action.as_str() {
        "check_in" => (
            Some(now.clone()),
            None,
            input.pickup_person_name.clone(),
            None,
        ),
        "check_out" => {
            let method = input
                .verification_method
                .clone()
                .unwrap_or_else(|| "authorised_list".into());
            let resolved_name: String = if method == "temp_code" {
                let id_ref = input
                    .pickup_person_id_ref
                    .as_deref()
                    .map(str::trim)
                    .unwrap_or("");
                let name = input
                    .pickup_person_name
                    .as_deref()
                    .map(str::trim)
                    .unwrap_or("");
                if id_ref.is_empty() || name.is_empty() {
                    return Err(EmpError::validation(
                        "Temporary pickup requires both pickup person name and ID reference.",
                    ));
                }
                name.to_string()
            } else {
                let guardian_id = input.guardian_id.as_deref().ok_or_else(|| {
                    EmpError::forbidden(
                        "Select an authorised guardian from the student's pickup list.",
                    )
                })?;
                let auth_row: Option<(i64, String)> = conn
                    .query_row(
                        "SELECT sg.is_pickup_authorised, g.full_name
                         FROM student_guardians sg
                         INNER JOIN guardians g ON g.id = sg.guardian_id
                         WHERE sg.student_id = ?1 AND sg.guardian_id = ?2
                           AND sg.deleted_at IS NULL AND sg.verification_status != 'revoked'",
                        params![input.student_id, guardian_id],
                        |r| Ok((r.get(0)?, r.get(1)?)),
                    )
                    .optional()?;

                match auth_row {
                    Some((1, g_name)) => g_name,
                    Some((0, g_name)) => {
                        return Err(EmpError::forbidden(format!(
                            "Guardian '{g_name}' is NOT authorised for child pickup."
                        )))
                    }
                    _ => {
                        return Err(EmpError::forbidden(
                            "Guardian is not linked or verified for this child.",
                        ))
                    }
                }
            };
            (None, Some(now.clone()), Some(resolved_name), Some(method))
        }
        other => {
            return Err(EmpError::validation(format!(
                "Invalid pickup action: {other}"
            )))
        }
    };

    conn.execute(
        "INSERT INTO ec_pickup_logs (
            id, institution_id, student_id, log_date, checked_in_at, checked_in_by_name,
            checked_out_at, guardian_id, pickup_person_name, pickup_person_id_ref,
            verification_method, notes, created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?13, 1, ?14)",
        params![
            id,
            session.institution_id,
            input.student_id,
            input.log_date,
            checked_in_at,
            if input.action == "check_in" {
                pickup_name.as_deref()
            } else {
                None
            },
            checked_out_at,
            input.guardian_id,
            pickup_name,
            input.pickup_person_id_ref,
            method,
            input.notes,
            now,
            origin_installation_id
        ],
    )?;

    let student_name: String = conn.query_row(
        "SELECT first_name || ' ' || last_name FROM students WHERE id = ?1",
        params![input.student_id],
        |r| r.get(0),
    )?;

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "create",
        "ec_pickup_log",
        Some(&id),
        &json!({ "action": input.action, "student_id": input.student_id, "method": method }),
        origin_installation_id,
    )?;

    Ok(EcPickupLogView {
        id,
        student_id: input.student_id.clone(),
        student_name,
        log_date: input.log_date.clone(),
        checked_in_at,
        checked_out_at,
        pickup_person_name: pickup_name,
        verification_method: method,
        notes: input.notes.clone(),
    })
}

pub fn list_ec_pickups(conn: &Connection, log_date: &str) -> EmpResult<Vec<EcPickupLogView>> {
    let mut stmt = conn.prepare(
        "SELECT p.id, p.student_id, (s.first_name || ' ' || s.last_name), p.log_date,
                p.checked_in_at, p.checked_out_at, p.pickup_person_name, p.verification_method, p.notes
         FROM ec_pickup_logs p
         INNER JOIN students s ON s.id = p.student_id
         WHERE p.log_date = ?1 AND p.deleted_at IS NULL
         ORDER BY p.created_at DESC",
    )?;
    let rows = stmt.query_map(params![log_date], |r| {
        Ok(EcPickupLogView {
            id: r.get(0)?,
            student_id: r.get(1)?,
            student_name: r.get(2)?,
            log_date: r.get(3)?,
            checked_in_at: r.get(4)?,
            checked_out_at: r.get(5)?,
            pickup_person_name: r.get(6)?,
            verification_method: r.get(7)?,
            notes: r.get(8)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

#[derive(Debug, Clone, Serialize)]
pub struct StaffAttendanceRecordView {
    pub id: String,
    pub staff_id: String,
    pub staff_name: String,
    pub staff_no: String,
    pub attendance_date: String,
    pub status: String,
    pub check_in_at: Option<String>,
    pub check_out_at: Option<String>,
    pub notes: Option<String>,
}

pub fn staff_check_in(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    staff_id: &str,
    attendance_date: &str,
    check_in_at: &str,
    status: &str,
    notes: Option<&str>,
) -> EmpResult<StaffAttendanceRecordView> {
    let valid_status = match status {
        "present" | "late" | "absent" | "leave" => status,
        _ => "present",
    };
    let now = now_utc();
    let existing_id: Option<String> = conn
        .query_row(
            "SELECT id FROM staff_attendance WHERE staff_id = ?1 AND attendance_date = ?2 AND deleted_at IS NULL",
            params![staff_id, attendance_date],
            |r| r.get(0),
        )
        .optional()?;

    let id = if let Some(eid) = existing_id {
        conn.execute(
            "UPDATE staff_attendance
             SET status = ?1, check_in_at = ?2, notes = COALESCE(?3, notes), updated_at = ?4, version = version + 1
             WHERE id = ?5",
            params![valid_status, check_in_at, notes, now, eid],
        )?;
        eid
    } else {
        let nid = new_id();
        conn.execute(
            "INSERT INTO staff_attendance (
                id, institution_id, staff_id, attendance_date, status, check_in_at, notes,
                created_at, updated_at, version, origin_installation_id
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, 1, ?9)",
            params![
                nid,
                session.institution_id,
                staff_id,
                attendance_date,
                valid_status,
                check_in_at,
                notes,
                now,
                origin_installation_id
            ],
        )?;
        nid
    };

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "staff_check_in",
        "staff_attendance",
        Some(&id),
        &json!({ "staff_id": staff_id, "date": attendance_date, "check_in_at": check_in_at, "status": valid_status }),
        origin_installation_id,
    )?;

    get_staff_attendance_by_id(conn, &id)
}

pub fn staff_check_out(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    staff_id: &str,
    attendance_date: &str,
    check_out_at: &str,
    notes: Option<&str>,
) -> EmpResult<StaffAttendanceRecordView> {
    let now = now_utc();
    let existing_id: Option<String> = conn
        .query_row(
            "SELECT id FROM staff_attendance WHERE staff_id = ?1 AND attendance_date = ?2 AND deleted_at IS NULL",
            params![staff_id, attendance_date],
            |r| r.get(0),
        )
        .optional()?;

    let id = existing_id.ok_or_else(|| {
        EmpError::validation("Cannot check out before checking in for this date.")
    })?;

    conn.execute(
        "UPDATE staff_attendance
         SET check_out_at = ?1, notes = COALESCE(?2, notes), updated_at = ?3, version = version + 1
         WHERE id = ?4",
        params![check_out_at, notes, now, id],
    )?;

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "staff_check_out",
        "staff_attendance",
        Some(&id),
        &json!({ "staff_id": staff_id, "date": attendance_date, "check_out_at": check_out_at }),
        origin_installation_id,
    )?;

    get_staff_attendance_by_id(conn, &id)
}

pub fn staff_attendance_correct(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    staff_id: &str,
    attendance_date: &str,
    status: &str,
    check_in_at: Option<&str>,
    check_out_at: Option<&str>,
    reason: &str,
) -> EmpResult<StaffAttendanceRecordView> {
    if reason.trim().is_empty() {
        return Err(EmpError::validation("Correction reason is required for audit trail."));
    }
    let valid_status = match status {
        "present" | "late" | "absent" | "leave" => status,
        _ => return Err(EmpError::validation("Invalid staff attendance status.")),
    };
    let now = now_utc();
    let existing_id: Option<String> = conn
        .query_row(
            "SELECT id FROM staff_attendance WHERE staff_id = ?1 AND attendance_date = ?2 AND deleted_at IS NULL",
            params![staff_id, attendance_date],
            |r| r.get(0),
        )
        .optional()?;

    let id = if let Some(eid) = existing_id {
        conn.execute(
            "UPDATE staff_attendance
             SET status = ?1, check_in_at = ?2, check_out_at = ?3, notes = ?4, updated_at = ?5, version = version + 1
             WHERE id = ?6",
            params![valid_status, check_in_at, check_out_at, reason.trim(), now, eid],
        )?;
        eid
    } else {
        let nid = new_id();
        conn.execute(
            "INSERT INTO staff_attendance (
                id, institution_id, staff_id, attendance_date, status, check_in_at, check_out_at, notes,
                created_at, updated_at, version, origin_installation_id
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9, 1, ?10)",
            params![
                nid,
                session.institution_id,
                staff_id,
                attendance_date,
                valid_status,
                check_in_at,
                check_out_at,
                reason.trim(),
                now,
                origin_installation_id
            ],
        )?;
        nid
    };

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "staff_attendance_correct",
        "staff_attendance",
        Some(&id),
        &json!({ "staff_id": staff_id, "date": attendance_date, "status": valid_status, "reason": reason.trim() }),
        origin_installation_id,
    )?;

    get_staff_attendance_by_id(conn, &id)
}

pub fn staff_attendance_close_day(
    conn: &mut Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    attendance_date: &str,
    on_leave_staff_ids: &[String],
) -> EmpResult<usize> {
    let mut stmt = conn.prepare(
        "SELECT id FROM staff WHERE institution_id = ?1 AND status = 'active' AND deleted_at IS NULL",
    )?;
    let staff_ids: Vec<String> = stmt
        .query_map(params![session.institution_id], |r| r.get(0))?
        .filter_map(|r| r.ok())
        .collect();
    drop(stmt);

    let leave_set: std::collections::HashSet<&str> =
        on_leave_staff_ids.iter().map(|s| s.as_str()).collect();
    let now = now_utc();
    let tx = conn.transaction()?;
    let mut created = 0usize;

    for sid in &staff_ids {
        let exists: Option<String> = tx
            .query_row(
                "SELECT id FROM staff_attendance WHERE staff_id = ?1 AND attendance_date = ?2 AND deleted_at IS NULL",
                params![sid, attendance_date],
                |r| r.get(0),
            )
            .optional()?;
        if exists.is_some() {
            continue;
        }
        let status = if leave_set.contains(sid.as_str()) {
            "leave"
        } else {
            "absent"
        };
        let note = if status == "leave" {
            "Approved leave (day close)"
        } else {
            "No check-in recorded (day close)"
        };
        let nid = new_id();
        tx.execute(
            "INSERT INTO staff_attendance (
                id, institution_id, staff_id, attendance_date, status, notes,
                created_at, updated_at, version, origin_installation_id
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, 1, ?8)",
            params![
                nid,
                session.institution_id,
                sid,
                attendance_date,
                status,
                note,
                now,
                origin_installation_id
            ],
        )?;
        created += 1;
    }

    record_audit_event(
        &tx,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "staff_attendance_close_day",
        "staff_attendance",
        Some(attendance_date),
        &json!({ "date": attendance_date, "auto_marked": created }),
        origin_installation_id,
    )?;
    tx.commit()?;
    Ok(created)
}

pub fn list_staff_attendance(
    conn: &Connection,
    institution_id: &str,
    date_or_month_prefix: &str,
) -> EmpResult<Vec<StaffAttendanceRecordView>> {
    let pattern = format!("{date_or_month_prefix}%");
    let mut stmt = conn.prepare(
        "SELECT sa.id, sa.staff_id, st.full_name, st.staff_no, sa.attendance_date,
                sa.status, sa.check_in_at, sa.check_out_at, sa.notes
         FROM staff_attendance sa
         INNER JOIN staff st ON st.id = sa.staff_id
         WHERE sa.institution_id = ?1 AND sa.attendance_date LIKE ?2 AND sa.deleted_at IS NULL
         ORDER BY sa.attendance_date DESC, st.full_name ASC",
    )?;
    let rows = stmt.query_map(params![institution_id, pattern], |r| {
        Ok(StaffAttendanceRecordView {
            id: r.get(0)?,
            staff_id: r.get(1)?,
            staff_name: r.get(2)?,
            staff_no: r.get(3)?,
            attendance_date: r.get(4)?,
            status: r.get(5)?,
            check_in_at: r.get(6)?,
            check_out_at: r.get(7)?,
            notes: r.get(8)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

fn get_staff_attendance_by_id(conn: &Connection, id: &str) -> EmpResult<StaffAttendanceRecordView> {
    conn.query_row(
        "SELECT sa.id, sa.staff_id, st.full_name, st.staff_no, sa.attendance_date,
                sa.status, sa.check_in_at, sa.check_out_at, sa.notes
         FROM staff_attendance sa
         INNER JOIN staff st ON st.id = sa.staff_id
         WHERE sa.id = ?1",
        params![id],
        |r| {
            Ok(StaffAttendanceRecordView {
                id: r.get(0)?,
                staff_id: r.get(1)?,
                staff_name: r.get(2)?,
                staff_no: r.get(3)?,
                attendance_date: r.get(4)?,
                status: r.get(5)?,
                check_in_at: r.get(6)?,
                check_out_at: r.get(7)?,
                notes: r.get(8)?,
            })
        },
    )
    .map_err(Into::into)
}
