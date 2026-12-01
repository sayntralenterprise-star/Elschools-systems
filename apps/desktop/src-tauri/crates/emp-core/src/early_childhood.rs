use crate::audit::{new_id, now_utc, record_audit_event};
use crate::auth::AuthSession;
use crate::error::{EmpError, EmpResult};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Debug, Clone, Serialize)]
pub struct EcDomainView {
    pub id: String,
    pub code: String,
    pub name: String,
    pub age_band: Option<String>,
    pub description: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RecordMilestoneInput {
    pub student_id: String,
    pub term_id: String,
    pub domain_id: String,
    pub milestone_text: String,
    pub rating: String,
    pub caregiver_note: Option<String>,
    pub observed_at: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct EcMilestoneView {
    pub id: String,
    pub student_id: String,
    pub student_name: String,
    pub domain_name: String,
    pub milestone_text: String,
    pub rating: String,
    pub caregiver_note: Option<String>,
    pub observed_at: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RecordCareLogInput {
    pub student_id: String,
    pub log_date: String,
    pub meals_note: Option<String>,
    pub nap_minutes: Option<i64>,
    pub toileting_note: Option<String>,
    pub mood: Option<String>,
    pub incident_note: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct EcCareLogView {
    pub id: String,
    pub student_id: String,
    pub student_name: String,
    pub log_date: String,
    pub meals_json: Option<String>,
    pub nap_minutes: Option<i64>,
    pub mood: Option<String>,
    pub incident_note: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct AddAllergyInput {
    pub student_id: String,
    pub category: String,
    pub title: String,
    pub severity: Option<String>,
    pub action_plan: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct EcAllergyView {
    pub id: String,
    pub student_id: String,
    pub student_name: String,
    pub category: String,
    pub title: String,
    pub severity: Option<String>,
    pub action_plan: Option<String>,
}

pub fn list_developmental_domains(conn: &Connection) -> EmpResult<Vec<EcDomainView>> {
    let mut stmt = conn.prepare(
        "SELECT id, code, name, age_band, description
         FROM ec_developmental_domains
         WHERE deleted_at IS NULL ORDER BY code ASC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(EcDomainView {
            id: r.get(0)?,
            code: r.get(1)?,
            name: r.get(2)?,
            age_band: r.get(3)?,
            description: r.get(4)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn record_milestone_observation(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &RecordMilestoneInput,
) -> EmpResult<EcMilestoneView> {
    if input.milestone_text.trim().is_empty() {
        return Err(EmpError::validation("Milestone description is required."));
    }
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO ec_milestone_observations (
            id, institution_id, student_id, term_id, domain_id, milestone_text,
            rating, caregiver_note, observed_at, created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, 1, ?11)",
        params![
            id,
            session.institution_id,
            input.student_id,
            input.term_id,
            input.domain_id,
            input.milestone_text.trim(),
            input.rating,
            input.caregiver_note,
            input.observed_at,
            now,
            origin_installation_id
        ],
    )?;

    let student_name: String = conn.query_row(
        "SELECT first_name || ' ' || last_name FROM students WHERE id = ?1",
        params![input.student_id],
        |r| r.get(0),
    )?;
    let domain_name: String = conn.query_row(
        "SELECT name FROM ec_developmental_domains WHERE id = ?1",
        params![input.domain_id],
        |r| r.get(0),
    )?;

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "create",
        "ec_milestone_observation",
        Some(&id),
        &json!({ "student_id": input.student_id, "rating": input.rating }),
        origin_installation_id,
    )?;

    Ok(EcMilestoneView {
        id,
        student_id: input.student_id.clone(),
        student_name,
        domain_name,
        milestone_text: input.milestone_text.trim().to_string(),
        rating: input.rating.clone(),
        caregiver_note: input.caregiver_note.clone(),
        observed_at: input.observed_at.clone(),
    })
}

pub fn list_milestone_observations(conn: &Connection) -> EmpResult<Vec<EcMilestoneView>> {
    let mut stmt = conn.prepare(
        "SELECT m.id, m.student_id, (s.first_name || ' ' || s.last_name), d.name,
                m.milestone_text, m.rating, m.caregiver_note, m.observed_at
         FROM ec_milestone_observations m
         INNER JOIN students s ON s.id = m.student_id
         INNER JOIN ec_developmental_domains d ON d.id = m.domain_id
         WHERE m.deleted_at IS NULL
         ORDER BY m.observed_at DESC, m.created_at DESC
         LIMIT 200",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(EcMilestoneView {
            id: r.get(0)?,
            student_id: r.get(1)?,
            student_name: r.get(2)?,
            domain_name: r.get(3)?,
            milestone_text: r.get(4)?,
            rating: r.get(5)?,
            caregiver_note: r.get(6)?,
            observed_at: r.get(7)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn record_daily_care_log(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &RecordCareLogInput,
) -> EmpResult<EcCareLogView> {
    let id = new_id();
    let now = now_utc();
    let meals_json = input
        .meals_note
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .map(|s| json!({ "note": s.trim() }).to_string());

    conn.execute(
        "INSERT INTO ec_daily_care_logs (
            id, institution_id, student_id, log_date, meals_json, nap_minutes,
            toileting_note, mood, incident_note, created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, 1, ?11)",
        params![
            id,
            session.institution_id,
            input.student_id,
            input.log_date,
            meals_json,
            input.nap_minutes,
            input.toileting_note,
            input.mood,
            input.incident_note,
            now,
            origin_installation_id
        ],
    )?;

    let student_name: String = conn.query_row(
        "SELECT first_name || ' ' || last_name FROM students WHERE id = ?1",
        params![input.student_id],
        |r| r.get(0),
    )?;

    Ok(EcCareLogView {
        id,
        student_id: input.student_id.clone(),
        student_name,
        log_date: input.log_date.clone(),
        meals_json,
        nap_minutes: input.nap_minutes,
        mood: input.mood.clone(),
        incident_note: input.incident_note.clone(),
    })
}

pub fn list_daily_care_logs(conn: &Connection) -> EmpResult<Vec<EcCareLogView>> {
    let mut stmt = conn.prepare(
        "SELECT c.id, c.student_id, (s.first_name || ' ' || s.last_name),
                c.log_date, c.meals_json, c.nap_minutes, c.mood, c.incident_note
         FROM ec_daily_care_logs c
         INNER JOIN students s ON s.id = c.student_id
         WHERE c.deleted_at IS NULL
         ORDER BY c.log_date DESC, c.created_at DESC
         LIMIT 200",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(EcCareLogView {
            id: r.get(0)?,
            student_id: r.get(1)?,
            student_name: r.get(2)?,
            log_date: r.get(3)?,
            meals_json: r.get(4)?,
            nap_minutes: r.get(5)?,
            mood: r.get(6)?,
            incident_note: r.get(7)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn add_health_allergy(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &AddAllergyInput,
) -> EmpResult<EcAllergyView> {
    if input.title.trim().is_empty() {
        return Err(EmpError::validation("Health/allergy title is required."));
    }
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO ec_health_allergies (
            id, institution_id, student_id, category, title, severity, action_plan,
            is_active, created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, ?8, ?8, 1, ?9)",
        params![
            id,
            session.institution_id,
            input.student_id,
            input.category,
            input.title.trim(),
            input.severity,
            input.action_plan,
            now,
            origin_installation_id
        ],
    )?;

    let student_name: String = conn.query_row(
        "SELECT first_name || ' ' || last_name FROM students WHERE id = ?1",
        params![input.student_id],
        |r| r.get(0),
    )?;

    Ok(EcAllergyView {
        id,
        student_id: input.student_id.clone(),
        student_name,
        category: input.category.clone(),
        title: input.title.trim().to_string(),
        severity: input.severity.clone(),
        action_plan: input.action_plan.clone(),
    })
}

pub fn list_health_allergies(conn: &Connection) -> EmpResult<Vec<EcAllergyView>> {
    let mut stmt = conn.prepare(
        "SELECT a.id, a.student_id, (s.first_name || ' ' || s.last_name),
                a.category, a.title, a.severity, a.action_plan
         FROM ec_health_allergies a
         INNER JOIN students s ON s.id = a.student_id
         WHERE a.deleted_at IS NULL AND a.is_active = 1
         ORDER BY a.created_at DESC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(EcAllergyView {
            id: r.get(0)?,
            student_id: r.get(1)?,
            student_name: r.get(2)?,
            category: r.get(3)?,
            title: r.get(4)?,
            severity: r.get(5)?,
            action_plan: r.get(6)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}
