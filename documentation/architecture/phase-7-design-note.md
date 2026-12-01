# Phase 7 Design Note — AI Intelligence Layer & Privacy Pipeline

**Phase:** 7 (AI Intelligence Layer)  
**Primary Requirements:** AI-001..007, PRD §13, §19–20  
**Commercial Rule:** Independent third pillar — requires only `ai_subscriptions` + credits, never requires Cloud storage.

---

## 1. Security & Privacy Architecture

- **Server-Side Keys Only (`AI-001`):** LiteLLM endpoint, API keys, and fallback model chains reside strictly inside `cloud/api/config/emp.php` -> `ai`. Desktop connects solely to the Laravel AI Gateway (`/api/v1/ai/*`) using an Installation JWT.
- **Zero Unlimited Claims & Append-Only Credit Ledger (`AI-005`):**
  - `ai_credit_ledger` records `grant`, `topup`, `debit`, `refund`, and `expiry` rows with running `balance_after`.
  - `ai_spend_policies` allows each institution to configure a `monthly_credit_cap` (hard spend stop) and `early_childhood_strict_mode`.
- **Metadata-Only Default Audit (`AI-001`):** `ai_credit_ledger` persists `agent_code`, `model_used`, `input_tokens`, `output_tokens`, `credits_delta`, `provider_cost_usd_micros`, `latency_ms`, and `occurred_at` — never storing prompt or response bodies.
- **Tenant-Isolated Vector Retrieval (`AI-003`):** `ai_knowledge_chunks` partitions indexed school guides/syllabi by `institution_id` (storing `embedding_json` locally in SQLite test/dev and JSON/`pgvector` compatible in PostgreSQL) and filters strictly by `institution_id` on every query.

---

## 2. Six Modular Agents & Four Edition Domains

| Agent Code | Package Tier & Caller Role | Grounded Deterministic Data |
| --- | --- | --- |
| `academic` | `students.read` (Teacher, HOD, Admin) | Class counts, assessment counts, average scores |
| `finance` | `finance.read` (Bursar, Owner) | Total billed/collected/outstanding UGX, receipt counts |
| `admin` | Signed-in Staff/Admin | Student enrolment totals, daily attendance counts |
| `communication` | Signed-in Staff/Admin | Message template context & multilingual drafting |
| `teaching` | `students.read` (Teacher, Caregiver, Lecturer) | Subject list & curriculum outline |
| `reporting` | `audit.read` or `institution.manage` (Director, Dean, Admin) | Executive institution KPI snapshot |

Domain prompts & guardrails adapt across `early_childhood`, `primary`, `secondary` (CBC 20/80 & UNEB rules), and `higher_ed` (GPA/CGPA & credit units).

---

## 3. Mandatory 6-Step Local Privacy Pipeline (Rust `emp-core/src/ai.rs`)

1. **Local RBAC Check:** Rejects unauthorized module queries locally before touching SQLite (e.g., `teacher_lecturer` requesting `finance` is rejected immediately).
2. **Deterministic Aggregation & PII Pseudonymisation:** Computes verified numbers from local SQLite and replaces known student/staff names (`[STUDENT_01]`), emails (`[EMAIL_REDACTED]`), and phone numbers (`[PHONE_REDACTED]`).
3. **Consent & Cost Preview (`prepare_ai_request`):** Shows the exact redacted summary, redaction count, and estimated credit cost to the user.
4. **Explicit Confirmation (`execute_ai_query`):** Requires `user_consented = true` (plus `child_privacy_acknowledged = true` when `edition_domain == "early_childhood"`).
5. **Gateway Execution:** Calls `POST /api/v1/ai/query` with `Idempotency-Key` (no duplicate debits on retries).
6. **Advisory Output Rendering (`AI-006`):** Enforces `ai_generated_advisory: true` banner ("AI-Generated Advisory — Human Review Required") and records local metadata audit.

*(Post-Phase 7 local on-device models `AI-007` are cleanly prepared via `pub trait AiBackend`.)*
