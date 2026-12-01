# Licensing, Activation & Lifetime Updates Specification

**Document ID:** EMP-SPEC-05  
**Phase:** 0 (Specification Pack)  
**Primary Requirements:** LIC-001..009, UPD-001..007, ADM-002..003, PRD §7–8, §14, §20

---

## 1. Perpetual Institution Licensing Model

1. **Ownership:** Every licence belongs to the **institution** (`INST-XXXXXX`), never to an individual purchaser or computer.
2. **Licence Key Format:** Human-readable Crockford Base32 key with checksum, e.g. `EMP-UG-XXXX-XXXX-XXXX`. Stored **hashed** server-side (`HMAC-SHA256` with server pepper + Argon2id verifier); plaintext keys are never persisted in the cloud database after issuance.
3. **Installations Rule (`PRD §7.2`, Confirmed):**
   - One institution licence authorizes **1 primary production installation** in v1.0.
   - Additional installations (e.g., separate bursar or campus machine) are an **explicit licence entitlement** (`max_installations > 1`). Each installation maintains its own independent local SQLite DB unless Cloud synchronization (`CLD-004`) is purchased.
4. **Perpetual Guarantee (`LIC-004`, Business Rules 1–3):**
   - `licence_type` is always `"perpetual"`, `updates` is `"lifetime"`, and `renewal_date` does not exist.
   - Short-lived online API/sync JWTs expiring **never** expire or degrade the local software licence.
   - After activation, the desktop app runs indefinitely with **zero server contact**.

---

## 2. Ed25519 Signed Licence Certificate (`LIC-003`)

Both online (`LIC-001`) and offline (`LIC-002`) activation produce an identical signed certificate envelope verified by the desktop app against an **Ed25519 public key compiled into the Rust binary**.

```json
{
  "certificate": {
    "schema_version": 1,
    "licence_id": "EDU-UG-0000128",
    "institution_id": "01936d2a-8b10-7c4e-9f12-000000000128",
    "installation_id": "01936d2b-1102-7a01-8844-112233445566",
    "device_fingerprint_hash": "sha256:9f86d081884c7d659a2feaa0c55ad015...",
    "edition": "institution_suite",
    "enabled_editions": ["early_childhood", "primary", "secondary", "higher_ed"],
    "licence_type": "perpetual",
    "student_capacity": 1000,
    "max_installations": 1,
    "updates": "lifetime",
    "modules": ["finance", "attendance", "documents", "reporting"],
    "issued_at": "2026-11-27T12:00:00Z",
    "key_id": "emp-lic-ed25519-2026-01"
  },
  "signature": "<base64-ed25519-signature-over-RFC8785-canonical-certificate-json>"
}
```

### Verification & Key Rotation
- Rust canonicalizes `certificate` using **RFC 8785 (JCS)** and verifies `signature` against the embedded public key indexed by `key_id`.
- Multiple public keys (`key_id`) may be embedded in the binary to support clean offline key rotation without invalidating legacy certificates.

---

## 3. Tolerant Device Fingerprinting (`LIC-007`)

School computers frequently receive RAM upgrades, external drives, or Windows feature updates. Fingerprinting must prevent casual key sharing without punishing normal maintenance:
- **Collected Signals (hashed locally, never sent raw):** Windows `MachineGuid`, motherboard/BIOS UUID, primary OS volume serial, CPU brand string.
- **Tolerant Matching Rule:** At least **3 of 4** signals must match the stored component hashes when validating locally or checking in online. If fewer than 3 match (e.g., full motherboard/PC replacement), the app enters a **grace read-write prompt** asking the admin to run an **Installation Transfer** (`LIC-006`) without locking out existing records or data export.

---

## 4. Activation & Transfer Flows

### 4.1 Online & Offline Activation (`LIC-001`, `LIC-002`)

```mermaid
sequenceDiagram
    actor Admin as School Admin
    participant App as Desktop App (Rust)
    participant Portal as Customer Licensing Portal
    participant API as Cloud Licensing API

    alt Online Activation (LIC-001)
        Admin->>App: Enter licence key + institution name
        App->>App: Compute device_fingerprint_hash + installation_id
        App->>API: POST /api/v1/licensing/activate
        API->>API: Validate key hash, capacity, max_installations
        API-->>App: Signed Ed25519 certificate + installation JWT
        App->>App: Verify signature with embedded public key, save licence_cache
    else Offline Activation (LIC-002)
        Admin->>App: Enter licence key & click Generate Request
        App-->>Admin: Save signed/structured request file (.emp-req)
        Admin->>Portal: Upload .emp-req from any internet device
        Portal->>API: POST /api/v1/licensing/offline-activate
        API-->>Portal: Signed response file (.emp-lic)
        Admin->>App: Import .emp-lic via USB
        App->>App: Verify Ed25519 signature, save licence_cache
    end
```

### 4.2 State Machines: Licence & Installation Transfer

