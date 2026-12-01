use crate::audit::{new_id, now_utc, record_audit_event};
use crate::auth::AuthSession;
use crate::backup::{self, create_verified_backup, swap_in_verified_sqlite_file};
use crate::db::{check_integrity, open_connection};
use crate::error::{EmpError, EmpResult};
use crate::licensing::canonical_sorted_json;
use crate::paths::{atomic_write, sha256_file, SchoolDataPaths};
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use ed25519_dalek::{Signature, Signer, SigningKey, VerifyingKey};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::cmp::Ordering;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};
use std::time::Duration;
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

pub const CURRENT_APP_VERSION: &str = env!("CARGO_PKG_VERSION");
pub const CURRENT_PLATFORM: &str = "windows-x86_64";
pub const CURRENT_SCHEMA_VERSION: u32 = 4;

/// Dedicated release verifying public key ID (ADM-003). Separate from licensing keys.
pub const UPD_DEV_KEY_ID: &str = "emp-upd-ed25519-dev-01";
pub const UPD_DEV_PUBLIC_KEY_B64: &str = "NlurNiJBAq3XccRdiEiYnXrANpAykVqOGKndAzZLDzc=";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct UnsignedReleaseManifest {
    pub version: String,
    pub channel: String,
    pub platform: String,
    pub min_os: String,
    pub min_schema_version: u32,
    pub download_url: String,
    pub sha256: String,
    pub size_bytes: u64,
    pub release_notes_md: String,
    pub published_at: String,
    pub key_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ReleaseManifest {
    pub version: String,
    pub channel: String,
    pub platform: String,
    pub min_os: String,
    pub min_schema_version: u32,
    pub download_url: String,
    pub sha256: String,
    pub size_bytes: u64,
    #[serde(default)]
    pub release_notes_md: String,
    pub published_at: String,
    pub key_id: String,
    pub signature: String,
    #[serde(default)]
    pub update_available: Option<bool>,
}

impl ReleaseManifest {
    pub fn to_unsigned(&self) -> UnsignedReleaseManifest {
        UnsignedReleaseManifest {
            version: self.version.clone(),
            channel: self.channel.clone(),
            platform: self.platform.clone(),
            min_os: self.min_os.clone(),
            min_schema_version: self.min_schema_version,
            download_url: self.download_url.clone(),
            sha256: self.sha256.to_ascii_lowercase(),
            size_bytes: self.size_bytes,
            release_notes_md: self.release_notes_md.clone(),
            published_at: self.published_at.clone(),
            key_id: self.key_id.clone(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdatePreferences {
    pub channel: String,
    pub auto_check: bool,
    pub api_base_url: String,
}

impl Default for UpdatePreferences {
    fn default() -> Self {
        Self {
            channel: "stable".into(),
            auto_check: true,
            api_base_url: "http://127.0.0.1:8000".into(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateHistoryItem {
    pub id: String,
    pub from_version: String,
    pub to_version: String,
    pub channel: String,
    pub source_mode: String,
    pub package_sha256: String,
    pub pre_backup_path: Option<String>,
    pub staged_artifact_path: Option<String>,
    pub status: String,
    pub release_notes_md: Option<String>,
    pub error_message: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateCheckResult {
    pub current_version: String,
    pub update_available: bool,
    pub manifest: ReleaseManifest,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PendingInstallHandoff {
    pub history_id: String,
    pub from_version: String,
    pub to_version: String,
    pub channel: String,
    pub staged_artifact_path: String,
    pub package_sha256: String,
    pub pre_backup_path: String,
    pub prepared_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateStatusView {
    pub current_version: String,
    pub current_schema_version: u32,
    pub platform: String,
    pub updates_entitlement: String,
    pub preferences: UpdatePreferences,
    pub history: Vec<UpdateHistoryItem>,
    pub pending_install: Option<PendingInstallHandoff>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct SemverParts<'a> {
    major: u64,
    minor: u64,
    patch: u64,
    prerelease: Option<&'a str>,
}

fn parse_semver(raw: &str) -> EmpResult<SemverParts<'_>> {
    let trimmed = raw.trim().trim_start_matches('v');
    let (core, prerelease) = match trimmed.split_once('-') {
        Some((c, pre)) if !pre.is_empty() => (c, Some(pre)),
        Some((_, _)) => {
            return Err(EmpError::validation(format!(
                "Invalid SemVer pre-release tag: {raw}"
            )))
        }
        None => (trimmed, None),
    };
    let mut parts = core.split('.');
    let parse_num = |s: Option<&str>| -> EmpResult<u64> {
        s.ok_or_else(|| EmpError::validation(format!("Invalid SemVer version: {raw}")))?
            .parse::<u64>()
            .map_err(|_| EmpError::validation(format!("Invalid SemVer number: {raw}")))
    };
    let major = parse_num(parts.next())?;
    let minor = parse_num(parts.next())?;
    let patch = parse_num(parts.next())?;
    if parts.next().is_some() {
        return Err(EmpError::validation(format!(
            "Invalid SemVer version (too many segments): {raw}"
        )));
    }
    Ok(SemverParts {
        major,
        minor,
        patch,
        prerelease,
    })
}

pub fn compare_semver(a: &str, b: &str) -> EmpResult<Ordering> {
    let pa = parse_semver(a)?;
    let pb = parse_semver(b)?;
    let core_ord = (pa.major, pa.minor, pa.patch).cmp(&(pb.major, pb.minor, pb.patch));
    if core_ord != Ordering::Equal {
        return Ok(core_ord);
    }
    match (pa.prerelease, pb.prerelease) {
        (None, None) => Ok(Ordering::Equal),
        (None, Some(_)) => Ok(Ordering::Greater),
        (Some(_), None) => Ok(Ordering::Less),
        (Some(pre_a), Some(pre_b)) => {
            for (ia, ib) in pre_a.split('.').zip(pre_b.split('.')) {
                let ord = match (ia.parse::<u64>(), ib.parse::<u64>()) {
                    (Ok(na), Ok(nb)) => na.cmp(&nb),
                    _ => ia.cmp(ib),
                };
                if ord != Ordering::Equal {
                    return Ok(ord);
                }
            }
            Ok(pre_a.split('.').count().cmp(&pre_b.split('.').count()))
        }
    }
}

pub fn canonical_manifest_json(unsigned: &UnsignedReleaseManifest) -> EmpResult<String> {
    canonical_sorted_json(unsigned)
}

pub fn lookup_release_public_key(key_id: &str) -> EmpResult<VerifyingKey> {
    let b64 = match key_id {
        UPD_DEV_KEY_ID => UPD_DEV_PUBLIC_KEY_B64,
        other => {
            return Err(EmpError::validation(format!(
                "Unrecognized release signing key_id: {other}"
            )))
        }
    };
    let raw = B64
        .decode(b64)
        .map_err(|e| EmpError::Internal(format!("Release public key decode error: {e}")))?;
    let key_bytes: [u8; 32] = raw
        .try_into()
        .map_err(|_| EmpError::Internal("Release Ed25519 public key must be 32 bytes".into()))?;
    VerifyingKey::from_bytes(&key_bytes)
        .map_err(|e| EmpError::Internal(format!("Invalid release Ed25519 public key: {e}")))
}

pub fn sign_release_manifest_with_seed(
    unsigned: &UnsignedReleaseManifest,
    seed: &[u8; 32],
) -> EmpResult<ReleaseManifest> {
    let mut normalized = unsigned.clone();
    normalized.sha256 = normalized.sha256.to_ascii_lowercase();
    let canonical = canonical_manifest_json(&normalized)?;
    let signing_key = SigningKey::from_bytes(seed);
    let sig = signing_key.sign(canonical.as_bytes());
    Ok(ReleaseManifest {
        version: normalized.version,
        channel: normalized.channel,
        platform: normalized.platform,
        min_os: normalized.min_os,
        min_schema_version: normalized.min_schema_version,
        download_url: normalized.download_url,
        sha256: normalized.sha256,
        size_bytes: normalized.size_bytes,
        release_notes_md: normalized.release_notes_md,
        published_at: normalized.published_at,
        key_id: normalized.key_id,
        signature: B64.encode(sig.to_bytes()),
        update_available: None,
    })
}

pub fn verify_release_manifest(manifest: &ReleaseManifest) -> EmpResult<()> {
    let key = lookup_release_public_key(&manifest.key_id)?;
    verify_release_manifest_with_key(manifest, &key)
}

pub fn verify_release_manifest_with_key(
    manifest: &ReleaseManifest,
    verifying_key: &VerifyingKey,
) -> EmpResult<()> {
    let _ = parse_semver(&manifest.version)?;
    if !matches!(manifest.channel.as_str(), "stable" | "beta") {
        return Err(EmpError::validation("Release channel must be 'stable' or 'beta'."));
    }
    if manifest.platform != CURRENT_PLATFORM {
        return Err(EmpError::validation(format!(
            "Unsupported release platform '{}' for this workstation ({CURRENT_PLATFORM}).",
            manifest.platform
        )));
    }
    if manifest.size_bytes == 0
        || manifest.sha256.len() != 64
        || !manifest.sha256.chars().all(|c| c.is_ascii_hexdigit())
    {
        return Err(EmpError::validation(
            "Release manifest must include a valid 64-char SHA-256 checksum and positive size.",
        ));
    }
    if manifest.min_schema_version > CURRENT_SCHEMA_VERSION {
        return Err(EmpError::validation(format!(
            "Release requires minimum schema version {} (current schema is {CURRENT_SCHEMA_VERSION}). Upgrade intermediate versions first.",
            manifest.min_schema_version
        )));
    }

    let sig_bytes = B64
        .decode(manifest.signature.trim())
        .map_err(|_| EmpError::validation("Release manifest signature is not valid Base64."))?;
    let sig_arr: [u8; 64] = sig_bytes
        .try_into()
        .map_err(|_| EmpError::validation("Release Ed25519 signature must be 64 bytes."))?;
    let signature = Signature::from_bytes(&sig_arr);
    let canonical = canonical_manifest_json(&manifest.to_unsigned())?;

    verifying_key
        .verify_strict(canonical.as_bytes(), &signature)
        .map_err(|_| EmpError::Unauthorized {
            message: "Release manifest Ed25519 signature verification failed.".into(),
            user_action: "Do not install unverified packages. Download an official release or .emp-upd bundle.".into(),
        })
}

/// Packages a signed `ReleaseManifest` and binary installer payload into a `.emp-upd` USB ZIP bundle.
pub fn build_signed_offline_package(
    manifest: &ReleaseManifest,
    payload_filename: &str,
    payload_bytes: &[u8],
    dest_emp_upd: &Path,
) -> EmpResult<()> {
    if payload_filename.is_empty()
        || payload_filename.contains('/')
        || payload_filename.contains('\\')
    {
        return Err(EmpError::validation("Payload filename must be a plain filename."));
    }
    if let Some(parent) = dest_emp_upd.parent() {
        fs::create_dir_all(parent)?;
    }
    let f = File::create(dest_emp_upd)?;
    let mut writer = ZipWriter::new(f);
    let opts = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

    writer.start_file("manifest.json", opts)?;
    writer.write_all(serde_json::to_string_pretty(manifest)?.as_bytes())?;

    writer.start_file(format!("payload/{payload_filename}"), opts)?;
    writer.write_all(payload_bytes)?;
    writer.finish()?;
    Ok(())
}

pub fn get_update_preferences(conn: &Connection) -> EmpResult<UpdatePreferences> {
    let existing: Option<String> = conn
        .query_row(
            "SELECT value_json FROM settings
             WHERE scope = 'system' AND COALESCE(scope_id, '') = '' AND key = 'update_preferences' AND deleted_at IS NULL
             LIMIT 1",
            [],
            |r| r.get(0),
        )
        .optional()?;

    match existing {
        Some(raw) => serde_json::from_str::<UpdatePreferences>(&raw).map_err(EmpError::from),
        None => Ok(UpdatePreferences::default()),
    }
}

pub fn save_update_preferences(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    prefs: &UpdatePreferences,
) -> EmpResult<UpdatePreferences> {
    if !matches!(prefs.channel.as_str(), "stable" | "beta") {
        return Err(EmpError::validation("Update channel must be 'stable' or 'beta'."));
    }
    let clean = UpdatePreferences {
        channel: prefs.channel.clone(),
        auto_check: prefs.auto_check,
        api_base_url: prefs.api_base_url.trim().trim_end_matches('/').to_string(),
    };
    let val_json = serde_json::to_string(&clean)?;
    let now = now_utc();

    let updated = conn.execute(
        "UPDATE settings SET value_json = ?1, updated_at = ?2, version = version + 1
         WHERE institution_id = ?3 AND scope = 'system' AND COALESCE(scope_id, '') = ''
           AND key = 'update_preferences' AND deleted_at IS NULL",
        params![val_json, now, session.institution_id],
    )?;

    if updated == 0 {
        conn.execute(
            "INSERT INTO settings (
                id, institution_id, scope, scope_id, key, value_json,
                created_at, updated_at, version, origin_installation_id
            ) VALUES (?1, ?2, 'system', NULL, 'update_preferences', ?3, ?4, ?4, 1, ?5)",
            params![
                new_id(),
                session.institution_id,
                val_json,
                now,
                origin_installation_id
            ],
        )?;
    }

    Ok(clean)
}

pub fn list_update_history(conn: &Connection) -> EmpResult<Vec<UpdateHistoryItem>> {
    let mut stmt = conn.prepare(
        "SELECT id, from_version, to_version, channel, source_mode, package_sha256,
                pre_backup_path, staged_artifact_path, status, release_notes_md,
                error_message, created_at, updated_at
         FROM update_history
         ORDER BY created_at DESC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(UpdateHistoryItem {
            id: r.get(0)?,
            from_version: r.get(1)?,
            to_version: r.get(2)?,
            channel: r.get(3)?,
            source_mode: r.get(4)?,
            package_sha256: r.get(5)?,
            pre_backup_path: r.get(6)?,
            staged_artifact_path: r.get(7)?,
            status: r.get(8)?,
            release_notes_md: r.get(9)?,
            error_message: r.get(10)?,
            created_at: r.get(11)?,
            updated_at: r.get(12)?,
        })
    })?;
    let mut out = Vec::new();
    for row in rows {
        out.push(row?);
    }
    Ok(out)
}

pub fn get_update_status(paths: &SchoolDataPaths, conn: &Connection) -> EmpResult<UpdateStatusView> {
    let preferences = get_update_preferences(conn)?;
    let history = list_update_history(conn)?;
    let handoff_path = paths.pending_install_file();
    let pending_install = if handoff_path.exists() {
        let raw = fs::read_to_string(&handoff_path)?;
        serde_json::from_str::<PendingInstallHandoff>(&raw).ok()
    } else {
        None
    };

    Ok(UpdateStatusView {
        current_version: CURRENT_APP_VERSION.into(),
        current_schema_version: CURRENT_SCHEMA_VERSION,
        platform: CURRENT_PLATFORM.into(),
        updates_entitlement: "lifetime".into(),
        preferences,
        history,
        pending_install,
    })
}

/// Checks the Cloud API for a signed release manifest without verifying any Cloud/AI subscription (UPD-006).
pub fn check_for_updates(
    conn: &Connection,
    api_base_url: Option<&str>,
    channel: Option<&str>,
) -> EmpResult<UpdateCheckResult> {
    let prefs = get_update_preferences(conn)?;
    let base = api_base_url
        .map(|s| s.trim().trim_end_matches('/').to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or(prefs.api_base_url);
    let ch = channel
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(&prefs.channel)
        .to_string();
    if !matches!(ch.as_str(), "stable" | "beta") {
        return Err(EmpError::validation("Update channel must be 'stable' or 'beta'."));
    }

    let url = format!(
        "{base}/api/v1/updates/manifest?channel={ch}&platform={CURRENT_PLATFORM}&current_version={CURRENT_APP_VERSION}"
    );
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| EmpError::Internal(format!("HTTP client error: {e}")))?;
    let resp = client.get(&url).send().map_err(|e| {
        EmpError::validation(format!(
            "Unable to reach update server at {base}: {e}. Use offline USB .emp-upd installation if offline."
        ))
    })?;

    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().unwrap_or_default();
        return Err(EmpError::validation(format!(
            "Update check returned HTTP {status}: {text}"
        )));
    }

    let manifest: ReleaseManifest = resp.json().map_err(|e| {
        EmpError::validation(format!("Invalid release manifest JSON from server: {e}"))
    })?;
    verify_release_manifest(&manifest)?;

    let update_available =
        compare_semver(&manifest.version, CURRENT_APP_VERSION)? == Ordering::Greater;

    Ok(UpdateCheckResult {
        current_version: CURRENT_APP_VERSION.into(),
        update_available,
        manifest,
    })
}

struct NewUpdateHistory<'a> {
    to_version: &'a str,
    channel: &'a str,
    source_mode: &'a str,
    package_sha256: &'a str,
    staged_artifact_path: Option<&'a str>,
    status: &'a str,
    release_notes_md: Option<&'a str>,
    error_message: Option<&'a str>,
}

fn insert_update_history(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    row: &NewUpdateHistory<'_>,
) -> EmpResult<UpdateHistoryItem> {
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO update_history (
            id, institution_id, from_version, to_version, channel, source_mode,
            package_sha256, pre_backup_path, staged_artifact_path, status,
            release_notes_md, error_message, actor_user_id, created_at, updated_at, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, NULL, ?8, ?9, ?10, ?11, ?12, ?13, ?13, ?14)",
        params![
            id,
            session.institution_id,
            CURRENT_APP_VERSION,
            row.to_version,
            row.channel,
            row.source_mode,
            row.package_sha256,
            row.staged_artifact_path,
            row.status,
            row.release_notes_md,
            row.error_message,
            session.user_id,
            now,
            origin_installation_id,
        ],
    )?;

    Ok(UpdateHistoryItem {
        id,
        from_version: CURRENT_APP_VERSION.into(),
        to_version: row.to_version.into(),
        channel: row.channel.into(),
        source_mode: row.source_mode.into(),
        package_sha256: row.package_sha256.into(),
        pre_backup_path: None,
        staged_artifact_path: row.staged_artifact_path.map(ToString::to_string),
        status: row.status.into(),
        release_notes_md: row.release_notes_md.map(ToString::to_string),
        error_message: row.error_message.map(ToString::to_string),
        created_at: now.clone(),
        updated_at: now,
    })
}

struct StageTarget<'a> {
    temp_file: &'a Path,
    manifest: &'a ReleaseManifest,
    source_mode: &'a str,
}

fn quarantine_corrupt_artifact(
    paths: &SchoolDataPaths,
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    target: &StageTarget<'_>,
    reason: &str,
) -> EmpResult<UpdateHistoryItem> {
    fs::create_dir_all(paths.updates_quarantine_dir())?;
    let quarantine_name = format!(
        "quarantined_{}_{}.bin",
        target.manifest.version,
        uuid::Uuid::now_v7()
    );
    let q_path = paths.updates_quarantine_dir().join(quarantine_name);
    if target.temp_file.exists() {
        let _ = fs::rename(target.temp_file, &q_path).or_else(|_| {
            fs::copy(target.temp_file, &q_path)?;
            fs::remove_file(target.temp_file)
        });
    }
    let q_str = q_path.to_string_lossy().to_string();
    let item = insert_update_history(
        conn,
        session,
        origin_installation_id,
        &NewUpdateHistory {
            to_version: &target.manifest.version,
            channel: &target.manifest.channel,
            source_mode: target.source_mode,
            package_sha256: &target.manifest.sha256,
            staged_artifact_path: Some(&q_str),
            status: "quarantined",
            release_notes_md: Some(&target.manifest.release_notes_md),
            error_message: Some(reason),
        },
    )?;

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "update",
        "update_history",
        Some(&item.id),
        &json!({
            "action": "update_quarantined",
            "version": target.manifest.version,
            "source_mode": target.source_mode,
            "reason": reason,
            "quarantine_path": q_str,
        }),
        origin_installation_id,
    )?;

    Ok(item)
}

fn verify_and_finalize_staged_artifact(
    paths: &SchoolDataPaths,
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    target: &StageTarget<'_>,
) -> EmpResult<UpdateHistoryItem> {
    let manifest = target.manifest;
    let temp_payload_path = target.temp_file;
    let source_mode = target.source_mode;
    let actual_size = fs::metadata(temp_payload_path)?.len();
    let actual_sha = sha256_file(temp_payload_path)?.to_ascii_lowercase();
    let expected_sha = manifest.sha256.to_ascii_lowercase();

    if actual_size != manifest.size_bytes || actual_sha != expected_sha {
        let reason = format!(
            "Artifact checksum/size mismatch (expected size={} sha={}, got size={} sha={actual_sha}).",
            manifest.size_bytes, expected_sha, actual_size
        );
        quarantine_corrupt_artifact(
            paths,
            conn,
            session,
            origin_installation_id,
            target,
            &reason,
        )?;
        return Err(EmpError::IntegrityFailure {
            message: reason,
            user_action: "The downloaded/USB file failed integrity verification and was quarantined. Re-download from official EMP releases.".into(),
        });
    }

    fs::create_dir_all(paths.updates_staging_dir())?;
    let safe_file_name = format!(
        "emp-{}-{}-{}.bin",
        manifest.version,
        manifest.channel,
        uuid::Uuid::now_v7()
    );
    let staged_path = paths.updates_staging_dir().join(safe_file_name);
    if staged_path.exists() {
        fs::remove_file(&staged_path)?;
    }
    fs::rename(temp_payload_path, &staged_path)?;
    let staged_str = staged_path.to_string_lossy().to_string();

    let item = insert_update_history(
        conn,
        session,
        origin_installation_id,
        &NewUpdateHistory {
            to_version: &manifest.version,
            channel: &manifest.channel,
            source_mode,
            package_sha256: &expected_sha,
            staged_artifact_path: Some(&staged_str),
            status: "verified",
            release_notes_md: Some(&manifest.release_notes_md),
            error_message: None,
        },
    )?;

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "update",
        "update_history",
        Some(&item.id),
        &json!({
            "action": "update_staged_verified",
            "version": manifest.version,
            "channel": manifest.channel,
            "source_mode": source_mode,
            "sha256": expected_sha,
        }),
        origin_installation_id,
    )?;

    Ok(item)
}

pub fn download_and_stage_update(
    paths: &SchoolDataPaths,
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    manifest: &ReleaseManifest,
) -> EmpResult<UpdateHistoryItem> {
    verify_release_manifest(manifest)?;
    if compare_semver(&manifest.version, CURRENT_APP_VERSION)? != Ordering::Greater {
        return Err(EmpError::validation(format!(
            "Target version {} is not newer than current version {CURRENT_APP_VERSION}.",
            manifest.version
        )));
    }

    fs::create_dir_all(paths.updates_staging_dir())?;
    let temp_path = paths
        .updates_staging_dir()
        .join(format!("download_{}.part", uuid::Uuid::now_v7()));

    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(120))
        .build()
        .map_err(|e| EmpError::Internal(format!("HTTP client error: {e}")))?;
    let mut resp = client.get(&manifest.download_url).send().map_err(|e| {
        EmpError::validation(format!("Failed to download update package: {e}"))
    })?;
    if !resp.status().is_success() {
        return Err(EmpError::validation(format!(
            "Update download failed with HTTP {}",
            resp.status()
        )));
    }

    {
        let mut out = File::create(&temp_path)?;
        resp.copy_to(&mut out)
            .map_err(|e| EmpError::Internal(format!("Failed writing update download: {e}")))?;
        out.sync_all()?;
    }

    verify_and_finalize_staged_artifact(
        paths,
        conn,
        session,
        origin_installation_id,
        &StageTarget {
            temp_file: &temp_path,
            manifest,
            source_mode: "online",
        },
    )
}

fn validate_safe_archive_member(name: &str) -> EmpResult<()> {
    let p = Path::new(name);
    for comp in p.components() {
        match comp {
            Component::Normal(_) => {}
            _ => {
                return Err(EmpError::validation(format!(
                    "Disallowed path in .emp-upd archive: {name}"
                )));
            }
        }
    }
    Ok(())
}

pub fn stage_offline_update_package(
    paths: &SchoolDataPaths,
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    package_path: &Path,
) -> EmpResult<UpdateHistoryItem> {
    if !package_path.exists() {
        return Err(EmpError::validation(format!(
            "Offline update package not found: {}",
            package_path.display()
        )));
    }

    let file = File::open(package_path)?;
    let mut archive = ZipArchive::new(file)
        .map_err(|e| EmpError::validation(format!("Invalid .emp-upd archive: {e}")))?;

    let mut manifest_bytes = Vec::new();
    let mut payload_entry_name: Option<String> = None;

    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| EmpError::validation(format!("Malformed .emp-upd entry: {e}")))?;
        let name = entry.name().to_string();
        validate_safe_archive_member(&name)?;
        if entry.is_dir() {
            continue;
        }
        if name == "manifest.json" {
            entry.read_to_end(&mut manifest_bytes)?;
        } else if name.starts_with("payload/") {
            if payload_entry_name.is_some() {
                return Err(EmpError::validation(
                    "Offline .emp-upd package must contain exactly one payload file.",
                ));
            }
            payload_entry_name = Some(name);
        }
    }

    if manifest_bytes.is_empty() {
        return Err(EmpError::validation(
            "Offline .emp-upd package is missing manifest.json.",
        ));
    }
    let payload_name = payload_entry_name.ok_or_else(|| {
        EmpError::validation("Offline .emp-upd package is missing payload binary.")
    })?;

    let manifest: ReleaseManifest = serde_json::from_slice(&manifest_bytes).map_err(|e| {
        EmpError::validation(format!("Malformed manifest.json in .emp-upd: {e}"))
    })?;
    verify_release_manifest(&manifest)?;
    if compare_semver(&manifest.version, CURRENT_APP_VERSION)? != Ordering::Greater {
        return Err(EmpError::validation(format!(
            "Package version {} is not newer than current version {CURRENT_APP_VERSION}.",
            manifest.version
        )));
    }

    fs::create_dir_all(paths.updates_staging_dir())?;
    let temp_payload = paths
        .updates_staging_dir()
        .join(format!("usb_payload_{}.part", uuid::Uuid::now_v7()));
    {
        let mut payload_entry = archive
            .by_name(&payload_name)
            .map_err(|e| EmpError::validation(format!("Unable to read payload from .emp-upd: {e}")))?;
        let mut out = File::create(&temp_payload)?;
        std::io::copy(&mut payload_entry, &mut out)?;
        out.sync_all()?;
    }

    verify_and_finalize_staged_artifact(
        paths,
        conn,
        session,
        origin_installation_id,
        &StageTarget {
            temp_file: &temp_payload,
            manifest: &manifest,
            source_mode: "offline_usb",
        },
    )
}

