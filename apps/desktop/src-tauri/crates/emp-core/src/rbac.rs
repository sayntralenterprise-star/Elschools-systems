use crate::audit::{new_id, now_utc, record_audit_event};
use crate::changelog::record_change_log;
use crate::error::{EmpError, EmpResult};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::collections::{BTreeSet, HashSet};

#[derive(Debug, Clone, Serialize)]
pub struct RoleView {
    pub id: String,
    pub code: String,
    pub name: String,
    pub description: Option<String>,
    pub is_system_role: bool,
    pub permissions: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PermissionView {
    pub id: String,
    pub code: String,
    pub module: String,
    pub description: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateRoleInput {
    pub name: String,
    pub code: Option<String>,
    pub description: Option<String>,
    pub permissions: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateRolePermissionsInput {
    pub role_id: String,
    pub permissions: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateUserRolesInput {
    pub target_user_id: String,
    pub role_codes: Vec<String>,
}

struct RoleSeed {
    code: &'static str,
    name: &'static str,
    description: &'static str,
    permissions: &'static [&'static str],
}

const ALL_PERMS: &[&str] = &[
    "institution.manage",
    "calendar.manage",
    "users.manage",
    "audit.read",
    "backup.manage",
    "backup.restore",
    "export.full",
    "students.read",
    "students.write",
    "attendance.write",
    "academics.marks.write",
    "academics.marks.lock",
    "finance.read",
    "finance.write",
    "finance.void",
];

const SYSTEM_ROLES: &[RoleSeed] = &[
    RoleSeed {
        code: "owner_director",
        name: "Owner / Director",
        description: "Full institutional ownership, backups, exports, users, and oversight",
        permissions: ALL_PERMS,
    },
    RoleSeed {
        code: "admin_registrar",
        name: "Administrator / Registrar",
        description: "Day-to-day school operations, calendar, users, admissions, and backups",
        permissions: &[
            "institution.manage",
            "calendar.manage",
            "users.manage",
            "audit.read",
            "backup.manage",
            "backup.restore",
            "export.full",
            "students.read",
            "students.write",
            "attendance.write",
            "academics.marks.write",
            "academics.marks.lock",
            "finance.read",
        ],
    },
    RoleSeed {
        code: "bursar",
        name: "Bursar / Accountant",
        description: "Fee structures, invoicing, receipts, reconciliation, and finance reports",
        permissions: &[
            "students.read",
            "finance.read",
            "finance.write",
            "finance.void",
            "backup.manage",
        ],
    },
    RoleSeed {
        code: "teacher_lecturer",
        name: "Teacher / Lecturer",
        description: "Attendance, draft marks entry, lesson plans, and class reports",
        permissions: &[
            "students.read",
            "attendance.write",
            "academics.marks.write",
        ],
    },
    RoleSeed {
        code: "hod_dean",
        name: "Head of Department / Dean",
        description: "Academic oversight, marks moderation and locking, course analytics",
        permissions: &[
            "students.read",
            "attendance.write",
            "academics.marks.write",
            "academics.marks.lock",
        ],
    },
    RoleSeed {
        code: "caregiver",
        name: "Early Childhood Caregiver",
        description: "Daily care logs, attendance, pickup verification, developmental milestones",
        permissions: &["students.read", "attendance.write"],
    },
    RoleSeed {
        code: "auditor_readonly",
        name: "Read-Only Auditor",
        description: "Read-only inspection of audit logs and financial records",
        permissions: &["audit.read", "students.read", "finance.read"],
    },
];

pub fn seed_institution_roles(
    conn: &Connection,
    institution_id: &str,
    origin_installation_id: &str,
) -> EmpResult<String> {
    let now = now_utc();
    let mut owner_role_id = String::new();

    for seed in SYSTEM_ROLES {
        let role_id = new_id();
        if seed.code == "owner_director" {
            owner_role_id = role_id.clone();
        }
        conn.execute(
            "INSERT INTO roles (
                id, institution_id, code, name, is_system_role, description,
                created_at, updated_at, version, origin_installation_id
            ) VALUES (?1, ?2, ?3, ?4, 1, ?5, ?6, ?6, 1, ?7)",
            params![
                role_id,
                institution_id,
                seed.code,
                seed.name,
                seed.description,
                now,
                origin_installation_id
            ],
        )?;

        for perm_code in seed.permissions {
            let perm_id: String = conn.query_row(
                "SELECT id FROM permissions WHERE code = ?1",
                params![perm_code],
                |r| r.get(0),
            )?;
            let rp_id = new_id();
            conn.execute(
                "INSERT INTO role_permissions (
                    id, institution_id, role_id, permission_id,
                    created_at, updated_at, version, origin_installation_id
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?5, 1, ?6)",
                params![
                    rp_id,
                    institution_id,
                    role_id,
                    perm_id,
                    now,
                    origin_installation_id
                ],
            )?;
        }
    }

    Ok(owner_role_id)
}

pub fn get_user_permissions(conn: &Connection, user_id: &str) -> EmpResult<HashSet<String>> {
    let mut stmt = conn.prepare(
        "SELECT DISTINCT p.code
         FROM permissions p
         INNER JOIN role_permissions rp ON rp.permission_id = p.id AND rp.deleted_at IS NULL
         INNER JOIN user_roles ur ON ur.role_id = rp.role_id AND ur.deleted_at IS NULL
         WHERE ur.user_id = ?1",
    )?;
    let rows = stmt.query_map(params![user_id], |r| r.get::<_, String>(0))?;
    let mut set = HashSet::new();
    for r in rows {
        set.insert(r?);
    }
    Ok(set)
}

pub fn get_user_role_codes(conn: &Connection, user_id: &str) -> EmpResult<Vec<String>> {
    let mut stmt = conn.prepare(
        "SELECT r.code
         FROM roles r
         INNER JOIN user_roles ur ON ur.role_id = r.id AND ur.deleted_at IS NULL
         WHERE ur.user_id = ?1 AND r.deleted_at IS NULL
         ORDER BY r.code ASC",
    )?;
    let rows = stmt.query_map(params![user_id], |r| r.get::<_, String>(0))?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn require_permission(
    conn: &Connection,
    user_id: &str,
    permission_code: &str,
) -> EmpResult<()> {
    let perms = get_user_permissions(conn, user_id)?;
    if !perms.contains(permission_code) {
        return Err(EmpError::forbidden(format!(
            "Missing required permission: {permission_code}"
        )));
    }
    Ok(())
}

fn fetch_role_permissions(conn: &Connection, role_id: &str) -> EmpResult<Vec<String>> {
    let mut stmt = conn.prepare(
        "SELECT p.code
         FROM permissions p
         INNER JOIN role_permissions rp ON rp.permission_id = p.id AND rp.deleted_at IS NULL
         WHERE rp.role_id = ?1
         ORDER BY p.code ASC",
    )?;
    let rows = stmt.query_map(params![role_id], |r| r.get::<_, String>(0))?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

fn resolve_permission_ids(
    conn: &Connection,
    codes: &[String],
) -> EmpResult<Vec<(String, String)>> {
    let mut unique = BTreeSet::new();
    for raw in codes {
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            unique.insert(trimmed.to_string());
        }
    }

    let mut resolved = Vec::with_capacity(unique.len());
    for code in unique {
        let perm_id: Option<String> = conn
            .query_row(
                "SELECT id FROM permissions WHERE code = ?1",
                params![code],
                |r| r.get(0),
            )
            .optional()?;
        let Some(id) = perm_id else {
            return Err(EmpError::validation(format!(
                "Unknown permission code: {code}"
            )));
        };
        resolved.push((id, code));
    }
    Ok(resolved)
}

fn slugify_role_code(raw: &str) -> String {
    let mut out = String::new();
    let mut prev_underscore = true;
    for ch in raw.trim().chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch.to_ascii_lowercase());
            prev_underscore = false;
        } else if !prev_underscore {
            out.push('_');
            prev_underscore = true;
        }
        if out.len() >= 40 {
            break;
        }
    }
    while out.ends_with('_') {
        out.pop();
    }
    out
}

