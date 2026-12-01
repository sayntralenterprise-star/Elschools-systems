pub mod migrations;

use crate::error::EmpResult;
use rusqlite::Connection;
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Clone, Serialize)]
pub struct IntegrityReport {
    pub ok: bool,
    pub details: Vec<String>,
}

pub fn open_connection(db_path: &Path) -> EmpResult<Connection> {
    if let Some(parent) = db_path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let conn = Connection::open(db_path)?;
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA foreign_keys = ON;
         PRAGMA synchronous = FULL;
         PRAGMA busy_timeout = 5000;
         PRAGMA temp_store = MEMORY;
         PRAGMA cache_size = -32768;",
    )?;
    Ok(conn)
}

pub fn open_readonly(db_path: &Path) -> EmpResult<Connection> {
    let conn = Connection::open_with_flags(
        db_path,
        rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
    )?;
    conn.busy_timeout(std::time::Duration::from_millis(5000))?;
    Ok(conn)
}

pub fn check_integrity(conn: &Connection) -> EmpResult<IntegrityReport> {
    let mut stmt = conn.prepare("PRAGMA integrity_check;")?;
    let rows = stmt.query_map([], |row| row.get::<_, String>(0))?;
    let mut details = Vec::new();
    for row in rows {
        details.push(row?);
    }
    let ok = details.len() == 1 && details[0].eq_ignore_ascii_case("ok");
    Ok(IntegrityReport { ok, details })
}

pub fn get_journal_mode(conn: &Connection) -> EmpResult<String> {
    let mode: String = conn.query_row("PRAGMA journal_mode;", [], |r| r.get(0))?;
    Ok(mode)
}

pub fn get_foreign_keys_enabled(conn: &Connection) -> EmpResult<bool> {
    let val: i64 = conn.query_row("PRAGMA foreign_keys;", [], |r| r.get(0))?;
    Ok(val == 1)
}