/// Creates a verified SQLite pre_migration backup and writes an atomic install handoff descriptor (UPD-003, UPD-004).
pub fn prepare_safe_update_install(
    paths: &SchoolDataPaths,
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    history_id: &str,
) -> EmpResult<UpdateHistoryItem> {
    let item = list_update_history(conn)?
        .into_iter()
        .find(|h| h.id == history_id)
        .ok_or_else(|| EmpError::validation("Staged update history record not found."))?;

    if item.status != "verified" && item.status != "pre_backup_ready" {
        return Err(EmpError::validation(format!(
            "Update record status '{}' cannot be prepared for installation.",
            item.status
        )));
    }

    let staged_str = item
        .staged_artifact_path
        .clone()
        .ok_or_else(|| EmpError::validation("Staged update artifact path is missing."))?;
    let staged_path = PathBuf::from(&staged_str);
    if !staged_path.exists() {
        return Err(EmpError::validation(
            "Staged update artifact file no longer exists on disk.",
        ));
    }

    let current_sha = sha256_file(&staged_path)?.to_ascii_lowercase();
    if current_sha != item.package_sha256.to_ascii_lowercase() {
        return Err(EmpError::IntegrityFailure {
            message: "Staged update artifact hash changed prior to installation.".into(),
            user_action: "Re-verify or re-stage the update package before installing.".into(),
        });
    }

    let backup_record = create_verified_backup(
        paths,
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        origin_installation_id,
        "pre_migration",
    )?;

    let now = now_utc();
    conn.execute(
        "UPDATE update_history SET pre_backup_path = ?1, status = 'pre_backup_ready', updated_at = ?2 WHERE id = ?3",
        params![backup_record.file_path, now, item.id],
    )?;

    let handoff = PendingInstallHandoff {
        history_id: item.id.clone(),
        from_version: item.from_version.clone(),
        to_version: item.to_version.clone(),
        channel: item.channel.clone(),
        staged_artifact_path: staged_str,
        package_sha256: item.package_sha256.clone(),
        pre_backup_path: backup_record.file_path.clone(),
        prepared_at: now.clone(),
    };
    atomic_write(
        &paths.pending_install_file(),
        serde_json::to_string_pretty(&handoff)?.as_bytes(),
    )?;

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "migration",
        "update_history",
        Some(&item.id),
        &json!({
            "action": "pre_update_backup_ready",
            "to_version": item.to_version,
            "pre_backup_path": backup_record.file_path,
        }),
        origin_installation_id,
    )?;

    list_update_history(conn)?
        .into_iter()
        .find(|h| h.id == history_id)
        .ok_or_else(|| EmpError::Internal("Updated history row disappeared".into()))
}

