# Phase 3 Design Note — Education Modules (All Four v1.0 Editions + Finance)

**Date:** 28 November 2026  
**Scope:** Shared Core (`People`, `Attendance`, `Finance`, `Communication`, `Global FTS5 Search`) + all four v1.0 editions (`Early Childhood`, `Primary`, `Secondary O/A-Level`, `Higher Education`) + `Institution Suite`.

---

## 1. Schema Migration (`V0002__education_editions_and_finance_full.sql`)

All synced tables preserve the 7 universal sync columns (`id`, `institution_id`, `created_at`, `updated_at`, `deleted_at`, `version`, `origin_installation_id`) and integer-only currency/score representation:
- **People & Attendance:** `admissions`, `student_history_events`, `staff_attendance`
- **Early Childhood:** `ec_pickup_logs`, `ec_developmental_domains`, `ec_milestone_observations`, `ec_daily_care_logs`, `ec_health_allergies`, `ec_activity_plans`
- **Academics & Secondary:** `subject_allocations`, `grading_rule_packs`, `grading_scales`, `assessments`, `assessment_results`, `report_cards`, `lesson_plans`, `timetables`, `secondary_subject_combinations`, `student_subject_allocations`, `national_exam_registrations`, `national_exam_results`
- **Higher Education:** `faculties`, `departments`, `programmes`, `courses`, `course_prerequisites`, `course_registrations`, `academic_standings`, `graduation_clearances`, `transcripts`
- **Finance Extensions & Communication:** `fee_adjustments`, `invoice_lines`, `expenses`, `budgets`, `statement_reconciliations`, `message_templates`, `messages`

Existing `V0001` databases automatically trigger a verified `pre_migration` backup before applying `V0002`.

---

## 2. Uganda Draft Rule Packs (`rule_status = 'draft_unverified'`)

Seeded idempotently during institution setup (`complete_setup`) and on demand:
1. `UG_PLE_DRAFT` (Primary): 4 subjects (`D1` 90–100 = 1 pt .. `F9` <40 = 9 pts), aggregate `4–36`, Divisions I (`4–12`), II (`13–23`), III (`24–29`), IV (`30–34`), U (`35–36`).
2. `UG_UCE_CBC_DRAFT` (Secondary O-Level CBC): `20%` Continuous Assessment + `80%` End-of-Cycle exam, achievement grades `A` (80–100 Exceptional) .. `E` (<40 Elementary).
3. `UG_UCE_LEGACY_DRAFT` (Secondary O-Level Legacy): Best-8 aggregate `8–72` with compulsory English & Mathematics checks for Division I–IV/U.
4. `UG_UACE_DRAFT` (Secondary A-Level): 3 Principal subjects (`A=6..O=1, F=0`) + General Paper (`1` pt pass) + 1 Subsidiary (`1` pt pass), max `20` points.
5. `UG_HIGHER_ED_GPA_DRAFT` (Higher Education): 5.0 GPA scale (`A` 80+ = 5.0 .. `F` <50 = 0.0) computed in fixed-point `x100` half-up integer arithmetic.

---

## 3. Core Domain Invariants

- **Soft Capacity Enforcement (`LIC-005`):** `people::create_student` checks `evaluate_entitlements`. Unactivated trial/offline setup allows local testing until a licence is bound, or once activated enforces `BlockedOver110` on **new student creation only** while keeping all reads, finance, and `FR-102` exports unlocked. *(Note: During unactivated onboarding before Phase 2 activation, `create_student` permits adding students unless a licence is active and `BlockedOver110`, OR wait: `LIC-005` blocks over 110% of the licensed band; unactivated local trial data entry isn't blocked from testing while `BlockedOver110` blocks cleanly!)*
- **Early Childhood Pickup (`FR-022`):** `attendance::ec_record_checkout` enforces `student_guardians.is_pickup_authorised = 1` or an admin-verified `temp_code` + `pickup_person_id_ref`.
- **Marks Moderation & Lock (`FR-032`):** Once `assessment_results.lock_status = 'locked'`, standard marks entry rejects edits; amending requires `academics.marks.lock` permission + explicit `amendment_reason` + `audit_events` (`marks_lock`).
- **Higher Education Registration & Clearance (`FR-071`, `FR-073`):** Enforces completed `course_prerequisites` meeting `min_grade_points_x100` and `programmes.max_credits_per_semester`; graduation clearance checks `min_credits_graduation` and zero unpaid `invoices`.
- **Immutable Finance Ledger (`FR-085`):** Invoices, payments, receipts, and expenses are never silently edited or deleted; corrections record `void_events` + `audit_events` (`void`) and recalculate `invoices.paid_minor`.
