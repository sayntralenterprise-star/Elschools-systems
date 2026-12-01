# Mobile Companion Threat Model — Lost Devices & Child Data Protection

**Document ID:** EMP-SPEC-MOB-SEC  
**Standards:** OWASP MASVS / ASVS, Uganda Data Protection and Privacy Act (2019), PRD §16A  
**Scope:** Covers risks unique to mobile Teacher/Caregiver/Admin devices carrying offline student and Early Childhood replicas.

---

## 1. Primary Assets Protected

1. **Student & Early Childhood Records:** Attendance rosters, draft grades, developmental milestones, allergies, and guardian pickup authorizations.
2. **Device Authentication Credentials:** Bound HS256 Device JWT + optional FCM/APNs push registration token.
3. **Offline Sync Queue:** Unsynced attendance/draft marks queued while in rural/offline classrooms.

---

## 2. STRIDE Threat Matrix & Controls

| Threat | Attack Scenario | Mitigation Implemented in Phase 8 |
| --- | --- | --- |
| **Lost / Stolen Phone (Information Disclosure)** | Teacher loses personal or school phone containing cached student attendance or Early Childhood daily care logs. | 1. **OS Keystore & PIN/Biometric Lock (`MOB-005`):** Local store requires PIN/biometric unlock on app resume before rendering cached records.<br>2. **Instant Remote Revocation & Wipe (`MOB-006`):** School Admin revokes device via `POST /api/v1/mobile/devices/{id}/revoke`. Next API call receives HTTP `401 { code: "DEVICE_REVOKED", wipe_required: true }`; mobile immediately purges local store/queue and confirms via `/wipe-ack`.<br>3. **Zero Finance / Licence Secrets:** Mobile never receives full school finance write keys or local DB encryption recovery keys. |
| **Role Privilege Escalation (Elevation)** | Teacher tampers with mobile client code to request financial records or overwrite locked UNEB marks. | `AuthenticateInstallationJwt` extracts server-signed `role` from HS256 JWT; `SyncService::pull()` filters rows server-side; `SyncService::push()` rejects `invoices`/`payments`/`receipts`/`void_events` and creates conflicts on `lock_status == 'locked'`. |
| **Push Notification PII Leak (Information Disclosure)** | Sensitive child name, allergy, or grade appears on a locked phone lockscreen via FCM/APNs payload. | Push registration stores provider token server-side with `alert_mode = "generic_badge"`; push payloads carry notification type/count only ("New school sync alert — open EMP to view"), never student names or health notes. |
| **Unauthorized Child-Data Inspection (Repudiation)** | Undetected bulk extraction of pupil or Early Childhood records from a mobile device. | Server writes immutable `mobile_child_access_audits` row whenever any mobile role (`teacher_lecturer`, `caregiver`) executes `GET /api/v1/sync/pull`, recording `mobile_device_id`, `actor_user_id`, `role`, `records_count`, and UTC timestamp. |
| **Outdated / Vulnerable App Version (Tampering)** | Unpatched mobile client attempts sync after schema or security update. | Server checks `X-App-Platform` & `X-App-Version` and rejects below minimum with HTTP `426 Upgrade Required` + `X-Min-App-Version`. |

---

## 3. Forward Compatibility for Phase 9 (Guardian / Student Apps)

- Parent/Guardian devices in Phase 9 will additionally enforce row-level `guardian_id` + `student_guardians.verification_status = 'school_verified'` filtering and mandatory expiry of short-lived read tokens. Phase 8 rejects `guardian`/`student` registration at the API boundary so unfinished consumer portals cannot accidentally authenticate.
