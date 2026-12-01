use crate::audit::{new_id, now_utc, record_audit_event};
use crate::error::{EmpError, EmpResult};
use crate::paths::{sha256_bytes, SchoolDataPaths};
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use ed25519_dalek::{Signature, VerifyingKey};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::collections::BTreeMap;

/// Development/test Ed25519 public key ID matching `cloud/api` default dev keypair.
/// Production releases replace or append offline-generated HSM key IDs (ADM-003).
pub const DEV_KEY_ID: &str = "emp-lic-ed25519-dev-01";
pub const DEV_PUBLIC_KEY_B64: &str = "JDjQQn5ZHxGjQB+hbvEn13UD8PeBMHIb5qRGx+p08Co=";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct LicenceCertificate {
    pub schema_version: u32,
    pub licence_id: String,
    pub institution_id: String,
    pub installation_id: String,
    pub device_fingerprint_hash: String,
    pub edition: String,
    pub enabled_editions: Vec<String>,
    pub licence_type: String,
    pub student_capacity: i64,
    pub max_installations: i64,
    pub updates: String,
    pub modules: Vec<String>,
    pub issued_at: String,
    pub key_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SignedLicenceEnvelope {
    pub certificate: LicenceCertificate,
    pub signature: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OfflineActivationRequestFile {
    pub schema_version: u32,
    pub licence_key: String,
    pub institution_name: String,
    pub installation_id: String,
    pub device_fingerprint_hash: String,
    pub machine_label: String,
    pub generated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeviceFingerprintSnapshot {
    pub composite_hash: String,
    pub components: BTreeMap<String, String>,
    pub machine_label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FingerprintMatch {
    pub matched_components: usize,
    pub total_components: usize,
    pub tolerant_ok: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CachedLicenceSummary {
    pub licence_id: String,
    pub institution_id: String,
    pub installation_id: String,
    pub edition: String,
    pub enabled_editions: Vec<String>,
    pub modules: Vec<String>,
    pub student_capacity: i64,
    pub max_installations: i64,
    pub updates: String,
    pub issued_at: String,
    pub activated_at: String,
    pub last_verified_at: String,
    pub signature_valid: bool,
    pub fingerprint_match: FingerprintMatch,
}

#[derive(Debug, Deserialize)]
struct OnlineActivationResponse {
    pub licence_envelope: SignedLicenceEnvelope,
    #[allow(dead_code)]
    pub installation_token: String,
}

fn sort_json_value(v: Value) -> Value {
    match v {
        Value::Object(map) => {
            let mut sorted: BTreeMap<String, Value> = BTreeMap::new();
            for (k, val) in map {
                sorted.insert(k, sort_json_value(val));
            }
            let mut out = Map::new();
            for (k, val) in sorted {
                out.insert(k, val);
            }
            Value::Object(out)
        }
        Value::Array(arr) => Value::Array(arr.into_iter().map(sort_json_value).collect()),
        other => other,
    }
}

/// Produces deterministic key-sorted compact UTF-8 JSON matching PHP `CanonicalJson::encode`.
pub(crate) fn canonical_sorted_json<T: Serialize>(value: &T) -> EmpResult<String> {
    let val = serde_json::to_value(value)?;
    let sorted = sort_json_value(val);
    Ok(serde_json::to_string(&sorted)?)
}

/// Produces deterministic key-sorted compact UTF-8 JSON identical to PHP `CanonicalJson::encode`.
pub fn canonical_certificate_json(cert: &LicenceCertificate) -> EmpResult<String> {
    canonical_sorted_json(cert)
}

pub fn lookup_embedded_public_key(key_id: &str) -> EmpResult<VerifyingKey> {
    let b64 = match key_id {
        DEV_KEY_ID => DEV_PUBLIC_KEY_B64,
        other => {
            return Err(EmpError::validation(format!(
                "Unrecognized licence signing key_id: {other}"
            )))
        }
    };
    let raw = B64
        .decode(b64)
        .map_err(|e| EmpError::Internal(format!("Embedded public key decode error: {e}")))?;
    let key_bytes: [u8; 32] = raw
        .try_into()
        .map_err(|_| EmpError::Internal("Embedded Ed25519 public key must be 32 bytes".into()))?;
    VerifyingKey::from_bytes(&key_bytes)
        .map_err(|e| EmpError::Internal(format!("Invalid embedded Ed25519 public key: {e}")))
}

pub fn verify_signed_envelope(envelope: &SignedLicenceEnvelope) -> EmpResult<()> {
    let key = lookup_embedded_public_key(&envelope.certificate.key_id)?;
    verify_signed_envelope_with_key(envelope, &key)
}

pub fn verify_signed_envelope_with_key(
    envelope: &SignedLicenceEnvelope,
    verifying_key: &VerifyingKey,
) -> EmpResult<()> {
    let cert = &envelope.certificate;
    if cert.schema_version != 1 {
        return Err(EmpError::validation(format!(
            "Unsupported licence certificate schema_version: {}",
            cert.schema_version
        )));
    }
    if cert.licence_type != "perpetual" {
        return Err(EmpError::validation(
            "Invalid licence_type: EMP licences must be perpetual.",
        ));
    }
    if cert.updates != "lifetime" {
        return Err(EmpError::validation(
            "Invalid updates entitlement: EMP licences include lifetime updates.",
        ));
    }

    let sig_bytes = B64.decode(envelope.signature.trim()).map_err(|_| {
        EmpError::validation("Licence signature is not valid Base64.")
    })?;
    let sig_arr: [u8; 64] = sig_bytes.try_into().map_err(|_| {
        EmpError::validation("Licence Ed25519 signature must be 64 bytes.")
    })?;
    let signature = Signature::from_bytes(&sig_arr);
    let canonical = canonical_certificate_json(cert)?;

    verifying_key
        .verify_strict(canonical.as_bytes(), &signature)
        .map_err(|_| {
            EmpError::Unauthorized {
                message: "Licence certificate signature verification failed.".into(),
                user_action: "Ensure you imported an unmodified .emp-lic file issued for your institution.".into(),
            }
        })
}

fn read_os_machine_id() -> String {
    #[cfg(target_os = "windows")]
    {
        if let Ok(output) = std::process::Command::new("reg")
            .args([
                "query",
                r"HKLM\SOFTWARE\Microsoft\Cryptography",
                "/v",
                "MachineGuid",
            ])
            .output()
        {
            if output.status.success() {
                let text = String::from_utf8_lossy(&output.stdout);
                if let Some(line) = text.lines().find(|l| l.contains("MachineGuid")) {
                    if let Some(val) = line.split_whitespace().last() {
                        return val.to_string();
                    }
                }
            }
        }
    }
    std::env::var("USERNAME")
        .or_else(|_| std::env::var("USER"))
        .unwrap_or_else(|_| "unknown-machine".into())
}

/// Collects 4 hardware/OS component digests hashed locally (LIC-007).
pub fn collect_device_fingerprint(paths: &SchoolDataPaths) -> DeviceFingerprintSnapshot {
    let os_arch = format!("{}:{}", std::env::consts::OS, std::env::consts::ARCH);
    let host_label = std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .unwrap_or_else(|_| "emp-workstation".into());
    let machine_guid = read_os_machine_id();
    let install_root = paths.root.to_string_lossy().to_string();

    let mut components: BTreeMap<String, String> = BTreeMap::new();
    components.insert("os_arch".into(), sha256_bytes(os_arch.as_bytes()));
    components.insert("host_label".into(), sha256_bytes(host_label.as_bytes()));
    components.insert("machine_guid".into(), sha256_bytes(machine_guid.as_bytes()));
    components.insert("install_root".into(), sha256_bytes(install_root.as_bytes()));

    let mut joined = String::new();
    for (k, v) in &components {
        joined.push_str(k);
        joined.push('=');
        joined.push_str(v);
        joined.push(';');
    }
    let composite_hash = format!("sha256:{}", sha256_bytes(joined.as_bytes()));

    DeviceFingerprintSnapshot {
        composite_hash,
        components,
        machine_label: host_label,
    }
}

/// Tolerates 1 hardware/OS change out of 4 signals (e.g. RAM/disk/host rename).
pub fn compare_fingerprints(
    stored: &BTreeMap<String, String>,
    current: &BTreeMap<String, String>,
) -> FingerprintMatch {
    let total_components = stored.len().max(4);
    let matched_components = stored
        .iter()
        .filter(|(k, v)| current.get(*k) == Some(*v))
        .count();
    FingerprintMatch {
        matched_components,
        total_components,
        tolerant_ok: matched_components >= 3,
    }
}

pub fn generate_offline_request(
    licence_key: &str,
    institution_name: &str,
    installation_id: &str,
    paths: &SchoolDataPaths,
) -> EmpResult<OfflineActivationRequestFile> {
    let clean_key = licence_key.trim();
    if clean_key.is_empty() {
        return Err(EmpError::validation_field(
            "licence_key",
            "Licence key is required",
            "Enter your institution's licence key.",
        ));
    }
    let clean_inst = institution_name.trim();
    if clean_inst.is_empty() {
        return Err(EmpError::validation_field(
            "institution_name",
            "Institution name is required",
            "Enter your institution's registered name.",
        ));
    }
    let fp = collect_device_fingerprint(paths);
    Ok(OfflineActivationRequestFile {
        schema_version: 1,
        licence_key: clean_key.to_string(),
        institution_name: clean_inst.to_string(),
        installation_id: installation_id.to_string(),
        device_fingerprint_hash: fp.composite_hash,
        machine_label: fp.machine_label,
        generated_at: now_utc(),
    })
}

pub fn persist_verified_licence(
    conn: &Connection,
    paths: &SchoolDataPaths,
    envelope: &SignedLicenceEnvelope,
    actor_user_id: Option<&str>,
    actor_username: &str,
    origin_installation_id: &str,
    activation_mode: &str,
) -> EmpResult<CachedLicenceSummary> {
    verify_signed_envelope(envelope)?;
    let cert = &envelope.certificate;

    let fp = collect_device_fingerprint(paths);
    let cert_json = serde_json::to_string(cert)?;
    let now = now_utc();

    // Store component fingerprint JSON alongside composite hash in settings/licence_cache.
    let fp_payload = serde_json::to_string(&fp.components)?;

    // Ensure local licence_cache keeps one authoritative record for this installation.
    conn.execute("DELETE FROM licence_cache", [])?;
    let row_id = new_id();
    conn.execute(
        "INSERT INTO licence_cache (
            id, institution_id, installation_id, licence_id, certificate_json,
            signature_b64, device_fingerprint_hash, activated_at, last_verified_at,
            cloud_entitlement_json, ai_entitlement_json, entitlement_cached_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, NULL, NULL, NULL)",
        params![
            row_id,
            cert.institution_id,
            cert.installation_id,
            cert.licence_id,
            cert_json,
            envelope.signature,
            fp_payload,
            now
        ],
    )?;

    let local_inst_id: String = conn
        .query_row(
            "SELECT id FROM institutions WHERE deleted_at IS NULL LIMIT 1",
            [],
            |r| r.get(0),
        )
        .unwrap_or_else(|_| cert.institution_id.clone());

    let _ = record_audit_event(
        conn,
        &local_inst_id,
        actor_user_id,
        actor_username,
        "licence",
        "licence_cache",
        Some(&row_id),
        &json!({
            "licence_id": cert.licence_id,
            "edition": cert.edition,
            "student_capacity": cert.student_capacity,
            "activation_mode": activation_mode
        }),
        origin_installation_id,
    );

    let fp_match = compare_fingerprints(&fp.components, &fp.components);

    Ok(CachedLicenceSummary {
        licence_id: cert.licence_id.clone(),
        institution_id: cert.institution_id.clone(),
        installation_id: cert.installation_id.clone(),
        edition: cert.edition.clone(),
        enabled_editions: cert.enabled_editions.clone(),
        modules: cert.modules.clone(),
        student_capacity: cert.student_capacity,
        max_installations: cert.max_installations,
        updates: cert.updates.clone(),
        issued_at: cert.issued_at.clone(),
        activated_at: now.clone(),
        last_verified_at: now,
        signature_valid: true,
        fingerprint_match: fp_match,
    })
}

pub fn import_offline_response(
    conn: &Connection,
    paths: &SchoolDataPaths,
    envelope_json: &str,
    actor_user_id: Option<&str>,
    actor_username: &str,
    origin_installation_id: &str,
) -> EmpResult<CachedLicenceSummary> {
    let envelope: SignedLicenceEnvelope = serde_json::from_str(envelope_json.trim()).map_err(|e| {
        EmpError::validation(format!("Invalid .emp-lic certificate JSON: {e}"))
    })?;
    persist_verified_licence(
        conn,
        paths,
        &envelope,
        actor_user_id,
        actor_username,
        origin_installation_id,
        "offline",
    )
}

#[allow(clippy::too_many_arguments)]
pub fn activate_online(
    conn: &Connection,
    paths: &SchoolDataPaths,
    api_base_url: &str,
    licence_key: &str,
    institution_name: &str,
    installation_id: &str,
    actor_user_id: Option<&str>,
    actor_username: &str,
) -> EmpResult<CachedLicenceSummary> {
    let base = api_base_url.trim().trim_end_matches('/');
    if base.is_empty() {
        return Err(EmpError::validation("Cloud Licensing API URL is required."));
    }
    let clean_key = licence_key.trim();
    if clean_key.is_empty() {
        return Err(EmpError::validation_field(
            "licence_key",
            "Licence key is required",
            "Enter your institution's licence key.",
        ));
    }

    let fp = collect_device_fingerprint(paths);
    let url = format!("{base}/api/v1/licensing/activate");
    let client = reqwest::blocking::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .build()
        .map_err(|e| EmpError::Internal(format!("HTTP client initialization failed: {e}")))?;

    let body = json!({
        "licence_key": clean_key,
        "institution_name": institution_name.trim(),
        "installation_id": installation_id,
        "device_fingerprint_hash": fp.composite_hash,
        "machine_label": fp.machine_label,
    });

    let resp = client
        .post(&url)
        .header("Idempotency-Key", new_id())
        .header("Accept", "application/json")
        .json(&body)
        .send()
        .map_err(|e| EmpError::Conflict {
            message: format!("Unable to reach Licensing API at {base}: {e}"),
            user_action: "Check your internet connection or use Offline Activation (.emp-req / .emp-lic).".into(),
        })?;

    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().unwrap_or_default();
        return Err(EmpError::Unauthorized {
            message: format!("Online activation failed ({status}): {text}"),
            user_action: "Verify your licence key, institution name, and installation slots.".into(),
        });
    }

    let parsed: OnlineActivationResponse = resp.json().map_err(|e| {
        EmpError::Internal(format!("Invalid activation response from server: {e}"))
    })?;

    persist_verified_licence(
        conn,
        paths,
        &parsed.licence_envelope,
        actor_user_id,
        actor_username,
        installation_id,
        "online",
    )
}

pub fn load_cached_licence(
    conn: &Connection,
    paths: &SchoolDataPaths,
) -> EmpResult<Option<CachedLicenceSummary>> {
    #[allow(clippy::type_complexity)]
    let row: Option<(String, String, String, String, String)> = conn
        .query_row(
            "SELECT certificate_json, signature_b64, device_fingerprint_hash, activated_at, last_verified_at
             FROM licence_cache
             LIMIT 1",
            [],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)),
        )
        .optional()?;

    let Some((cert_json, signature, fp_raw, activated_at, last_verified_at)) = row else {
        return Ok(None);
    };

    let cert: LicenceCertificate = serde_json::from_str(&cert_json)?;
    let envelope = SignedLicenceEnvelope {
        certificate: cert.clone(),
        signature,
    };
    let signature_valid = verify_signed_envelope(&envelope).is_ok();

    let current_fp = collect_device_fingerprint(paths);
    let stored_map: BTreeMap<String, String> =
        serde_json::from_str(&fp_raw).unwrap_or_default();
    let fingerprint_match = if stored_map.is_empty() {
        FingerprintMatch {
            matched_components: 4,
            total_components: 4,
            tolerant_ok: true,
        }
    } else {
        compare_fingerprints(&stored_map, &current_fp.components)
    };

    Ok(Some(CachedLicenceSummary {
        licence_id: cert.licence_id,
        institution_id: cert.institution_id,
        installation_id: cert.installation_id,
        edition: cert.edition,
        enabled_editions: cert.enabled_editions,
        modules: cert.modules,
        student_capacity: cert.student_capacity,
        max_installations: cert.max_installations,
        updates: cert.updates,
        issued_at: cert.issued_at,
        activated_at,
        last_verified_at,
        signature_valid,
        fingerprint_match,
    }))
}