```mermaid
stateDiagram-v2
    [*] --> Unactivated
    Unactivated --> Active : "Signed cert verified (online/offline)"
    Active --> Warn90 : "Active students >= 90% cap"
    Warn90 --> GraceBuffer : "Active students > 100% cap"
    GraceBuffer --> CapacityBlockedNewOnly : "Active students > 110% cap"
    CapacityBlockedNewOnly --> Active : "Band upgrade cert imported or student count drops"
    Active --> TransferPending : "Device fingerprint mismatch or transfer initiated"
    TransferPending --> Active : "New machine cert imported + old installation released"
```

```mermaid
stateDiagram-v2
    [*] --> Provisioned
    Provisioned --> Active : "First activation bound to device_fingerprint_hash"
    Active --> Released : "Admin releases old PC voluntarily (LIC-006)"
    Active --> DamagedRecoveryRequested : "PC lost/damaged; admin requests vendor approval"
    DamagedRecoveryRequested --> Revoked : "Vendor Support verifies institution & approves"
    Released --> Transferred : "New installation activated with same licence"
    Revoked --> Transferred : "Replacement installation activated + backup restored"
```

---

## 5. Cloud Licensing Data Model & Portal Isolation (`PRD §7.4`, `ADM-002`)

Cloud PostgreSQL tables owned by `cloud/api/app/Licensing/`:
- `institutions` (`id`, `institution_code`, `name`, `country_code`, `contact_email`, `contact_phone`, `created_at`)
- `licences` (`id`, `institution_id`, `licence_id_code` e.g. `EDU-UG-0000128`, `licence_key_hash`, `edition`, `student_capacity`, `max_installations`, `licence_type`, `status`, `issued_at`)
- `licence_modules` (`id`, `licence_id`, `module_code`, `enabled_at`)
- `licence_installations` (`id`, `licence_id`, `installation_id`, `device_fingerprint_hash`, `machine_label`, `activation_mode`, `activation_date`, `last_seen_at`, `status`)
- `licence_transfers` (`id`, `licence_id`, `from_installation_id`, `to_installation_id`, `transfer_type`, `reason`, `approved_by_vendor_user_id`, `completed_at`)
- `software_releases` (`id`, `version`, `release_channel`, `platform`, `artifact_r2_key`, `sha256`, `manifest_signature_b64`, `release_notes_md`, `min_supported_os`, `published_at`)

> **Zero School-Data Rule (`ADM-002`):** Vendor Support Agents and the Vendor Admin Portal (`apps/admin-portal/`) can inspect `institutions`, `licences`, `licence_installations`, `cloud_subscriptions`, and `ai_credit_ledger` metadata, but **never** have endpoints, database views, or decryption keys to read student, guardian, academic, or school finance data.

---

## 6. Lifetime Update Architecture (`UPD-001..007`, `ADM-003`)

### 6.1 Release Signing & Key Isolation (`ADM-003`)
- Release binaries (`.msi` / `.exe` / `.emp-upd` delta or installer packages) and `manifest.json` are signed in an **isolated CI/offline signing step** using hardware/YubiKey or dedicated HSM-backed Ed25519 keys.
- **Private signing keys never reside on the Contabo VPS or Laravel web servers.** The web API only serves the published release metadata and Cloudflare R2 download URLs.

### 6.2 Signed Release Manifest Schema
```json
{
  "version": "1.4.0",
  "channel": "stable",
  "platform": "windows-x86_64",
  "min_os": "Windows 10 1809",
  "min_schema_version": 1,
  "download_url": "https://releases.emp.example/win-x64/emp-1.4.0-x64.msi",
  "sha256": "e3b0c44298fc1c149afbf4c8996fb924...",
  "size_bytes": 48291040,
  "release_notes_md": "## What is new in 1.4.0...",
  "published_at": "2027-02-15T10:00:00Z",
  "signature": "<base64-ed25519-signature>"
}
```

### 6.3 Update & Migration Rollback State Machine (`UPD-003`, `UPD-004`)

```mermaid
stateDiagram-v2
    [*] --> UpToDate
    UpToDate --> UpdateAvailable : "Manifest verified (online or USB .emp-upd)"
    UpdateAvailable --> Downloading : "Background download or USB copy"
    Downloading --> ReadyToInstall : "SHA-256 + Ed25519 signature verified"
    Downloading --> UpToDate : "Verification failed (quarantine & warn)"
    ReadyToInstall --> PreUpdateBackup : "User clicks Install Now"
    PreUpdateBackup --> ApplyingBinaryAndMigrations : "Online backup + integrity_check passed"
    PreUpdateBackup --> ReadyToInstall : "Backup failed (abort safely)"
    ApplyingBinaryAndMigrations --> UpToDate : "Migrations committed & startup check OK"
    ApplyingBinaryAndMigrations --> RolledBack : "Migration failed -> restore pre_migration backup"
    RolledBack --> ReadyToInstall : "Previous DB restored + incident logged"
```

### 6.4 Offline USB Updates (`UPD-005`)
- Customer Licensing Portal lets any institution download a bundled `.emp-upd` archive (`installer + manifest.json + signature`) onto a USB drive.
- In-app **Software Update Centre** has an "Install Offline Update Package" button that performs the exact same Ed25519 signature check, SHA-256 check, pre-migration verified backup, and rollback safety pipeline as online updates.
