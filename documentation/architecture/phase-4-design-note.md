# Phase 4 Design Note — Lifetime Update Infrastructure & Safe Rollback

**Phase:** 4 (Updates)  
**Primary Requirements:** UPD-001..007, ADM-003, BAK-004, DSK-006  
**Key Guarantee:** Perpetual licences include lifetime software updates (`updates = "lifetime"`). Checking, staging, and installing updates never check Cloud or AI subscription status.

---

## 1. Security & Key Isolation Architecture (ADM-003)

- **Dedicated Release Signing Keypair:** Updates use an Ed25519 keypair (`emp-upd-ed25519-dev-01` in development; HSM/offline-held keys in production) strictly separated from the Licensing keypair (`emp-lic-ed25519-dev-01`).
- **Private Key Isolation:** `cloud/api` holds **only public verifying key(s)** (`config/emp.php` -> `updates.public_keys`) and verifies pre-signed manifests before storing or serving them. The private release-signing key never lives on the Cloud API web server or VPS.
- **Offline Signing CLI (`emp_release_signer`):** Provided inside `apps/desktop/src-tauri/crates/emp-core/src/bin/emp_release_signer.rs` with `keygen`, `sign`, and `bundle` subcommands so CI/offline release workstations sign manifests and build `.emp-upd` USB bundles independently of the web server.

---

## 2. Signed Manifest & Cross-Language Canonical JSON

Both Rust (`emp-core/src/updates.rs`) and PHP (`App\Updates\Crypto\ReleaseManifestVerifier`) canonicalize the 11 unsigned manifest fields lexicographically (`CanonicalJson::encode` / `canonical_manifest_json`) before Ed25519 signing/verification:

- `channel` (`"stable"` | `"beta"`)
- `download_url` (HTTPS URL to Cloudflare R2 artifact)
- `key_id` (e.g. `"emp-upd-ed25519-dev-01"`)
- `min_os` (e.g. `"Windows 10 1809"`)
- `min_schema_version` (integer)
- `platform` (`"windows-x86_64"`)
- `published_at` (RFC 3339 UTC timestamp)
- `release_notes_md` (string)
- `sha256` (lowercase 64-hex digest of installer/payload binary)
- `size_bytes` (integer > 0)
- `version` (SemVer string, e.g. `"1.2.0"`)

The signed manifest adds `signature` (Base64-encoded 64-byte detached Ed25519 signature).

---

## 3. Cloud Release API (`cloud/api/app/Updates/`)

- **Schema:** Migration `2026_11_28_000200_enhance_software_releases_table.php` extends `software_releases` with `key_id`, `download_url`, `size_bytes`, `min_schema_version`, and `is_yanked`.
- **Endpoints:**
  - `GET /api/v1/updates/manifest?channel=&platform=&current_version=` — returns the highest non-yanked SemVer manifest for channel/platform (with optional `update_available` boolean).
  - `GET /api/v1/updates/releases?channel=&platform=` — lists non-yanked releases sorted newest-first for the Customer Licensing Portal & offline USB downloads.
  - `GET /api/v1/updates/releases/{version}?platform=` — returns a specific non-yanked release manifest.
  - `POST /api/v1/updates/releases` (token-protected `X-Release-Publish-Token`) — validates SemVer, verifies Ed25519 signature against `updates.public_keys`, resolves R2 URL (`EMP_R2_RELEASES_PUBLIC_URL` + `artifact_r2_key` if not given), upserts release, logs `release.published`.
  - `POST /api/v1/updates/releases/{version}/yank` (token-protected) — marks a release yanked so `/manifest` automatically falls back to the prior safe version.

---

## 4. Offline `.emp-upd` USB Package Format (UPD-005)

A `.emp-upd` file is a standard ZIP archive containing:
- `manifest.json` — valid signed `ReleaseManifest` JSON
- `payload/<installer_filename>` — installer or executable matching `manifest.sha256` and `manifest.size_bytes`

Extraction rejects path traversal (`..`, absolute paths, multiple payload entries) and verifies:
1. Embedded Ed25519 public key for `manifest.key_id` passes `verify_strict` over canonical JSON.
2. `platform == "windows-x86_64"` and `min_schema_version <= CURRENT_SCHEMA_VERSION`.
3. `version` is strictly greater than `CURRENT_APP_VERSION` (prevents downgrade attacks).
4. Extracted binary matches `size_bytes` and `sha256` exactly; any mismatch moves the corrupted artifact into `SchoolData/updates/quarantine/`, inserts a `'quarantined'` record into `update_history`, and logs an `'update'` audit event.

---

## 5. Pre-Update Backup, Install Handoff, & Rollback State Machine (UPD-003, UPD-004)

```
check/extract -> Ed25519 + SHA-256 verify
   |-- fail --> quarantine + audit('update') + error
   '-- ok   --> stage binary + update_history(status='verified')
                  '-- prepare_safe_update_install()
                        '-- backup::create_verified_backup(..., tier="pre_migration")
                              '-- integrity_check OK -> atomic pending_install.json
                                 + update_history(status='pre_backup_ready')
                                 + audit('migration')
```

- **Local Schema (`V0003__update_history_and_preferences.sql`):** Adds `update_history` table (exported in `FR-102` archives). Update preferences (`channel`, `auto_check`, `api_base_url`) persist in `settings` (`scope='system'`, `key='update_preferences'`).
- **Rollback:** `rollback_pre_update_backup` locates the recorded `pre_backup_path`, validates it, swaps it in via `backup::swap_in_verified_sqlite_file`, verifies `PRAGMA integrity_check`, marks `update_history.status = 'rolled_back'`, and logs `audit('restore')`.
- **RBAC:** Staging, preparing installs, rolling back, and saving update preferences require `backup.manage` (or `institution.manage` for preferences). Read-only status/checks work for signed-in staff/admins without checking Cloud/AI subscriptions.

---

## 6. Test Coverage Plan

1. **Cloud API (`UpdatesApiTest.php` + PHPStan level 6):** publish auth rejection (`401`), signed release acceptance (`201`), tampered signature rejection (`422`), latest SemVer selection across channels, and yank fallback behavior.
2. **Rust (`emp-core`):** canonical JSON & Ed25519 manifest signing/tamper rejection, SemVer comparison, `.emp-upd` verification, tampered payload quarantine, `V0003` backup/install-handoff creation, and pre-update SQLite rollback integrity.
3. **Frontend (`apps/desktop` & `apps/licensing-portal`):** strict TypeScript, Vitest unit tests, and Vite production builds.
