# AI Intelligence Layer Specification

**Document ID:** EMP-SPEC-06B  
**Phase:** 0 (Specification Pack)  
**Primary Requirements:** AI-001..007, PRD §13, §19–20

---

## 1. Purpose & Non-Negotiable AI Boundaries

The AI Intelligence Layer is an **optional, third commercial pillar** delivered through the Cloud Intelligence Gateway. Core school operations must never require AI, and AI must obey strict safety rules:
1. **No Embedded Provider Keys:** Desktop and mobile clients communicate exclusively with the **Laravel AI Gateway** on Contabo VPS; LiteLLM and provider API keys stay strictly server-side.
2. **No Bulk Student Uploads (`PRD §2.4`):** The app never uploads entire student tables or unredacted databases for model indexing. Only the minimal slice required by an authorised user's active request leaves the device.
3. **No High-Stakes Automation (`PRD §2.2`, `§13.6`):** AI **never** automates admissions decisions, student progression/expulsion, grading locks, or disciplinary sanctions. Every response is tagged `ai_generated_advisory: true` and requires human review.
4. **No Hallucinated Numbers (`AI-006`):** Grades, fee balances, collection totals, and attendance percentages are computed deterministically by Rust local structured queries/aggregations before (or via verified tool calls during) inference — the LLM summarizes and explains verified figures, never invents them.
5. **Local On-Device Mode (`AI-007`, Confirmed):** Deferred to **post-Phase 7**. The desktop `AiClient` trait/interface keeps a clean provider abstraction so a future local-model adapter can plug in without rewriting UI panels or permission gates.

---

## 2. Gateway & Model Routing Architecture (`AI-001..003`)

```mermaid
flowchart LR
    UI["Desktop / Mobile AI Panel (Consent & Cost Preview)"]
    LOCAL["Rust Local Engine (RBAC Check, Structured Aggregator, PII Redactor)"]
    GW["Laravel AI Gateway (Auth, Entitlements, Credit Ledger, Audit)"]
    QUEUE["Laravel Queues (Heavy Batch Jobs)"]
    VEC["PostgreSQL pgvector (Tenant-Isolated Docs)"]
    ROUTER["LiteLLM Model Router (Contabo VPS / Dokploy)"]
    PROV["External LLM Providers (Gemini, OpenAI, Anthropic - Zero Retention)"]

    UI --> LOCAL
    LOCAL -->|HTTPS + Minimised Payload| GW
    GW --> QUEUE
    GW --> VEC
    GW --> ROUTER
    ROUTER -->|Fallback + Cost Tracking| PROV
```

### Multi-Provider & Contractual Privacy (`AI-002`)
- **LiteLLM Router:** Routes simple tasks (drafting announcements, translation, navigation help) to low-cost fast models (e.g., Gemini Flash tier) and complex analytical synthesis to higher-reasoning models, with automatic fallback on provider outage.
- **Zero Data Retention / No Training:** All external providers configured behind LiteLLM must be covered by enterprise/API terms barring prompt/response retention for model training.
- **Tenant-Isolated Retrieval (`AI-003`):** Institutional policy manuals, schemes of work, and syllabus guides uploaded for RAG are chunked and embedded in PostgreSQL `pgvector` partitioned strictly by `institution_id`, with SQL row filters enforced on every vector query.

---

## 3. Mandatory 6-Step Privacy & Consent Flow (`PRD §13.6`)

Every AI invocation from Desktop (or Phase 8 Mobile) executes this exact sequence:

```mermaid
sequenceDiagram
    actor User as Permitted User (e.g. Teacher)
    participant UI as In-App AI Panel
    participant Rust as Rust Local Engine
    participant GW as Laravel AI Gateway
    participant LLM as LiteLLM -> Provider

    User->>UI: Ask question or trigger workflow
    UI->>Rust: Resolve required records + estimate credits
    Rust->>Rust: 1. Check local RBAC & entity scope (e.g. own classes only)
    Rust->>Rust: 2. Compute deterministic aggregates + redact/pseudonymise PII
    Rust-->>UI: 3. Show Consent Prompt (data slice summary + estimated credits)
    User->>UI: 4. Explicit Confirm ("Send to Cloud AI")
    UI->>GW: 5. POST /api/v1/ai/query (pseudonymised context + agent_code)
    GW->>GW: Verify AI entitlement, role scope, reserve credits in ledger
    GW->>LLM: Route prompt with domain system instructions
    LLM-->>GW: Advisory response + token usage
    GW->>GW: Debit actual credits, write ai_usage_audit (metadata only by default)
    GW-->>UI: 6. Return advisory response + records_used + credits_charged
    UI-->>User: Render with "AI-Generated Advisory — Review Before Acting" badge
```

