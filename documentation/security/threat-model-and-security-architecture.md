# Threat Model & Security Architecture

**Document ID:** EMP-SPEC-SEC  
**Phase:** 0 (Specification Pack)  
**Standards Alignment:** OWASP ASVS (Desktop/Web), OWASP MASVS L1 (Mobile readiness), Uganda Data Protection and Privacy Act (2019)  
**Primary Requirements:** DSK-003, DSK-005, BAK-005, LIC-003, UPD-002, BIL-002, ADM-001..003, AI-001..006, MOB-001..008

---

## 1. Trust Boundaries

```mermaid
flowchart LR
    U["Local School User"] -->|Local Auth / Argon2id| UI["React WebView (Untrusted UI Boundary)"]
    UI -->|Typed Tauri IPC + CSP| RUST["Rust Engine (Trusted Local Boundary)"]
    RUST -->|SQLite / Opt-in SQLCipher| DISK["Local SchoolData/"]
    RUST -->|HTTPS TLS 1.2+ / Installation JWT| API["Laravel Cloud API (Contabo VPS + Dokploy)"]
    API -->|Private Docker Network| PG["PostgreSQL + pgvector"]
    API -->|Presigned Scope-Limited URLs| R2["Cloudflare R2 (Encrypted Blobs)"]
    API -->|Private Network| LITE["LiteLLM -> Zero-Retention LLM Providers"]
    ADMIN["Vendor Staff (MFA + RBAC)"] -->|Metadata Only| API
```

---

## 2. STRIDE Threat Model & Mitigations

| # | Domain / Asset | Threat (STRIDE) | Severity | Mitigation & Control |
| --- | --- | --- | --- | --- |
| **T-01** | Desktop WebView / Tauri IPC | **Elevation of Privilege / Tampering:** XSS or malicious attachment triggers arbitrary filesystem write or SQL injection. | High | Strict CSP (`default-src 'self'`, no remote script loading); least-privilege Tauri capabilities (`DSK-003`); frontend has zero direct SQLite/FS access; Rust enforces parameterised SQL queries, RBAC permission checks, and canonical path validation inside `SchoolData/`. |
| **T-02** | Local Database (`school.db`) | **Information Disclosure:** Physical theft of school laptop or unauthorised OS access exposes child & financial records. | High | Opt-in **SQLCipher** encryption at rest (`DSK-005`) with Argon2id + institution-owned Recovery Key; Windows BitLocker guidance in setup docs; Argon2id slow password hashes (`users.password_hash`); automatic lockout backoff; immutable `audit_events`. |
| **T-03** | Licensing & Certificates | **Spoofing / Tampering:** Forged licence certificates or expired online tokens locking out paying schools. | High | Certificates signed offline/server-side with **Ed25519**; Rust verifies canonical JSON against embedded public key (`LIC-003`); perpetual local validity (`LIC-004`) never tied to online JWT expiry; tolerant 3-of-4 device fingerprint prevents accidental lockouts (`LIC-007`). |
| **T-04** | Update Supply Chain (`UPD-002`, `ADM-003`) | **Tampering:** Compromised Contabo VPS or MITM serves trojanized `.msi` / `.emp-upd` package. | Critical | Release binaries and `manifest.json` are signed in an **isolated signing step** (`ADM-003`); private signing keys never touch web/VPS servers; desktop verifies Ed25519 signature + SHA-256 **before** running installer or migrations; pre-migration backup enables automatic rollback (`UPD-004`). |
| **T-05** | Cloud Backups & Cloudflare R2 | **Information Disclosure:** Misconfigured bucket or VPS compromise exposes unencrypted student databases. | Critical | Client-side **XChaCha20-Poly1305 / AES-256-GCM** encryption **before upload** (`BAK-005`) using an institution-owned Recovery Key; vendor never holds backup decryption keys; Cloudflare R2 access uses short-lived prefix-scoped presigned URLs (`institutions/{id}/...`). |
| **T-06** | Contabo VPS + Dokploy Multi-Tenancy | **Information Disclosure:** Broken object-level authorization (BOLA) leaks Institution A sync/storage rows to Institution B. | Critical | Every PostgreSQL tenant table carries `institution_id` enforced by mandatory repository/middleware tenant scoping + automated cross-tenant contract tests; internal DB/Redis/LiteLLM containers isolated on private Dokploy network behind TLS 1.2+ proxy. |
| **T-07** | Payment Webhooks (`BIL-002`) | **Spoofing / Replay:** Forged redirect or replayed Mobile Money webhook activates unpaid Cloud/AI tiers. | High | Never activate on browser redirect/screenshot; verify provider HMAC signature (`hash_equals`), timestamp window, idempotency table (`processed_webhooks`), and server-to-server `verifyTransaction()` call before granting entitlements. |
| **T-08** | AI Gateway & Child Privacy | **Information Disclosure / Repudiation:** Bulk PII leak to third-party LLM, prompt injection, or fabricated student grades. | High | Mandatory 6-step local permission & consent flow (`PRD §13.6`); local PII pseudonymisation before HTTPS; zero-retention/no-training provider contracts; tenant-isolated `pgvector`; deterministic Rust queries for all numbers (`AI-006`); advisory-only output; metadata-only audit by default. |
| **T-09** | Vendor Admin Portal (`ADM-001..002`) | **Elevation of Privilege / Insider:** Support agent views confidential school records or abuses admin portal. | High | Mandatory **MFA** (TOTP/WebAuthn) for all vendor staff; full admin audit log; architectural isolation (`ADM-002`) ensures support roles have zero endpoints or keys to inspect school databases or backups. |
| **T-10** | Phase 8/9 Mobile Companion | **Information Disclosure (Lost Phone):** Stolen teacher/guardian phone exposes local SQLite replica. | High | Encrypted on-device SQLCipher DB (`MOB-003`) with key in Android Keystore / iOS Keychain; biometric/PIN unlock; short-lived device-bound tokens; remote device revocation triggers local wipe (`MOB-001`, `MOB-003`); server-side row-level scoping (`MOB-008`). |

