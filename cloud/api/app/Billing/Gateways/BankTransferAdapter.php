<?php

declare(strict_types=1);

namespace App\Billing\Gateways;

use App\Billing\Models\BillingInvoice;

final class BankTransferAdapter implements PaymentGatewayAdapter
{
    public function providerCode(): string
    {
        return 'bank_transfer';
    }

    public function initiateCheckout(BillingInvoice $invoice): array
    {
        return [
            'gateway_provider' => 'bank_transfer',
            'gateway_tx_ref' => 'BNK-'.$invoice->invoice_no,
            'checkout_url' => null,
        ];
    }

    public function verifyWebhookSignature(string $rawBody, string $signatureHeader, int $timestamp): bool
    {
        // Bank transfers settle exclusively via audited Vendor Finance verification.
        return false;
    }

    public function parseWebhook(array $payload): array
    {
        return [
            'provider_tx_id' => '',
            'invoice_no' => '',
            'amount_minor' => 0,
            'currency_code' => '',
            'status' => 'failed',
        ];
    }

    public function verifyTransactionOutOfBand(array $parsed, BillingInvoice $invoice): bool
    {
        return false;
    }

    public function supportsRefund(): bool
    {
        return false;
    }
}
