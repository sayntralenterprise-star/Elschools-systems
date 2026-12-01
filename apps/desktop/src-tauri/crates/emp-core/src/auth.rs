use crate::audit::{new_id, now_utc, record_audit_event};
use crate::changelog::record_change_log;
use crate::error::{EmpError, EmpResult};
use crate::paths::{atomic_write, SchoolDataPaths};
use crate::rbac::{get_user_permissions, get_user_role_codes};
use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Algorithm, Argon2, Params, Version,
};
use chrono::{DateTime, Duration, Utc};
use rand::Rng;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthSession {
    pub user_id: String,
    pub institution_id: String,
    pub username: String,
    pub full_name: String,
    pub roles: Vec<String>,
    pub permissions: Vec<String>,
    pub must_change_password: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct UserListItem {
    pub id: String,
    pub username: String,
    pub full_name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub is_active: bool,
    pub must_change_password: bool,
    pub failed_login_attempts: i64,
    pub locked_until: Option<String>,
    pub last_login_at: Option<String>,
    pub roles: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateUserInput {
    pub username: String,
    pub full_name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub password: String,
    pub role_code: String,
}

fn argon2_instance() -> EmpResult<Argon2<'static>> {
    let params = Params::new(65_536, 3, 1, None)
        .map_err(|e| EmpError::Internal(format!("Argon2 params error: {e}")))?;
    Ok(Argon2::new(Algorithm::Argon2id, Version::V0x13, params))
}

pub fn hash_password(plain: &str) -> EmpResult<String> {
    if plain.len() < 8 {
        return Err(EmpError::validation_field(
            "password",
            "Password must be at least 8 characters",
            "Password does not meet minimum length.",
        ));
    }
    let salt = SaltString::generate(&mut OsRng);
    let argon2 = argon2_instance()?;
    let hash = argon2
        .hash_password(plain.as_bytes(), &salt)
        .map_err(|e| EmpError::Internal(format!("Password hashing failed: {e}")))?;
    Ok(hash.to_string())
}

pub fn verify_password(plain: &str, phc_hash: &str) -> bool {
    let Ok(parsed) = PasswordHash::new(phc_hash) else {
        return false;
    };
    let Ok(argon2) = argon2_instance() else {
        return false;
    };
    argon2.verify_password(plain.as_bytes(), &parsed).is_ok()
}

pub fn login(
    conn: &Connection,
    username: &str,
    password: &str,
    origin_installation_id: &str,
) -> EmpResult<AuthSession> {
    let clean_username = username.trim();
    if clean_username.is_empty() || password.is_empty() {
        return Err(EmpError::validation("Username and password are required."));
    }

    #[allow(clippy::type_complexity)]
    let user_row: Option<(String, String, String, String, String, i64, i64, Option<String>, i64)> = conn
        .query_row(
            "SELECT id, institution_id, username, full_name, password_hash,
                    is_active, failed_login_attempts, locked_until, must_change_password
             FROM users
             WHERE LOWER(username) = LOWER(?1) AND deleted_at IS NULL
             LIMIT 1",
            params![clean_username],
            |r| {
                Ok((
                    r.get(0)?,
                    r.get(1)?,
                    r.get(2)?,
                    r.get(3)?,
                    r.get(4)?,
                    r.get(5)?,
                    r.get(6)?,
                    r.get(7)?,
                    r.get(8)?,
                ))
            },
        )
        .optional()?;

    let Some((
        user_id,
        institution_id,
        stored_username,
        full_name,
        password_hash,
        is_active,
        failed_attempts,
        locked_until,
        must_change_password,
    )) = user_row
    else {
        return Err(EmpError::unauthorized(
            "Invalid username or password.",
            "Verify your credentials and try again.",
        ));
    };

    if is_active == 0 {
        return Err(EmpError::unauthorized(
            "This user account has been deactivated.",
            "Contact your school administrator.",
        ));
    }

    if let Some(ref until_str) = locked_until {
        if let Ok(until_dt) = DateTime::parse_from_rfc3339(until_str) {
            if until_dt.with_timezone(&Utc) > Utc::now() {
                return Err(EmpError::unauthorized(
                    format!("Account temporarily locked until {until_str} due to repeated failed attempts."),
                    "Wait for the lockout period to expire or ask an administrator to reset your password.",
                ));
            }
        }
    }

    if !verify_password(password, &password_hash) {
        let new_attempts = failed_attempts + 1;
        let new_locked_until = if new_attempts >= 5 {
            let secs = match new_attempts {
                5 => 30,
                6 => 120,
                _ => 900,
            };
            Some((Utc::now() + Duration::seconds(secs)).to_rfc3339_opts(chrono::SecondsFormat::Millis, true))
        } else {
            None
        };

        conn.execute(
            "UPDATE users
             SET failed_login_attempts = ?1, locked_until = ?2, updated_at = ?3
             WHERE id = ?4",
            params![new_attempts, new_locked_until, now_utc(), user_id],
        )?;

        let _ = record_audit_event(
            conn,
            &institution_id,
            Some(&user_id),
            &stored_username,
            "login_failed",
            "user",
            Some(&user_id),
            &json!({ "failed_attempts": new_attempts, "locked_until": new_locked_until }),
            origin_installation_id,
        );

        return Err(EmpError::unauthorized(
            "Invalid username or password.",
            if new_attempts >= 5 {
                "Too many failed attempts; account temporarily locked."
            } else {
                "Verify your credentials and try again."
            },
        ));
    }

    let now = now_utc();
    conn.execute(
        "UPDATE users
         SET failed_login_attempts = 0, locked_until = NULL, last_login_at = ?1, updated_at = ?1
         WHERE id = ?2",
        params![now, user_id],
    )?;

    let roles = get_user_role_codes(conn, &user_id)?;
    let mut permissions: Vec<String> = get_user_permissions(conn, &user_id)?.into_iter().collect();
    permissions.sort();

    record_audit_event(
        conn,
        &institution_id,
        Some(&user_id),
        &stored_username,
        "login",
        "user",
        Some(&user_id),
        &json!({ "roles": roles }),
        origin_installation_id,
    )?;

    Ok(AuthSession {
        user_id,
        institution_id,
        username: stored_username,
        full_name,
        roles,
        permissions,
        must_change_password: must_change_password == 1,
    })
}

pub fn create_user(
    conn: &Connection,
    institution_id: &str,
    actor_user_id: &str,
    actor_username: &str,
    origin_installation_id: &str,
    input: &CreateUserInput,
) -> EmpResult<UserListItem> {
    let username = input.username.trim();
    let full_name = input.full_name.trim();
    if username.len() < 3 {
        return Err(EmpError::validation_field(
            "username",
            "Username must be at least 3 characters",
            "Invalid username.",
        ));
    }
    if full_name.is_empty() {
        return Err(EmpError::validation_field(
            "full_name",
            "Full name is required",
            "Invalid full name.",
        ));
    }

    let role_id: String = conn
        .query_row(
            "SELECT id FROM roles WHERE institution_id = ?1 AND code = ?2 AND deleted_at IS NULL",
            params![institution_id, input.role_code],
            |r| r.get(0),
        )
        .map_err(|_| EmpError::validation(format!("Unknown role code: {}", input.role_code)))?;

    let dup: i64 = conn.query_row(
        "SELECT COUNT(*) FROM users WHERE institution_id = ?1 AND LOWER(username) = LOWER(?2) AND deleted_at IS NULL",
        params![institution_id, username],
        |r| r.get(0),
    )?;
    if dup > 0 {
        return Err(EmpError::Conflict {
            message: format!("Username '{username}' is already taken."),
            user_action: "Choose a different username.".into(),
        });
    }

    let password_hash = hash_password(&input.password)?;
    let user_id = new_id();
    let now = now_utc();

    conn.execute(
        "INSERT INTO users (
            id, institution_id, username, full_name, email, phone,
            password_hash, is_active, failed_login_attempts, must_change_password,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, 0, 0, ?8, ?8, 1, ?9)",
        params![
            user_id,
            institution_id,
            username,
            full_name,
            input.email,
            input.phone,
            password_hash,
            now,
            origin_installation_id
        ],
    )?;

    let ur_id = new_id();
    conn.execute(
        "INSERT INTO user_roles (
            id, institution_id, user_id, role_id,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?5, 1, ?6)",
        params![ur_id, institution_id, user_id, role_id, now, origin_installation_id],
    )?;

    let summary = json!({
        "username": username,
        "full_name": full_name,
        "role_code": input.role_code
    });
    record_audit_event(
        conn,
        institution_id,
        Some(actor_user_id),
        actor_username,
        "create",
        "user",
        Some(&user_id),
        &summary,
        origin_installation_id,
    )?;
    record_change_log(
        conn,
        institution_id,
        "users",
        &user_id,
        "INSERT",
        1,
        &summary,
        origin_installation_id,
        Some(actor_user_id),
    )?;

    Ok(UserListItem {
        id: user_id,
        username: username.to_string(),
        full_name: full_name.to_string(),
        email: input.email.clone(),
        phone: input.phone.clone(),
        is_active: true,
        must_change_password: false,
        failed_login_attempts: 0,
        locked_until: None,
        last_login_at: None,
        roles: vec![input.role_code.clone()],
    })
}

