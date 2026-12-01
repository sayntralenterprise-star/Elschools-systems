# Cloud Services, Synchronization, Billing & Deployment Specification

**Document ID:** EMP-SPEC-06  
**Phase:** 0 (Specification Pack)  
**Confirmed Infrastructure:** **Contabo VPS + Dokploy** (Dockerized compute) + **Cloudflare R2** (object storage, zero egress; **not AWS S3**)  
**Primary Requirements:** CLD-001..006, BAK-005, BIL-001..006, MOB-001..012 (readiness), PRD §11–12, §20–21

---

## 1. Deployment Topology (Contabo VPS + Dokploy + Cloudflare R2)

All cloud services are packaged as Docker containers managed by **Dokploy** on Contabo VPS instances, using **Cloudflare R2** via its R2 HTTP/Presigned URL endpoint for durable object storage (explicitly **not** AWS S3).

```mermaid
flowchart LR
    DESK["Desktop App (Tauri 2 + Sync Agent)"]
    MOB["Unified Mobile App (Phase 8+, Role-Scoped)"]
    PORTALS["Customer & Vendor Portals (React)"]
    PROXY["Dokploy Reverse Proxy (TLS 1.2+ / Let's Encrypt)"]
    API["Laravel Cloud API (PHP 8.3+ / Octane)"]
    Q["Laravel Queue Workers + Scheduler"]
    PG["PostgreSQL 16 + pgvector"]
    RED["Redis (Queues, Rate Limits, Idempotency)"]
    LITE["LiteLLM Model Router"]
    R2["Cloudflare R2 (Backups, Docs, Releases - Not AWS S3)"]

    DESK -->|HTTPS| PROXY
    MOB -->|HTTPS| PROXY
    PORTALS -->|HTTPS| PROXY
    PROXY --> API
    API --> PG
    API --> RED
    API --> Q
    Q --> PG
    Q --> LITE
    API -->|Short-lived Presigned URLs| R2
    DESK -->|Direct Encrypted Upload/Download| R2
```

### Operational Standards on Contabo VPS + Dokploy
- **Environment Isolation:** Separate Dokploy projects/networks for `staging` and `production`; internal services (`postgres`, `redis`, `litellm`) bind only to private Docker networks and are never exposed publicly.
- **Cloud Database DR:** Automated daily `pg_dump` encrypted snapshots of Cloud PostgreSQL uploaded to a restricted **Cloudflare R2** infrastructure bucket so Contabo VPS failure is recoverable within RPO ≤ 24h (or ≤ 1h with WAL archiving).
- **Cloudflare R2 Isolation:** Each institution's objects live under strict prefix isolation (`institutions/{institution_id}/backups/...` and `institutions/{institution_id}/documents/...`) accessed exclusively via short-lived, scope-restricted presigned URLs issued by Laravel after entitlement verification.

---

## 2. Four Distinct Cloud Capabilities (`PRD §2.4`, `CLD-001..005`)

Cloud Backup, Cloud Document Storage, Synchronization, and Remote Access are engineered and metered separately.

| Capability | Purpose | Storage / Engine | Package Availability |
| --- | --- | --- | --- |
| **1. Encrypted Cloud Backup (`BAK-005`, `CLD-002`)** | Disaster recovery of `school.db` + `documents/` bundle | Client-side AEAD encrypted blobs in Cloudflare R2 | Starter (10 GB), Standard (50 GB), Pro (200 GB), Enterprise |
| **2. Cloud Document Storage (`CLD-003`)** | Off-site document archive & cross-device attachment access | Per-institution Cloudflare R2 namespace; content-addressed | Starter, Standard, Pro, Enterprise |
| **3. Synchronization Engine (`CLD-004`)** | Multi-installation & Phase 8/9 mobile sync | PostgreSQL change projection + cursor journal | Professional (200 GB), Enterprise |
| **4. Remote Access (`CLD-005`)** | Role-scoped remote web/mobile read & approval views | Authenticated Laravel API over synced PostgreSQL projection | Professional (200 GB), Enterprise |

