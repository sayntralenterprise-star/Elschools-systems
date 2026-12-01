<?php

declare(strict_types=1);

namespace App\Storage\Services;

use App\Backups\Models\CloudBackup;
use App\Storage\Models\CloudDocument;
use App\Subscriptions\Services\CloudSubscriptionService;
use DomainException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

final class CloudStorageService
{
    public function __construct(
        private readonly CloudSubscriptionService $subscriptions,
        private readonly CloudflareR2Presigner $presigner,
    ) {}

    /**
     * Computes separate backup vs. document bytes used and CLD-006 alert threshold (80% / 95% / over).
     *
     * @return array{
     *   backup_bytes_used: int,
     *   document_bytes_used: int,
     *   quota_bytes: int,
     *   percent_used: float,
     *   alert_level: string,
     *   subscription_status: string,
     *   package_code: string,
     *   grace_ends_at: string|null
     * }
     */
    public function getUsage(string $institutionId): array
    {
        $ent = $this->subscriptions->resolveForInstitution($institutionId);
        $backupBytes = (int) CloudBackup::query()
            ->where('institution_id', $institutionId)
            ->where('status', 'completed')
            ->sum('ciphertext_size_bytes');
        $docBytes = (int) CloudDocument::query()
            ->where('institution_id', $institutionId)
            ->where('status', 'completed')
            ->sum('size_bytes');

        $quota = max(0, $ent['storage_limit_bytes']);
        $totalUsed = $backupBytes + $docBytes;
        $percent = $quota > 0 ? round(($totalUsed / $quota) * 100.0, 2) : 0.0;

        $alert = 'none';
        if ($quota > 0) {
            if ($totalUsed >= $quota) {
                $alert = 'over_quota';
            } elseif ($percent >= 95.0) {
                $alert = 'warn_95';
            } elseif ($percent >= 80.0) {
                $alert = 'warn_80';
            }
        }

        return [
            'backup_bytes_used' => $backupBytes,
            'document_bytes_used' => $docBytes,
            'quota_bytes' => $quota,
            'percent_used' => $percent,
            'alert_level' => $alert,
            'subscription_status' => $ent['status'],
            'package_code' => $ent['package_code'],
            'grace_ends_at' => $ent['grace_ends_at'],
        ];
    }

    /**
     * @return array{document_id: string, upload_url: string, expires_at: string, r2_object_key: string}
     */
    public function initiateDocumentUpload(
        string $institutionId,
        string $category,
        string $fileName,
        int $sizeBytes,
        string $sha256,
    ): array {
        $usage = $this->getUsage($institutionId);
        if ($usage['subscription_status'] !== 'active') {
            throw new DomainException('Active Cloud subscription is required for document uploads.', 402);
        }
        $totalAfter = $usage['backup_bytes_used'] + $usage['document_bytes_used'] + $sizeBytes;
        if ($totalAfter > $usage['quota_bytes']) {
            throw new DomainException('Cloud storage quota exceeded for this institution.', 402);
        }

        $safeName = preg_replace('/[^A-Za-z0-9._-]/', '_', basename($fileName)) ?: 'document.bin';
        $docId = (string) Str::uuid();
        $objectKey = "institutions/{$institutionId}/documents/{$docId}/{$safeName}";

        CloudDocument::query()->create([
            'id' => $docId,
            'institution_id' => $institutionId,
            'category' => $category,
            'file_name' => $safeName,
            'r2_object_key' => $objectKey,
            'size_bytes' => $sizeBytes,
            'sha256' => strtolower($sha256),
            'status' => 'initiated',
        ]);

        $ttl = (int) config('emp.r2.presign_ttl_seconds', 900);

        return [
            'document_id' => $docId,
            'upload_url' => $this->presigner->presignObject('PUT', $objectKey, $ttl),
            'expires_at' => Carbon::now('UTC')->addSeconds($ttl)->format('Y-m-d\TH:i:s\Z'),
            'r2_object_key' => $objectKey,
        ];
    }

    public function completeDocumentUpload(string $institutionId, string $docId, string $sha256): CloudDocument
    {
        /** @var CloudDocument|null $doc */
        $doc = CloudDocument::query()
            ->where('id', $docId)
            ->where('institution_id', $institutionId)
            ->first();
        if ($doc === null) {
            throw new DomainException('Cloud document upload record not found.', 404);
        }
        if (! hash_equals($doc->sha256, strtolower($sha256))) {
            throw new DomainException('Document SHA-256 mismatch on completion.', 422);
        }

        $doc->status = 'completed';
        $doc->completed_at = Carbon::now('UTC');
        $doc->save();

        return $doc->refresh();
    }
}
