# Phase 2 Design Note — Licensing, Activation & Entitlements

**Date:** 28 November 2026  
**Scope:** Perpetual institution licensing (`LIC-001`..`LIC-009`), offline/online Ed25519 signed certificates, 3-of-4 tolerant device fingerprinting, Entitlement Engine (`ok` / `warn_90` / `grace_100_to_110` / `blocked_over_110`), Cloud Laravel 12 Licensing API (`cloud/api/`), Desktop Licensing UI, and Customer Licensing Portal (`apps/licensing-portal/`).

---

## 1. Cross-Language Ed25519 Signing Contract (PHP ↔ Rust)

Both the Cloud Laravel API (`ParagonIE_Sodium_Compat::crypto_sign_detached`) and Desktop Rust engine (`ed25519_dalek::VerifyingKey::verify_strict`) sign and verify over **RFC 8785-style recursively key-sorted compact UTF-8 JSON** (`CanonicalJson::encode` in PHP, `canonical_certificate_json` in Rust):
- No whitespace after `:` or `,`, `/` unescaped (`JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE`), object keys sorted lexicographically by Unicode code point at every nesting depth.
- `SignedLicenceEnvelope` = `{ "certificate": LicenceCertificate, "signature": "<base64-standard-64-byte-ed25519-sig>" }`.
- Embedded public key registry in `emp-core` keys by `certificate.key_id` (supports seamless key rotation without breaking older certificates).
- **Development Key Notice:** `"emp-lic-ed25519-dev-01"` is included strictly for local development and automated cross-language test-vector verification; production builds replace/append production public keys generated offline/HSM (`ADM-003`).

---

## 2. Tolerant Device Fingerprinting (`LIC-007`)

Desktop collects 4 local hardware/OS signals hashed individually via SHA-256 (never sending raw identifiers):
1. `os_arch` (OS family + CPU architecture)
2. `host_label` (`COMPUTERNAME` / `HOSTNAME`)
3. `machine_guid` (Windows Registry `HKLM\SOFTWARE\Microsoft\Cryptography\MachineGuid` or OS fallback)
4. `install_root` (canonical `SchoolData` root volume/path hash)

Composite `device_fingerprint_hash = "sha256:" + sha256(sorted_components)`.  
Matching compares stored component hashes vs. current component hashes: **>= 3 of 4** matches passes silently (`fingerprint_matched = true`); `< 3` prompts an Installation Transfer (`LIC-006`) without locking out existing data or exports.

---

## 3. Entitlement Engine (`LIC-005`) & Strict Separation

- **Licence vs. Cloud vs. AI:** `EntitlementSnapshot` tracks three independent entitlement surfaces. Cloud/AI expiry never disables local software or existing records; online JWT expiry never expires a perpetual licence (`LIC-004`).
- **Capacity Enforcement (`LIC-005` Confirmed):**
  - `active_students * 100 < limit * 90` → `ok`
  - `active_students <= limit` → `warn_90` (soft upgrade prompt; creation allowed)
  - `active_students * 10 <= limit * 11` → `grace_100_to_110` (+10% grace buffer; creation allowed)
  - `active_students * 10 > limit * 11` → `blocked_over_110` (blocks **only** new student creation; reading, editing, backups, and `FR-102` full export remain 100% unlocked).

---

## 4. Cloud Licensing API (`cloud/api/`)

PostgreSQL + SQLite-compatible migrations in `cloud/api/database/migrations/`:
- `institutions`, `licences` (stores `licence_key_hash` via HMAC-SHA256 only; plaintext key returned once on issuance), `licence_modules`, `licence_installations`, `licence_transfers`, `software_releases`, `licensing_audit_logs`, `idempotency_keys`.
- Endpoints:
  - `POST /api/v1/institutions` (dev/admin institution & perpetual licence issuance)
  - `GET /api/v1/licensing/institutions/{institutionId}` (portal lookup)
  - `POST /api/v1/licensing/activate` (`Idempotency-Key`, online activation `LIC-001`)
  - `POST /api/v1/licensing/offline-activate` (`.emp-req` → `.emp-lic`, `LIC-002`)
  - `POST /api/v1/licensing/transfers` & `POST /api/v1/licensing/transfers/{transferId}/approve` (`LIC-006`)
  - `GET /api/v1/licensing/entitlements` (separated Licence/Cloud/AI snapshot)
