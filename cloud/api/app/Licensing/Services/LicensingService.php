<?php

declare(strict_types=1);

namespace App\Licensing\Services;

use App\Institutions\Models\Institution;
use App\Licensing\Crypto\Ed25519Signer;
use App\Licensing\Crypto\InstallationJwt;
use App\Licensing\Models\Licence;
use App\Licensing\Models\LicenceInstallation;
use App\Licensing\Models\LicenceModule;
use App\Licensing\Models\LicenceTransfer;
use App\Licensing\Models\LicensingAuditLog;
use App\Subscriptions\Services\AiSubscriptionService;
use App\Subscriptions\Services\CloudSubscriptionService;
use DomainException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class LicensingService
{
    public function __construct(
        private readonly Ed25519Signer $signer,
        private readonly CloudSubscriptionService $cloudSubscriptions,
        private readonly AiSubscriptionService $aiSubscriptions,
    ) {}

    /**
     * @param  array{
     *   edition: string,
     *   enabled_editions?: array<int, string>,
     *   student_capacity: int,
     *   max_installations?: int,
     *   modules?: array<int, string>
     * }  $data
     * @return array{licence: Licence, plain_licence_key: string}
     */
    public function issueLicence(Institution $institution, array $data): array
    {
        return DB::transaction(function () use ($institution, $data): array {
            $seq = Licence::query()->count() + 1;
            $licenceCode = sprintf('EDU-%s-%07d', $institution->country_code, $seq);
            while (Licence::query()->where('licence_id_code', $licenceCode)->exists()) {
                $seq++;
                $licenceCode = sprintf('EDU-%s-%07d', $institution->country_code, $seq);
            }

            $plainKey = LicenceKeyGenerator::generate($institution->country_code);
            $keyHash = LicenceKeyGenerator::hashKey($plainKey);

            $enabledEditions = $data['enabled_editions'] ?? (
                $data['edition'] === 'institution_suite'
                    ? ['early_childhood', 'primary', 'secondary', 'higher_ed']
                    : [$data['edition']]
            );
            $modules = $data['modules'] ?? ['finance', 'attendance', 'documents', 'reporting'];
            $now = Carbon::now('UTC');

            $licence = Licence::query()->create([
                'id' => (string) Str::uuid(),
                'institution_id' => $institution->id,
                'licence_id_code' => $licenceCode,
                'licence_key_hash' => $keyHash,
                'edition' => $data['edition'],
                'enabled_editions' => array_values($enabledEditions),
                'student_capacity' => $data['student_capacity'],
                'max_installations' => $data['max_installations'] ?? 1,
                'licence_type' => 'perpetual',
                'updates' => 'lifetime',
                'status' => 'active',
                'issued_at' => $now,
            ]);

            foreach ($modules as $mod) {
                LicenceModule::query()->create([
                    'id' => (string) Str::uuid(),
                    'licence_id' => $licence->id,
                    'module_code' => $mod,
                    'enabled_at' => $now,
                ]);
            }

            $this->audit($institution->id, $licence->id, 'licence_issued', 'vendor_system', null, [
                'licence_id_code' => $licenceCode,
                'edition' => $licence->edition,
                'student_capacity' => $licence->student_capacity,
                'max_installations' => $licence->max_installations,
            ]);

            return [
                'licence' => $licence,
                'plain_licence_key' => $plainKey,
            ];
        });
    }

    /**
     * @return array{
     *   licence_envelope: array{certificate: array<string, mixed>, signature: string},
     *   installation_token: string
     * }
     */
    public function activateOnline(
        string $licenceKey,
        string $institutionName,
        string $installationId,
        string $deviceFingerprintHash,
        ?string $machineLabel = null,
    ): array {
        $envelope = $this->performActivation(
            $licenceKey,
            $institutionName,
            $installationId,
            $deviceFingerprintHash,
            $machineLabel,
            'online',
        );

        $jwt = InstallationJwt::issue([
            'sub' => $installationId,
            'inst' => $envelope['certificate']['institution_id'],
            'lic' => $envelope['certificate']['licence_id'],
            'role' => 'desktop_primary',
        ]);

        return [
            'licence_envelope' => $envelope,
            'installation_token' => $jwt,
        ];
    }

    /**
     * @param  array{
     *   licence_key: string,
     *   institution_name: string,
     *   installation_id: string,
     *   device_fingerprint_hash: string,
     *   machine_label?: string|null
     * }  $requestPayload
     * @return array{certificate: array<string, mixed>, signature: string}
     */
    public function activateOffline(array $requestPayload): array
    {
        return $this->performActivation(
            $requestPayload['licence_key'],
            $requestPayload['institution_name'],
            $requestPayload['installation_id'],
            $requestPayload['device_fingerprint_hash'],
            $requestPayload['machine_label'] ?? null,
            'offline',
        );
    }

    /**
     * @return array{certificate: array<string, mixed>, signature: string}
     */
    private function performActivation(
        string $licenceKey,
        string $institutionName,
        string $installationId,
        string $deviceFingerprintHash,
        ?string $machineLabel,
        string $mode,
    ): array {
        return DB::transaction(function () use (
            $licenceKey,
            $institutionName,
            $installationId,
            $deviceFingerprintHash,
            $machineLabel,
            $mode
        ): array {
            $hash = LicenceKeyGenerator::hashKey($licenceKey);
            /** @var Licence|null $licence */
            $licence = Licence::query()
                ->with(['institution', 'modules'])
                ->where('licence_key_hash', $hash)
                ->first();

            if ($licence === null) {
                throw new DomainException('Invalid licence key.');
            }
            if ($licence->status !== 'active') {
                throw new DomainException('Licence is not active.');
            }

            $institution = $licence->institution;
            if ($institution === null) {
                throw new DomainException('Institution not found for licence.');
            }
            if (strtolower(trim($institution->name)) !== strtolower(trim($institutionName))) {
                throw new DomainException('Institution name does not match the registered licence holder.');
            }

            $now = Carbon::now('UTC');

            /** @var LicenceInstallation|null $existing */
            $existing = LicenceInstallation::query()
                ->where('licence_id', $licence->id)
                ->where('installation_id', $installationId)
                ->first();

            if ($existing !== null && $existing->status === 'active') {
                $existing->update([
                    'device_fingerprint_hash' => $deviceFingerprintHash,
                    'machine_label' => $machineLabel ?? $existing->machine_label,
                    'last_seen_at' => $now,
                ]);
            } else {
                $activeCount = LicenceInstallation::query()
                    ->where('licence_id', $licence->id)
                    ->where('status', 'active')
                    ->count();

                if ($activeCount >= $licence->max_installations) {
                    throw new DomainException(
                        sprintf(
                            'All %d authorised installation slot(s) are currently active. Release an existing computer or request a transfer first.',
                            $licence->max_installations
                        )
                    );
                }

                LicenceInstallation::query()->create([
                    'id' => (string) Str::uuid(),
                    'licence_id' => $licence->id,
                    'installation_id' => $installationId,
                    'device_fingerprint_hash' => $deviceFingerprintHash,
                    'machine_label' => $machineLabel,
                    'activation_mode' => $mode,
                    'status' => 'active',
                    'activation_date' => $now,
                    'last_seen_at' => $now,
                ]);
            }

            /** @var array<int, string> $moduleCodes */
            $moduleCodes = $licence->modules->pluck('module_code')->values()->all();

            $certificate = [
                'schema_version' => 1,
                'licence_id' => $licence->licence_id_code,
                'institution_id' => $institution->id,
                'installation_id' => $installationId,
                'device_fingerprint_hash' => $deviceFingerprintHash,
                'edition' => $licence->edition,
                'enabled_editions' => $licence->enabled_editions,
                'licence_type' => 'perpetual',
                'student_capacity' => $licence->student_capacity,
                'max_installations' => $licence->max_installations,
                'updates' => 'lifetime',
                'modules' => $moduleCodes,
                'issued_at' => $licence->issued_at->toIso8601ZuluString(),
            ];

            $envelope = $this->signer->signCertificate($certificate);

            $this->audit($institution->id, $licence->id, 'installation_activated', 'installation', $installationId, [
                'mode' => $mode,
                'machine_label' => $machineLabel,
            ]);

            return $envelope;
        });
    }

    public function requestTransfer(
        string $licenceIdCode,
        string $fromInstallationId,
        string $transferType,
        string $reason,
    ): LicenceTransfer {
        return DB::transaction(function () use ($licenceIdCode, $fromInstallationId, $transferType, $reason): LicenceTransfer {
            /** @var Licence|null $licence */
            $licence = Licence::query()->where('licence_id_code', $licenceIdCode)->first();
            if ($licence === null) {
                throw new DomainException('Licence not found.');
            }

            /** @var LicenceInstallation|null $installation */
            $installation = LicenceInstallation::query()
                ->where('licence_id', $licence->id)
                ->where('installation_id', $fromInstallationId)
                ->where('status', 'active')
                ->first();

            if ($installation === null) {
                throw new DomainException('Active installation not found for transfer.');
            }

            $now = Carbon::now('UTC');
            $status = $transferType === 'voluntary_release' ? 'released' : 'pending_vendor_approval';

            $transfer = LicenceTransfer::query()->create([
                'id' => (string) Str::uuid(),
                'licence_id' => $licence->id,
                'from_installation_id' => $fromInstallationId,
                'transfer_type' => $transferType,
                'status' => $status,
                'reason' => $reason,
                'completed_at' => $status === 'released' ? $now : null,
            ]);

            if ($transferType === 'voluntary_release') {
                $installation->update([
                    'status' => 'released',
                    'released_at' => $now,
                ]);
            }

            $this->audit($licence->institution_id, $licence->id, 'transfer_requested', 'portal_user', $fromInstallationId, [
                'transfer_id' => $transfer->id,
                'transfer_type' => $transferType,
                'status' => $status,
            ]);

            return $transfer;
        });
    }

    public function approveDamagedTransfer(string $transferId, string $vendorUserId): LicenceTransfer
    {
        return DB::transaction(function () use ($transferId, $vendorUserId): LicenceTransfer {
            /** @var LicenceTransfer|null $transfer */
            $transfer = LicenceTransfer::query()->find($transferId);
            if ($transfer === null) {
                throw new DomainException('Transfer request not found.');
            }
            if ($transfer->status !== 'pending_vendor_approval') {
                throw new DomainException('Transfer is not pending vendor approval.');
            }

            $now = Carbon::now('UTC');
            LicenceInstallation::query()
                ->where('licence_id', $transfer->licence_id)
                ->where('installation_id', $transfer->from_installation_id)
                ->where('status', 'active')
                ->update([
                    'status' => 'revoked',
                    'released_at' => $now,
                ]);

            $transfer->update([
                'status' => 'approved',
                'approved_by_vendor_user_id' => $vendorUserId,
                'completed_at' => $now,
            ]);

            /** @var Licence|null $licence */
            $licence = Licence::query()->find($transfer->licence_id);
            $this->audit($licence?->institution_id, $transfer->licence_id, 'transfer_approved', 'vendor_support', $vendorUserId, [
                'transfer_id' => $transfer->id,
                'from_installation_id' => $transfer->from_installation_id,
            ]);

            return $transfer->refresh();
        });
    }

    /**
     * Strictly separated Licence, Cloud, and AI entitlements snapshot.
     *
     * @return array<string, mixed>
     */
    public function getEntitlements(string $licenceIdCode): array
    {
        /** @var Licence|null $licence */
        $licence = Licence::query()->where('licence_id_code', $licenceIdCode)->first();
        if ($licence === null) {
            throw new DomainException('Licence not found.');
        }

        $cloud = $this->cloudSubscriptions->resolveForInstitution($licence->institution_id);
        $ai = $this->aiSubscriptions->resolveForInstitution($licence->institution_id);

        return [
            'licence' => [
                'licence_id' => $licence->licence_id_code,
                'edition' => $licence->edition,
                'student_capacity' => $licence->student_capacity,
                'max_installations' => $licence->max_installations,
                'updates' => $licence->updates,
            ],
            'cloud' => [
                'status' => $cloud['status'],
                'package_code' => $cloud['package_code'],
                'sync_enabled' => $cloud['sync_enabled'],
                'mobile_access_included' => $cloud['mobile_access_included'],
                'storage_limit_bytes' => $cloud['storage_limit_bytes'],
                'grace_ends_at' => $cloud['grace_ends_at'],
            ],
            'ai' => [
                'status' => $ai['status'],
                'package_code' => $ai['package_code'],
                'enabled_agents' => $ai['enabled_agents'],
                'credits_remaining' => $ai['credits_remaining'],
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $metadata
     */
    private function audit(
        ?string $institutionId,
        ?string $licenceId,
        string $eventType,
        string $actorType,
        ?string $actorIdentifier,
        array $metadata,
    ): void {
        LicensingAuditLog::query()->create([
            'id' => (string) Str::uuid(),
            'institution_id' => $institutionId,
            'licence_id' => $licenceId,
            'event_type' => $eventType,
            'actor_type' => $actorType,
            'actor_identifier' => $actorIdentifier,
            'metadata' => $metadata,
            'occurred_at' => Carbon::now('UTC'),
        ]);
    }
}
