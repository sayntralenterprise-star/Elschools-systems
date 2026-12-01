# Mobile Companion Test Plan (Phase 8 Verification)

**Document ID:** EMP-SPEC-MOB-TEST  
**Scope:** Automated verification across Laravel Cloud API (`MobileCompanionApiTest.php`) and `apps/mobile` (`mobile.test.ts`).

---

## 1. Cloud API Contract & Security Tests (`MobileCompanionApiTest.php`)

1. **Entitlement Bundling (`MOB-001` / Zero Per-User Fees):**
   - Institutions on Cloud Starter or without Cloud return `402 Payment Required` when calling `POST /api/v1/mobile/devices/register`.
   - Institutions on Cloud Professional / Enterprise register multiple teacher, caregiver, and admin devices cleanly with zero per-user fees.
   - Attempting to register Phase 9 roles (`guardian`, `student`) returns `422` / `403`.
2. **Push Registration & Metadata:**
   - Valid `POST /api/v1/mobile/notifications/register-push` stores FCM/APNs token for the bound device and returns updated metadata.
3. **Offline Queue Push, Finance Protection & Moderation:**
   - Mobile teacher pushes idempotent attendance and **draft** `assessment_results` (`200`, `acked_change_ids`).
   - Mobile teacher attempting to write `payments` is rejected (`rejected`), never mutating ledger state.
   - Mobile teacher attempting to overwrite `assessment_results` locked on Desktop (`lock_status = 'locked'`) triggers a conflict record rather than mutating locked grades.
4. **Role-Scoped Pull & Child-Data Access Audit:**
   - Teacher pulling via `GET /api/v1/sync/pull` receives only permitted classroom tables (never finance) and records a `mobile_child_access_audits` audit row.
5. **Remote Revocation & Wipe (`MOB-006`):**
   - Admin calls `POST /api/v1/mobile/devices/{deviceId}/revoke`.
   - Immediate subsequent sync/AI request from that device fails with HTTP `401` and `{ "code": "DEVICE_REVOKED", "wipe_required": true }`.
   - Device completes local purge and posts `POST /api/v1/mobile/devices/{deviceId}/wipe-ack`, transitioning status to `wiped`.

## 2. Mobile App Unit Tests (`apps/mobile/src/services/mobile.test.ts`)

1. **Offline Queue Idempotency & Guardrails:** Generating queued mutations assigns unique UUIDv7 `change_id`, blocks local enqueueing of read-only finance tables (`invoices`, `payments`, `receipts`), marks acked IDs, and flags conflicts.
2. **PIN Lock & Encrypted Store Protection:** Store starts locked once PIN is set, rejects invalid PINs, unlocks on valid PIN, and clears all cached records + pending queue on `wipeAll()`.
3. **Low-Data Mode:** Low-data toggle selects compact delta pull size (`limit = 100` vs `500`).
4. **Role-Based Capabilities (`PRD §16A`):** Teacher/Caregiver views exclude Admin Device Revocation controls; Admin views enable device management; Phase 9 Guardian/Student features are absent.