### 2.1 Client-Side Encrypted Backup Protocol (`BAK-005`)
1. Desktop creates a verified local snapshot (`SQLite Online Backup API` + `PRAGMA integrity_check`).
2. Desktop compresses and encrypts the snapshot locally using **XChaCha20-Poly1305** (or AES-256-GCM) with an **institution-owned Backup Key** derived from a 24-word / hex Recovery Key stored/printed by the school. **The server never sees the plaintext DB or the Backup Key.**
3. Desktop requests a presigned multipart upload URL from `POST /api/v1/cloud/backups/initiate`, uploads encrypted chunks directly to Cloudflare R2 (resumable on unstable Uganda links), and commits SHA-256 + ciphertext size via `POST /api/v1/cloud/backups/complete`.
4. Quota enforcement & alerts (`CLD-006`): Soft warnings at **80%** and **95%** of `cloud_packages.storage_limit_bytes`; backup storage and document storage are metered separately.

---

## 3. Synchronization Engine (`CLD-004`)

### 3.1 Push/Pull Protocol
- **Push (`POST /api/v1/sync/push`):** Desktop/mobile sends ordered batches from local `change_log` (`seq`, `id`, `entity_table`, `entity_id`, `operation`, `entity_version`, `payload_json`, `payload_sha256`, `origin_installation_id`) accompanied by an `Idempotency-Key` header.
- **Server Validation & Cursor:** Laravel checks: (a) active `cloud_subscription` with `sync` entitlement, (b) row-level institution & role write permissions, and (c) optimistic version match (`server_version == expected_base_version`). Accepted mutations advance a per-institution monotonic `sync_cursor` (`BIGINT`) in PostgreSQL.
- **Pull (`GET /api/v1/sync/pull?cursor=...&limit=500`):** Clients fetch all changes with `sync_cursor > last_pull_cursor`, scoped server-side row-by-row to the caller's role.

### 3.2 Conflict Resolution Matrix

| Entity Category | Write Authority (v1.0 & Mobile) | Conflict Rule |
| --- | --- | --- |
| `invoices`, `payments`, `receipts`, `void_events`, `licence_cache` | **Desktop primary only** (Mobile read-only) | Server rejects non-primary writes (`403`). Zero finance split-brain. |
| `assessment_results` (`lock_status = 'locked'`) | **Desktop primary only** | Mobile/secondary drafts rejected if desktop already locked results; surfaced in Desktop Conflict Inbox. |
| `assessment_results` (`draft`/`submitted`), `student_attendance`, `ec_daily_care_logs` | Desktop + authorised Teacher/Caregiver mobile | Optimistic concurrency (`version`). If two devices edit the same row offline, server flags `conflict` (`409` item in push response) and retains both versions until Desktop Admin/Teacher resolves via `POST /api/v1/sync/conflicts/{id}/resolve`. |
| `students`, `guardians`, `classes`, `fee_structures` | Desktop primary (or designated admin installation) | Primary installation wins on conflict; secondary edits enter Conflict Review queue, never silently dropped. |
| Deletes (`deleted_at`) | Tombstone propagation | Tombstones win over stale updates unless explicitly restored by Desktop Admin; always audited. |

### 3.3 Sync State Machine

```mermaid
stateDiagram-v2
    [*] --> Disabled
    Disabled --> Idle : "Cloud Professional/Enterprise subscription active"
    Idle --> Pushing : "Pending local change_log rows & online"
    Pushing --> Pulling : "Batch acknowledged"
    Pushing --> ConflictPending : "Server returned version conflicts"
    ConflictPending --> Idle : "User resolves conflicts in UI"
    Pulling --> Idle : "Cursor caught up & applied transactionally"
    Pushing --> PausedOffline : "Network lost (idempotent retry queued)"
    Pulling --> PausedOffline : "Network lost"
    PausedOffline --> Pushing : "Reconnect detected"
    Idle --> PausedExpired : "Cloud subscription expired (desktop core unaffected)"
    PausedExpired --> Idle : "Subscription renewed"
```

---

## 4. Phase 8/9 Mobile Companion Readiness (`PRD §21`, Confirmed)

1. **Unified Role-Based App:** One app (`apps/mobile/` in Phase 8) bundled into **Cloud Professional** and **Cloud Enterprise** with **no per-user fees**.
2. **No LAN Sync:** Phone-to-desktop LAN sync is explicitly **out of scope** (preserves the zero-local-server rule).
3. **Server-Side Row-Level Scoping (`MOB-008`):**
   - `teacher_lecturer` / `caregiver`: Pulls only students/attendance/marks/EC logs for their assigned `subject_allocations` / `streams`.
   - `admin` / `bursar` / `owner`: Pulls institution KPIs, collection/arrears summaries, attendance summaries, and approval queues.
   - `guardian` *(Phase 9)*: Pulls **only** `students` joined via `student_guardians` where `verification_status = 'school_verified'` and `consent_recorded_at IS NOT NULL`.
   - `student` *(Phase 9, Higher Ed)*: Pulls only own `course_registrations`, timetable, results, and fee balance.
