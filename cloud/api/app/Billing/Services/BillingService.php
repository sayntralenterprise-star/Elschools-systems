<?php

declare(strict_types=1);

namespace App\Billing\Services;

use App\Billing\Gateways\GatewayRegistry;
use App\Billing\Models\BillingInvoice;
use App\Billing\Models\CommercialPackage;
use App\Billing\Models\ProcessedWebhook;
use App\Institutions\Models\Institution;
use App\Licensing\Models\IdempotencyKey;
use App\Licensing\Models\LicensingAuditLog;
use App\Subscriptions\Models\CloudSubscription;
use App\Subscriptions\Services\AiSubscriptionService;
use App\Subscriptions\Services\CloudSubscriptionService;
use DomainException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class BillingService
{
    public function __construct(
        private readonly GatewayRegistry $gateways,
        private readonly CloudSubscriptionService $cloudSubscriptions,
        private readonly AiSubscriptionService $aiSubscriptions,
    ) {}

    public function seedDefaultPackagesIfEmpty(): void
    {
        if (CommercialPackage::query()->count() > 0) {
            return;
        }

        $defaults = [
            [
                'code' => 'cloud_starter',
                'category' => 'cloud',
                'name' => 'Cloud Starter (10 GB Encrypted R2 Backups)',
                'monthly_price_minor' => 45_000,
                'annual_price_minor' => 450_000,
                'cloud_package_code' => 'starter',
                'ai_package_code' => null,
                'ai_credits_included' => 0,
            ],
            [
                'code' => 'cloud_standard',
                'category' => 'cloud',
                'name' => 'Cloud Standard (50 GB Backups & Documents)',
                'monthly_price_minor' => 95_000,
                'annual_price_minor' => 950_000,
                'cloud_package_code' => 'standard',
                'ai_package_code' => null,
                'ai_credits_included' => 0,
            ],
            [
                'code' => 'cloud_professional',
                'category' => 'cloud',
                'name' => 'Cloud Professional (200 GB + Sync + Unified Mobile)',
                'monthly_price_minor' => 180_000,
                'annual_price_minor' => 1_800_000,
                'cloud_package_code' => 'professional',
                'ai_package_code' => null,
                'ai_credits_included' => 0,
            ],
            [
                'code' => 'cloud_enterprise',
                'category' => 'cloud',
                'name' => 'Cloud Enterprise (1 TB + Sync + Priority R2)',
                'monthly_price_minor' => 350_000,
                'annual_price_minor' => 3_500_000,
                'cloud_package_code' => 'enterprise',
                'ai_package_code' => null,
                'ai_credits_included' => 0,
            ],
            [
                'code' => 'ai_starter',
                'category' => 'ai',
                'name' => 'AI Starter (1,000 Credits · Comms & Reporting Agents)',
                'monthly_price_minor' => 40_000,
                'annual_price_minor' => 400_000,
                'cloud_package_code' => null,
                'ai_package_code' => 'ai_starter',
                'ai_credits_included' => 1000,
            ],
            [
                'code' => 'ai_standard',
                'category' => 'ai',
                'name' => 'AI Standard (5,000 Credits · Academic & Finance Analytics)',
                'monthly_price_minor' => 110_000,
                'annual_price_minor' => 1_100_000,
                'cloud_package_code' => null,
                'ai_package_code' => 'ai_standard',
                'ai_credits_included' => 5000,
            ],
            [
                'code' => 'ai_professional',
                'category' => 'ai',
                'name' => 'AI Professional (20,000 Credits · All 6 Modular Agents)',
                'monthly_price_minor' => 240_000,
                'annual_price_minor' => 2_400_000,
                'cloud_package_code' => null,
                'ai_package_code' => 'ai_professional',
                'ai_credits_included' => 20000,
            ],
            [
                'code' => 'bundle_pro_ai_standard',
                'category' => 'bundle',
                'name' => 'Cloud Pro + AI Standard Bundle (Discounted)',
                'monthly_price_minor' => 245_000,
                'annual_price_minor' => 2_450_000,
                'cloud_package_code' => 'professional',
                'ai_package_code' => 'ai_standard',
                'ai_credits_included' => 5000,
            ],
        ];

        foreach ($defaults as $row) {
            CommercialPackage::query()->create(array_merge($row, [
                'id' => (string) Str::uuid(),
                'currency_code' => 'UGX',
                'is_draft_pricing' => true,
                'is_active' => true,
                'metadata' => ['editable_draft_template' => true],
            ]));
        }
    }

    /**
     * @return array<int, CommercialPackage>
     */
    public function listPackages(bool $activeOnly = true): array
    {
        $this->seedDefaultPackagesIfEmpty();
        $q = CommercialPackage::query()->orderBy('category')->orderBy('monthly_price_minor');
        if ($activeOnly) {
            $q->where('is_active', true);
        }

        return $q->get()->values()->all();
    }

    /**
     * @param  array{monthly_price_minor?: int, annual_price_minor?: int, is_draft_pricing?: bool, is_active?: bool, name?: string}  $updates
     */
    public function updatePackage(string $code, array $updates, string $vendorActor): CommercialPackage
    {
        $this->seedDefaultPackagesIfEmpty();
        /** @var CommercialPackage|null $pkg */
        $pkg = CommercialPackage::query()->where('code', $code)->first();
        if ($pkg === null) {
            throw new DomainException("Package {$code} not found.", 404);
        }

        $pkg->fill($updates);
        $pkg->save();

        LicensingAuditLog::query()->create([
            'id' => (string) Str::uuid(),
            'institution_id' => null,
            'licence_id' => null,
            'event_type' => 'billing.package_updated',
            'actor_type' => 'vendor_finance',
            'actor_identifier' => $vendorActor,
            'metadata' => [
                'package_code' => $pkg->code,
                'monthly_price_minor' => $pkg->monthly_price_minor,
                'annual_price_minor' => $pkg->annual_price_minor,
            ],
            'occurred_at' => Carbon::now('UTC'),
        ]);

        return $pkg->refresh();
    }

    public function createInvoice(
        string $institutionId,
        string $packageCode,
        string $billingPeriod,
        string $paymentChannel,
        ?string $idempotencyKey = null,
    ): BillingInvoice {
        $this->seedDefaultPackagesIfEmpty();

        if (! Institution::query()->where('id', $institutionId)->exists()) {
            throw new DomainException('Institution not found.', 404);
        }

        if ($idempotencyKey !== null && $idempotencyKey !== '') {
            $scoped = $institutionId.':'.$idempotencyKey;
            /** @var IdempotencyKey|null $existing */
            $existing = IdempotencyKey::query()
                ->where('idempotency_key', $scoped)
                ->where('endpoint', 'billing.invoices.create')
                ->first();
            if ($existing !== null) {
                $existingId = (string) ($existing->response_json['id'] ?? '');
                $found = BillingInvoice::query()->find($existingId);
                if ($found !== null) {
                    return $found;
                }
            }
        }

        /** @var CommercialPackage|null $pkg */
        $pkg = CommercialPackage::query()->where('code', $packageCode)->where('is_active', true)->first();
        if ($pkg === null) {
            throw new DomainException("Commercial package '{$packageCode}' is unavailable.", 404);
        }

        $adapter = $this->gateways->resolveForChannel($paymentChannel);

        return DB::transaction(function () use (
            $institutionId,
            $pkg,
            $billingPeriod,
            $paymentChannel,
            $adapter,
            $idempotencyKey
        ): BillingInvoice {
            $subtotal = $billingPeriod === 'annual' ? $pkg->annual_price_minor : $pkg->monthly_price_minor;
            $prorationCredit = $this->calculateUpgradeProration($institutionId, $pkg, $subtotal);
            $netBase = max(0, $subtotal - $prorationCredit);
            $taxBps = (int) config('emp.billing.default_tax_rate_bps', 1800);
            $taxMinor = (int) round(($netBase * $taxBps) / 10000);
            $totalMinor = $netBase + $taxMinor;

            $year = Carbon::now('UTC')->format('Y');
            $seq = BillingInvoice::query()->count() + 1;
            $invoiceNo = sprintf('INV-%s-%05d', $year, $seq);
            while (BillingInvoice::query()->where('invoice_no', $invoiceNo)->exists()) {
                $seq++;
                $invoiceNo = sprintf('INV-%s-%05d', $year, $seq);
            }

            /** @var BillingInvoice $invoice */
            $invoice = new BillingInvoice([
                'id' => (string) Str::uuid(),
                'invoice_no' => $invoiceNo,
                'institution_id' => $institutionId,
                'package_code' => $pkg->code,
                'billing_period' => $billingPeriod,
                'payment_channel' => $paymentChannel,
                'currency_code' => $pkg->currency_code,
                'subtotal_minor' => $subtotal,
                'proration_credit_minor' => $prorationCredit,
                'tax_rate_bps' => $taxBps,
                'tax_minor' => $taxMinor,
                'total_minor' => $totalMinor,
                'status' => 'pending_payment',
                'gateway_provider' => $adapter->providerCode(),
            ]);

            $checkout = $adapter->initiateCheckout($invoice);
            $invoice->gateway_provider = $checkout['gateway_provider'];
            $invoice->gateway_tx_ref = $checkout['gateway_tx_ref'];
            $invoice->checkout_url = $checkout['checkout_url'];
            $invoice->save();

            if ($idempotencyKey !== null && $idempotencyKey !== '') {
                IdempotencyKey::query()->create([
                    'id' => (string) Str::uuid(),
                    'idempotency_key' => $institutionId.':'.$idempotencyKey,
                    'endpoint' => 'billing.invoices.create',
                    'status_code' => 201,
                    'response_json' => ['id' => $invoice->id, 'invoice_no' => $invoice->invoice_no],
                ]);
            }

            LicensingAuditLog::query()->create([
                'id' => (string) Str::uuid(),
                'institution_id' => $institutionId,
                'licence_id' => null,
                'event_type' => 'billing.invoice_created',
                'actor_type' => 'institution',
                'actor_identifier' => null,
                'metadata' => [
                    'invoice_no' => $invoice->invoice_no,
                    'package_code' => $pkg->code,
                    'total_minor' => $totalMinor,
                    'proration_credit_minor' => $prorationCredit,
                ],
                'occurred_at' => Carbon::now('UTC'),
            ]);

            return $invoice->refresh();
        });
    }

    /**
     * Mandatory BIL-002 payment webhook verification:
     * HMAC verification + 300s replay check + processed_webhooks deduplication + out-of-band check.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function handleWebhook(
        string $provider,
        string $rawBody,
        array $payload,
        string $signatureHeader,
        int $timestamp,
    ): array {
        $adapter = $this->gateways->resolveByProvider($provider);

        if (! $adapter->verifyWebhookSignature($rawBody, $signatureHeader, $timestamp)) {
            throw new DomainException('Webhook cryptographic signature or timestamp verification failed.', 401);
        }

        $parsed = $adapter->parseWebhook($payload);
        if ($parsed['provider_tx_id'] === '' || $parsed['invoice_no'] === '') {
            throw new DomainException('Malformed webhook payload.', 422);
        }

        /** @var ProcessedWebhook|null $duplicate */
        $duplicate = ProcessedWebhook::query()
            ->where('provider', $provider)
            ->where('provider_tx_id', $parsed['provider_tx_id'])
            ->first();
        if ($duplicate !== null) {
            return [
                'status' => 'already_processed',
                'invoice_id' => $duplicate->invoice_id,
                'provider_tx_id' => $parsed['provider_tx_id'],
            ];
        }

        /** @var BillingInvoice|null $invoice */
        $invoice = BillingInvoice::query()->where('invoice_no', $parsed['invoice_no'])->first();
        if ($invoice === null) {
            throw new DomainException("Invoice {$parsed['invoice_no']} not found.", 404);
        }

        if (! $adapter->verifyTransactionOutOfBand($parsed, $invoice)) {
            LicensingAuditLog::query()->create([
                'id' => (string) Str::uuid(),
                'institution_id' => $invoice->institution_id,
                'licence_id' => null,
                'event_type' => 'billing.webhook_verification_failed',
                'actor_type' => 'gateway_webhook',
                'actor_identifier' => $provider,
                'metadata' => [
                    'invoice_no' => $invoice->invoice_no,
                    'expected_minor' => $invoice->total_minor,
                    'received_minor' => $parsed['amount_minor'],
                    'status' => $parsed['status'],
                ],
                'occurred_at' => Carbon::now('UTC'),
            ]);
            throw new DomainException('Out-of-band transaction verification rejected amount, currency, or status.', 422);
        }

        return DB::transaction(function () use ($provider, $rawBody, $parsed, $invoice): array {
            $now = Carbon::now('UTC');
            ProcessedWebhook::query()->create([
                'id' => (string) Str::uuid(),
                'provider' => $provider,
                'provider_tx_id' => $parsed['provider_tx_id'],
                'event_hash' => hash('sha256', $rawBody),
                'invoice_id' => $invoice->id,
                'status' => 'processed',
                'processed_at' => $now,
            ]);

            if ($invoice->status !== 'paid') {
                $invoice->update([
                    'status' => 'paid',
                    'gateway_tx_ref' => $parsed['provider_tx_id'],
                    'paid_at' => $now,
                ]);
                $this->activatePackageEntitlements($invoice);
            }

            return [
                'status' => 'processed',
                'invoice_no' => $invoice->invoice_no,
                'invoice_status' => 'paid',
            ];
        });
    }

    public function verifyManualPayment(string $invoiceId, string $vendorActor, string $referenceNote): BillingInvoice
    {
        /** @var BillingInvoice|null $invoice */
        $invoice = BillingInvoice::query()->find($invoiceId);
        if ($invoice === null) {
            throw new DomainException('Invoice not found.', 404);
        }
        if ($invoice->status === 'paid') {
            return $invoice;
        }
        if ($invoice->status === 'refunded') {
            throw new DomainException('Refunded invoices cannot be marked paid.', 409);
        }

        return DB::transaction(function () use ($invoice, $vendorActor, $referenceNote): BillingInvoice {
            $now = Carbon::now('UTC');
            $invoice->update([
                'status' => 'paid',
                'verified_by_vendor_user_id' => $vendorActor,
                'notes' => $referenceNote,
                'paid_at' => $now,
            ]);
            $this->activatePackageEntitlements($invoice);

            LicensingAuditLog::query()->create([
                'id' => (string) Str::uuid(),
                'institution_id' => $invoice->institution_id,
                'licence_id' => null,
                'event_type' => 'billing.manual_payment_verified',
                'actor_type' => 'vendor_finance',
                'actor_identifier' => $vendorActor,
                'metadata' => [
                    'invoice_no' => $invoice->invoice_no,
                    'reference_note' => $referenceNote,
                    'total_minor' => $invoice->total_minor,
                ],
                'occurred_at' => $now,
            ]);

            return $invoice->refresh();
        });
    }

    public function refundInvoice(string $invoiceId, string $vendorActor, string $reason): BillingInvoice
    {
        /** @var BillingInvoice|null $invoice */
        $invoice = BillingInvoice::query()->find($invoiceId);
        if ($invoice === null) {
            throw new DomainException('Invoice not found.', 404);
        }
        if ($invoice->status !== 'paid') {
            throw new DomainException('Only paid invoices may be refunded.', 409);
        }

        return DB::transaction(function () use ($invoice, $vendorActor, $reason): BillingInvoice {
            $now = Carbon::now('UTC');
            $invoice->update([
                'status' => 'refunded',
                'verified_by_vendor_user_id' => $vendorActor,
                'notes' => $reason,
                'refunded_at' => $now,
            ]);

            /** @var CommercialPackage|null $pkg */
            $pkg = CommercialPackage::query()->where('code', $invoice->package_code)->first();
            if ($pkg !== null && $pkg->cloud_package_code !== null) {
                CloudSubscription::query()
                    ->where('institution_id', $invoice->institution_id)
                    ->update(['status' => 'expired', 'expires_at' => $now->copy()->subDay()]);
            }
            if ($pkg !== null && $pkg->ai_package_code !== null) {
                $this->aiSubscriptions->suspendForInstitution($invoice->institution_id);
            }

            LicensingAuditLog::query()->create([
                'id' => (string) Str::uuid(),
                'institution_id' => $invoice->institution_id,
                'licence_id' => null,
                'event_type' => 'billing.invoice_refunded',
                'actor_type' => 'vendor_finance',
                'actor_identifier' => $vendorActor,
                'metadata' => [
                    'invoice_no' => $invoice->invoice_no,
                    'reason' => $reason,
                ],
                'occurred_at' => $now,
            ]);

            return $invoice->refresh();
        });
    }

    /**
     * @return array<int, BillingInvoice>
     */
    public function listInvoices(?string $institutionId = null): array
    {
        $q = BillingInvoice::query()->orderByDesc('created_at');
        if ($institutionId !== null && $institutionId !== '') {
            $q->where('institution_id', $institutionId);
        }

        return $q->get()->values()->all();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function listSubscriptions(string $institutionId): array
    {
        $cloud = $this->cloudSubscriptions->resolveForInstitution($institutionId);
        $ai = $this->aiSubscriptions->resolveForInstitution($institutionId);

        $subs = [];
        if ($cloud['status'] !== 'none') {
            $subs[] = [
                'category' => 'cloud',
                'package_code' => $cloud['package_code'],
                'status' => $cloud['status'],
                'expires_at' => $cloud['grace_ends_at'],
                'storage_limit_bytes' => $cloud['storage_limit_bytes'],
            ];
        }
        if ($ai['status'] !== 'none') {
            $subs[] = [
                'category' => 'ai',
                'package_code' => $ai['package_code'],
                'status' => $ai['status'],
                'expires_at' => $ai['expires_at'],
                'credits_remaining' => $ai['credits_remaining'],
            ];
        }

        return $subs;
    }

    private function calculateUpgradeProration(string $institutionId, CommercialPackage $newPkg, int $newSubtotal): int
    {
        if ($newPkg->cloud_package_code === null) {
            return 0;
        }
        /** @var CloudSubscription|null $existingCloud */
        $existingCloud = CloudSubscription::query()->where('institution_id', $institutionId)->first();
        if ($existingCloud === null || Carbon::now('UTC')->gt($existingCloud->expires_at)) {
            return 0;
        }

        /** @var CommercialPackage|null $oldPkg */
        $oldPkg = CommercialPackage::query()
            ->where('cloud_package_code', $existingCloud->package_code)
            ->where('category', 'cloud')
            ->first();
        if ($oldPkg === null || $oldPkg->monthly_price_minor >= $newPkg->monthly_price_minor) {
            return 0;
        }

        $secondsLeft = max(0, (int) Carbon::now('UTC')->diffInSeconds($existingCloud->expires_at, false));
        $daysLeft = min(30, (int) ceil($secondsLeft / 86400));
        if ($daysLeft <= 0) {
            return 0;
        }

        $credit = (int) floor(($oldPkg->monthly_price_minor * $daysLeft) / 30);

        return min($newSubtotal, $credit);
    }

    private function activatePackageEntitlements(BillingInvoice $invoice): void
    {
        $this->seedDefaultPackagesIfEmpty();
        /** @var CommercialPackage|null $pkg */
        $pkg = CommercialPackage::query()->where('code', $invoice->package_code)->first();
        if ($pkg === null) {
            throw new DomainException("Unknown package on invoice: {$invoice->package_code}");
        }

        $durationDays = $invoice->billing_period === 'annual' ? 365 : 30;
        if ($pkg->cloud_package_code !== null) {
            $this->cloudSubscriptions->provisionSubscription(
                $invoice->institution_id,
                $pkg->cloud_package_code,
                $durationDays,
            );
        }
        if ($pkg->ai_package_code !== null) {
            $this->aiSubscriptions->provisionAiSubscription(
                $invoice->institution_id,
                $pkg->ai_package_code,
                $pkg->ai_credits_included > 0 ? $pkg->ai_credits_included : null,
                $durationDays,
            );
        }
    }
}
