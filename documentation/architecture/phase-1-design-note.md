# Phase 1 Design Note — Desktop Foundation

**Date:** 27 November 2026  
**Scope:** Tauri 2 desktop shell, SQLite WAL/FKs + sync-ready migrations, `SchoolData/` filesystem, verified SQLite Online Backup API & recovery, ungated Full Data Export (`FR-102`), Argon2id offline auth & RBAC, immutable `audit_events` & `change_log`, and initial Desktop UI (`SetupWizard`, `LoginScreen`, `Dashboard`, `Calendar`, `Users & Roles`, `Backups & Export`, `Audit Log`).

---

## 1. Module Boundaries (`apps/desktop/src-tauri/crates/emp-core/src/` & `src-tauri/src/`)

The local engine is factored into a Tauri-free workspace crate `emp-core` (reusable in Phase 8 mobile and cleanly testable without GUI DLL dependencies), while `emp-desktop` (`src-tauri/src/`) owns the Tauri 2 shell and `#[tauri::command]` bindings (`commands.rs`).

| Module | Responsibility | Key Invariants |
| --- | --- | --- |
| `error.rs` | Typed `EmpError` enum serialized as `{ code, message, user_action, field_errors }` | Never leaks raw stack traces or secret paths to frontend |
| `paths.rs` | `SchoolData/` directory layout, canonical filename guard, atomic file write, SHA-256 | Rejects `..`, path separators, absolute paths, and symlink escapes |
| `db/mod.rs` | Opens SQLite (`WAL`, `foreign_keys=ON`, `synchronous=FULL`, `busy_timeout=5000`), runs `PRAGMA integrity_check` | Only Rust opens `school.db`; frontend has zero SQL access |
| `db/migrations.rs` | Forward-only SQL migrations (`V0001__...`) with `_schema_migrations` tracking | Always takes & verifies `pre_migration` backup before pending migrations; auto-restores snapshot on failure |
| `audit.rs` | Append-only `audit_events` writer (`create`, `update`, `delete`, `login`, `login_failed`, `export`, `restore`) | Protected by SQLite `BEFORE UPDATE` / `BEFORE DELETE` `ABORT` triggers |
| `changelog.rs` | Append-only `change_log` sync journal writer with SHA-256 payload digest | Captures `INSERT`/`UPDATE`/`DELETE` with `entity_version` and `origin_installation_id` |
| `rbac.rs` | Seeds 7 system roles + permission matrix; checks permissions before IPC execution | Zero per-user or per-login licence limits |
| `auth.rs` | Argon2id password hashing (`m=65536, t=3, p=1`), login lockout, offline admin reset | 5 failed logins trigger backoff (`30s` -> `120s` -> `900s`); audited |
| `institution.rs` | Bootstrap status, `SetupWizard` atomic commit, multi-year `academic_years` & `terms` | Generates institution UUIDv7 & installation UUIDv7 locally |
| `backup.rs` | SQLite Online Backup API (`rusqlite::backup::Backup`), post-backup `PRAGMA integrity_check`, rotation (`14d`/`8w`/`12m`), external ZIP bundle, staged recovery restore | Never copies live `.db` raw; validates backup integrity before overwriting live DB |
| `export.rs` | `FR-102` Full Data Export (`CSV` per table + `institution_export.json` + `documents/`) | **Intentionally ungated** — zero licence, capacity, or cloud checks |
| `commands.rs` | Typed `#[tauri::command]` IPC surface enforcing session + RBAC | Uniform `Result<T, EmpError>` responses |

---

## 2. Security Boundaries

- **CSP (`tauri.conf.json`):** `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'` — zero remote code execution or external calls in Phase 1.
- **Capabilities (`capabilities/default.json`):** `core:default` only; no unrestricted shell or filesystem plugins exposed to the WebView.
- **Secrets:** Zero vendor secrets or API keys anywhere in `apps/desktop/`.

---

## 3. Phase 1 Automated Test Matrix

1. **Database & Triggers:** Verify `journal_mode=wal`, `foreign_keys=1`, `PRAGMA integrity_check` pass, and `audit_events` `UPDATE`/`DELETE` + `change_log` `DELETE`/payload-`UPDATE` trigger aborts.
2. **Migration Backup & Rollback:** Seed DB at `V0001`, execute a failing `V0002` migration, verify `pre_migration` backup was created/verified and live DB automatically rolled back intact without partial `V0002` tables.
3. **Auth & RBAC:** Argon2id verify, 5-strike progressive lockout, admin password reset (`must_change_password`), unlimited user creation, RBAC permission allow/deny across roles.
4. **Backup & Restore:** Online Backup API + `integrity_check` pass, external ZIP export + checksum manifest, destructive DB modification followed by `restore_from_backup_file` restoring original data cleanly.
5. **Ungated Full Export & Path Safety:** `FR-102` ZIP contains CSVs, `institution_export.json`, and `documents/`; `safe_document_path` rejects `../`, `C:\`, and subdirectories.
6. **Frontend:** `tsc --noEmit`, `vitest run` (`ipc.test.ts`), `vite build`.
