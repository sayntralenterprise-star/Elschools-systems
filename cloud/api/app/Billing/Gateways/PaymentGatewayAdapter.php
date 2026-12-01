<?php

declare(strict_types=1);

namespace App\Billing\Gateways;

use App\Billing\Models\BillingInvoice;

interface PaymentGatewayAdapter
{
    public function providerCode(): string;

    /**
     * @return array{gateway_provider: string, gateway_tx_ref: string, checkout_url: string|null}
     */
    public function initiateCheckout(BillingInvoice $invoice): array;

    public function verifyWebhookSignature(string $rawBody, string $signatureHeader, int $timestamp): bool;

    /**
     * @param  array<string, mixed>  $payload
     * @return array{
     *   provider_tx_id: string,
     *   invoice_no: string,
     *   amount_minor: int,
     *   currency_code: string,
     *   status: string
     * }
     */
    public function parseWebhook(array $payload): array;

    /**
     * Out-of-band transaction verification against gateway status/amounts (BIL-002).
     *
     * @param  array{provider_tx_id: string, invoice_no: string, amount_minor: int, currency_code: string, status: string}  $parsed
     */
    public function verifyTransactionOutOfBand(array $parsed, BillingInvoice $invoice): bool;

    public function supportsRefund(): bool;
}