pub fn list_roles(conn: &Connection) -> EmpResult<Vec<RoleView>> {
    let mut stmt = conn.prepare(
        "SELECT id, code, name, description, is_system_role
         FROM roles
         WHERE deleted_at IS NULL
         ORDER BY is_system_role DESC, name ASC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok((
            r.get::<_, String>(0)?,
            r.get::<_, String>(1)?,
            r.get::<_, String>(2)?,
            r.get::<_, Option<String>>(3)?,
            r.get::<_, i64>(4)? == 1,
        ))
    })?;
    let mut out = Vec::new();
    for row in rows {
        let (id, code, name, description, is_system_role) = row?;
        let permissions = fetch_role_permissions(conn, &id)?;
        out.push(RoleView {
            id,
            code,
            name,
            description,
            is_system_role,
            permissions,
        });
    }
    Ok(out)
}

pub fn list_permissions(conn: &Connection) -> EmpResult<Vec<PermissionView>> {
    let mut stmt = conn.prepare(
        "SELECT id, code, module, description
         FROM permissions
         ORDER BY module ASC, code ASC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(PermissionView {
            id: r.get(0)?,
            code: r.get(1)?,
            module: r.get(2)?,
            description: r.get(3)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn create_custom_role(
    conn: &Connection,
    institution_id: &str,
    actor_user_id: &str,
    actor_username: &str,
    origin_installation_id: &str,
    input: &CreateRoleInput,
) -> EmpResult<RoleView> {
    let clean_name = input.name.trim();
    if clean_name.len() < 2 {
        return Err(EmpError::validation_field(
            "name",
            "Role name must be at least 2 characters.",
            "Enter a descriptive role name (for example, Senior Matron).",
        ));
    }

    let raw_code = input
        .code
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(clean_name);
    let clean_code = slugify_role_code(raw_code);
    if clean_code.len() < 2 {
        return Err(EmpError::validation_field(
            "code",
            "Role code must contain at least 2 letters or digits.",
            "Adjust the role name or code.",
        ));
    }

    let exists: i64 = conn.query_row(
        "SELECT COUNT(*) FROM roles WHERE institution_id = ?1 AND LOWER(code) = LOWER(?2) AND deleted_at IS NULL",
        params![institution_id, clean_code],
        |r| r.get(0),
    )?;
    if exists > 0 {
        return Err(EmpError::conflict(format!(
            "A role with code '{clean_code}' already exists."
        )));
    }

    let resolved_perms = resolve_permission_ids(conn, &input.permissions)?;
    let clean_desc = input
        .description
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToOwned::to_owned);

    let role_id = new_id();
    let now = now_utc();

    conn.execute(
        "INSERT INTO roles (
            id, institution_id, code, name, is_system_role, description,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6, ?6, 1, ?7)",
        params![
            role_id,
            institution_id,
            clean_code,
            clean_name,
            clean_desc,
            now,
            origin_installation_id
        ],
    )?;

    let mut perm_codes = Vec::with_capacity(resolved_perms.len());
    for (perm_id, perm_code) in resolved_perms {
        let rp_id = new_id();
        conn.execute(
            "INSERT INTO role_permissions (
                id, institution_id, role_id, permission_id,
                created_at, updated_at, version, origin_installation_id
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?5, 1, ?6)",
            params![
                rp_id,
                institution_id,
                role_id,
                perm_id,
                now,
                origin_installation_id
            ],
        )?;
        perm_codes.push(perm_code);
    }

    let payload = json!({
        "code": clean_code,
        "name": clean_name,
        "permissions": perm_codes,
    });
    record_change_log(
        conn,
        institution_id,
        "roles",
        &role_id,
        "INSERT",
        1,
        &payload,
        origin_installation_id,
        Some(actor_user_id),
    )?;
    record_audit_event(
        conn,
        institution_id,
        Some(actor_user_id),
        actor_username,
        "role.created",
        "role",
        Some(&role_id),
        &payload,
        origin_installation_id,
    )?;

    Ok(RoleView {
        id: role_id,
        code: clean_code,
        name: clean_name.to_string(),
        description: clean_desc,
        is_system_role: false,
        permissions: perm_codes,
    })
}

pub fn update_role_permissions(
    conn: &Connection,
    institution_id: &str,
    actor_user_id: &str,
    actor_username: &str,
    origin_installation_id: &str,
    input: &UpdateRolePermissionsInput,
) -> EmpResult<RoleView> {
    let role_row: Option<(String, String, Option<String>, i64, i64)> = conn
        .query_row(
            "SELECT code, name, description, is_system_role, version
             FROM roles
             WHERE id = ?1 AND deleted_at IS NULL",
            params![input.role_id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)),
        )
        .optional()?;
    let Some((code, name, description, is_sys_i64, version)) = role_row else {
        return Err(EmpError::not_found("Role", &input.role_id));
    };

    let resolved_perms = resolve_permission_ids(conn, &input.permissions)?;
    if code == "owner_director" && !resolved_perms.iter().any(|(_, c)| c == "users.manage") {
        return Err(EmpError::validation(
            "Owner / Director must retain the users.manage permission to prevent institutional lockout.",
        ));
    }

    let now = now_utc();
    conn.execute(
        "UPDATE role_permissions
         SET deleted_at = ?1, updated_at = ?1, version = version + 1
         WHERE role_id = ?2 AND deleted_at IS NULL",
        params![now, input.role_id],
    )?;

    let mut perm_codes = Vec::with_capacity(resolved_perms.len());
    for (perm_id, perm_code) in resolved_perms {
        let rp_id = new_id();
        conn.execute(
            "INSERT INTO role_permissions (
                id, institution_id, role_id, permission_id,
                created_at, updated_at, version, origin_installation_id
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?5, 1, ?6)",
            params![
                rp_id,
                institution_id,
                input.role_id,
                perm_id,
                now,
                origin_installation_id
            ],
        )?;
        perm_codes.push(perm_code);
    }

    let next_version = version + 1;
    conn.execute(
        "UPDATE roles SET updated_at = ?1, version = ?2 WHERE id = ?3",
        params![now, next_version, input.role_id],
    )?;

    let payload = json!({
        "role_code": code,
        "role_name": name,
        "permissions": perm_codes,
    });
    record_change_log(
        conn,
        institution_id,
        "roles",
        &input.role_id,
        "UPDATE",
        next_version,
        &payload,
        origin_installation_id,
        Some(actor_user_id),
    )?;
    record_audit_event(
        conn,
        institution_id,
        Some(actor_user_id),
        actor_username,
        "role.permissions_updated",
        "role",
        Some(&input.role_id),
        &payload,
        origin_installation_id,
    )?;

    Ok(RoleView {
        id: input.role_id.clone(),
        code,
        name,
        description,
        is_system_role: is_sys_i64 == 1,
        permissions: perm_codes,
    })
}