---

## 3. Data Privacy & Regulatory Compliance (Uganda Focus)

EMP is designed around **Uganda's Data Protection and Privacy Act, 2019** (and structured so country-specific privacy notices and retention policies can be configured per jurisdiction):

1. **Data Controller vs. Processor Clarity:**
   - **Offline Desktop:** The school/institution is the sole Data Controller and runs data entirely on its own hardware.
   - **Optional Cloud / AI:** When enabled, the vendor acts as a Data Processor under explicit Data Processing Terms; client-side encrypted backups ensure even Cloud storage remains zero-knowledge for backup contents.
2. **Protection of Children's Data (Special Personal Data):**
   - Minimal data collection; strict separation of Early Childhood health/allergy and pickup logs.
   - AI features apply heightened PII stripping for child records and prohibit automated high-stakes decisions (`PRD §2.2`).
   - Phase 9 Guardian access requires explicit school verification (`student_guardians.verification_status = 'school_verified'`) and recorded consent (`consent_recorded_at`).
3. **Data Subject Rights & Portability:**
   - **Right of Access / Portability:** `FR-102` guarantees full open-format export (`CSV/JSON` + `documents/`) at any time without vendor permission.
   - **Right to Erasure / Exit:** Cloud non-renewal retains backups for a **30-day recovery grace period** (with full download access), followed by verifiable deletion from Cloudflare R2 and PostgreSQL projections upon expiry or formal deletion request.
4. **Security Verification Baseline:**
   - Automated dependency vulnerability scanning (`cargo audit`, `npm audit`, `composer audit`) in CI.
   - Static analysis gates: `clippy -D warnings`, TypeScript `strict: true`, PHPStan/Larastan.
   - Contract tests verifying tenant isolation, webhook idempotency, and zero cross-role data leakage.
