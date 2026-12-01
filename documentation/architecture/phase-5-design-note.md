# Phase 5 Design Note — Cloud Backups (Cloudflare R2), Storage, Sync & Remote Access

**Phase:** 5 (Cloud Services)  
**Primary Requirements:** CLD-001..006, BAK-005, MOB-004, MOB-008, MOB-009, PRD §11, §16A, §20–21  
**Confirmed Cloud Infrastructure:** Contabo VPS + Dokploy (Laravel Cloud API + PostgreSQL) + **Cloudflare R2** object storage (explicitly **not** AWS S3).

---

## 1. Authentication & Package Entitlements

- **Installation JWT (`InstallationJwt`):** HS256 JWT issued upon activation (`activateOnline`) and role-scoped mobile/remote session issuance (`POST /api/v1/cloud/auth/token`). Claims carry `sub` (installation UUID), `inst` (institution UUID), `lic` (licence code), `role` (`desktop_primary`, `owner_director`, `admin_registrar`, `bursar`, `teacher_lecturer`, `caregiver`), `iat`, and `exp`.
- **Middleware (`AuthenticateInstallationJwt`):** Enforces valid Bearer JWT on all `/api/v1/cloud/*` (except admin-token `/accounts/provision` and `/auth/token`) and `/api/v1/sync/*` endpoints, attaching verified claims as `emp_jwt`.
- **Perpetual Independence (`CLD-005`):** Expiring Cloud JWTs or expired Cloud subscriptions never disable or degrade local desktop licensing (`updates = "lifetime"`, `licence_type = "perpetual"`).
- **Cloud Package Matrix (`config/emp.php -> cloud_packages`):**
  - `starter` (10 GB, backup & document storage, `sync_enabled = false`, `mobile_access_included = false`)
  - `standard` (50 GB, backup & document storage, `sync_enabled = false`, `mobile_access_included = false`)
  - `professional` (200 GB, backup & document storage, `sync_enabled = true`, `mobile_access_included = true`, `remote_access_enabled = true`)
  - `enterprise` (1 TB, all enabled)

---

## 2. Cloudflare R2 Object Storage & Presigned URLs (No AWS S3)

- `CloudflareR2Presigner` generates AWS SigV4-compatible **Cloudflare R2** presigned `PUT`/`GET` URLs (`https://{account_id}.r2.cloudflarestorage.com/{bucket}/{key}`, signing region `auto`) and rejects any `amazonaws.com` endpoint.
- Strict per-institution object key isolation:
  - Backups: `institutions/{institution_id}/backups/{tier}/{backup_id}.empenc`
  - Documents: `institutions/{institution_id}/documents/{document_id}/{filename}`
- **Separate Storage Metering (`CLD-003`, `CLD-006`):** `backup_bytes_used` and `document_bytes_used` are tracked independently and summed against `quota_bytes`. Alert levels trigger at `warn_80` (`>= 80%`), `warn_95` (`>= 95%`), and `over_quota` (`>= 100%`).

---

## 3. Client-Side Zero-Knowledge Encrypted Backups (`.empenc`)

1. Desktop runs `backup::create_raw_sqlite_backup()` (SQLite Online Backup API + `PRAGMA integrity_check`).
2. `emp-core/src/cloud.rs` reads raw bytes, generates random 16-byte salt + 12-byte nonce, derives a 32-byte key from the **institution-owned Recovery Key** via `Argon2id`, and seals plaintext using `ring::aead::AES_256_GCM` with header `"EMPENC01"`:
   - `8B magic ("EMPENC01") || 16B salt || 12B nonce || AES-256-GCM(ciphertext + 16B tag)`
3. Neither the plaintext DB nor the Recovery Key ever leaves the institution's computer. Only ciphertext size & SHA-256 are sent to `POST /api/v1/cloud/backups/initiate` and `/complete`.

---

## 4. 30-Day Recovery Grace Period (`PRD §11.2`)

| Subscription State | Uploads / Sync Push & Pull / Remote Read | `GET /cloud/backups/list` & `POST /cloud/backups/restore-url` | Local Desktop |
| --- | --- | --- | --- |
| `active` | Allowed (`200`) | Allowed (`200`) | 100% Operational |
| `grace_period` (0–30 days past `expires_at`) | Blocked (`402`) | **Allowed (`200`)** | 100% Operational |
| `expired` (> 30 days past `expires_at`) or `none` | Blocked (`402`) | Blocked (`402`) | 100% Operational |

---

## 5. Sync Engine, Conflict Rules & Role-Scoped Pull (`CLD-004`, `MOB-008`, `MOB-009`)

- **Idempotency:** Duplicate `Idempotency-Key` headers on `POST /api/v1/sync/push` replay the exact first response without duplicating `sync_events`.
- **Write Authority:**
  - Finance & Licence tables (`invoices`, `payments`, `receipts`, `void_events`, `licence_cache`, `budgets`, `expenses`): `desktop_primary` only; non-primary installations or mobile roles receive an explicit rejection entry and never overwrite desktop accounting state.
  - `assessment_results` where existing server record has `lock_status == 'locked'`: non-primary writes are recorded as conflicts rather than overwriting locked grades.
  - All other synced entities use optimistic concurrency (`expected_version == current_version`): matching writes advance `server_version` and append a monotonic `sync_events.cursor`; mismatched versions create a `sync_conflicts` record resolved via `POST /api/v1/sync/conflicts/{id}/resolve` (`keep_server` or `accept_client`).
- **Tombstones:** `DELETE` sets `is_deleted = true`; stale non-delete updates cannot resurrect deleted records.
- **Role-Scoped Pull (`MOB-008`):** Server filters `sync_events` by authenticated JWT `role`:
  - `teacher_lecturer` / `caregiver`: students, enrolments, attendance, assessments, EC care/milestones, timetable/classes/subjects (never financial tables).
  - `bursar`: students, fee structures, invoices, payments, receipts, void events, expenses.
  - `desktop_primary` / `owner_director` / `admin_registrar`: full institutional entity set.
- **Minimum Version Gate (`MOB-009`):** `X-App-Platform` + `X-App-Version` below server minimum returns HTTP `426` with `X-Min-App-Version`.

---

## 6. Test Plan

1. **Cloud API (`CloudAndSyncApiTest.php` + PHPStan Level 6):** JWT auth enforcement, Cloudflare R2 presign & AWS S3 rejection, `.empenc` backup lifecycle, separate backup/document usage & 80%/95% alerts, 30-day grace restore-open / upload-closed (`402`), sync push idempotency, conflict creation & resolution, finance write-authority protection, role-scoped pull filtering, `426` min version check, and remote summary.
2. **Rust (`emp-core`):** `.empenc` Argon2id + AES-256-GCM encrypt/decrypt/tamper rejection/restore integrity, `V0004` migration, `change_log` sync batching, ack updates, and conflict recording.
3. **Desktop UI:** TypeScript strict check, Vitest, and production Vite bundle.
