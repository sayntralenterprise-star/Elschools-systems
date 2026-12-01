use crate::audit::{new_id, now_utc, record_audit_event};
use crate::db::{check_integrity, open_connection, open_readonly};
use crate::error::{EmpError, EmpResult};
use crate::paths::{sha256_file, SchoolDataPaths};
use rusqlite::{backup::Backup, params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::time::Duration;
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupRecordView {
    pub id: String,
    pub tier: String,
    pub file_path: String,
    pub size_bytes: i64,
    pub sha256: String,
    pub integrity_status: String,
    pub is_encrypted: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct ExternalBundleManifest {
    pub format: String,
    pub institution_id: String,
    pub created_at: String,
    pub db_sha256: String,
    pub documents: Vec<BundleDocEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct BundleDocEntry {
    pub archive_path: String,
    pub sha256: String,
}

pub fn create_raw_sqlite_backup(src_conn: &Connection, dest_path: &Path) -> EmpResult<()> {
    if let Some(parent) = dest_path.parent() {
        fs::create_dir_all(parent)?;
    }
    let tmp_path = dest_path.with_extension("tmp.empbak");
    if tmp_path.exists() {
        fs::remove_file(&tmp_path)?;
    }

    {
        let mut dst = Connection::open(&tmp_path)?;
        let backup = Backup::new(src_conn, &mut dst)?;
        backup.run_to_completion(256, Duration::from_millis(10), None)?;
    }

    let verify_conn = open_readonly(&tmp_path)?;
    let report = check_integrity(&verify_conn)?;
    drop(verify_conn);

    if !report.ok {
        let _ = fs::remove_file(&tmp_path);
        return Err(EmpError::IntegrityFailure {
            message: format!("Backup failed integrity verification: {:?}", report.details),
            user_action: "Run a database integrity check before retrying backup.".into(),
        });
    }

    if dest_path.exists() {
        fs::remove_file(dest_path)?;
    }
    fs::rename(&tmp_path, dest_path)?;
    Ok(())
}

pub fn swap_in_verified_sqlite_file(verified_source: &Path, live_db_path: &Path) -> EmpResult<()> {
    let verify_conn = open_readonly(verified_source)?;
    let report = check_integrity(&verify_conn)?;
    drop(verify_conn);
    if !report.ok {
        return Err(EmpError::IntegrityFailure {
            message: format!("Backup file failed integrity check: {:?}", report.details),
            user_action: "Select another verified backup file.".into(),
        });
    }

    if let Some(parent) = live_db_path.parent() {
        fs::create_dir_all(parent)?;
    }

    let staged = live_db_path.with_extension("restore_staged.db");
    fs::copy(verified_source, &staged)?;

    // Remove WAL/SHM sidecars so SQLite never replays stale journal frames onto restored DB.
    let wal = PathBuf::from(format!("{}-wal", live_db_path.display()));
    let shm = PathBuf::from(format!("{}-shm", live_db_path.display()));
    if wal.exists() {
        let _ = fs::remove_file(&wal);
    }
    if shm.exists() {
        let _ = fs::remove_file(&shm);
    }
    if live_db_path.exists() {
        fs::remove_file(live_db_path)?;
    }
    fs::rename(&staged, live_db_path)?;
    Ok(())
}

pub fn create_verified_backup(
    paths: &SchoolDataPaths,
    conn: &Connection,
    institution_id: &str,
    actor_user_id: Option<&str>,
    actor_username: &str,
    origin_installation_id: &str,
    tier: &str,
) -> EmpResult<BackupRecordView> {
    let dir = paths.backup_tier_dir(tier)?;
    fs::create_dir_all(&dir)?;

    let file_name = format!(
        "emp_{}_{}_{}.empbak",
        tier,
        chrono::Utc::now().format("%Y%m%d_%H%M%S"),
        new_id()
    );
    let dest = dir.join(file_name);

    create_raw_sqlite_backup(conn, &dest)?;

    let sha256 = sha256_file(&dest)?;
    let size_bytes = fs::metadata(&dest)?.len() as i64;
    let id = new_id();
    let created_at = now_utc();
    let stored_path = dest.to_string_lossy().to_string();

    conn.execute(
        "INSERT INTO backup_records (
            id, institution_id, tier, file_path, size_bytes, sha256,
            integrity_status, restore_tested_at, is_encrypted, created_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'verified', ?7, 0, ?7)",
        params![id, institution_id, tier, stored_path, size_bytes, sha256, created_at],
    )?;

    let _ = record_audit_event(
        conn,
        institution_id,
        actor_user_id,
        actor_username,
        "create",
        "backup",
        Some(&id),
        &json!({ "tier": tier, "size_bytes": size_bytes, "sha256": sha256 }),
        origin_installation_id,
    );

    prune_tier_backups(&dir, retention_limit(tier))?;

    Ok(BackupRecordView {
        id,
        tier: tier.to_string(),
        file_path: stored_path,
        size_bytes,
        sha256,
        integrity_status: "verified".into(),
        is_encrypted: false,
        created_at,
    })
}

fn retention_limit(tier: &str) -> usize {
    match tier {
        "daily" | "manual" => 14,
        "weekly" => 8,
        "monthly" => 12,
        _ => 10,
    }
}

fn prune_tier_backups(dir: &Path, keep: usize) -> EmpResult<()> {
    let mut entries: Vec<(std::time::SystemTime, PathBuf)> = Vec::new();
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let p = entry.path();
        if p.extension().and_then(|s| s.to_str()) == Some("empbak") {
            let modified = entry
                .metadata()?
                .modified()
                .unwrap_or(std::time::SystemTime::UNIX_EPOCH);
            entries.push((modified, p));
        }
    }
    entries.sort_by_key(|b| std::cmp::Reverse(b.0));
    for (_, old_path) in entries.into_iter().skip(keep) {
        let _ = fs::remove_file(old_path);
    }
    Ok(())
}

pub fn list_backups(conn: &Connection) -> EmpResult<Vec<BackupRecordView>> {
    let mut stmt = conn.prepare(
        "SELECT id, tier, file_path, size_bytes, sha256, integrity_status, is_encrypted, created_at
         FROM backup_records
         ORDER BY created_at DESC
         LIMIT 100",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(BackupRecordView {
            id: r.get(0)?,
            tier: r.get(1)?,
            file_path: r.get(2)?,
            size_bytes: r.get(3)?,
            sha256: r.get(4)?,
            integrity_status: r.get(5)?,
            is_encrypted: r.get::<_, i64>(6)? == 1,
            created_at: r.get(7)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn export_external_bundle(
    paths: &SchoolDataPaths,
    conn: &Connection,
    institution_id: &str,
    actor_user_id: &str,
    actor_username: &str,
    origin_installation_id: &str,
    destination_dir: &Path,
) -> EmpResult<BackupRecordView> {
    fs::create_dir_all(destination_dir)?;
    let staged_db = paths
        .backups_dir()
        .join(format!("staged_ext_{}.empbak", new_id()));
    create_raw_sqlite_backup(conn, &staged_db)?;
    let db_sha256 = sha256_file(&staged_db)?;

    let bundle_name = format!(
        "emp_external_backup_{}_{}.zip",
        chrono::Utc::now().format("%Y%m%d_%H%M%S"),
        new_id()
    );
    let final_zip = destination_dir.join(bundle_name);
    let tmp_zip = final_zip.with_extension("tmp.zip");

    let build_res: EmpResult<()> = (|| {
        let file = File::create(&tmp_zip)?;
        let mut zip = ZipWriter::new(file);
        let opts = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

        zip.start_file("database/school.db", opts)?;
        let db_bytes = fs::read(&staged_db)?;
        zip.write_all(&db_bytes)?;

        let mut doc_entries = Vec::new();
        let docs_root = paths.documents_dir();
        if docs_root.exists() {
            collect_docs_into_zip(&docs_root, &docs_root, &mut zip, opts, &mut doc_entries)?;
        }

        let manifest = ExternalBundleManifest {
            format: "emp-backup-bundle-v1".into(),
            institution_id: institution_id.to_string(),
            created_at: now_utc(),
            db_sha256: db_sha256.clone(),
            documents: doc_entries,
        };
        let manifest_bytes = serde_json::to_vec_pretty(&manifest)?;
        zip.start_file("manifest.json", opts)?;
        zip.write_all(&manifest_bytes)?;
        zip.finish()?;
        Ok(())
    })();

    let _ = fs::remove_file(&staged_db);
    build_res?;

    if final_zip.exists() {
        fs::remove_file(&final_zip)?;
    }
    fs::rename(&tmp_zip, &final_zip)?;

    let zip_sha = sha256_file(&final_zip)?;
    let size_bytes = fs::metadata(&final_zip)?.len() as i64;
    let id = new_id();
    let created_at = now_utc();
    let stored_path = final_zip.to_string_lossy().to_string();

    conn.execute(
        "INSERT INTO backup_records (
            id, institution_id, tier, file_path, size_bytes, sha256,
            integrity_status, restore_tested_at, is_encrypted, created_at
        ) VALUES (?1, ?2, 'external', ?3, ?4, ?5, 'verified', ?6, 0, ?6)",
        params![id, institution_id, stored_path, size_bytes, zip_sha, created_at],
    )?;

    record_audit_event(
        conn,
        institution_id,
        Some(actor_user_id),
        actor_username,
        "export",
        "backup_external",
        Some(&id),
        &json!({ "file_path": stored_path, "sha256": zip_sha }),
        origin_installation_id,
    )?;

    Ok(BackupRecordView {
        id,
        tier: "external".into(),
        file_path: stored_path,
        size_bytes,
        sha256: zip_sha,
        integrity_status: "verified".into(),
        is_encrypted: false,
        created_at,
    })
}

fn collect_docs_into_zip(
    base: &Path,
    dir: &Path,
    zip: &mut ZipWriter<File>,
    opts: SimpleFileOptions,
    entries: &mut Vec<BundleDocEntry>,
) -> EmpResult<()> {
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        if path.is_dir() {
            collect_docs_into_zip(base, &path, zip, opts, entries)?;
        } else if path.is_file() {
            let rel = path
                .strip_prefix(base)
                .map_err(|e| EmpError::Internal(e.to_string()))?;
            let rel_unix = rel.to_string_lossy().replace('\\', "/");
            let archive_path = format!("documents/{rel_unix}");
            let bytes = fs::read(&path)?;
            let digest = crate::paths::sha256_bytes(&bytes);
            zip.start_file(&archive_path, opts)?;
            zip.write_all(&bytes)?;
            entries.push(BundleDocEntry {
                archive_path,
                sha256: digest,
            });
        }
    }
    Ok(())
}

pub fn restore_from_backup_file(
    paths: &SchoolDataPaths,
    source_path: &Path,
    actor_username: &str,
    origin_installation_id: &str,
) -> EmpResult<()> {
    if !source_path.exists() {
        return Err(EmpError::NotFound {
            message: format!("Backup file not found: {}", source_path.display()),
        });
    }

    let is_zip = source_path
        .extension()
        .and_then(|s| s.to_str())
        .map(|s| s.eq_ignore_ascii_case("zip"))
        .unwrap_or(false);

    if is_zip {
        let file = File::open(source_path)?;
        let mut archive = ZipArchive::new(file)?;
        let temp_dir = tempfile_staging_dir(paths)?;

        let restore_res: EmpResult<()> = (|| {
            let manifest: ExternalBundleManifest = {
                let mut mf = archive.by_name("manifest.json")?;
                let mut buf = Vec::new();
                mf.read_to_end(&mut buf)?;
                serde_json::from_slice(&buf)?
            };

            let staged_db = temp_dir.join("school.db");
            {
                let mut db_entry = archive.by_name("database/school.db")?;
                let mut out = File::create(&staged_db)?;
                std::io::copy(&mut db_entry, &mut out)?;
            }
            if sha256_file(&staged_db)? != manifest.db_sha256 {
                return Err(EmpError::IntegrityFailure {
                    message: "Backup bundle database checksum mismatch.".into(),
                    user_action: "Do not use this archive; select another verified backup.".into(),
                });
            }

            let staged_docs = temp_dir.join("documents");
            fs::create_dir_all(&staged_docs)?;
            for doc in &manifest.documents {
                let rel = doc
                    .archive_path
                    .strip_prefix("documents/")
                    .ok_or_else(|| EmpError::validation("Invalid document path in archive"))?;
                if rel.contains("..") || rel.starts_with('/') || rel.contains(':') {
                    return Err(EmpError::validation("Unsafe path inside backup archive"));
                }
                let target = staged_docs.join(rel);
                if let Some(p) = target.parent() {
                    fs::create_dir_all(p)?;
                }
                let mut zf = archive.by_name(&doc.archive_path)?;
                let mut out = File::create(&target)?;
                std::io::copy(&mut zf, &mut out)?;
                if sha256_file(&target)? != doc.sha256 {
                    return Err(EmpError::IntegrityFailure {
                        message: format!("Document checksum mismatch: {}", doc.archive_path),
                        user_action: "Archive is corrupted; choose another backup.".into(),
                    });
                }
            }

            swap_in_verified_sqlite_file(&staged_db, &paths.db_file())?;
            copy_dir_contents(&staged_docs, &paths.documents_dir())?;
            Ok(())
        })();

        let _ = fs::remove_dir_all(&temp_dir);
        restore_res?;
    } else {
        swap_in_verified_sqlite_file(source_path, &paths.db_file())?;
    }

    let conn = open_connection(&paths.db_file())?;
    let inst_id: String = conn
        .query_row(
            "SELECT id FROM institutions WHERE deleted_at IS NULL LIMIT 1",
            [],
            |r| r.get(0),
        )
        .unwrap_or_else(|_| "unknown".into());

    record_audit_event(
        &conn,
        &inst_id,
        None,
        actor_username,
        "restore",
        "database",
        None,
        &json!({ "restored_from": source_path.to_string_lossy() }),
        origin_installation_id,
    )?;

    Ok(())
}

fn tempfile_staging_dir(paths: &SchoolDataPaths) -> EmpResult<PathBuf> {
    let dir = paths.backups_dir().join(format!("restore_tmp_{}", new_id()));
    fs::create_dir_all(&dir)?;
    Ok(dir)
}

fn copy_dir_contents(src: &Path, dst: &Path) -> EmpResult<()> {
    if !src.exists() {
        return Ok(());
    }
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let path = entry.path();
        let target = dst.join(entry.file_name());
        if path.is_dir() {
            copy_dir_contents(&path, &target)?;
        } else if path.is_file() {
            fs::copy(&path, &target)?;
        }
    }
    Ok(())
}
