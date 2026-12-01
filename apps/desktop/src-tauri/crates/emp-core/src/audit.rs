use crate::error::EmpResult;
use chrono::Utc;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use uuid::Uuid;

pub fn new_id() -> String {
    Uuid::now_v7().to_string()
}

pub fn now_utc() -> String {
    Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuditEventView {
    pub id: String,
    pub actor_username: String,
    pub event_type: String,
    pub entity_type: String,
    pub entity_id: Option<String>,
    pub summary_json: String,
    pub occurred_at: String,
}

#[allow(clippy::too_many_arguments)]
pub fn record_audit_event(
    conn: &Connection,
    institution_id: &str,
    actor_user_id: Option<&str>,
    actor_username: &str,
    event_type: &str,
    entity_type: &str,
    entity_id: Option<&str>,
    summary: &Value,
    origin_installation_id: &str,
) -> EmpResult<String> {
    let id = new_id();
    let occurred_at = now_utc();
    let summary_json = serde_json::to_string(summary)?;
    conn.execute(
        "INSERT INTO audit_events (
            id, institution_id, actor_user_id, actor_username,
            event_type, entity_type, entity_id, summary_json,
            origin_installation_id, occurred_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        params![
            id,
            institution_id,
            actor_user_id,
            actor_username,
            event_type,
            entity_type,
            entity_id,
            summary_json,
            origin_installation_id,
            occurred_at
        ],
    )?;
    Ok(id)
}

pub fn list_audit_events(
    conn: &Connection,
    event_type_filter: Option<&str>,
    limit: i64,
) -> EmpResult<Vec<AuditEventView>> {
    let clamped = limit.clamp(1, 500);
    let mut events = Vec::new();
    if let Some(ev_type) = event_type_filter.filter(|s| !s.trim().is_empty() && *s != "all") {
        let mut stmt = conn.prepare(
            "SELECT id, actor_username, event_type, entity_type, entity_id, summary_json, occurred_at
             FROM audit_events
             WHERE event_type = ?1
             ORDER BY occurred_at DESC
             LIMIT ?2",
        )?;
        let rows = stmt.query_map(params![ev_type, clamped], |row| {
            Ok(AuditEventView {
                id: row.get(0)?,
                actor_username: row.get(1)?,
                event_type: row.get(2)?,
                entity_type: row.get(3)?,
                entity_id: row.get(4)?,
                summary_json: row.get(5)?,
                occurred_at: row.get(6)?,
            })
        })?;
        for r in rows {
            events.push(r?);
        }
    } else {
        let mut stmt = conn.prepare(
            "SELECT id, actor_username, event_type, entity_type, entity_id, summary_json, occurred_at
             FROM audit_events
             ORDER BY occurred_at DESC
             LIMIT ?1",
        )?;
        let rows = stmt.query_map(params![clamped], |row| {
            Ok(AuditEventView {
                id: row.get(0)?,
                actor_username: row.get(1)?,
                event_type: row.get(2)?,
                entity_type: row.get(3)?,
                entity_id: row.get(4)?,
                summary_json: row.get(5)?,
                occurred_at: row.get(6)?,
            })
        })?;
        for r in rows {
            events.push(r?);
        }
    }
    Ok(events)
}