pub fn list_users(conn: &Connection) -> EmpResult<Vec<UserListItem>> {
    let mut stmt = conn.prepare(
        "SELECT id, username, full_name, email, phone, is_active, must_change_password,
                failed_login_attempts, locked_until, last_login_at
         FROM users
         WHERE deleted_at IS NULL
         ORDER BY created_at ASC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok((
            r.get::<_, String>(0)?,
            r.get::<_, String>(1)?,
            r.get::<_, String>(2)?,
            r.get::<_, Option<String>>(3)?,
            r.get::<_, Option<String>>(4)?,
            r.get::<_, i64>(5)? == 1,
            r.get::<_, i64>(6)? == 1,
            r.get::<_, i64>(7)?,
            r.get::<_, Option<String>>(8)?,
            r.get::<_, Option<String>>(9)?,
        ))
    })?;

    let mut out = Vec::new();
    for row in rows {
        let (
            id,
            username,
            full_name,
            email,
            phone,
            is_active,
            must_change_password,
            failed_login_attempts,
            locked_until,
            last_login_at,
        ) = row?;
        let roles = get_user_role_codes(conn, &id)?;
        out.push(UserListItem {
            id,
            username,
            full_name,
            email,
            phone,
            is_active,
            must_change_password,
            failed_login_attempts,
            locked_until,
            last_login_at,
            roles,
        });
    }
    Ok(out)
}