pub fn update_user_roles(
    conn: &Connection,
    institution_id: &str,
    actor_user_id: &str,
    actor_username: &str,
    origin_installation_id: &str,
    input: &UpdateUserRolesInput,
) -> EmpResult<()> {
    let target_username: Option<String> = conn
        .query_row(
            "SELECT username FROM users WHERE id = ?1 AND deleted_at IS NULL",
            params![input.target_user_id],
            |r| r.get(0),
        )
        .optional()?;
    let Some(target_username) = target_username else {
        return Err(EmpError::not_found("User", &input.target_user_id));
    };

    let mut unique_codes = BTreeSet::new();
    for raw in &input.role_codes {
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            unique_codes.insert(trimmed.to_string());
        }
    }
    if unique_codes.is_empty() {
        return Err(EmpError::validation(
            "Every user account must have at least one assigned role.",
        ));
    }

    let mut resolved_roles = Vec::with_capacity(unique_codes.len());
    for role_code in &unique_codes {
        let role_id: Option<String> = conn
            .query_row(
                "SELECT id FROM roles WHERE code = ?1 AND deleted_at IS NULL LIMIT 1",
                params![role_code],
                |r| r.get(0),
            )
            .optional()?;
        let Some(rid) = role_id else {
            return Err(EmpError::validation(format!(
                "Unknown role code: {role_code}"
            )));
        };
        resolved_roles.push((rid, role_code.clone()));
    }

    if input.target_user_id == actor_user_id {
        let mut grants_users_manage = false;
        for (rid, _) in &resolved_roles {
            let perms = fetch_role_permissions(conn, rid)?;
            if perms.iter().any(|p| p == "users.manage") {
                grants_users_manage = true;
                break;
            }
        }
        if !grants_users_manage {
            return Err(EmpError::validation(
                "You cannot remove your own users.manage access.",
            ));
        }
    }

    let now = now_utc();
    conn.execute(
        "UPDATE user_roles
         SET deleted_at = ?1, updated_at = ?1, version = version + 1
         WHERE user_id = ?2 AND deleted_at IS NULL",
        params![now, input.target_user_id],
    )?;

    let mut assigned_codes = Vec::with_capacity(resolved_roles.len());
    for (role_id, role_code) in resolved_roles {
        let ur_id = new_id();
        conn.execute(
            "INSERT INTO user_roles (
                id, institution_id, user_id, role_id,
                created_at, updated_at, version, origin_installation_id
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?5, 1, ?6)",
            params![
                ur_id,
                institution_id,
                input.target_user_id,
                role_id,
                now,
                origin_installation_id
            ],
        )?;
        assigned_codes.push(role_code);
    }

    let payload = json!({
        "target_username": target_username,
        "role_codes": assigned_codes,
    });
    record_change_log(
        conn,
        institution_id,
        "user_roles",
        &input.target_user_id,
        "UPDATE",
        1,
        &payload,
        origin_installation_id,
        Some(actor_user_id),
    )?;
    record_audit_event(
        conn,
        institution_id,
        Some(actor_user_id),
        actor_username,
        "user.roles_updated",
        "user",
        Some(&input.target_user_id),
        &payload,
        origin_installation_id,
    )?;

    Ok(())
}