4. **API Versioning (`MOB-009`):** Mobile sends `X-App-Platform` and `X-App-Version`. Cloud enforces `min_supported_app_version` cleanly (`426 Upgrade Required` with friendly message) without breaking existing desktop installations.
5. **MOB-012 Deferred:** In-app guardian Mobile Money school-fee payment remains **out of scope** until Phase 9+.

---

## 5. Cloud Expiry & 30-Day Recovery Grace Policy (`PRD §11.2`)

| State | Cloud Behaviour | Local Desktop Behaviour |
| --- | --- | --- |
| **Active** | Backups, storage, sync, remote access operational. | 100% normal. |
| **T-14 / T-7 / T-1 Days** | Automated expiry reminders (email + in-app + portal banner). | 100% normal. |
| **Expired (Days 0–30 Grace)** | New uploads, sync pushes, and remote write/read pause. **Full download/restore of existing cloud backups & documents remains open.** | **100% unaffected offline & locally.** Mobile retains read-only local cache. |
| **Post-Day 30 Non-Renewal** | Scheduled deletion job purges institution R2 prefix after final notice and audit record. | **100% unaffected.** |

---

## 6. Provider-Independent Billing Engine (`BIL-001..006`)

### 6.1 Adapter Architecture
Laravel `app/Billing/` defines a `PaymentGatewayAdapter` interface (`initiateCheckout`, `verifyTransaction`, `parseWebhook`, `supportsRefund`) so any Uganda Mobile Money aggregator / card gateway selected in Phase 6 plugs in cleanly alongside `BankTransferAdapter` and `ManualVendorVerificationAdapter`.

### 6.2 Mandatory Webhook Security (`BIL-002`)
**Rule:** A subscription or AI credit pack is **never** activated from a browser redirect URL or uploaded screenshot. Activation occurs **only** when:
1. Webhook passes cryptographic HMAC signature verification (`hash_equals`) and replay timestamp tolerance (e.g. `<= 300s`).
2. `Idempotency-Key` / `(provider, provider_tx_id)` is inserted atomically into `processed_webhooks` (duplicate webhooks return `200 OK` without double-crediting).
3. Server executes an out-of-band `verifyTransaction()` call to the gateway API confirming `amount_minor`, `currency_code`, and `status == 'successful'`.
4. (Or) A Vendor Finance Admin executes an audited **Manual Payment Verification** for bank/cash/cheque settlements.

### 6.3 Billing & Subscription Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DraftInvoice
    DraftInvoice --> PendingPayment : "Invoice issued (INV-YYYY-NNNNN)"
    PendingPayment --> Paid : "Verified webhook or manual verification"
    PendingPayment --> Failed : "Gateway declined / expired"
    Failed --> PendingPayment : "Customer retries payment"
    Paid --> ActiveSubscription : "Entitlements & AI credits provisioned"
    ActiveSubscription --> GracePeriod : "Term ended without renewal (30 days for Cloud)"
    GracePeriod --> ActiveSubscription : "Renewal payment verified"
    GracePeriod --> Expired : "Grace period elapsed"
    Paid --> Refunded : "Vendor Finance issues audited refund"
```

### 6.4 Proration, Taxes & Bundles (`BIL-003..006`)
- **Sequential Numbering:** `INV-{YYYY}-{NNNNN}` generated monotonically in PostgreSQL.
- **Currency & Taxes:** `UGX` integer minor units primary; multi-currency columns (`currency_code`, `tax_rate_bps`, `tax_minor`) ready for regional expansion.
- **Prorated Upgrades/Downgrades:** Mid-cycle upgrades compute remaining days credit toward the higher tier; downgrades apply at next renewal (or prorated credit) without abrupt mid-month backup loss.
- **Combined Cloud + AI Bundle (`BIL-006`):** Discounted commercial bundle tracked as linked `cloud_subscriptions` + `ai_subscriptions` rows so either entitlement can still be inspected independently.
