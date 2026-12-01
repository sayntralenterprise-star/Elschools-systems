<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class BillingAndAdminApiTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<string, string> */
    private const FINANCE_ADMIN_HEADERS = [
        'X-Vendor-Admin-Token' => 'emp-dev-vendor-admin-token',
        'X-Vendor-Role' => 'finance_admin',
        'X-Vendor-Mfa-Verified' => 'true',
    ];

    /** @var array<string, string> */
    private const SUPPORT_AGENT_HEADERS = [
        'X-Vendor-Admin-Token' => 'emp-dev-vendor-admin-token',
        'X-Vendor-Role' => 'support_agent',
        'X-Vendor-Mfa-Verified' => 'true',
    ];

    public function test_billing_webhook_security_bundle_activation_proration_and_refund(): void
    {
        $issue = $this->postJson('/api/v1/institutions', [
            'name' => 'St. Marys Kitende',
            'country_code' => 'UG',
            'edition' => 'secondary',
            'student_capacity' => 1200,
            'max_installations' => 1,
        ])->assertCreated();

        $instId = (string) $issue->json('institution.id');
        $licenceCode = (string) $issue->json('licence.licence_id_code');

        // Packages catalog includes draft Cloud, AI, and Bundle templates
        $pkgs = $this->getJson('/api/v1/billing/packages')->assertOk();
        $this->assertGreaterThanOrEqual(8, count($pkgs->json('packages')));

        // 1) Creating invoice does NOT activate subscriptions prematurely
        $inv1 = $this->postJson('/api/v1/billing/invoices', [
            'institution_id' => $instId,
            'package_code' => 'cloud_starter',
            'billing_period' => 'monthly',
            'payment_channel' => 'mobile_money',
        ], ['Idempotency-Key' => (string) Str::uuid()])->assertCreated();
        $inv1No = (string) $inv1->json('invoice_no');
        $inv1Total = (int) $inv1->json('total_minor');
        $this->assertSame('pending_payment', $inv1->json('status'));

        $this->getJson('/api/v1/licensing/entitlements?licence_id='.$licenceCode)
            ->assertOk()
            ->assertJsonPath('cloud.status', 'none')
            ->assertJsonPath('ai.status', 'none');

        // 2) Webhook security checks (BIL-002): wrong HMAC -> 401; stale replay -> 401; wrong amount -> 422
        $payload = [
            'provider_tx_id' => 'MTN-TX-1001',
            'invoice_no' => $inv1No,
            'amount_minor' => $inv1Total,
            'currency_code' => 'UGX',
            'status' => 'successful',
        ];
        $rawBody = (string) json_encode($payload);
        $nowTs = time();
        $secret = 'emp-dev-momo-webhook-secret';
        $validSig = hash_hmac('sha256', "{$nowTs}.{$rawBody}", $secret);

        $this->postJson('/api/v1/billing/webhooks/mobile_money', $payload, [
            'X-Webhook-Signature' => 'invalid-hmac',
            'X-Webhook-Timestamp' => (string) $nowTs,
        ])->assertStatus(401);

        $staleTs = $nowTs - 600;
        $staleSig = hash_hmac('sha256', "{$staleTs}.{$rawBody}", $secret);
        $this->postJson('/api/v1/billing/webhooks/mobile_money', $payload, [
            'X-Webhook-Signature' => $staleSig,
            'X-Webhook-Timestamp' => (string) $staleTs,
        ])->assertStatus(401);

        $fraudPayload = $payload;
        $fraudPayload['provider_tx_id'] = 'MTN-TX-FRAUD';
        $fraudPayload['amount_minor'] = 100;
        $fraudRaw = (string) json_encode($fraudPayload);
        $fraudSig = hash_hmac('sha256', "{$nowTs}.{$fraudRaw}", $secret);
        $this->call('POST', '/api/v1/billing/webhooks/mobile_money', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_WEBHOOK_SIGNATURE' => $fraudSig,
            'HTTP_X_WEBHOOK_TIMESTAMP' => (string) $nowTs,
        ], $fraudRaw)->assertStatus(422);

        // 3) Valid signed webhook activates Cloud Starter + idempotent replay returns already_processed
        $this->call('POST', '/api/v1/billing/webhooks/mobile_money', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_WEBHOOK_SIGNATURE' => $validSig,
            'HTTP_X_WEBHOOK_TIMESTAMP' => (string) $nowTs,
        ], $rawBody)->assertOk()->assertJsonPath('status', 'processed');

        $this->call('POST', '/api/v1/billing/webhooks/mobile_money', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_WEBHOOK_SIGNATURE' => $validSig,
            'HTTP_X_WEBHOOK_TIMESTAMP' => (string) $nowTs,
        ], $rawBody)->assertOk()->assertJsonPath('status', 'already_processed');

        // 4) Upgrading to Bundle (Cloud Pro + AI Standard) computes mid-cycle proration credit (BIL-003)
        $invUpgrade = $this->postJson('/api/v1/billing/invoices', [
            'institution_id' => $instId,
            'package_code' => 'bundle_pro_ai_standard',
            'billing_period' => 'monthly',
            'payment_channel' => 'bank_transfer',
        ])->assertCreated();
        $this->assertGreaterThan(0, (int) $invUpgrade->json('proration_credit_minor'));
        $upgradeId = (string) $invUpgrade->json('id');

        // 5) Vendor RBAC: support_agent cannot verify manual payments; finance_admin can
        $this->postJson("/api/v1/admin/invoices/{$upgradeId}/verify-manual", [
            'vendor_user_id' => 'support-1',
            'reference_note' => 'Stanbic EFT 9981',
        ], self::SUPPORT_AGENT_HEADERS)->assertStatus(403);

        $this->postJson("/api/v1/admin/invoices/{$upgradeId}/verify-manual", [
            'vendor_user_id' => 'fin-admin-1',
            'reference_note' => 'Stanbic EFT 9981 verified',
        ], self::FINANCE_ADMIN_HEADERS)->assertOk()->assertJsonPath('status', 'paid');

        // Bundle activated BOTH Cloud Professional and AI Standard independently (BIL-006)
        $this->getJson('/api/v1/licensing/entitlements?licence_id='.$licenceCode)
            ->assertOk()
            ->assertJsonPath('cloud.package_code', 'professional')
            ->assertJsonPath('cloud.sync_enabled', true)
            ->assertJsonPath('ai.status', 'active')
            ->assertJsonPath('ai.package_code', 'ai_standard')
            ->assertJsonPath('ai.credits_remaining', 5000);

        // Vendor dashboard metrics match and isolate school data (ADM-002)
        $dash = $this->getJson('/api/v1/admin/dashboard', self::FINANCE_ADMIN_HEADERS)->assertOk();
        $dash->assertJsonPath('active_cloud_customers_count', 1);
        $dash->assertJsonPath('active_ai_customers_count', 1);
        $dash->assertJsonPath('school_data_access', 'isolated_zero_access');
        $this->assertGreaterThan(0, (int) $dash->json('total_revenue_minor'));

        // Refunding bundle suspends subscriptions while leaving perpetual licence untouched
        $this->postJson("/api/v1/admin/invoices/{$upgradeId}/refund", [
            'vendor_user_id' => 'fin-admin-1',
            'reason' => 'Duplicate bank transfer reversal',
        ], self::FINANCE_ADMIN_HEADERS)->assertOk()->assertJsonPath('status', 'refunded');

        $this->getJson('/api/v1/licensing/entitlements?licence_id='.$licenceCode)
            ->assertOk()
            ->assertJsonPath('licence.updates', 'lifetime')
            ->assertJsonPath('ai.status', 'suspended');
    }
}
