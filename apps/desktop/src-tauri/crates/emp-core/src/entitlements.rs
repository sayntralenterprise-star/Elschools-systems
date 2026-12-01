use crate::error::{EmpError, EmpResult};
use crate::licensing::{load_cached_licence, CachedLicenceSummary};
use crate::paths::SchoolDataPaths;
use rusqlite::{Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum CapacityStatus {
    Unactivated,
    Ok,
    Warn90,
    Grace100To110,
    BlockedOver110,
}

#[derive(Debug, Clone, Deserialize)]
struct CachedCloudEntitlement {
    pub status: String,
    pub package_code: String,
    pub sync_enabled: bool,
    pub mobile_access_included: bool,
}

#[derive(Debug, Clone, Deserialize)]
struct CachedAiEntitlement {
    pub status: String,
    pub enabled_agents: Vec<String>,
    pub credits_remaining: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EntitlementSnapshot {
    pub licence_valid: bool,
    pub licence: Option<CachedLicenceSummary>,
    pub edition: Option<String>,
    pub enabled_editions: Vec<String>,
    pub enabled_modules: Vec<String>,
    pub student_capacity_limit: i64,
    pub active_student_count: i64,
    pub capacity_remaining: i64,
    pub capacity_status: CapacityStatus,
    pub can_create_student: bool,
    pub fingerprint_matched: bool,
    pub cloud_active: bool,
    pub cloud_package: String,
    pub mobile_access_included: bool,
    pub ai_active: bool,
    pub ai_agents: Vec<String>,
    pub ai_credits_remaining: i64,
}

/// Evaluates soft & humane capacity enforcement (LIC-005):
/// - `< 90%` -> Ok
/// - `90%..=100%` -> Warn90
/// - `> 100%..=110%` (+10% grace buffer) -> Grace100To110
/// - `> 110%` -> BlockedOver110 (blocks ONLY new student creation)
pub fn evaluate_capacity_status(active_students: i64, limit: i64) -> CapacityStatus {
    if limit <= 0 {
        return CapacityStatus::BlockedOver110;
    }
    if active_students * 100 < limit * 90 {
        CapacityStatus::Ok
    } else if active_students <= limit {
        CapacityStatus::Warn90
    } else if active_students * 10 <= limit * 11 {
        CapacityStatus::Grace100To110
    } else {
        CapacityStatus::BlockedOver110
    }
}

pub fn evaluate_entitlements(
    conn: &Connection,
    paths: &SchoolDataPaths,
) -> EmpResult<EntitlementSnapshot> {
    let active_student_count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM students WHERE status = 'active' AND deleted_at IS NULL",
        [],
        |r| r.get(0),
    )?;

    let cached = load_cached_licence(conn, paths)?;
    let (cloud_json, ai_json): (Option<String>, Option<String>) = conn
        .query_row(
            "SELECT cloud_entitlement_json, ai_entitlement_json FROM licence_cache LIMIT 1",
            [],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?
        .unwrap_or((None, None));

    let cloud_parsed = cloud_json
        .as_deref()
        .and_then(|s| serde_json::from_str::<CachedCloudEntitlement>(s).ok());
    let ai_parsed = ai_json
        .as_deref()
        .and_then(|s| serde_json::from_str::<CachedAiEntitlement>(s).ok());

    let cloud_active = cloud_parsed
        .as_ref()
        .map(|c| c.status == "active")
        .unwrap_or(false);
    let cloud_package = cloud_parsed
        .as_ref()
        .map(|c| c.package_code.clone())
        .unwrap_or_else(|| "none".into());
    let mobile_access_included = cloud_parsed
        .as_ref()
        .map(|c| c.status == "active" && c.sync_enabled && c.mobile_access_included)
        .unwrap_or(false);

    let ai_active = ai_parsed
        .as_ref()
        .map(|a| a.status == "active")
        .unwrap_or(false);
    let ai_agents = ai_parsed
        .as_ref()
        .map(|a| a.enabled_agents.clone())
        .unwrap_or_default();
    let ai_credits_remaining = ai_parsed.as_ref().map(|a| a.credits_remaining).unwrap_or(0);

    let Some(lic) = cached else {
        return Ok(EntitlementSnapshot {
            licence_valid: false,
            licence: None,
            edition: None,
            enabled_editions: Vec::new(),
            enabled_modules: Vec::new(),
            student_capacity_limit: 0,
            active_student_count,
            capacity_remaining: 0,
            capacity_status: CapacityStatus::Unactivated,
            can_create_student: false,
            fingerprint_matched: true,
            cloud_active,
            cloud_package,
            mobile_access_included,
            ai_active,
            ai_agents,
            ai_credits_remaining,
        });
    };

    let licence_valid = lic.signature_valid;
    let limit = lic.student_capacity;
    let capacity_status = if licence_valid {
        evaluate_capacity_status(active_student_count, limit)
    } else {
        CapacityStatus::Unactivated
    };
    let can_create_student =
        licence_valid && capacity_status != CapacityStatus::BlockedOver110;
    let capacity_remaining = (limit - active_student_count).max(0);

    Ok(EntitlementSnapshot {
        licence_valid,
        edition: Some(lic.edition.clone()),
        enabled_editions: lic.enabled_editions.clone(),
        enabled_modules: lic.modules.clone(),
        student_capacity_limit: limit,
        active_student_count,
        capacity_remaining,
        capacity_status,
        can_create_student,
        fingerprint_matched: lic.fingerprint_match.tolerant_ok,
        cloud_active,
        cloud_package,
        mobile_access_included,
        ai_active,
        ai_agents,
        ai_credits_remaining,
        licence: Some(lic),
    })
}

pub fn has_edition(snapshot: &EntitlementSnapshot, edition: &str) -> bool {
    snapshot.licence_valid && snapshot.enabled_editions.iter().any(|e| e == edition)
}

pub fn has_module(snapshot: &EntitlementSnapshot, module: &str) -> bool {
    snapshot.licence_valid && snapshot.enabled_modules.iter().any(|m| m == module)
}

pub fn assert_can_create_student(snapshot: &EntitlementSnapshot) -> EmpResult<()> {
    if !snapshot.licence_valid {
        return Err(EmpError::Forbidden {
            message: "Institution licence has not been activated on this installation.".into(),
            user_action: "Activate your perpetual licence online or via offline .emp-req / .emp-lic.".into(),
        });
    }
    if snapshot.capacity_status == CapacityStatus::BlockedOver110 {
        return Err(EmpError::Forbidden {
            message: format!(
                "Active student count ({}) exceeds the +10% grace limit for your {} student band.",
                snapshot.active_student_count, snapshot.student_capacity_limit
            ),
            user_action: "Existing records, attendance, finance, and Full Data Export remain accessible. Purchase a one-time band upgrade in the Licensing Portal to admit more students.".into(),
        });
    }
    Ok(())
}
