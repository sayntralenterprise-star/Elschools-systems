# Desktop & Offline Architecture

**Document ID:** EMP-SPEC-04  
**Phase:** 0 (Specification Pack)  
**Target Platform:** Windows 10 / Windows 11 (x64) first  
**Primary Requirements:** DSK-001..007, BAK-001..005, FR-003..005, FR-100..102, PRD §9–10, §15

---

## 1. High-Level Desktop Architecture

EMP runs as a single, self-contained **Tauri 2** desktop application with **zero dependency** on PHP, Laravel, Docker, a local database server, or an active internet connection.

```mermaid
flowchart LR
    UI["React 18 + TypeScript + Tailwind UI (WebView2)"]
    IPC["Tauri 2 Typed IPC Commands (Least-Privilege Capabilities)"]
    CORE["Rust Engine (Auth, RBAC, Entitlements, Domain Logic, Audit)"]
    DB["SQLite WAL / Opt-in SQLCipher (school.db)"]
    FS["Local Filesystem (SchoolData/documents, backups, exports)"]
    OPT["Optional Online Workers (Update Check, Cloud Sync, AI Client)"]

    UI -->|invoke| IPC
    IPC --> CORE
    CORE --> DB
    CORE --> FS
    CORE -.->|when online & entitled| OPT
```

### Architectural Boundaries
1. **Strict IPC Isolation (`DSK-001`):** The React frontend never opens files directly and never runs SQL. Every mutation and query goes through typed `#[tauri::command]` handlers that validate inputs, check RBAC permissions, verify entitlements, and wrap writes in SQLite transactions with `audit_events` and `change_log` entries.
2. **Graceful Offline Degradation (`DSK-004`):** Cloud and AI modules expose availability flags (`online`, `cloud_active`, `ai_active`). When offline or unsubscribed, Cloud/AI panels show calm status indicators and never block or throw errors in core academic, attendance, or finance workflows.
3. **Zero Secret Keys in Client (`PRD §2.4`):** The binary ships **only** Ed25519 public keys (for verifying licence certificates and release manifests). Cloud API tokens use per-installation short-lived JWTs obtained during activation or login; no AI provider keys or Cloudflare R2 master credentials ever exist in the desktop binary.

---

## 2. Typed Rust IPC Command Namespaces

All Tauri commands return a uniform `Result<T, EmpError>` envelope (`code`, `message`, `user_action`, `field_errors`).

| Namespace | Example Commands | Responsibility |
| --- | --- | --- |
| `auth_*` | `auth_login`, `auth_logout`, `auth_change_password`, `auth_reset_user_password` | Argon2id verification, session token in Rust memory, lockout enforcement |
| `institution_*` | `institution_get`, `institution_complete_setup`, `institution_update_calendar` | Setup wizard (`FR-001`), academic years & terms |
| `people_*` | `people_search_global`, `people_create_student`, `people_import_preview`, `people_import_commit`, `people_promote_batch` | Students, guardians, staff, admissions, promotions (`FR-010..015`) |
| `attendance_*` | `attendance_mark_batch`, `attendance_ec_checkin`, `attendance_ec_checkout` | Daily/period attendance & EC pickup verification (`FR-020..022`) |
| `academics_*` | `academics_save_marks`, `academics_lock_marks`, `academics_amend_locked`, `academics_generate_report_cards`, `academics_register_course` | Assessments, moderation locks, edition engines, GPA/transcripts |
| `finance_*` | `finance_create_invoice`, `finance_record_payment`, `finance_void_record`, `finance_import_reconciliation` | Immutable ledger, receipts, Mobile Money/bank reconciliation (`FR-080..085`) |
| `documents_*` | `documents_store_file`, `documents_open_preview`, `documents_verify_integrity` | Safe content-addressed / structured file storage under `SchoolData/documents/` |
| `reports_*` | `reports_render_pdf_batch`, `reports_export_xlsx`, `reports_export_csv` | Streaming bulk report-card PDF & tabular report generation (`FR-033`, `FR-101`) |
| `backup_*` | `backup_run_now`, `backup_list`, `backup_verify_file`, `backup_export_external`, `backup_restore_wizard` | Online Backup API, integrity checks, external drive & replacement recovery (`BAK-001..004`) |
| `export_*` | `export_full_institution_archive` | Ungated full open-format data + documents export (`FR-102`) |
| `security_*` | `security_enable_sqlcipher`, `security_verify_recovery_key`, `security_export_support_logs` | Opt-in DB encryption at rest (`DSK-005`) & anonymised diagnostics |
| `licence_*` | `licence_get_status`, `licence_activate_online`, `licence_generate_offline_request`, `licence_import_offline_response` | Ed25519 verification, entitlements (`LIC-001..005`) |
| `update_*` | `update_check_manifest`, `update_download_package`, `update_import_offline_package`, `update_apply_and_restart` | Signed update verification & pre-migration backup (`UPD-001..005`) |
| `sync_*` | `sync_get_status`, `sync_run_now`, `sync_resolve_conflict` | Optional Phase 5 Cloud sync agent (`CLD-004`) |
| `ai_*` | `ai_estimate_cost`, `ai_preview_redacted_payload`, `ai_execute_query` | Optional Phase 7 AI privacy-gated client (`AI-005..006`) |

