<?php

declare(strict_types=1);

namespace App\Synchronization\Http\Controllers;

use App\Synchronization\Services\SyncService;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use Illuminate\Support\Str;

final class SyncController extends Controller
{
    public function __construct(
        private readonly SyncService $sync,
    ) {}

    public function push(Request $request): JsonResponse
    {
        $minVer = $this->sync->checkMinAppVersion(
            $request->header('X-App-Platform'),
            $request->header('X-App-Version'),
        );
        if ($minVer !== null) {
            return $this->upgradeRequiredResponse($minVer);
        }

        $claims = $this->claims($request);
        /** @var array{installation_id: string, mutations: array<int, array<string, mixed>>} $validated */
        $validated = $request->validate([
            'installation_id' => ['required', 'uuid'],
            'mutations' => ['required', 'array'],
            'mutations.*.change_id' => ['required', 'uuid'],
            'mutations.*.entity_table' => ['required', 'string', 'max:64'],
            'mutations.*.entity_id' => ['required', 'uuid'],
            'mutations.*.operation' => ['required', 'string', 'in:INSERT,UPDATE,DELETE'],
            'mutations.*.expected_version' => ['required', 'integer', 'min:0'],
            'mutations.*.payload_json' => ['required', 'array'],
            'mutations.*.payload_sha256' => ['required', 'string', 'regex:/^[A-Fa-f0-9]{64}$/'],
            'mutations.*.occurred_at' => ['required', 'date'],
        ]);

        try {
            $res = $this->sync->push(
                (string) $claims['inst'],
                $validated['installation_id'],
                (string) ($claims['role'] ?? 'desktop_primary'),
                $validated['mutations'],
                $request->header('Idempotency-Key'),
            );

            return response()->json($res);
        } catch (DomainException $e) {
            return $this->errorResponse('SYNC_PUSH_DENIED', $e->getMessage(), $this->statusFrom($e, 402));
        }
    }

    public function pull(Request $request): JsonResponse
    {
        $minVer = $this->sync->checkMinAppVersion(
            $request->header('X-App-Platform'),
            $request->header('X-App-Version'),
        );
        if ($minVer !== null) {
            return $this->upgradeRequiredResponse($minVer);
        }

        $claims = $this->claims($request);
        /** @var array{cursor: int, limit?: int} $validated */
        $validated = $request->validate([
            'cursor' => ['required', 'integer', 'min:0'],
            'limit' => ['sometimes', 'integer', 'min:1', 'max:1000'],
        ]);

        try {
            $res = $this->sync->pull(
                (string) $claims['inst'],
                (string) ($claims['role'] ?? 'desktop_primary'),
                (int) $validated['cursor'],
                (int) ($validated['limit'] ?? 500),
                isset($claims['dev']) ? (string) $claims['dev'] : null,
                isset($claims['uid']) ? (string) $claims['uid'] : null,
            );

            return response()->json($res);
        } catch (DomainException $e) {
            return $this->errorResponse('SYNC_PULL_DENIED', $e->getMessage(), $this->statusFrom($e, 402));
        }
    }

    public function listConflicts(Request $request): JsonResponse
    {
        $claims = $this->claims($request);

        return response()->json([
            'items' => $this->sync->listConflicts((string) $claims['inst']),
        ]);
    }

    public function resolveConflict(Request $request, string $id): JsonResponse
    {
        $claims = $this->claims($request);
        /** @var array{strategy: string} $validated */
        $validated = $request->validate([
            'strategy' => ['required', 'string', 'in:keep_server,accept_client'],
        ]);

        try {
            return response()->json(
                $this->sync->resolveConflict(
                    (string) $claims['inst'],
                    $id,
                    $validated['strategy'],
                    (string) ($claims['role'] ?? 'desktop_primary'),
                    (string) $claims['sub'],
                ),
            );
        } catch (DomainException $e) {
            return $this->errorResponse('CONFLICT_RESOLVE_FAILED', $e->getMessage(), $this->statusFrom($e, 400));
        }
    }

    public function remoteSummary(Request $request): JsonResponse
    {
        $claims = $this->claims($request);
        try {
            return response()->json(
                $this->sync->remoteSummary(
                    (string) $claims['inst'],
                    (string) ($claims['role'] ?? 'desktop_primary'),
                ),
            );
        } catch (DomainException $e) {
            return $this->errorResponse('REMOTE_ACCESS_DENIED', $e->getMessage(), $this->statusFrom($e, 402));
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

    private function upgradeRequiredResponse(string $minVer): JsonResponse
    {
        return response()->json([
            'code' => 'UPGRADE_REQUIRED',
            'message' => "Client version is below minimum supported version {$minVer}.",
            'request_id' => (string) Str::uuid(),
        ], 426)->header('X-Min-App-Version', $minVer);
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
