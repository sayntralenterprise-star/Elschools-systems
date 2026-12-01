# Mobile Companion Architecture & Role-Scoped Replica Specification (Phase 8)

**Document ID:** EMP-SPEC-MOB-08  
**References:** PRD §16A, `MOB-001`..`MOB-012`, `phase-5-mobile-tech-spike.md`  
**Confirmed Boundaries:**
- **Unified Role-Based App (`apps/mobile/`):** One app bundled in **Cloud Professional & Enterprise** with zero per-user fees.
- **Phase 8 Scope:** **Teacher/Staff & Admin only** (`teacher_lecturer`, `caregiver`, `admin_registrar`, `owner_director`, `bursar`). **Parent/Guardian and Student roles remain out of scope until Phase 9+**, though all database schemas and sync scopes preserve verified guardian-student & self-student paths cleanly.
- **Explicit Exclusions:** Phone-to-desktop LAN sync and Guardian Mobile Money fee payment (`MOB-012`) are **not** built.

---

## 1. Non-Negotiable Architecture Rules (PRD §16A)

1. **Desktop Stays System of Record:** Mobile never replaces or gates desktop school operations. On Cloud expiry, mobile sync pauses cleanly (`402`) while cached on-device records remain readable locally.
2. **Cloud-Only Path:** Mobile reaches school data exclusively through **HTTPS -> Laravel Cloud API (`/api/v1/sync/*`, `/api/v1/mobile/*`, `/api/v1/ai/*`)** — zero LAN sync.
3. **Target Budget Hardware Profile (`MOB-001`..`MOB-010`):** Android API 26+ first, APK `< 40 MB`, cold start `< 3 s`, optional **Low-Data Mode** (compact delta pulls of 100 vs. 500 records), iOS companion second.
4. **API Version Policy (`MOB-009`):** Requests include `X-App-Platform` (`mobile-android` / `mobile-ios`) and `X-App-Version`. Server enforces `min_app_versions` with HTTP `426` + `X-Min-App-Version`.

---

## 2. Server-Enforced Role-Scoped Replica Matrix (`MOB-008`)

Never trust the client to filter rows or tables. `SyncService::pull()` filters every record server-side from the authenticated device JWT `role`:

| Role | Phase | Readable Tables / Replica Scope | Writable Operations | Strictly Read-Only / Blocked |
| --- | --- | --- | --- | --- |
| `teacher_lecturer` | Phase 8 | Assigned `students`, `classes`, `subjects`, `student_enrolments`, `student_attendance`, `assessments`, `assessment_results`, `lesson_plans`, `timetables` | Attendance, draft marks (`lock_status != 'locked'`), messages, lesson notes | Invoices, payments, receipts, void events, locked marks, licences |
| `caregiver` | Phase 8 | Assigned Early Childhood `students`, `classes`, `student_attendance`, `ec_pickup_logs`, `ec_milestone_observations`, `ec_daily_care_logs`, `ec_health_allergies` | Daily care logs, milestones, attendance, pickup verification | All finance tables, locked marks, licences |
| `admin_registrar` / `owner_director` | Phase 8 | Institution KPIs, remote summary counts, attendance & enrolment summaries, device registry, approvals | Approvals, notices/messages, student profile updates (conflict-queued) | Financial postings remain `desktop_primary` |
| `bursar` | Phase 8 | Read-only finance summaries (`invoices`, `payments`, `receipts`, `void_events`, `expenses`, `budgets`) + student balances | None in finance ledger (read-only on mobile per Rule 4) | Cannot mutate `invoices`/`payments`/`receipts`/`void_events` from mobile |
| `guardian` *(stubbed only)* | **Phase 9** | Only `students` linked via verified `student_guardians` (`verification_status = 'school_verified'`, `consent_recorded_at IS NOT NULL`) | Inquiries / consents (Phase 9) | Rejected with `403` at Phase 8 registration |
| `student` *(stubbed only)* | **Phase 9** | Only own `course_registrations`, timetable, results, and fee balance | Course inquiries (Phase 9) | Rejected with `403` at Phase 8 registration |

---

## 3. Offline Write Queue, Draft Marks Moderation & Sync Flow

```mermaid
flowchart LR
    MUI["Mobile UI (Teacher / Admin)"] --> Q["On-Device Encrypted Queue (Idempotent UUID change_id)"]
    Q -->|"Online + Active Cloud Pro/Ent"| PUSH["POST /api/v1/sync/push (Idempotency-Key + X-App-Platform/Version)"]
    PUSH -->|"Attendance / Draft Marks / EC Logs"| SRV["Cloud Sync Events & Conflicts"]
    SRV -->|"Desktop Admin/HOD reviews, moderates & locks"| DESK["Desktop System of Record"]
    PUSH -->|"Finance / Locked Marks attempted"| REJ["Server Rejects (403/Conflict) — Never Overwrites"]
```