### Strict Child & Guardian Data Rules
- **Pseudonymisation:** Student names, admission numbers, phone numbers, and guardian contacts are replaced locally with ephemeral session tokens (`[STUDENT_01]`, `[GUARDIAN_A]`) before crossing HTTPS, then re-hydrated locally in Rust if needed for display.
- **Early Childhood Guardrail:** Caregiver queries involving developmental milestones or health/allergy alerts strip all identifying fields and require an explicit extra acknowledgement before cloud transit.
- **Cross-Module Isolation:** A teacher using the **Academic** or **Teaching** agent has zero access to **Finance** data, even at the local query layer.

---

## 4. Six Modular Agents & Domain Adaptation (`PRD §13.1–13.3`)

Each agent is individually toggleable via `ai_entitlements.enabled_agents` and shares the single Gateway, Credit Ledger, and Audit Trail.

| Agent Code | Primary Personas | Core Capabilities | Deterministic Local Tools Used |
| --- | --- | --- | --- |
| `academic` | Teacher, HOD, Dean, Admin | Detect declining marks, term-over-term subject weakness, intervention drafts, GPA/CGPA trend summaries | `get_class_assessment_stats`, `get_student_trend_pseudonymised` |
| `finance` | Bursar, Director | Collection pattern analysis, arrears segmentation, term cashflow forecast, unusual void/receipt anomaly flags | `get_collection_summary_by_term`, `get_arrears_buckets`, `get_void_anomalies` |
| `admin` | Registrar, Admin, Director | Natural-language queries over institutional aggregates, attendance drop alerts, in-app navigation help | `get_attendance_summary`, `get_enrolment_counts`, `search_help_docs` |
| `communication` | Admin, Teacher, Caregiver | Draft circulars, polite fee-balance reminders, parent inquiry summaries, translation (English ↔ Luganda/Swahili/French) | `get_template_context` (no raw bulk contact export) |
| `teaching` | Teacher, Lecturer, Caregiver | Lesson plan scaffolding, competency-based quizzes, revision sheets, constructive report-card comment drafts | `get_subject_syllabus_outline`, `get_domain_rubric` |
| `reporting` | Admin, Dean, Director | Executive board packs, termly academic/finance narrative summaries combining verified numbers | `get_term_executive_kpis` |

### Domain Adaptation Matrix (`AI-004`)

| Edition | Tone & Pedagogy | Specific Guardrails |
| --- | --- | --- |
| **Early Childhood** | Warm, developmental, caregiver-oriented; milestone & play-based focus | Never diagnose medical/developmental disorders; advisory observations only; strict child PII stripping |
| **Primary** | Clear, foundational literacy/numeracy & competency/PLE focus | Age-appropriate exercises; respects Uganda Primary curriculum terminology |
| **Secondary (O/A-Level)** | Analytical, subject-combination & UNEB UCE (CBC)/UACE exam preparation | Distinguishes 20% CA / 80% EoC structure; never invents UNEB official cut-offs |
| **Higher Education** | Academic, senate-aligned, credit-unit & GPA/CGPA aware | Assists course analytics & academic advising; never overrides prerequisite/graduation clearance rules |

---

## 5. Packages, Credit Ledger & Cost Controls (`PRD §13.4`)

| Package | Included Agents & Features | Credit Model |
| --- | --- | --- |
| **AI Starter** | `admin` (basic Q&A/help), `communication` (drafting), `reporting` (basic summaries) | Low monthly credit allowance; top-up packs supported |
| **AI Standard** | Starter + `academic`, `finance` insights, `teaching` | Higher monthly credits |
| **AI Professional** | Standard + forecasting, multi-step queued reporting workflows | High monthly credits + batch queue priority |
| **AI Enterprise** | All agents, custom workflows, `pgvector` custom doc pools, higher rate limits | Custom credit pool + dedicated routing profile |

### Credit Ledger Design
- **No "Unlimited" Promises:** Every request estimates credit cost (`POST /api/v1/ai/estimate`) from prompt token estimate + agent weight + selected model tier before execution.
- **Append-Only `ai_credit_ledger` (PostgreSQL):** Tracks `grant`, `topup`, `reserve`, `debit`, `refund`, `expiry` rows with `balance_after` so credit accounting is fully auditable.
- **Hard Spend Caps:** Institution Admins can set monthly per-role or institution-wide credit alerts and hard stops to prevent unexpected overruns.
- **Audit Retention (`AI-001`):** Gateway logs `institution_id`, `user_id`, `agent_code`, `model_used`, `input_tokens`, `output_tokens`, `credits_charged`, `provider_cost_usd_micros`, `latency_ms`, and `occurred_at`. Prompt/response text retention defaults to **zero (metadata only)** unless an enterprise institution explicitly opts into short-lived debugging logs.
