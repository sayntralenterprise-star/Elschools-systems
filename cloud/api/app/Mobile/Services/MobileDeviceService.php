<?php

declare(strict_types=1);

namespace App\Mobile\Services;

use App\Institutions\Models\Institution;
use App\Licensing\Crypto\InstallationJwt;
use App\Licensing\Models\LicensingAuditLog;
use App\Mobile\Models\MobileChildAccessAudit;
use App\Mobile\Models\MobileDevice;
use App\Subscriptions\Services\CloudSubscriptionService;
use DomainException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

final class MobileDeviceService
{
    /** @var list<string> */
    private const PHASE8_STAFF_ROLES = [
        'teacher_lecturer',
        'caregiver',
        'admin_registrar',
        'owner_director',
        'bursar',
    ];

    public function __construct(
        private readonly CloudSubscriptionService $subscriptions,
    ) {}

    /**
     * Binds a Teacher/Staff or Admin mobile device under the institution's Cloud Pro/Ent bundle (zero per-user fees).
     *
     * @return array<string, mixed>
     */
    public function registerDevice(
        string $institutionId,
        string $deviceFingerprint,
        string $platform,
        string $role,
        string $userIdentifier,
        ?string $deviceLabel = null,
    ): array {
        if (! in_array($role, self::PHASE8_STAFF_ROLES, true)) {
            throw new DomainException(
                "Role '{$role}' is not enabled in Phase 8 (Teacher/Staff & Admin only; Parent/Student apps are scheduled for Phase 9+).",
                403,
            );
        }

        if (! Institution::query()->where('id', $institutionId)->exists()) {
            throw new DomainException('Institution not found.', 404);
        }

        $ent = $this->subscriptions->resolveForInstitution($institutionId);
        if (! $ent['mobile_access_included']) {
            throw new DomainException(
                'Mobile companion access is bundled with active Cloud Professional or Enterprise packages.',
                402,
            );
        }

        $now = Carbon::now('UTC');

        /** @var MobileDevice|null $existing */
        $existing = MobileDevice::query()
            ->where('institution_id', $institutionId)
            ->where('device_fingerprint', $deviceFingerprint)
            ->first();

        if ($existing !== null) {
            $existing->update([
                'user_identifier' => $userIdentifier,
                'role' => $role,
                'platform' => $platform,
                'device_label' => $deviceLabel ?? $existing->device_label,
                'status' => 'active',
                'wipe_required' => false,
                'revoked_reason' => null,
                'revoked_at' => null,
                'last_seen_at' => $now,
            ]);
            $device = $existing->refresh();
        } else {
            /** @var MobileDevice $device */
            $device = MobileDevice::query()->create([
                'id' => (string) Str::uuid(),
                'institution_id' => $institutionId,
                'user_identifier' => $userIdentifier,
                'role' => $role,
                'platform' => $platform,
                'device_fingerprint' => $deviceFingerprint,
                'device_label' => $deviceLabel,
                'status' => 'active',
                'wipe_required' => false,
                'last_seen_at' => $now,
            ]);
        }

        $token = InstallationJwt::issue([
            'sub' => $device->id,
            'dev' => $device->id,
            'inst' => $institutionId,
            'role' => $role,
            'uid' => $userIdentifier,
        ]);

        LicensingAuditLog::query()->create([
            'id' => (string) Str::uuid(),
            'institution_id' => $institutionId,
            'licence_id' => null,
            'event_type' => 'mobile.device_registered',
            'actor_type' => 'mobile_user',
            'actor_identifier' => $userIdentifier,
            'metadata' => [
                'device_id' => $device->id,
                'role' => $role,
                'platform' => $platform,
            ],
            'occurred_at' => $now,
        ]);

        return [
            'device_id' => $device->id,
            'institution_id' => $institutionId,
            'role' => $role,
            'platform' => $platform,
            'status' => $device->status,
            'device_token' => $token,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function listDevicesAndAudits(string $institutionId): array
    {
        $devices = MobileDevice::query()
            ->where('institution_id', $institutionId)
            ->orderByDesc('created_at')
            ->get();

        $audits = MobileChildAccessAudit::query()
            ->where('institution_id', $institutionId)
            ->orderByDesc('occurred_at')
            ->limit(50)
            ->get();

        return [
            'devices' => $devices,
            'child_access_audits' => $audits,
        ];
    }

    public function revokeDevice(
        string $institutionId,
        string $deviceId,
        string $actorRole,
        string $actorId,
        string $reason,
    ): MobileDevice {
        if (! in_array($actorRole, ['desktop_primary', 'owner_director', 'admin_registrar'], true)) {
            throw new DomainException('Only school administrators can revoke mobile devices.', 403);
        }

        /** @var MobileDevice|null $device */
        $device = MobileDevice::query()
            ->where('id', $deviceId)
            ->where('institution_id', $institutionId)
            ->first();
        if ($device === null) {
            throw new DomainException('Mobile device not found.', 404);
        }

        $now = Carbon::now('UTC');
        $device->update([
            'status' => 'revoked',
            'wipe_required' => true,
            'revoked_reason' => $reason,
            'revoked_at' => $now,
        ]);

        LicensingAuditLog::query()->create([
            'id' => (string) Str::uuid(),
            'institution_id' => $institutionId,
            'licence_id' => null,
            'event_type' => 'mobile.device_revoked',
            'actor_type' => 'admin',
            'actor_identifier' => $actorId,
            'metadata' => [
                'device_id' => $device->id,
                'target_user' => $device->user_identifier,
                'reason' => $reason,
            ],
            'occurred_at' => $now,
        ]);

        return $device->refresh();
    }

    public function acknowledgeWipe(string $institutionId, string $deviceId): MobileDevice
    {
        /** @var MobileDevice|null $device */
        $device = MobileDevice::query()
            ->where('id', $deviceId)
            ->where('institution_id', $institutionId)
            ->first();
        if ($device === null) {
            throw new DomainException('Mobile device not found.', 404);
        }

        $now = Carbon::now('UTC');
        $device->update([
            'status' => 'wiped',
            'wipe_required' => false,
            'wiped_at' => $now,
        ]);

        return $device->refresh();
    }

    public function registerPushToken(
        string $institutionId,
        string $deviceId,
        string $provider,
        string $pushToken,
    ): MobileDevice {
        /** @var MobileDevice|null $device */
        $device = MobileDevice::query()
            ->where('id', $deviceId)
            ->where('institution_id', $institutionId)
            ->first();
        if ($device === null) {
            throw new DomainException('Mobile device not found.', 404);
        }

        $device->update([
            'push_provider' => $provider,
            'push_token' => $pushToken,
            'last_seen_at' => Carbon::now('UTC'),
        ]);

        return $device->refresh();
    }
}
