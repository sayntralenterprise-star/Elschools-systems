<?php

declare(strict_types=1);

namespace App\Updates\Http\Controllers;

use App\Updates\Services\ReleaseService;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use Illuminate\Support\Str;

final class UpdateController extends Controller
{
    public function __construct(
        private readonly ReleaseService $releaseService,
    ) {}

    public function manifest(Request $request): JsonResponse
    {
        /** @var array{channel?: string, platform: string, current_version?: string|null} $validated */
        $validated = $request->validate([
            'channel' => ['sometimes', 'string', 'in:stable,beta'],
            'platform' => ['required', 'string', 'in:windows-x86_64'],
            'current_version' => ['nullable', 'string', 'max:32'],
        ]);

        $channel = $validated['channel'] ?? 'stable';
        $release = $this->releaseService->getLatestManifest($channel, $validated['platform']);
        if ($release === null) {
            return $this->errorResponse(
                'RELEASE_NOT_FOUND',
                "No published release found for {$channel} ({$validated['platform']}).",
                404,
            );
        }

        $current = isset($validated['current_version']) ? trim((string) $validated['current_version']) : null;

        return response()->json($this->releaseService->toManifestArray($release, $current));
    }

    public function index(Request $request): JsonResponse
    {
        /** @var array{channel?: string|null, platform?: string|null} $validated */
        $validated = $request->validate([
            'channel' => ['nullable', 'string', 'in:stable,beta'],
            'platform' => ['nullable', 'string', 'in:windows-x86_64'],
        ]);

        $releases = $this->releaseService->listReleases(
            $validated['channel'] ?? null,
            $validated['platform'] ?? null,
        );

        $items = array_map(
            fn ($release): array => $this->releaseService->toManifestArray($release),
            $releases,
        );

        return response()->json(['items' => $items]);
    }

    public function show(Request $request, string $version): JsonResponse
    {
        /** @var array{platform: string} $validated */
        $validated = $request->validate([
            'platform' => ['required', 'string', 'in:windows-x86_64'],
        ]);

        $release = $this->releaseService->getReleaseByVersion($version, $validated['platform']);
        if ($release === null) {
            return $this->errorResponse(
                'RELEASE_NOT_FOUND',
                "Release {$version} ({$validated['platform']}) not found.",
                404,
            );
        }

        return response()->json($this->releaseService->toManifestArray($release));
    }

    public function publish(Request $request): JsonResponse
    {
        if (! $this->isAuthorizedPublisher($request)) {
            return $this->errorResponse(
                'UNAUTHORIZED_PUBLISHER',
                'Valid X-Release-Publish-Token header is required to publish signed releases.',
                401,
            );
        }

        /** @var array<string, mixed> $validated */
        $validated = $request->validate([
            'version' => ['required', 'string', 'max:32'],
            'channel' => ['required', 'string', 'in:stable,beta'],
            'platform' => ['required', 'string', 'in:windows-x86_64'],
            'min_os' => ['required', 'string', 'max:64'],
            'min_schema_version' => ['required', 'integer', 'min:1'],
            'artifact_r2_key' => ['required', 'string', 'max:255'],
            'download_url' => ['sometimes', 'url', 'max:512'],
            'sha256' => ['required', 'string', 'regex:/^[A-Fa-f0-9]{64}$/'],
            'size_bytes' => ['required', 'integer', 'min:1'],
            'release_notes_md' => ['nullable', 'string'],
            'published_at' => ['required', 'date'],
            'key_id' => ['required', 'string', 'max:64'],
            'signature' => ['required', 'string'],
        ]);

        try {
            $release = $this->releaseService->publishRelease($validated);

            return response()->json($this->releaseService->toManifestArray($release), 201);
        } catch (DomainException $e) {
            return $this->errorResponse('INVALID_RELEASE_MANIFEST', $e->getMessage(), 422);
        }
    }

    public function yank(Request $request, string $version): JsonResponse
    {
        if (! $this->isAuthorizedPublisher($request)) {
            return $this->errorResponse(
                'UNAUTHORIZED_PUBLISHER',
                'Valid X-Release-Publish-Token header is required to yank releases.',
                401,
            );
        }

        /** @var array{platform: string, reason: string} $validated */
        $validated = $request->validate([
            'platform' => ['required', 'string', 'in:windows-x86_64'],
            'reason' => ['required', 'string', 'max:500'],
        ]);

        try {
            $release = $this->releaseService->yankRelease(
                $version,
                $validated['platform'],
                $validated['reason'],
            );

            return response()->json([
                'version' => $release->version,
                'platform' => $release->platform,
                'is_yanked' => (bool) $release->is_yanked,
            ]);
        } catch (DomainException $e) {
            return $this->errorResponse('RELEASE_NOT_FOUND', $e->getMessage(), 404);
        }
    }

    private function isAuthorizedPublisher(Request $request): bool
    {
        $expected = (string) config('emp.updates.publish_token', '');
        $provided = (string) $request->header('X-Release-Publish-Token', '');

        return $expected !== '' && hash_equals($expected, $provided);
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
