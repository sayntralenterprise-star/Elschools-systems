use crate::audit::{new_id, now_utc};
use crate::error::EmpResult;
use crate::paths::sha256_bytes;
use rusqlite::{params, Connection};
use serde::Serialize;
use serde_json::Value;

#[derive(Debug, Clone, Serialize)]
pub struct ChangeJournalStats {
    pub total_entries: i64,
    pub pending_entries: i64,
    pub acked_entries: i64,
    pub conflict_entries: i64,
}

#[allow(clippy::too_many_arguments)]
pub fn record_change_log(
    conn: &Connection,
    institution_id: &str,
    entity_table: &str,
    entity_id: &str,
    operation: &str,
    entity_version: i64,
    payload: &Value,
    origin_installation_id: &str,
    changed_by_user_id: Option<&str>,
) -> EmpResult<String> {
    let id = new_id();
    let occurred_at = now_utc();
    let payload_json = serde_json::to_string(payload)?;
    let payload_sha256 = sha256_bytes(payload_json.as_bytes());
    conn.execute(
        "INSERT INTO change_log (
            id, institution_id, entity_table, entity_id, operation,
            entity_version, payload_json, payload_sha256,
            origin_installation_id, changed_by_user_id, occurred_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
        params![
            id,
            institution_id,
            entity_table,
            entity_id,
            operation,
            entity_version,
            payload_json,
            payload_sha256,
            origin_installation_id,
            changed_by_user_id,
            occurred_at
        ],
    )?;
    Ok(id)
}

pub fn get_change_journal_stats(conn: &Connection) -> EmpResult<ChangeJournalStats> {
    let row = conn.query_row(
        "SELECT
            COUNT(*),
            COALESCE(SUM(CASE WHEN sync_status = 'pending' THEN 1 ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN sync_status = 'acked' THEN 1 ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN sync_status = 'conflict' THEN 1 ELSE 0 END), 0)
         FROM change_log",
        [],
        |r| {
            Ok(ChangeJournalStats {
                total_entries: r.get(0)?,
                pending_entries: r.get(1)?,
                acked_entries: r.get(2)?,
                conflict_entries: r.get(3)?,
            })
        },
    )?;
    Ok(row)
}
