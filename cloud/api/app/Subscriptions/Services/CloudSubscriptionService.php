<?php

declare(strict_types=1);

namespace App\Subscriptions\Services;

use App\Institutions\Models\Institution;
use App\Licensing\Models\LicensingAuditLog;
use App\Subscriptions\Models\CloudSubscription;
use DomainException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

final class CloudSubscriptionService
{
    public function provisionSubscription(
        string $institutionId,
        string $packageCode,
        int $durationDays = 30,
        ?Carbon $startsAt = null,
        ?Carbon $expiresAt = null,
        ?Carbon $graceEndsAt = null,
    ): CloudSubscription {
        if (! Institution::query()->where('id', $institutionId)->exists()) {
            throw new DomainException('Institution not found.');
        }

        /** @var array<string, array<string, mixed>> $packages */
        $packages = (array) config('emp.cloud_packages', []);
        if (! isset($packages[$packageCode])) {
            throw new DomainException("Unsupported Cloud package: {$packageCode}");
        }
        $pkg = $packages[$packageCode];

        $start = ($startsAt ?? Carbon::now('UTC'))->copy()->utc();
        $exp = ($expiresAt ?? $start->copy()->addDays($durationDays))->copy()->utc();
        $grace = ($graceEndsAt ?? $exp->copy()->addDays(30))->copy()->utc();
        $computedStatus = $this->computeStatus($exp, $grace);

        /** @var CloudSubscription|null $existing */
        $existing = CloudSubscription::query()->where('institution_id', $institutionId)->first();
        $attrs = [
            'package_code' => $packageCode,
            'status' => $computedStatus,
            'storage_limit_bytes' => (int) $pkg['storage_limit_bytes'],
            'sync_enabled' => (bool) $pkg['sync_enabled'],
            'mobile_access_included' => (bool) $pkg['mobile_access_included'],
            'remote_access_enabled' => (bool) $pkg['remote_access_enabled'],
            'starts_at' => $start,
            'expires_at' => $exp,
            'grace_ends_at' => $grace,
        ];

        if ($existing !== null) {
            $existing->fill($attrs);
            $existing->save();
            $sub = $existing->refresh();
        } else {
            /** @var CloudSubscription $sub */
            $sub = CloudSubscription::query()->create(array_merge($attrs, [
                'id' => (string) Str::uuid(),
                'institution_id' => $institutionId,
            ]));
        }

        LicensingAuditLog::query()->create([
            'id' => (string) Str::uuid(),
            'institution_id' => $institutionId,
            'licence_id' => null,
            'event_type' => 'cloud.subscription_provisioned',
            'actor_type' => 'vendor_system',
            'actor_identifier' => null,
            'metadata' => [
                'package_code' => $packageCode,
                'status' => $sub->status,
                'expires_at' => $exp->toIso8601ZuluString(),
                'grace_ends_at' => $grace->toIso8601ZuluString(),
            ],
            'occurred_at' => Carbon::now('UTC'),
        ]);

        return $sub;
    }

    /**
     * Resolves current subscription state including 30-day recovery grace transition (PRD §11.2).
     *
     * @return array{
     *   status: string,
     *   package_code: string,
     *   sync_enabled: bool,
     *   mobile_access_included: bool,
     *   remote_access_enabled: bool,
     *   storage_limit_bytes: int,
     *   grace_ends_at: string|null
     * }
     */
    public function resolveForInstitution(string $institutionId): array
    {
        /** @var CloudSubscription|null $sub */
        $sub = CloudSubscription::query()->where('institution_id', $institutionId)->first();
        if ($sub === null) {
            return [
                'status' => 'none',
                'package_code' => 'none',
                'sync_enabled' => false,
                'mobile_access_included' => false,
                'remote_access_enabled' => false,
                'storage_limit_bytes' => 0,
                'grace_ends_at' => null,
            ];
        }

        $effective = $this->computeStatus($sub->expires_at, $sub->grace_ends_at);
        if ($sub->status !== $effective) {
            $sub->status = $effective;
            $sub->save();
        }

        return [
            'status' => $effective,
            'package_code' => $sub->package_code,
            'sync_enabled' => $effective === 'active' && (bool) $sub->sync_enabled,
            'mobile_access_included' => $effective === 'active' && (bool) $sub->mobile_access_included,
            'remote_access_enabled' => $effective === 'active' && (bool) $sub->remote_access_enabled,
            'storage_limit_bytes' => (int) $sub->storage_limit_bytes,
            'grace_ends_at' => $sub->grace_ends_at->utc()->format('Y-m-d\TH:i:s\Z'),
        ];
    }

    private function computeStatus(Carbon $expiresAt, Carbon $graceEndsAt): string
    {
        $now = Carbon::now('UTC');
        if ($now->lte($expiresAt)) {
            return 'active';
        }
        if ($now->lte($graceEndsAt)) {
            return 'grace_period';
        }

        return 'expired';
    }
}
