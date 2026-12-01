<?php

declare(strict_types=1);

namespace App\Backups\Services;

use App\Backups\Models\CloudBackup;
use App\Licensing\Models\LicensingAuditLog;
use App\Storage\Services\CloudflareR2Presigner;
use App\Storage\Services\CloudStorageService;
use App\Subscriptions\Services\CloudSubscriptionService;
use DomainException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

final class CloudBackupService
{
    public function __construct(
        private readonly CloudSubscriptionService $subscriptions,
        private readonly CloudStorageService $storage,
        private readonly CloudflareR2Presigner $presigner,
    ) {}

    /**
     * @return array{backup_id: string, upload_url: string, expires_at: string, r2_object_key: string}
     */
    public function initiateBackup(
        string $institutionId,
        string $installationId,
        string $tier,
        int $ciphertextSizeBytes,
        string $ciphertextSha256,
        string $encryptionAlgorithm,
    ): array {
        $usage = $this->storage->getUsage($institutionId);
        if ($usage['subscription_status'] !== 'active') {
            throw new DomainException('Active Cloud subscription required to upload new encrypted backups.', 402);
        }
        if ($usage['backup_bytes_used'] + $usage['document_bytes_used'] + $ciphertextSizeBytes > $usage['quota_bytes']) {
            throw new DomainException('Cloud storage quota exceeded for new encrypted backup.', 402);
        }

        $backupId = (string) Str::uuid();
        $objectKey = "institutions/{$institutionId}/backups/{$tier}/{$backupId}.empenc";

        CloudBackup::query()->create([
            'id' => $backupId,
            'institution_id' => $institutionId,
            'installation_id' => $installationId,
            'tier' => $tier,
            'r2_object_key' => $objectKey,
            'ciphertext_size_bytes' => $ciphertextSizeBytes,
            'ciphertext_sha256' => strtolower($ciphertextSha256),
            'encryption_algorithm' => $encryptionAlgorithm,
            'status' => 'initiated',
        ]);

        $ttl = (int) config('emp.r2.presign_ttl_seconds', 900);

        return [
            'backup_id' => $backupId,
            'upload_url' => $this->presigner->presignObject('PUT', $objectKey, $ttl),
            'expires_at' => Carbon::now('UTC')->addSeconds($ttl)->format('Y-m-d\TH:i:s\Z'),
            'r2_object_key' => $objectKey,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function completeBackup(string $institutionId, string $backupId, string $ciphertextSha256): array
    {
        /** @var CloudBackup|null $backup */
        $backup = CloudBackup::query()
            ->where('id', $backupId)
            ->where('institution_id', $institutionId)
            ->first();

        if ($backup === null) {
            throw new DomainException('Cloud backup record not found.', 404);
        }
        if (! hash_equals($backup->ciphertext_sha256, strtolower($ciphertextSha256))) {
            throw new DomainException('Encrypted backup SHA-256 mismatch on commit.', 422);
        }

        $now = Carbon::now('UTC');
        $backup->status = 'completed';
        $backup->completed_at = $now;
        $backup->save();

        LicensingAuditLog::query()->create([
            'id' => (string) Str::uuid(),
            'institution_id' => $institutionId,
            'licence_id' => null,
            'event_type' => 'cloud.backup_completed',
            'actor_type' => 'installation',
            'actor_identifier' => $backup->installation_id,
            'metadata' => [
                'backup_id' => $backup->id,
                'tier' => $backup->tier,
                'ciphertext_size_bytes' => $backup->ciphertext_size_bytes,
                'ciphertext_sha256' => $backup->ciphertext_sha256,
            ],
            'occurred_at' => $now,
        ]);

        return $this->toSummaryArray($backup);
    }

    /**
     * Remains accessible during active AND 30-day recovery grace_period (PRD §11.2).
     *
     * @return array<int, array<string, mixed>>
     */
    public function listBackups(string $institutionId): array
    {
        $ent = $this->subscriptions->resolveForInstitution($institutionId);
        if (! in_array($ent['status'], ['active', 'grace_period'], true)) {
            throw new DomainException('No active or grace-period Cloud subscription found.', 402);
        }

        return CloudBackup::query()
            ->where('institution_id', $institutionId)
            ->where('status', 'completed')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (CloudBackup $b): array => $this->toSummaryArray($b))
            ->values()
            ->all();
    }

    /**
     * Issues a Cloudflare R2 presigned GET URL; stays open during 30-day grace recovery.
     *
     * @return array{download_url: string, expires_at: string, ciphertext_sha256: string}
     */
    public function issueRestoreUrl(string $institutionId, string $backupId): array
    {
        $ent = $this->subscriptions->resolveForInstitution($institutionId);
        if (! in_array($ent['status'], ['active', 'grace_period'], true)) {
            throw new DomainException('Cloud backup restore is only available during active or 30-day grace periods.', 402);
        }

        /** @var CloudBackup|null $backup */
        $backup = CloudBackup::query()
            ->where('id', $backupId)
            ->where('institution_id', $institutionId)
            ->where('status', 'completed')
            ->first();

        if ($backup === null) {
            throw new DomainException('Completed cloud backup not found.', 404);
        }

        $ttl = (int) config('emp.r2.presign_ttl_seconds', 900);

        return [
            'download_url' => $this->presigner->presignObject('GET', $backup->r2_object_key, $ttl),
            'expires_at' => Carbon::now('UTC')->addSeconds($ttl)->format('Y-m-d\TH:i:s\Z'),
            'ciphertext_sha256' => $backup->ciphertext_sha256,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function toSummaryArray(CloudBackup $b): array
    {
        return [
            'backup_id' => $b->id,
            'tier' => $b->tier,
            'ciphertext_size_bytes' => (int) $b->ciphertext_size_bytes,
            'ciphertext_sha256' => $b->ciphertext_sha256,
            'encryption_algorithm' => $b->encryption_algorithm,
            'created_at' => ($b->completed_at ?? $b->created_at ?? Carbon::now('UTC'))->utc()->format('Y-m-d\TH:i:s\Z'),
        ];
    }
}
