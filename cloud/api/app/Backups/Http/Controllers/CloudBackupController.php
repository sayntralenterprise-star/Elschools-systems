<?php

declare(strict_types=1);

namespace App\Backups\Http\Controllers;

use App\Backups\Services\CloudBackupService;
use App\Licensing\Crypto\InstallationJwt;
use App\Licensing\Models\Licence;
use App\Licensing\Services\LicensingService;
use App\Storage\Models\CloudDocument;
use App\Storage\Services\CloudStorageService;
use App\Subscriptions\Services\CloudSubscriptionService;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

final class CloudBackupController extends Controller
{
    public function __construct(
        private readonly CloudSubscriptionService $subscriptions,
        private readonly CloudStorageService $storage,
        private readonly CloudBackupService $backups,
        private readonly LicensingService $licensing,
    ) {}

    public function provisionAccount(Request $request): JsonResponse
    {
        $expected = (string) config('emp.auth.admin_token', '');
        $provided = (string) $request->header('X-Cloud-Admin-Token', '');
        if ($expected === '' || ! hash_equals($expected, $provided)) {
            return $this->errorResponse('UNAUTHORIZED', 'Valid X-Cloud-Admin-Token header is required.', 401);
        }

        /** @var array{
         *   institution_id: string,
         *   package_code: string,
         *   duration_days?: int,
         *   expires_at?: string|null,
         *   grace_ends_at?: string|null
         * } $validated */
        $validated = $request->validate([
            'institution_id' => ['required', 'uuid'],
            'package_code' => ['required', 'string', 'in:starter,standard,professional,enterprise'],
            'duration_days' => ['sometimes', 'integer', 'min:1', 'max:3650'],
            'expires_at' => ['nullable', 'date'],
            'grace_ends_at' => ['nullable', 'date'],
        ]);

        try {
            $sub = $this->subscriptions->provisionSubscription(
                $validated['institution_id'],
                $validated['package_code'],
                (int) ($validated['duration_days'] ?? 30),
                null,
                isset($validated['expires_at']) ? Carbon::parse($validated['expires_at']) : null,
                isset($validated['grace_ends_at']) ? Carbon::parse($validated['grace_ends_at']) : null,
            );

            return response()->json([
                'subscription_id' => $sub->id,
                'institution_id' => $sub->institution_id,
                'package_code' => $sub->package_code,
                'status' => $sub->status,
                'storage_limit_bytes' => $sub->storage_limit_bytes,
                'sync_enabled' => $sub->sync_enabled,
                'mobile_access_included' => $sub->mobile_access_included,
                'remote_access_enabled' => $sub->remote_access_enabled,
                'expires_at' => $sub->expires_at->utc()->format('Y-m-d\TH:i:s\Z'),
                'grace_ends_at' => $sub->grace_ends_at->utc()->format('Y-m-d\TH:i:s\Z'),
            ], 201);
        } catch (DomainException $e) {
            return $this->errorResponse('PROVISION_FAILED', $e->getMessage(), 400);
        }
    }

    public function issueScopedToken(Request $request): JsonResponse
    {
        $expected = (string) config('emp.auth.admin_token', '');
        $provided = (string) $request->header('X-Cloud-Admin-Token', '');
        if ($expected === '' || ! hash_equals($expected, $provided)) {
            return $this->errorResponse('UNAUTHORIZED', 'Valid X-Cloud-Admin-Token header is required.', 401);
        }

        /** @var array{institution_id: string, installation_id: string, role: string, licence_id?: string} $validated */
        $validated = $request->validate([
            'institution_id' => ['required', 'uuid'],
            'installation_id' => ['required', 'uuid'],
            'role' => ['required', 'string', 'in:desktop_primary,owner_director,admin_registrar,bursar,teacher_lecturer,caregiver'],
            'licence_id' => ['sometimes', 'string'],
        ]);

        $token = InstallationJwt::issue([
            'sub' => $validated['installation_id'],
            'inst' => $validated['institution_id'],
            'lic' => $validated['licence_id'] ?? 'MOBILE-COMPANION',
            'role' => $validated['role'],
        ]);

        return response()->json(['token' => $token], 200);
    }

    public function entitlements(Request $request): JsonResponse
    {
        $claims = $this->claims($request);
        /** @var Licence|null $licence */
        $licence = Licence::query()
            ->where('institution_id', (string) $claims['inst'])
            ->where('licence_id_code', (string) ($claims['lic'] ?? ''))
            ->first()
            ?? Licence::query()->where('institution_id', (string) $claims['inst'])->first();

        if ($licence === null) {
            return $this->errorResponse('NOT_FOUND', 'No licence found for authenticated institution.', 404);
        }

        return response()->json($this->licensing->getEntitlements($licence->licence_id_code));
    }

