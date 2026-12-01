use crate::audit::{new_id, now_utc};
use crate::auth::AuthSession;
use crate::error::{EmpError, EmpResult};
use rusqlite::{params, Connection};
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
pub struct MessageTemplateView {
    pub id: String,
    pub code: String,
    pub title: String,
    pub channel: String,
    pub body_template: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct MessageView {
    pub id: String,
    pub recipient_type: String,
    pub channel: String,
    pub subject: Option<String>,
    pub body: String,
    pub dispatch_status: String,
    pub created_at: String,
}

pub fn create_template(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    code: &str,
    title: &str,
    channel: &str,
    body_template: &str,
) -> EmpResult<MessageTemplateView> {
    if code.trim().is_empty() || title.trim().is_empty() || body_template.trim().is_empty() {
        return Err(EmpError::validation("Template code, title, and body are required."));
    }
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO message_templates (
            id, institution_id, code, title, channel, body_template,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, 1, ?8)",
        params![
            id,
            session.institution_id,
            code.trim(),
            title.trim(),
            channel,
            body_template.trim(),
            now,
            origin_installation_id
        ],
    )?;
    Ok(MessageTemplateView {
        id,
        code: code.trim().to_string(),
        title: title.trim().to_string(),
        channel: channel.to_string(),
        body_template: body_template.trim().to_string(),
    })
}

pub fn list_templates(conn: &Connection) -> EmpResult<Vec<MessageTemplateView>> {
    let mut stmt = conn.prepare(
        "SELECT id, code, title, channel, body_template
         FROM message_templates WHERE deleted_at IS NULL ORDER BY title ASC",
    )?;
    let rows = stmt
        .query_map([], |r| {
            Ok(MessageTemplateView {
                id: r.get(0)?,
                code: r.get(1)?,
                title: r.get(2)?,
                channel: r.get(3)?,
                body_template: r.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

pub fn create_message(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    recipient_type: &str,
    channel: &str,
    subject: Option<&str>,
    body: &str,
) -> EmpResult<MessageView> {
    if body.trim().is_empty() {
        return Err(EmpError::validation("Message body cannot be empty."));
    }
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO messages (
            id, institution_id, recipient_type, channel, subject, body, dispatch_status,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'draft', ?7, ?7, 1, ?8)",
        params![
            id,
            session.institution_id,
            recipient_type,
            channel,
            subject,
            body.trim(),
            now,
            origin_installation_id
        ],
    )?;
    Ok(MessageView {
        id,
        recipient_type: recipient_type.to_string(),
        channel: channel.to_string(),
        subject: subject.map(ToString::to_string),
        body: body.trim().to_string(),
        dispatch_status: "draft".into(),
        created_at: now,
    })
}

pub fn list_messages(conn: &Connection) -> EmpResult<Vec<MessageView>> {
    let mut stmt = conn.prepare(
        "SELECT id, recipient_type, channel, subject, body, dispatch_status, created_at
         FROM messages WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 100",
    )?;
    let rows = stmt
        .query_map([], |r| {
            Ok(MessageView {
                id: r.get(0)?,
                recipient_type: r.get(1)?,
                channel: r.get(2)?,
                subject: r.get(3)?,
                body: r.get(4)?,
                dispatch_status: r.get(5)?,
                created_at: r.get(6)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}
