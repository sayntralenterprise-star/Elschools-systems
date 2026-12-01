use crate::auth::AuthSession;
use crate::db::IntegrityReport;
use crate::error::{EmpError, EmpResult};
use crate::paths::{atomic_write, SchoolDataPaths};
use rusqlite::Connection;
use std::fs;
use std::sync::Mutex;

pub struct AppState {
    pub paths: SchoolDataPaths,
    pub installation_id: String,
    pub integrity_report: Mutex<IntegrityReport>,
    pub session: Mutex<Option<AuthSession>>,
}

impl AppState {
    pub fn open_db(&self) -> EmpResult<Connection> {
        crate::db::open_connection(&self.paths.db_file())
    }

    pub fn current_session(&self) -> EmpResult<AuthSession> {
        let guard = self
            .session
            .lock()
            .map_err(|_| EmpError::Internal("Session lock poisoned".into()))?;
        guard.clone().ok_or_else(|| {
            EmpError::unauthorized("No active session.", "Sign in with your account.")
        })
    }

    pub fn set_session(&self, next: Option<AuthSession>) -> EmpResult<()> {
        let mut guard = self
            .session
            .lock()
            .map_err(|_| EmpError::Internal("Session lock poisoned".into()))?;
        *guard = next;
        Ok(())
    }
}

pub fn load_or_create_installation_id(paths: &SchoolDataPaths) -> EmpResult<String> {
    let id_file = paths.installation_id_file();
    if id_file.exists() {
        let existing = fs::read_to_string(&id_file)?.trim().to_string();
        if !existing.is_empty() {
            return Ok(existing);
        }
    }
    let id = uuid::Uuid::now_v7().to_string();
    atomic_write(&id_file, id.as_bytes())?;
    Ok(id)
}