    public function initiateBackup(Request $request): JsonResponse
    {
        $claims = $this->claims($request);
        /** @var array{tier: string, ciphertext_size_bytes: int, ciphertext_sha256: string, encryption_algorithm: string} $validated */
        $validated = $request->validate([
            'tier' => ['required', 'string', 'in:daily,weekly,monthly,manual'],
            'ciphertext_size_bytes' => ['required', 'integer', 'min:1'],
            'ciphertext_sha256' => ['required', 'string', 'regex:/^[A-Fa-f0-9]{64}$/'],
            'encryption_algorithm' => ['required', 'string', 'in:xchacha20-poly1305,aes-256-gcm'],
        ]);

        try {
            $res = $this->backups->initiateBackup(
                (string) $claims['inst'],
                (string) $claims['sub'],
                $validated['tier'],
                (int) $validated['ciphertext_size_bytes'],
                $validated['ciphertext_sha256'],
                $validated['encryption_algorithm'],
            );

            return response()->json($res, 200);
        } catch (DomainException $e) {
            return $this->errorResponse('CLOUD_BACKUP_BLOCKED', $e->getMessage(), $this->statusFrom($e, 402));
        }
    }

    public function completeBackup(Request $request): JsonResponse
    {
        $claims = $this->claims($request);
        /** @var array{backup_id: string, ciphertext_sha256: string} $validated */
        $validated = $request->validate([
            'backup_id' => ['required', 'uuid'],
            'ciphertext_sha256' => ['required', 'string', 'regex:/^[A-Fa-f0-9]{64}$/'],
        ]);

        try {
            $res = $this->backups->completeBackup(
                (string) $claims['inst'],
                $validated['backup_id'],
                $validated['ciphertext_sha256'],
            );

            return response()->json($res, 200);
        } catch (DomainException $e) {
            return $this->errorResponse('BACKUP_COMPLETE_FAILED', $e->getMessage(), $this->statusFrom($e, 422));
        }
    }

    public function listBackups(Request $request): JsonResponse
    {
        $claims = $this->claims($request);
        try {
            return response()->json([
                'items' => $this->backups->listBackups((string) $claims['inst']),
            ]);
        } catch (DomainException $e) {
            return $this->errorResponse('CLOUD_BACKUP_UNAVAILABLE', $e->getMessage(), $this->statusFrom($e, 402));
        }
    }

    public function restoreUrl(Request $request): JsonResponse
    {
        $claims = $this->claims($request);
        /** @var array{backup_id: string} $validated */
        $validated = $request->validate([
            'backup_id' => ['required', 'uuid'],
        ]);

        try {
            return response()->json(
                $this->backups->issueRestoreUrl((string) $claims['inst'], $validated['backup_id']),
            );
        } catch (DomainException $e) {
            return $this->errorResponse('RESTORE_URL_DENIED', $e->getMessage(), $this->statusFrom($e, 402));
        }
    }

    public function storageUsage(Request $request): JsonResponse
    {
        $claims = $this->claims($request);

        return response()->json($this->storage->getUsage((string) $claims['inst']));
    }

    public function initiateDocument(Request $request): JsonResponse
    {
        $claims = $this->claims($request);
        /** @var array{category: string, file_name: string, size_bytes: int, sha256: string} $validated */
        $validated = $request->validate([
            'category' => ['required', 'string', 'in:student_photos,certificates,receipts,attachments'],
            'file_name' => ['required', 'string', 'max:255'],
            'size_bytes' => ['required', 'integer', 'min:1'],
            'sha256' => ['required', 'string', 'regex:/^[A-Fa-f0-9]{64}$/'],
        ]);

        try {
            return response()->json($this->storage->initiateDocumentUpload(
                (string) $claims['inst'],
                $validated['category'],
                $validated['file_name'],
                (int) $validated['size_bytes'],
                $validated['sha256'],
            ));
        } catch (DomainException $e) {
            return $this->errorResponse('DOCUMENT_UPLOAD_BLOCKED', $e->getMessage(), $this->statusFrom($e, 402));
        }
    }

    public function completeDocument(Request $request): JsonResponse
    {
        $claims = $this->claims($request);
        /** @var array{document_id: string, sha256: string} $validated */
        $validated = $request->validate([
            'document_id' => ['required', 'uuid'],
            'sha256' => ['required', 'string', 'regex:/^[A-Fa-f0-9]{64}$/'],
        ]);

        try {
            /** @var CloudDocument $doc */
            $doc = $this->storage->completeDocumentUpload(
                (string) $claims['inst'],
                $validated['document_id'],
                $validated['sha256'],
            );

            return response()->json([
                'document_id' => $doc->id,
                'category' => $doc->category,
                'file_name' => $doc->file_name,
                'size_bytes' => $doc->size_bytes,
                'sha256' => $doc->sha256,
                'status' => $doc->status,
            ]);
        } catch (DomainException $e) {
            return $this->errorResponse('DOCUMENT_COMPLETE_FAILED', $e->getMessage(), $this->statusFrom($e, 422));
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function claims(Request $request): array
    {
        /** @var array<string, mixed> $claims */
        $claims = (array) $request->attributes->get('emp_jwt', []);

        return $claims;
    }

    private function statusFrom(DomainException $e, int $fallback): int
    {
        $code = (int) $e->getCode();

        return in_array($code, [400, 401, 402, 403, 404, 409, 422, 426], true) ? $code : $fallback;
    }

    private function errorResponse(string $code, string $message, int $status): JsonResponse
    {
        return response()->json([
            'code' => $code,
            'message' => $message,
            'request_id' => (string) Str::uuid(),
        ], $status);
    }
}
