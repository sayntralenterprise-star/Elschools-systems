use crate::audit::now_utc;
use crate::backup;
use crate::db::{check_integrity, open_connection};
use crate::error::{EmpError, EmpResult};
use crate::paths::{sha256_bytes, SchoolDataPaths};
use rusqlite::{params, Connection};
use std::path::Path;

#[derive(Debug, Clone, Copy)]
pub struct Migration {
    pub version: i64,
    pub name: &'static str,
    pub sql: &'static str,
}

pub const CORE_MIGRATIONS: &[Migration] = &[
    Migration {
        version: 1,
        name: "initial_sync_ready_schema",
        sql: include_str!("../../../../migrations/V0001__initial_sync_ready_schema.sql"),
    },
    Migration {
        version: 2,
        name: "education_editions_and_finance_full",
        sql: include_str!("../../../../migrations/V0002__education_editions_and_finance_full.sql"),
    },
    Migration {
        version: 3,
        name: "update_history_and_preferences",
        sql: include_str!("../../../../migrations/V0003__update_history_and_preferences.sql"),
    },
    Migration {
        version: 4,
        name: "cloud_sync_state_and_backups",
        sql: include_str!("../../../../migrations/V0004__cloud_sync_state_and_backups.sql"),
    },
    Migration {
        version: 5,
        name: "payroll_and_term_lifecycle",
        sql: include_str!("../../../../migrations/V0005__payroll_and_term_lifecycle.sql"),
    },
];

fn current_applied_versions(conn: &Connection) -> EmpResult<Vec<(i64, String)>> {
    let has_table: i64 = conn.query_row(
        "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = '_schema_migrations'",
        [],
        |r| r.get(0),
    )?;
    if has_table == 0 {
        return Ok(Vec::new());
    }
    let mut stmt =
        conn.prepare("SELECT version, checksum_sha256 FROM _schema_migrations ORDER BY version ASC")?;
    let rows = stmt.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn run_migrations(
    paths: &SchoolDataPaths,
    db_path: &Path,
    migrations: &[Migration],
) -> EmpResult<usize> {
    let db_existed_with_data = db_path.exists() && std::fs::metadata(db_path)?.len() > 0;
    let conn = open_connection(db_path)?;
    let applied = current_applied_versions(&conn)?;

    for (ver, checksum) in &applied {
        if let Some(m) = migrations.iter().find(|m| m.version == *ver) {
            let expected = sha256_bytes(m.sql.as_bytes());
            if expected != *checksum {
                return Err(EmpError::IntegrityFailure {
                    message: format!(
                        "Migration V{:04} ({}) checksum mismatch against applied database.",
                        m.version, m.name
                    ),
                    user_action: "Restore a verified backup or reinstall the matching application version."
                        .into(),
                });
            }
        }
    }

    let pending: Vec<&Migration> = migrations
        .iter()
        .filter(|m| !applied.iter().any(|(v, _)| *v == m.version))
        .collect();

    if pending.is_empty() {
        return Ok(0);
    }

    // UPD-004: Always create and verify a pre_migration snapshot before mutating an existing DB.
    let pre_backup_path = if db_existed_with_data && !applied.is_empty() {
        let _ = conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");
        let backup_dir = paths.backup_tier_dir("pre_migration")?;
        std::fs::create_dir_all(&backup_dir)?;
        let file_name = format!(
            "pre_migration_{}_{}.empbak",
            chrono::Utc::now().format("%Y%m%d_%H%M%S"),
            uuid::Uuid::now_v7()
        );
        let dest = backup_dir.join(file_name);
        backup::create_raw_sqlite_backup(&conn, &dest)?;
        Some(dest)
    } else {
        None
    };

    let mut applied_count = 0usize;
    for m in pending {
        let checksum = sha256_bytes(m.sql.as_bytes());
        let apply_res: EmpResult<()> = (|| {
            conn.execute_batch(&format!("BEGIN IMMEDIATE;\n{}\nCOMMIT;", m.sql))?;
            conn.execute(
                "INSERT INTO _schema_migrations (version, name, checksum_sha256, applied_at)
                 VALUES (?1, ?2, ?3, ?4)",
                params![m.version, m.name, checksum, now_utc()],
            )?;
            let integrity = check_integrity(&conn)?;
            if !integrity.ok {
                return Err(EmpError::IntegrityFailure {
                    message: format!("Post-migration integrity check failed: {:?}", integrity.details),
                    user_action: "Automatic rollback triggered.".into(),
                });
            }
            Ok(())
        })();

        if let Err(err) = apply_res {
            let _ = conn.execute_batch("ROLLBACK;");
            drop(conn);

            if let Some(ref backup_file) = pre_backup_path {
                backup::swap_in_verified_sqlite_file(backup_file, db_path)?;
                return Err(EmpError::MigrationRolledBack {
                    message: format!("V{:04} ({}) failed: {err}", m.version, m.name),
                    user_action: "Your previous database was automatically restored intact from the pre-migration backup.".into(),
                });
            }
            return Err(err);
        }
        applied_count += 1;
    }

    Ok(applied_count)
}
