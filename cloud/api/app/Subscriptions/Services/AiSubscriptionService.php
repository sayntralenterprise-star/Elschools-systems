<?php

declare(strict_types=1);

namespace App\Subscriptions\Services;

use App\AI\Models\AiCreditLedger;
use App\Institutions\Models\Institution;
use App\Licensing\Models\LicensingAuditLog;
use App\Subscriptions\Models\AiSubscription;
use DomainException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

final class AiSubscriptionService
{
    public function provisionAiSubscription(
        string $institutionId,
        string $packageCode,
        ?int $creditsToAdd = null,
        int $durationDays = 30,
    ): AiSubscription {
        if (! Institution::query()->where('id', $institutionId)->exists()) {
            throw new DomainException('Institution not found.');
        }

        /** @var array<string, array{credits_included: int, enabled_agents: array<int, string>}> $defs */
        $defs = (array) config('emp.billing.ai_packages', []);
        if (! isset($defs[$packageCode])) {
            throw new DomainException("Unsupported AI package: {$packageCode}");
        }
        $pkg = $defs[$packageCode];

        $now = Carbon::now('UTC');
        $expiresAt = $now->copy()->addDays($durationDays);
        $deltaCredits = $creditsToAdd ?? (int) $pkg['credits_included'];

        /** @var AiSubscription|null $existing */
        $existing = AiSubscription::query()->where('institution_id', $institutionId)->first();
        if ($existing !== null) {
            $newBalance = max(0, (int) $existing->credits_balance) + $deltaCredits;
            $existing->update([
                'package_code' => $packageCode,
                'status' => 'active',
                'enabled_agents' => array_values($pkg['enabled_agents']),
                'credits_balance' => $newBalance,
                'starts_at' => $now,
                'expires_at' => $expiresAt,
            ]);
            $sub = $existing->refresh();
        } else {
            /** @var AiSubscription $sub */
            $sub = AiSubscription::query()->create([
                'id' => (string) Str::uuid(),
                'institution_id' => $institutionId,
                'package_code' => $packageCode,
                'status' => 'active',
                'enabled_agents' => array_values($pkg['enabled_agents']),
                'credits_balance' => $deltaCredits,
                'starts_at' => $now,
                'expires_at' => $expiresAt,
            ]);
        }

        AiCreditLedger::query()->create([
            'id' => (string) Str::uuid(),
            'institution_id' => $institutionId,
            'entry_type' => $existing !== null ? 'topup' : 'grant',
            'credits_delta' => $deltaCredits,
            'balance_after' => (int) $sub->credits_balance,
            'agent_code' => null,
            'model_used' => null,
            'input_tokens' => 0,
            'output_tokens' => 0,
            'provider_cost_usd_micros' => 0,
            'latency_ms' => 0,
            'actor_identifier' => 'subscription_provisioner',
            'idempotency_key' => null,
            'metadata' => ['package_code' => $packageCode],
            'occurred_at' => $now,
        ]);

        LicensingAuditLog::query()->create([
            'id' => (string) Str::uuid(),
            'institution_id' => $institutionId,
            'licence_id' => null,
            'event_type' => 'ai.subscription_provisioned',
            'actor_type' => 'vendor_system',
            'actor_identifier' => null,
            'metadata' => [
                'package_code' => $packageCode,
                'credits_balance' => $sub->credits_balance,
                'expires_at' => $expiresAt->format('Y-m-d\TH:i:s\Z'),
            ],
            'occurred_at' => $now,
        ]);

        return $sub;
    }

    public function suspendForInstitution(string $institutionId): void
    {
        AiSubscription::query()
            ->where('institution_id', $institutionId)
            ->update(['status' => 'suspended']);
    }

    /**
     * @return array{
     *   status: string,
     *   package_code: string,
     *   enabled_agents: array<int, string>,
     *   credits_remaining: int,
     *   expires_at: string|null
     * }
     */
    public function resolveForInstitution(string $institutionId): array
    {
        /** @var AiSubscription|null $sub */
        $sub = AiSubscription::query()->where('institution_id', $institutionId)->first();
        if ($sub === null) {
            return [
                'status' => 'none',
                'package_code' => 'none',
                'enabled_agents' => [],
                'credits_remaining' => 0,
                'expires_at' => null,
            ];
        }

        $effectiveStatus = $sub->status;
        if ($effectiveStatus === 'active' && Carbon::now('UTC')->gt($sub->expires_at)) {
            $effectiveStatus = 'expired';
            $sub->update(['status' => 'expired']);
        }

        return [
            'status' => $effectiveStatus,
            'package_code' => $sub->package_code,
            'enabled_agents' => array_values((array) $sub->enabled_agents),
            'credits_remaining' => (int) $sub->credits_balance,
            'expires_at' => $sub->expires_at->utc()->format('Y-m-d\TH:i:s\Z'),
        ];
    }
}
