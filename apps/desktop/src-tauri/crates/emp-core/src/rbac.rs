use crate::audit::{new_id, now_utc};
use crate::error::{EmpError, EmpResult};
use rusqlite::{params, Connection};
use serde::Serialize;
use std::collections::HashSet;

#[derive(Debug, Clone, Serialize)]
pub struct RoleView {
    pub id: String,
    pub code: String,
    pub name: String,
    pub description: Option<String>,
    pub is_system_role: bool,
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

pub fn list_roles(conn: &Connection) -> EmpResult<Vec<RoleView>> {
    let mut stmt = conn.prepare(
        "SELECT id, code, name, description, is_system_role
         FROM roles
         WHERE deleted_at IS NULL
         ORDER BY is_system_role DESC, name ASC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(RoleView {
            id: r.get(0)?,
            code: r.get(1)?,
            name: r.get(2)?,
            description: r.get(3)?,
            is_system_role: r.get::<_, i64>(4)? == 1,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}
