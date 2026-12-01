use crate::audit::{new_id, now_utc, record_audit_event};
use crate::auth::AuthSession;
use crate::backup::{create_raw_sqlite_backup, swap_in_verified_sqlite_file};
use crate::changelog::get_change_journal_stats;
use crate::db::{check_integrity, open_connection};
use crate::error::{EmpError, EmpResult};
use crate::paths::{sha256_bytes, sha256_file, SchoolDataPaths};
use crate::updates::CURRENT_APP_VERSION;
use argon2::{Algorithm, Argon2, Params, Version};
use rand::rngs::OsRng;
use rand::RngCore;
use ring::aead::{Aad, LessSafeKey, Nonce, UnboundKey, AES_256_GCM};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::fs;
use std::path::Path;
use std::time::Duration;

const MAGIC_HEADER: &[u8; 8] = b"EMPENC01";
const SALT_LEN: usize = 16;
const NONCE_LEN: usize = 12;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CloudStatusView {
    pub api_base_url: String,
    pub configured: bool,
    pub last_push_seq: i64,
    pub last_pull_cursor: i64,
    pub recovery_key_fingerprint: Option<String>,
    pub last_synced_at: Option<String>,
    pub pending_changes: i64,
    pub open_conflicts: Vec<CloudSyncConflictItem>,
    pub cloud_entitlement: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CloudSyncConflictItem {
    pub id: String,
    pub change_id: String,
    pub entity_table: String,
    pub entity_id: String,
    pub server_version: i64,
    pub reason: String,
    pub status: String,
    pub client_payload_json: String,
    pub server_payload_json: String,
    pub resolved_strategy: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CloudBackupSnapshotResult {
    pub encrypted_file_path: String,
    pub plaintext_size_bytes: u64,
    pub ciphertext_size_bytes: u64,
    pub ciphertext_sha256: String,
    pub encryption_algorithm: String,
    pub recovery_key_fingerprint: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CloudStorageUsageView {
    pub backup_bytes_used: i64,
    pub document_bytes_used: i64,
    pub quota_bytes: i64,
    pub percent_used: f64,
    pub alert_level: String,
    pub subscription_status: String,
    pub package_code: String,
    pub grace_ends_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncMutationWire {
    #[serde(skip_serializing)]
    pub local_seq: i64,
    pub change_id: String,
    pub entity_table: String,
    pub entity_id: String,
    pub operation: String,
    pub expected_version: i64,
    pub payload_json: Value,
    pub payload_sha256: String,
    pub occurred_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncPushConflictWire {
    pub conflict_id: String,
    pub change_id: String,
    pub entity_table: String,
    pub entity_id: String,
    pub server_version: i64,
    pub reason: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncPushResultView {
    pub pushed_count: usize,
    pub acked_change_ids: Vec<String>,
    pub conflicts: Vec<SyncPushConflictWire>,
    pub new_cursor: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncPullResultView {
    pub changes_count: usize,
    pub next_cursor: String,
    pub has_more: bool,
}

pub fn generate_recovery_key() -> String {
    let mut raw = [0u8; 24];
    OsRng.fill_bytes(&mut raw);
    let encoded = hex::encode_upper(raw);
    let chunks: Vec<&str> = encoded
        .as_bytes()
        .chunks(6)
        .filter_map(|c| std::str::from_utf8(c).ok())
        .collect();
    format!("EMP-REC-{}", chunks.join("-"))
}

pub fn recovery_key_fingerprint(recovery_key: &str) -> String {
    let full = sha256_bytes(recovery_key.trim().as_bytes());
    format!("sha256:{}", &full[..16])
}

fn derive_backup_key(recovery_key: &str, salt: &[u8; SALT_LEN]) -> EmpResult<[u8; 32]> {
    let trimmed = recovery_key.trim();
    if trimmed.len() < 12 {
        return Err(EmpError::validation(
            "Recovery key must be at least 12 characters.",
        ));
    }
    let argon2 = Argon2::new(
        Algorithm::Argon2id,
        Version::V0x13,
        Params::new(16 * 1024, 2, 1, Some(32))
            .map_err(|e| EmpError::Internal(format!("Argon2 params error: {e}")))?,
    );
    let mut derived = [0u8; 32];
    argon2
        .hash_password_into(trimmed.as_bytes(), salt, &mut derived)
        .map_err(|e| EmpError::Internal(format!("Key derivation error: {e}")))?;
    Ok(derived)
}

/// Client-side zero-knowledge encryption (`BAK-005`):
/// Format: `"EMPENC01" (8B) || salt (16B) || nonce (12B) || AES-256-GCM(ciphertext + 16B tag)`.
pub fn encrypt_backup_bytes(plaintext: &[u8], recovery_key: &str) -> EmpResult<Vec<u8>> {
    let mut salt = [0u8; SALT_LEN];
    let mut nonce_bytes = [0u8; NONCE_LEN];
    OsRng.fill_bytes(&mut salt);
    OsRng.fill_bytes(&mut nonce_bytes);

    let key_bytes = derive_backup_key(recovery_key, &salt)?;
    let unbound = UnboundKey::new(&AES_256_GCM, &key_bytes)
        .map_err(|_| EmpError::Internal("Failed to construct AES-256-GCM key".into()))?;
    let aead_key = LessSafeKey::new(unbound);

    let mut in_out = plaintext.to_vec();
    aead_key
        .seal_in_place_append_tag(
            Nonce::assume_unique_for_key(nonce_bytes),
            Aad::from(*MAGIC_HEADER),
            &mut in_out,
        )
        .map_err(|_| EmpError::Internal("Backup encryption failed".into()))?;

    let mut packet = Vec::with_capacity(MAGIC_HEADER.len() + SALT_LEN + NONCE_LEN + in_out.len());
    packet.extend_from_slice(MAGIC_HEADER);
    packet.extend_from_slice(&salt);
    packet.extend_from_slice(&nonce_bytes);
    packet.extend_from_slice(&in_out);
    Ok(packet)
}

pub fn decrypt_backup_bytes(ciphertext: &[u8], recovery_key: &str) -> EmpResult<Vec<u8>> {
    let header_len = MAGIC_HEADER.len() + SALT_LEN + NONCE_LEN;
    if ciphertext.len() < header_len + 16 || &ciphertext[..8] != MAGIC_HEADER {
        return Err(EmpError::validation(
            "Invalid encrypted cloud backup file header (.empenc).",
        ));
    }

    let mut salt = [0u8; SALT_LEN];
    salt.copy_from_slice(&ciphertext[8..24]);
    let mut nonce_bytes = [0u8; NONCE_LEN];
    nonce_bytes.copy_from_slice(&ciphertext[24..36]);

    let key_bytes = derive_backup_key(recovery_key, &salt)?;
    let unbound = UnboundKey::new(&AES_256_GCM, &key_bytes)
        .map_err(|_| EmpError::Internal("Failed to construct AES-256-GCM key".into()))?;
    let aead_key = LessSafeKey::new(unbound);

    let mut buf = ciphertext[header_len..].to_vec();
    let plain = aead_key
        .open_in_place(
            Nonce::assume_unique_for_key(nonce_bytes),
            Aad::from(*MAGIC_HEADER),
            &mut buf,
        )
        .map_err(|_| EmpError::Unauthorized {
            message: "Encrypted backup authentication failed (wrong Recovery Key or tampered file).".into(),
            user_action: "Verify your institution Backup Recovery Key and retry.".into(),
        })?;

    Ok(plain.to_vec())
}

pub fn create_encrypted_cloud_snapshot(
    paths: &SchoolDataPaths,
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    recovery_key: &str,
) -> EmpResult<CloudBackupSnapshotResult> {
    let dir = paths.backup_tier_dir("daily")?;
    fs::create_dir_all(&dir)?;

    let raw_tmp = dir.join(format!("cloud_raw_{}.tmp.empbak", uuid::Uuid::now_v7()));
    create_raw_sqlite_backup(conn, &raw_tmp)?;
    let raw_bytes = fs::read(&raw_tmp)?;
    let _ = fs::remove_file(&raw_tmp);

    let encrypted = encrypt_backup_bytes(&raw_bytes, recovery_key)?;
    let enc_file = dir.join(format!(
        "emp_cloud_{}_{}.empenc",
        chrono::Utc::now().format("%Y%m%d_%H%M%S"),
        new_id()
    ));
    fs::write(&enc_file, &encrypted)?;

    let ciphertext_sha256 = sha256_file(&enc_file)?;
    let fp = recovery_key_fingerprint(recovery_key);

    let _ = conn.execute(
        "UPDATE cloud_sync_state SET recovery_key_fingerprint = ?1, updated_at = ?2 WHERE institution_id = ?3",
        params![fp, now_utc(), session.institution_id],
    );

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "create",
        "cloud_backup",
        None,
        &json!({
            "action": "encrypted_cloud_snapshot_created",
            "ciphertext_size_bytes": encrypted.len(),
            "ciphertext_sha256": ciphertext_sha256,
            "recovery_key_fingerprint": fp,
        }),
        origin_installation_id,
    )?;

    Ok(CloudBackupSnapshotResult {
        encrypted_file_path: enc_file.to_string_lossy().to_string(),
        plaintext_size_bytes: raw_bytes.len() as u64,
        ciphertext_size_bytes: encrypted.len() as u64,
        ciphertext_sha256,
        encryption_algorithm: "aes-256-gcm".into(),
        recovery_key_fingerprint: fp,
    })
}

pub fn decrypt_and_restore_cloud_snapshot(
    paths: &SchoolDataPaths,
    encrypted_path: &Path,
    recovery_key: &str,
    session: &AuthSession,
    origin_installation_id: &str,
) -> EmpResult<()> {
    if !encrypted_path.exists() {
        return Err(EmpError::validation(format!(
            "Encrypted backup file not found: {}",
            encrypted_path.display()
        )));
    }

    let encrypted_bytes = fs::read(encrypted_path)?;
    let plaintext = decrypt_backup_bytes(&encrypted_bytes, recovery_key)?;

    let temp_restore = paths
        .backups_dir()
        .join(format!("decrypted_restore_{}.empbak", uuid::Uuid::now_v7()));
    fs::write(&temp_restore, &plaintext)?;

    let swap_res = swap_in_verified_sqlite_file(&temp_restore, &paths.db_file());
    let _ = fs::remove_file(&temp_restore);
    swap_res?;

    let conn = open_connection(&paths.db_file())?;
    let report = check_integrity(&conn)?;
    if !report.ok {
        return Err(EmpError::IntegrityFailure {
            message: format!("Restored DB failed integrity check: {:?}", report.details),
            user_action: "Select an earlier verified backup snapshot.".into(),
        });
    }

    record_audit_event(
        &conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "restore",
        "cloud_backup",
        None,
        &json!({
            "action": "encrypted_cloud_snapshot_restored",
            "source_file": encrypted_path.to_string_lossy(),
        }),
        origin_installation_id,
    )?;

    Ok(())
}

pub fn configure_cloud_connection(
    conn: &Connection,
    session: &AuthSession,
    api_base_url: &str,
    installation_jwt: &str,
) -> EmpResult<()> {
    let clean_url = api_base_url.trim().trim_end_matches('/');
    if clean_url.is_empty() {
        return Err(EmpError::validation("Cloud API URL is required."));
    }
    let clean_jwt = installation_jwt.trim();
    if clean_jwt.is_empty() {
        return Err(EmpError::validation("Installation JWT token is required."));
    }

    let now = now_utc();
    let updated = conn.execute(
        "UPDATE cloud_sync_state
         SET api_base_url = ?1, installation_jwt = ?2, updated_at = ?3
         WHERE institution_id = ?4",
        params![clean_url, clean_jwt, now, session.institution_id],
    )?;

    if updated == 0 {
        conn.execute(
            "INSERT INTO cloud_sync_state (
                id, institution_id, api_base_url, installation_jwt,
                last_push_seq, last_pull_cursor, updated_at
            ) VALUES (?1, ?2, ?3, ?4, 0, 0, ?5)",
            params![new_id(), session.institution_id, clean_url, clean_jwt, now],
        )?;
    }

    Ok(())
}

fn load_sync_credentials(conn: &Connection) -> EmpResult<Option<(String, String, i64, i64)>> {
    conn.query_row(
        "SELECT api_base_url, COALESCE(installation_jwt, ''), last_push_seq, last_pull_cursor
         FROM cloud_sync_state LIMIT 1",
        [],
        |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
    )
    .optional()
    .map_err(EmpError::from)
}

pub fn list_local_sync_conflicts(conn: &Connection) -> EmpResult<Vec<CloudSyncConflictItem>> {
    let mut stmt = conn.prepare(
        "SELECT id, change_id, entity_table, entity_id, server_version, reason,
                status, client_payload_json, server_payload_json, resolved_strategy, created_at
         FROM cloud_sync_conflicts
         ORDER BY created_at DESC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(CloudSyncConflictItem {
            id: r.get(0)?,
            change_id: r.get(1)?,
            entity_table: r.get(2)?,
            entity_id: r.get(3)?,
            server_version: r.get(4)?,
            reason: r.get(5)?,
            status: r.get(6)?,
            client_payload_json: r.get(7)?,
            server_payload_json: r.get(8)?,
            resolved_strategy: r.get(9)?,
            created_at: r.get(10)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

struct CloudSyncStateRow {
    api_base_url: String,
    installation_jwt: Option<String>,
    last_push_seq: i64,
    last_pull_cursor: i64,
    recovery_key_fingerprint: Option<String>,
    last_synced_at: Option<String>,
}

pub fn get_cloud_status(conn: &Connection) -> EmpResult<CloudStatusView> {
    let row = conn
        .query_row(
            "SELECT api_base_url, installation_jwt, last_push_seq, last_pull_cursor,
                    recovery_key_fingerprint, last_synced_at
             FROM cloud_sync_state LIMIT 1",
            [],
            |r| {
                Ok(CloudSyncStateRow {
                    api_base_url: r.get(0)?,
                    installation_jwt: r.get(1)?,
                    last_push_seq: r.get(2)?,
                    last_pull_cursor: r.get(3)?,
                    recovery_key_fingerprint: r.get(4)?,
                    last_synced_at: r.get(5)?,
                })
            },
        )
        .optional()?;

    let CloudSyncStateRow {
        api_base_url,
        installation_jwt: jwt,
        last_push_seq,
        last_pull_cursor,
        recovery_key_fingerprint,
        last_synced_at,
    } = row.unwrap_or(CloudSyncStateRow {
        api_base_url: "http://127.0.0.1:8000".into(),
        installation_jwt: None,
        last_push_seq: 0,
        last_pull_cursor: 0,
        recovery_key_fingerprint: None,
        last_synced_at: None,
    });

    let cached_cloud: Option<String> = conn
        .query_row(
            "SELECT cloud_entitlement_json FROM licence_cache LIMIT 1",
            [],
            |r| r.get(0),
        )
        .optional()?
        .flatten();

    let cloud_entitlement: Value = cached_cloud
        .as_deref()
        .and_then(|s| serde_json::from_str(s).ok())
        .unwrap_or_else(|| {
            json!({
                "status": "none",
                "package_code": "none",
                "sync_enabled": false,
                "mobile_access_included": false,
                "storage_limit_bytes": 0,
            })
        });

    let journal = get_change_journal_stats(conn)?;
    let open_conflicts = list_local_sync_conflicts(conn)?
        .into_iter()
        .filter(|c| c.status == "open")
        .collect();

    Ok(CloudStatusView {
        api_base_url,
        configured: jwt.as_deref().map(|s| !s.is_empty()).unwrap_or(false),
        last_push_seq,
        last_pull_cursor,
        recovery_key_fingerprint,
        last_synced_at,
        pending_changes: journal.pending_entries,
        open_conflicts,
        cloud_entitlement,
    })
}

fn require_cloud_creds(conn: &Connection) -> EmpResult<(String, String, i64, i64)> {
    let Some((url, jwt, push_seq, pull_cursor)) = load_sync_credentials(conn)? else {
        return Err(EmpError::validation(
            "Cloud API connection is not configured yet. Save the Cloud API URL and Installation JWT first.",
        ));
    };
    if jwt.trim().is_empty() {
        return Err(EmpError::validation(
            "Installation JWT is missing. Save your Installation JWT before calling Cloud services.",
        ));
    }
    Ok((url, jwt, push_seq, pull_cursor))
}

fn blocking_http() -> EmpResult<reqwest::blocking::Client> {
    reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| EmpError::Internal(format!("HTTP client error: {e}")))
}

pub fn refresh_cloud_entitlements(conn: &Connection) -> EmpResult<Value> {
    let (base, jwt, _, _) = require_cloud_creds(conn)?;
    let resp = blocking_http()?
        .get(format!("{base}/api/v1/cloud/entitlements"))
        .bearer_auth(&jwt)
        .send()
        .map_err(|e| EmpError::validation(format!("Unable to reach Cloud API: {e}")))?;
    if !resp.status().is_success() {
        let code = resp.status();
        let body = resp.text().unwrap_or_default();
        return Err(EmpError::validation(format!(
            "Cloud entitlement fetch failed (HTTP {code}): {body}"
        )));
    }
    let payload: Value = resp
        .json()
        .map_err(|e| EmpError::validation(format!("Invalid Cloud entitlement JSON: {e}")))?;

    let cloud_json = serde_json::to_string(&payload["cloud"])?;
    let ai_json = serde_json::to_string(&payload["ai"])?;
    let now = now_utc();

    let _ = conn.execute(
        "UPDATE licence_cache SET cloud_entitlement_json = ?1, ai_entitlement_json = ?2, entitlement_cached_at = ?3",
        params![cloud_json, ai_json, now],
    );

    Ok(payload)
}

pub fn fetch_cloud_storage_usage(conn: &Connection) -> EmpResult<CloudStorageUsageView> {
    let (base, jwt, _, _) = require_cloud_creds(conn)?;
    let resp = blocking_http()?
        .get(format!("{base}/api/v1/cloud/storage/usage"))
        .bearer_auth(&jwt)
        .send()
        .map_err(|e| EmpError::validation(format!("Unable to reach Cloud API: {e}")))?;
    if !resp.status().is_success() {
        let code = resp.status();
        let body = resp.text().unwrap_or_default();
        return Err(EmpError::validation(format!(
            "Storage usage fetch failed (HTTP {code}): {body}"
        )));
    }
    resp.json::<CloudStorageUsageView>()
        .map_err(|e| EmpError::validation(format!("Invalid storage usage response: {e}")))
}

pub fn build_pending_sync_batch(
    conn: &Connection,
    limit: i64,
) -> EmpResult<Vec<SyncMutationWire>> {
    let mut stmt = conn.prepare(
        "SELECT seq, id, entity_table, entity_id, operation, entity_version, payload_json, payload_sha256, occurred_at
         FROM change_log
         WHERE sync_status = 'pending'
         ORDER BY seq ASC
         LIMIT ?1",
    )?;
    let rows = stmt.query_map([limit], |r| {
        let raw_payload: String = r.get(6)?;
        let parsed: Value = serde_json::from_str(&raw_payload).unwrap_or_else(|_| json!({}));
        Ok(SyncMutationWire {
            local_seq: r.get(0)?,
            change_id: r.get(1)?,
            entity_table: r.get(2)?,
            entity_id: r.get(3)?,
            operation: r.get(4)?,
            expected_version: r.get::<_, i64>(5)?.saturating_sub(1),
            payload_json: parsed,
            payload_sha256: r.get(7)?,
            occurred_at: r.get(8)?,
        })
    })?;
    let mut out = Vec::new();
    for row in rows {
        out.push(row?);
    }
    Ok(out)
}

pub fn apply_push_acknowledgements(
    conn: &Connection,
    institution_id: &str,
    acked_change_ids: &[String],
    conflicts: &[SyncPushConflictWire],
    max_seq: i64,
) -> EmpResult<()> {
    let now = now_utc();
    for cid in acked_change_ids {
        conn.execute(
            "UPDATE change_log SET sync_status = 'acked', synced_at = ?1 WHERE id = ?2",
            params![now, cid],
        )?;
    }
    for c in conflicts {
        conn.execute(
            "UPDATE change_log SET sync_status = 'conflict' WHERE id = ?1",
            params![c.change_id],
        )?;
        let client_payload: String = conn
            .query_row(
                "SELECT payload_json FROM change_log WHERE id = ?1 LIMIT 1",
                [&c.change_id],
                |r| r.get(0),
            )
            .optional()?
            .unwrap_or_else(|| "{}".into());

        conn.execute(
            "INSERT OR IGNORE INTO cloud_sync_conflicts (
                id, institution_id, change_id, entity_table, entity_id,
                server_version, reason, status, client_payload_json, server_payload_json,
                created_at, updated_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'open', ?8, '{}', ?9, ?9)",
            params![
                c.conflict_id,
                institution_id,
                c.change_id,
                c.entity_table,
                c.entity_id,
                c.server_version,
                c.reason,
                client_payload,
                now,
            ],
        )?;
    }

    if max_seq > 0 {
        conn.execute(
            "UPDATE cloud_sync_state SET last_push_seq = MAX(last_push_seq, ?1), last_synced_at = ?2, updated_at = ?2 WHERE institution_id = ?3",
            params![max_seq, now, institution_id],
        )?;
    }

    Ok(())
}

pub fn sync_push_pending(
    conn: &Connection,
    session: &AuthSession,
    installation_id: &str,
) -> EmpResult<SyncPushResultView> {
    let (base, jwt, _, _) = require_cloud_creds(conn)?;
    let batch = build_pending_sync_batch(conn, 200)?;
    if batch.is_empty() {
        let (_, _, _, cur) = require_cloud_creds(conn)?;
        return Ok(SyncPushResultView {
            pushed_count: 0,
            acked_change_ids: Vec::new(),
            conflicts: Vec::new(),
            new_cursor: cur.to_string(),
        });
    }

    let max_seq = batch.iter().map(|m| m.local_seq).max().unwrap_or(0);
    let body = json!({
        "installation_id": installation_id,
        "mutations": batch,
    });
    let resp = blocking_http()?
        .post(format!("{base}/api/v1/sync/push"))
        .bearer_auth(&jwt)
        .header("Idempotency-Key", uuid::Uuid::now_v7().to_string())
        .header("X-App-Platform", "desktop-windows")
        .header("X-App-Version", CURRENT_APP_VERSION)
        .json(&body)
        .send()
        .map_err(|e| EmpError::validation(format!("Sync push failed: {e}")))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().unwrap_or_default();
        return Err(EmpError::validation(format!(
            "Sync push rejected (HTTP {status}): {text}"
        )));
    }

    #[derive(Deserialize)]
    struct ServerPushRes {
        acked_change_ids: Vec<String>,
        conflicts: Vec<SyncPushConflictWire>,
        new_cursor: String,
    }
    let parsed: ServerPushRes = resp
        .json()
        .map_err(|e| EmpError::validation(format!("Invalid sync push JSON: {e}")))?;

    apply_push_acknowledgements(
        conn,
        &session.institution_id,
        &parsed.acked_change_ids,
        &parsed.conflicts,
        max_seq,
    )?;

    Ok(SyncPushResultView {
        pushed_count: batch.len(),
        acked_change_ids: parsed.acked_change_ids,
        conflicts: parsed.conflicts,
        new_cursor: parsed.new_cursor,
    })
}

pub fn sync_pull_changes(conn: &Connection, session: &AuthSession) -> EmpResult<SyncPullResultView> {
    let (base, jwt, _, last_cursor) = require_cloud_creds(conn)?;
    let resp = blocking_http()?
        .get(format!("{base}/api/v1/sync/pull?cursor={last_cursor}&limit=500"))
        .bearer_auth(&jwt)
        .header("X-App-Platform", "desktop-windows")
        .header("X-App-Version", CURRENT_APP_VERSION)
        .send()
        .map_err(|e| EmpError::validation(format!("Sync pull failed: {e}")))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().unwrap_or_default();
        return Err(EmpError::validation(format!(
            "Sync pull rejected (HTTP {status}): {text}"
        )));
    }

    #[derive(Deserialize)]
    struct ServerPullRes {
        changes: Vec<Value>,
        next_cursor: String,
        has_more: bool,
    }
    let parsed: ServerPullRes = resp
        .json()
        .map_err(|e| EmpError::validation(format!("Invalid sync pull JSON: {e}")))?;

    let next_num: i64 = parsed.next_cursor.parse().unwrap_or(last_cursor);
    let now = now_utc();
    conn.execute(
        "UPDATE cloud_sync_state SET last_pull_cursor = MAX(last_pull_cursor, ?1), last_synced_at = ?2, updated_at = ?2 WHERE institution_id = ?3",
        params![next_num, now, session.institution_id],
    )?;

    Ok(SyncPullResultView {
        changes_count: parsed.changes.len(),
        next_cursor: parsed.next_cursor,
        has_more: parsed.has_more,
    })
}

pub fn resolve_sync_conflict(
    conn: &Connection,
    conflict_id: &str,
    strategy: &str,
) -> EmpResult<()> {
    if !matches!(strategy, "keep_server" | "accept_client") {
        return Err(EmpError::validation(
            "Conflict resolution strategy must be 'keep_server' or 'accept_client'.",
        ));
    }

    if let Some((base, jwt, _, _)) = load_sync_credentials(conn)? {
        if !jwt.trim().is_empty() {
            let resp = blocking_http()?
                .post(format!("{base}/api/v1/sync/conflicts/{conflict_id}/resolve"))
                .bearer_auth(&jwt)
                .json(&json!({ "strategy": strategy }))
                .send()
                .map_err(|e| EmpError::validation(format!("Remote conflict resolution failed: {e}")))?;
            if !resp.status().is_success() && resp.status().as_u16() != 404 {
                let st = resp.status();
                let text = resp.text().unwrap_or_default();
                return Err(EmpError::validation(format!(
                    "Cloud conflict resolution returned HTTP {st}: {text}"
                )));
            }
        }
    }

    conn.execute(
        "UPDATE cloud_sync_conflicts
         SET status = 'resolved', resolved_strategy = ?1, updated_at = ?2
         WHERE id = ?3",
        params![strategy, now_utc(), conflict_id],
    )?;
    Ok(())
}
