<?php

declare(strict_types=1);

namespace App\Billing\Gateways;

use App\Billing\Models\BillingInvoice;

final class GenericMobileMoneyAdapter implements PaymentGatewayAdapter
{
    public function providerCode(): string
    {
        return 'mobile_money';
    }

    public function initiateCheckout(BillingInvoice $invoice): array
    {
        $txRef = 'MOMO-'.$invoice->invoice_no;

        return [
            'gateway_provider' => 'mobile_money',
            'gateway_tx_ref' => $txRef,
            'checkout_url' => "https://pay.emp.example/checkout/momo/{$invoice->invoice_no}",
        ];
    }

    public function verifyWebhookSignature(string $rawBody, string $signatureHeader, int $timestamp): bool
    {
        $secret = (string) config('emp.billing.webhook_secrets.mobile_money', '');
        $window = (int) config('emp.billing.webhook_replay_window_seconds', 300);
        if ($secret === '' || $signatureHeader === '' || abs(time() - $timestamp) > $window) {
            return false;
        }

        $expected = hash_hmac('sha256', "{$timestamp}.{$rawBody}", $secret);

        return hash_equals($expected, trim($signatureHeader));
    }

    public function parseWebhook(array $payload): array
    {
        return [
            'provider_tx_id' => (string) ($payload['provider_tx_id'] ?? ''),
            'invoice_no' => (string) ($payload['invoice_no'] ?? ''),
            'amount_minor' => (int) ($payload['amount_minor'] ?? 0),
            'currency_code' => strtoupper((string) ($payload['currency_code'] ?? '')),
            'status' => strtolower((string) ($payload['status'] ?? 'failed')),
        ];
    }

    public function verifyTransactionOutOfBand(array $parsed, BillingInvoice $invoice): bool
    {
        return $parsed['status'] === 'successful'
            && $parsed['provider_tx_id'] !== ''
            && strtoupper($parsed['currency_code']) === strtoupper($invoice->currency_code)
            && $parsed['amount_minor'] >= $invoice->total_minor;
    }

    public function supportsRefund(): bool
    {
        return true;
    }
}
