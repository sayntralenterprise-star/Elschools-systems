<?php

declare(strict_types=1);

namespace App\Billing\Gateways;

use DomainException;

final class GatewayRegistry
{
    /** @var array<string, PaymentGatewayAdapter> */
    private array $adapters = [];

    public function __construct(
        GenericMobileMoneyAdapter $mobileMoney,
        BankTransferAdapter $bankTransfer,
    ) {
        $this->adapters[$mobileMoney->providerCode()] = $mobileMoney;
        $this->adapters[$bankTransfer->providerCode()] = $bankTransfer;
    }

    public function resolveForChannel(string $channel): PaymentGatewayAdapter
    {
        if (isset($this->adapters[$channel])) {
            return $this->adapters[$channel];
        }
        if ($channel === 'manual' || $channel === 'card') {
            return $this->adapters['bank_transfer'];
        }

        throw new DomainException("Unsupported payment gateway channel: {$channel}");
    }

    public function resolveByProvider(string $provider): PaymentGatewayAdapter
    {
        if (! isset($this->adapters[$provider])) {
            throw new DomainException("Unsupported webhook provider: {$provider}");
        }

        return $this->adapters[$provider];
    }
}
