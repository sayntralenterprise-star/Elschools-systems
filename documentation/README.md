# Education Management Platform (EMP) — Phase 0 Specification Pack

This directory contains the complete Phase 0 engineering specification pack derived from the [Product Requirements Document (v1.0)](../Education%20Management%20Platform%20%E2%80%94%20Product%20Requirements%20Document%20(v1.0).md).

## 1. Specification Documents Index

| Spec ID | Document | Scope |
| --- | --- | --- |
| **EMP-PRD** | [Education Management Platform — Product Requirements Document (v1.0).md](../Education%20Management%20Platform%20%E2%80%94%20Product%20Requirements%20Document%20(v1.0).md) | Business rules, personas, requirements (`FR-*`, `LIC-*`, `UPD-*`, `DSK-*`, `BAK-*`, `CLD-*`, `BIL-*`, `AI-*`, `ADM-*`, `MOB-*`), Mega Prompt |
| **EMP-SPEC-03** | [local-database-and-er-design.md](architecture/local-database-and-er-design.md) | SQLite WAL/FKs, sync-ready UUIDv7 schema, 41+ tables, 4 Mermaid ER diagrams, FTS5 indexing, migration & rollback policy *(drafted first per Part B §19)* |
| **EMP-SPEC-02** | [education-domain-and-modules.md](architecture/education-domain-and-modules.md) | Shared Core + all 4 v1.0 Edition Engines, Entitlement Engine, immutable finance ledger, Uganda draft rule packs (`PLE`, `UCE`, `UACE`, `GPA`), mobile readiness |
| **EMP-SPEC-04** | [desktop-and-offline-architecture.md](architecture/desktop-and-offline-architecture.md) | Tauri 2 + React/TS + Rust IPC isolation, `SchoolData/` filesystem, SQLite Online Backup API, opt-in SQLCipher, Argon2id auth, performance targets |
| **EMP-SPEC-05** | [licensing-activation-and-updates.md](licensing/licensing-activation-and-updates.md) | Perpetual institution licences, Ed25519 certificates, online/offline activation, tolerant fingerprinting, capacity grace buffer, isolated signing & rollback updates |
| **EMP-SPEC-06** | [cloud-sync-billing-and-deployment.md](cloud/cloud-sync-billing-and-deployment.md) | Contabo VPS + Dokploy + Cloudflare R2 topology (not AWS S3), client-side encrypted backup, sync engine & conflict rules, 30-day grace expiry, provider-independent billing & webhook security |
| **EMP-SPEC-06B** | [ai-intelligence-layer.md](ai/ai-intelligence-layer.md) | Laravel AI Gateway, LiteLLM multi-provider router, `pgvector` tenant isolation, 6 modular agents, 4-domain adaptation, mandatory 6-step privacy flow, credit ledger |
| **EMP-SPEC-SEC** | [threat-model-and-security-architecture.md](security/threat-model-and-security-architecture.md) | STRIDE threat model, OWASP ASVS/MASVS alignment, Uganda Data Protection and Privacy Act (2019) compliance |
| **EMP-API-V1** | [emp-cloud-api.openapi.yaml](../shared/contracts/emp-cloud-api.openapi.yaml) | OpenAPI 3.1 contract for Licensing, Updates, Cloud Backups/Storage, Sync, Billing/Webhooks, and AI Gateway |
| **EMP-UI-DASHY** | [design.md](../apps/dashy/design.md) / [0001-lmstick-attendance-dashboard.md](../apps/dashy/docs/specs/0001-lmstick-attendance-dashboard.md) | Mandatory official `dashy` white-label UI design system, tokens, typography (`Inter`), and component conventions unified across `apps/dashy`, `apps/desktop`, `apps/admin-portal`, `apps/licensing-portal`, `apps/mobile`, and `apps/marketing` |

---

## 2. Confirmed Architectural Decisions Register

1. **Cloud Storage & Hosting:** **Cloudflare R2** (zero egress; **not AWS S3**) + **Contabo VPS with Dokploy** (Dockerized Laravel API, PostgreSQL + `pgvector`, Redis/Queues, LiteLLM, portals).
2. **v1.0 Launch Scope:** Shared Core + Finance + **all four editions** (Early Childhood, Primary, Secondary O/A-Level, Higher Education) + Institution Suite.
3. **Database Encryption at Rest (`DSK-005`):** **Opt-in SQLCipher** (off by default for simpler setup/recovery; institution-controlled recovery key).
4. **Uganda Grading Rule Packs:** Editable draft templates (`PLE`, `UCE` new CBC & legacy, `UACE`, `Higher Ed GPA`) marked `draft_unverified` until verified by pilot schools.
5. **Capacity Enforcement (`LIC-005`):** Warn at **90%**, allow **+10% grace buffer**, block only new student creation above `110%`.
6. **Installations & Entitlements:** 1 primary production installation in v1.0 (extra installations optional); Licence, Cloud, and AI entitlements strictly separated; AI does not require Cloud storage.
7. **AI Providers & Local Mode:** Multi-provider via **LiteLLM** with contractual no-training terms; local on-device models (`AI-007`) deferred post-Phase 7.
8. **Mobile Companion Apps (Phase 8/9):** One unified role-based app bundled into **Cloud Professional & Enterprise**; LAN sync out of scope; Guardian in-app fee payment (`MOB-012`) deferred to Phase 9+.
9. **Legal Jurisdiction:** Uganda (Data Protection and Privacy Act, 2019).

---

## 3. Remaining Open Items (Deferred to Pilot / Later Phases)

| Item | Target Phase | Notes |
| --- | --- | --- |
| Final UGX pricing per edition/tier & extra-installation fee | Commercial / Pilot | Requires Contabo/R2/AI unit cost validation and pilot school feedback |
| Specific payment gateway provider for Phase 6 adapter | Phase 6 | Billing engine adapter interface is provider-independent |
| Pilot verification of draft Uganda grading rule packs | Phase 3 / Pilot | Rule packs are stored as editable JSON data packs |
| Tauri 2 mobile vs. React Native spike | Phase 5 | Validates push notifications, background sync, and biometrics before Phase 8 |