/// Restores the verified pre-update SQLite snapshot and records the rollback event (UPD-004).
pub fn rollback_pre_update_backup(
    paths: &SchoolDataPaths,
    session: &AuthSession,
    origin_installation_id: &str,
    history_id: &str,
) -> EmpResult<()> {
    let conn = open_connection(&paths.db_file())?;
    let row = list_update_history(&conn)?
        .into_iter()
        .find(|h| h.id == history_id)
        .ok_or_else(|| EmpError::validation("Update history record not found."))?;
    let backup_path_str = row.pre_backup_path.ok_or_else(|| {
        EmpError::validation("No pre-update backup was recorded for this update entry.")
    })?;
    let backup_path = PathBuf::from(&backup_path_str);
    if !backup_path.exists() {
        return Err(EmpError::validation(format!(
            "Pre-update backup file not found: {}",
            backup_path.display()
        )));
    }
    drop(conn);

    swap_in_verified_sqlite_file(&backup_path, &paths.db_file())?;

    let restored_conn = open_connection(&paths.db_file())?;
    let integrity = check_integrity(&restored_conn)?;
    if !integrity.ok {
        return Err(EmpError::IntegrityFailure {
            message: format!("Integrity check after pre-update rollback failed: {:?}", integrity.details),
            user_action: "Use Backup & Recovery to restore another verified snapshot.".into(),
        });
    }

    let _ = restored_conn.execute(
        "UPDATE update_history SET status = 'rolled_back', updated_at = ?1 WHERE id = ?2",
        params![now_utc(), history_id],
    );
    if paths.pending_install_file().exists() {
        let _ = fs::remove_file(paths.pending_install_file());
    }

    record_audit_event(
        &restored_conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "restore",
        "update_history",
        Some(history_id),
        &json!({
            "action": "rollback_pre_update_backup",
            "restored_from": backup_path_str,
        }),
        origin_installation_id,
    )?;

    // Ensure raw backup helper stays linked via crate::backup usage
    let _ = backup::list_backups(&restored_conn);
    Ok(())
}