---

## 3. Local Filesystem Layout (`SchoolData/`)

Default root on Windows: `%LOCALAPPDATA%\EMP\SchoolData\` (configurable during setup wizard to e.g. `D:\SchoolData\`, stored in a small bootstrap pointer config).

```text
SchoolData/
├── database/
│   ├── school.db
│   ├── school.db-wal
│   └── school.db-shm
├── documents/
│   ├── student_photos/
│   ├── certificates/
│   ├── receipts/
│   └── attachments/
├── backups/
│   ├── daily/
│   ├── weekly/
│   ├── monthly/
│   └── pre_migration/
├── exports/
└── logs/
```

### Filesystem Safety Rules
1. **Path Traversal Prevention:** Rust validates every stored filename and rejects `..`, absolute paths, or symbolic links outside `SchoolData/documents/`. Files are named `{uuidv7}.{ext}` on disk while preserving `file_name` in `documents`.
2. **Atomic File Writes:** Documents, exports, and backups are written to `{target}.tmp` with `flush()` + `sync_all()` and atomically renamed (`std::fs::rename`), preventing half-written files on power loss (`DSK-006`).
3. **Document Integrity:** Every file written to `SchoolData/documents/` computes a SHA-256 hash stored in `documents.sha256` and verified on restore or cloud upload.

---

## 4. Backup, Integrity & Recovery Engine (`BAK-001..005`, `DSK-006`)

### 4.1 SQLite Online Backup API & Verification
1. Rust uses `rusqlite::backup::Backup` (`sqlite3_backup_init` / `step`) with configurable page chunks so UI reads do not stall during backup.
2. Immediately after backup completion, Rust opens the destination `.db` file read-only and executes `PRAGMA integrity_check;`.
3. Only if `integrity_check == "ok"` is the backup marked `verified` in `backup_records` with its `sha256`. Failed backups are quarantined and surfaced as an immediate alert.

### 4.2 Rotation Schedule
- **Daily:** Kept for 14 days (`daily/emp_backup_YYYYMMDD_HHMMSS.empbak`).
- **Weekly:** Promoted every 7 days; kept for 8 weeks.
- **Monthly:** Promoted every 30 days; kept for 12 months.
- **Pre-Migration (`UPD-004`):** Created automatically before any schema migration; never auto-pruned until at least one newer verified backup exists.
- **External Drive (`BAK-003`):** One-click bundle (verified DB snapshot + `documents/` archive + `manifest.json` with SHA-256 checksums) written to any user-selected USB/external drive, plus optional scheduled reminder/copy.

### 4.3 Replacement-Computer Recovery Wizard (`BAK-004`)
On a fresh install (or triggered from Settings → Recovery):
1. User selects a local `.empbak` / external-drive bundle (or downloads an encrypted cloud backup in Phase 5).
2. If SQLCipher or client-side cloud encryption is active, user enters their passphrase or 24-word/hex **Recovery Key**.
3. Rust verifies archive SHA-256 checksums and runs `PRAGMA integrity_check` on the staged DB.
4. Rust atomically replaces `SchoolData/database/school.db` and `SchoolData/documents/`, logs a `restore` event in `audit_events`, and prompts for licence activation/transfer (`LIC-006`) if hardware changed.

---

## 5. Opt-In SQLCipher Encryption at Rest (`DSK-005`)

- **Default State:** **Off** in v1.0 so schools are never locked out by forgotten passphrases on single-PC deployments; Windows BitLocker / OS account security + encrypted cloud backups (`BAK-005`) protect disk/off-site data.
- **Enabling Encryption:**
  1. Admin initiates "Enable Database Encryption" and sets a strong institutional encryption passphrase.
  2. Rust generates a random 256-bit Data Encryption Key (`DEK`), wraps it twice: (a) with an Argon2id-derived key from the passphrase, and (b) with a newly generated **Institutional Recovery Key** displayed once for printing/PDF export.
  3. Rust creates a pre-encryption verified backup, runs `sqlcipher_export` to produce an encrypted `school.db.enc`, runs `PRAGMA integrity_check` with the `DEK`, and swaps it atomically.
  4. The wrapped key metadata is stored in `SchoolData/database/keyslot.json` (never the raw passphrase or plaintext DEK).
- **Zero Vendor Escrow:** The vendor never stores the institution's SQLCipher passphrase or Recovery Key.

---

## 6. Offline Authentication & RBAC (`FR-003`, `FR-004`)

1. **Password Hashing:** `argon2` crate (`Argon2id`, `m=65536 KiB`, `t=3`, `p=1`, 16-byte random salt).
2. **Account Lockout:** 5 consecutive failed logins trigger exponential backoff (`30 s` → `2 min` → `15 min` via `users.locked_until`), recorded in `audit_events`.
3. **Administrator Reset:** An active `admin` user can reset another user's password offline (`must_change_password = 1`), generating an `audit_events` record.
4. **Seeded System Roles (customisable):** `owner_director`, `admin_registrar`, `bursar`, `teacher_lecturer`, `hod_dean`, `caregiver`, `auditor_readonly`. Permissions are checked in Rust before every IPC command executes.

---

## 7. Security Hardening, Performance & Usability (`PRD §15`)

| Target | Engineering Control |
| --- | --- |
| **Tauri Capabilities (`DSK-003`)** | Explicit capability allowlist in `src-tauri/capabilities/default.json`; no shell-execute plugin exposed to frontend; strict CSP (`default-src 'self'`, `connect-src 'self' https://api.<domain>`, no `'unsafe-eval'`, no remote script loading). |
| **Cold Start `< 5 s`** | Lazy-load non-active edition UI chunks via React `lazy()`; defer secondary background tasks (backup rotation check, update check) until 3 seconds after first paint. |
| **Search/List `< 300 ms` @ `10,000+` students** | SQLite FTS5 (`global_search_fts`), keyset pagination, virtualized data tables in React. |
| **1,000 Report Cards `< 2 min`** | Rust worker pool aggregates student marks in memory from single-pass SQL queries and renders PDFs directly via Rust PDF library (`printpdf` / Typst-core) — no slow headless-Chrome spawn per student. |
| **Marks Grid (100+ rows)** | Keyboard-first navigation (`Enter` / `Tab` / arrow keys), instant client-side range validation + debounced Rust batch save. |
| **Display & Accessibility** | Responsive layout verified at `1366×768`; high-contrast printable report/receipt stylesheets; WCAG 2.1 AA focus rings, labels, and keyboard shortcuts. |
| **Diagnostics (`PRD §15`)** | Rolling local log files (`SchoolData/logs/`, PII-scrubbed); one-click "Export Support Bundle" (logs + schema version + integrity status, zero student/finance data); opt-in crash reports only. |