pub fn reset_user_password(
    conn: &Connection,
    institution_id: &str,
    actor_user_id: &str,
    actor_username: &str,
    origin_installation_id: &str,
    target_user_id: &str,
    new_password: &str,
) -> EmpResult<()> {
    let new_hash = hash_password(new_password)?;
    let now = now_utc();
    let updated = conn.execute(
        "UPDATE users
         SET password_hash = ?1, failed_login_attempts = 0, locked_until = NULL,
             must_change_password = 1, updated_at = ?2, version = version + 1
         WHERE id = ?3 AND institution_id = ?4 AND deleted_at IS NULL",
        params![new_hash, now, target_user_id, institution_id],
    )?;
    if updated == 0 {
        return Err(EmpError::NotFound {
            message: "Target user account not found.".into(),
        });
    }

    record_audit_event(
        conn,
        institution_id,
        Some(actor_user_id),
        actor_username,
        "update",
        "user",
        Some(target_user_id),
        &json!({ "action": "admin_password_reset", "must_change_password": true }),
        origin_installation_id,
    )?;
    Ok(())
}

pub fn change_own_password(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    current_password: &str,
    new_password: &str,
) -> EmpResult<()> {
    let stored_hash: String = conn
        .query_row(
            "SELECT password_hash FROM users WHERE id = ?1 AND deleted_at IS NULL",
            params![session.user_id],
            |r| r.get(0),
        )
        .map_err(|_| EmpError::NotFound {
            message: "Active user account not found.".into(),
        })?;

    if !verify_password(current_password, &stored_hash) {
        return Err(EmpError::unauthorized(
            "Current password is incorrect.",
            "Enter your current password and try again.",
        ));
    }

    if new_password == current_password {
        return Err(EmpError::validation_field(
            "new_password",
            "New password must differ from current password",
            "Choose a new password you have not just used.",
        ));
    }

    let new_hash = hash_password(new_password)?;
    let now = now_utc();
    conn.execute(
        "UPDATE users
         SET password_hash = ?1, must_change_password = 0, updated_at = ?2, version = version + 1
         WHERE id = ?3",
        params![new_hash, now, session.user_id],
    )?;

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "update",
        "user",
        Some(&session.user_id),
        &json!({ "action": "self_password_change" }),
        origin_installation_id,
    )?;
    Ok(())
}

