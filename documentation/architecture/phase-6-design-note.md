# Phase 6 Design Note — Commercial Packages, Billing, Gateways & Vendor Admin Portal

**Phase:** 6 (Commercial)  
**Primary Requirements:** BIL-001..006, ADM-002..003, PRD §11–14, §18, §20

---

## 1. Draft Commercial Catalog & Multi-Currency Readiness

- Commercial packages live in `commercial_packages` (`cloud_starter`, `cloud_standard`, `cloud_professional`, `cloud_enterprise`, `ai_starter`, `ai_standard`, `ai_professional`, `ai_enterprise`, `bundle_pro_ai_standard`).
- Per PRD §18, all seeded prices carry `is_draft_pricing = true` with integer minor units (`UGX`, monthly + annual pricing) editable by Vendor Finance Admins without code changes.
- **Bundle Independence (`BIL-006`):** Purchasing `bundle_pro_ai_standard` provisions separate `cloud_subscriptions` and `ai_subscriptions` rows so either entitlement works and reports independently, and neither affects the perpetual desktop licence.

---

## 2. Sequential Invoicing & Mid-Cycle Proration (`BIL-001`, `BIL-003`)

- Sequential invoice numbers `INV-{YYYY}-{NNNNN}` are generated transactionally in `billing_invoices`.
- **Proration Rule:** Upgrading a higher-tier Cloud package mid-cycle calculates remaining value `floor(old_monthly_price * remaining_days / 30)` and deducts it as `proration_credit_minor` before applying configurable VAT (`tax_rate_bps`, default `1800` = 18%).
- Creating an invoice sets `status = 'pending_payment'` and returns checkout instructions — it **never** activates Cloud or AI entitlements.

---

## 3. Provider-Independent Payment Gateways & Webhook Security (`BIL-002`)

```
PaymentGatewayAdapter
 ├── GenericMobileMoneyAdapter (HMAC-SHA256 + 300s replay + out-of-band verify)
 ├── BankTransferAdapter (BNK-YYYY-NNNN reference; manual finance verify)
 └── ManualVendorVerificationAdapter (Vendor Finance Admin approval + audit)
```

- **Webhook Verification Pipeline:**
  1. Compute HMAC-SHA256 over `"{$timestamp}.{$rawBody}"` using `hash_equals` and verify `abs(time() - $timestamp) <= 300`.
  2. Atomically insert `(provider, provider_tx_id)` into `processed_webhooks` (unique constraint; replays return `200 { status: "already_processed" }` with zero double-crediting).
  3. Call `adapter->verifyTransactionOutOfBand()` confirming `status === 'successful'`, matching `currency_code`, and `amount_minor >= total_minor` (otherwise reject `422` and log security alert).
  4. Mark invoice `paid` and provision Cloud/AI subscription entitlements inside a DB transaction + audit log.

---

## 4. Vendor Administration Portal (`ADM-002`)

- **RBAC + MFA Enforcement:** Every `/api/v1/admin/*` route requires `X-Vendor-Admin-Token`, `X-Vendor-Role` (`super_admin`, `finance_admin`, `support_agent`, `release_manager`), and `X-Vendor-Mfa-Verified: true`. Finance mutations (`verifyManualPayment`, `refundInvoice`, `updatePackage`) permit only `super_admin` and `finance_admin`.
- **Zero School-Data Rule (`ADM-002`):** Admin Portal surfaces ONLY `institutions`, `licences`, `licence_installations`, `licence_transfers`, `cloud_subscriptions`, `ai_subscriptions`, `billing_invoices`, `commercial_packages`, R2 storage byte counters, and `licensing_audit_logs`. It has zero endpoints, queries, or keys touching school students, grades, or school fee ledgers.