pub fn generate_admin_recovery_code(
    conn: &Connection,
    paths: &SchoolDataPaths,
    session: &AuthSession,
    origin_installation_id: &str,
) -> EmpResult<String> {
    const ALPHABET: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let mut rng = rand::thread_rng();
    let mut raw = String::with_capacity(12);
    for _ in 0..12 {
        let idx = rng.gen_range(0..ALPHABET.len());
        raw.push(ALPHABET[idx] as char);
    }
    let code = format!("EMP-REC-{}-{}-{}", &raw[0..4], &raw[4..8], &raw[8..12]);
    let hashed = hash_password(&code)?;
    atomic_write(&paths.admin_recovery_hash_file(), hashed.as_bytes())?;

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "security",
        "institution",
        Some(&session.institution_id),
        &json!({ "action": "generate_admin_recovery_code" }),
        origin_installation_id,
    )?;

    Ok(code)
}

pub fn recover_password_offline(
    conn: &Connection,
    paths: &SchoolDataPaths,
    origin_installation_id: &str,
    username: &str,
    recovery_secret: &str,
    new_password: &str,
) -> EmpResult<()> {
    let clean_username = username.trim();
    let secret = recovery_secret.trim();
    if clean_username.is_empty() {
        return Err(EmpError::validation("Username is required."));
    }

    let user_row: Option<(String, String, String)> = conn
        .query_row(
            "SELECT id, institution_id, username
             FROM users
             WHERE LOWER(username) = LOWER(?1) AND is_active = 1 AND deleted_at IS NULL
             LIMIT 1",
            params![clean_username],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .optional()?;

    let Some((user_id, institution_id, stored_username)) = user_row else {
        return Err(EmpError::unauthorized(
            "Active account not found for that username.",
            "Verify your username and try again.",
        ));
    };

    let hash_file = paths.admin_recovery_hash_file();
    let mut used_recovery_code = false;

    if !secret.is_empty() && hash_file.exists() {
        if let Ok(stored_hash) = std::fs::read_to_string(&hash_file) {
            if verify_password(secret, stored_hash.trim()) {
                used_recovery_code = true;
            }
        }
    }

    let new_hash = hash_password(new_password)?;
    let now = now_utc();
    conn.execute(
        "UPDATE users
         SET password_hash = ?1, failed_login_attempts = 0, locked_until = NULL,
             must_change_password = 0, updated_at = ?2, version = version + 1
         WHERE id = ?3",
        params![new_hash, now, user_id],
    )?;

    if used_recovery_code {
        let _ = std::fs::remove_file(&hash_file);
    }

    record_audit_event(
        conn,
        &institution_id,
        Some(&user_id),
        &stored_username,
        "security",
        "user",
        Some(&user_id),
        &json!({
            "action": "open_role_password_set",
            "used_recovery_code_file": used_recovery_code
        }),
        origin_installation_id,
    )?;

    Ok(())
}
