<?php

declare(strict_types=1);

namespace App\Updates\Services;

use App\Licensing\Models\LicensingAuditLog;
use App\Updates\Crypto\ReleaseManifestVerifier;
use App\Updates\Models\SoftwareRelease;
use DomainException;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

final class ReleaseService
{
    public function __construct(
        private readonly ReleaseManifestVerifier $verifier,
    ) {}

    /**
     * Publishes a pre-signed software release manifest.
     *
     * @param  array<string, mixed>  $payload
     */
    public function publishRelease(array $payload, string $actorIdentifier = 'ci-release-pipeline'): SoftwareRelease
    {
        $version = trim((string) ($payload['version'] ?? ''));
        if (! preg_match('/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/', $version)) {
            throw new DomainException('Version must be valid SemVer (e.g. 1.2.0).');
        }

        $channel = (string) ($payload['channel'] ?? 'stable');
        $platform = (string) ($payload['platform'] ?? 'windows-x86_64');
        $artifactKey = ltrim(trim((string) ($payload['artifact_r2_key'] ?? '')), '/');
        $baseUrl = rtrim((string) config('emp.updates.r2_public_base_url', 'https://releases.emp.example'), '/');
        $downloadUrl = trim((string) ($payload['download_url'] ?? ''));
        if ($downloadUrl === '') {
            $downloadUrl = $baseUrl.'/'.$artifactKey;
        }

        $publishedAtIso = Carbon::parse((string) $payload['published_at'])
            ->utc()
            ->format('Y-m-d\TH:i:s\Z');

        $canonicalInput = [
            'version' => $version,
            'channel' => $channel,
            'platform' => $platform,
            'min_os' => (string) ($payload['min_os'] ?? 'Windows 10 1809'),
            'min_schema_version' => (int) ($payload['min_schema_version'] ?? 1),
            'download_url' => $downloadUrl,
            'sha256' => strtolower((string) ($payload['sha256'] ?? '')),
            'size_bytes' => (int) ($payload['size_bytes'] ?? 0),
            'release_notes_md' => (string) ($payload['release_notes_md'] ?? ''),
            'published_at' => $publishedAtIso,
            'key_id' => (string) ($payload['key_id'] ?? ''),
            'signature' => (string) ($payload['signature'] ?? ''),
        ];

        if (! $this->verifier->verify($canonicalInput)) {
            throw new DomainException('Release manifest Ed25519 signature verification failed.');
        }

        /** @var SoftwareRelease|null $existing */
        $existing = SoftwareRelease::query()
            ->where('version', $version)
            ->where('release_channel', $channel)
            ->where('platform', $platform)
            ->first();

        $attributes = [
            'key_id' => $canonicalInput['key_id'],
            'artifact_r2_key' => $artifactKey,
            'download_url' => $downloadUrl,
            'sha256' => $canonicalInput['sha256'],
            'size_bytes' => $canonicalInput['size_bytes'],
            'manifest_signature_b64' => $canonicalInput['signature'],
            'release_notes_md' => $canonicalInput['release_notes_md'],
            'min_supported_os' => $canonicalInput['min_os'],
            'min_schema_version' => $canonicalInput['min_schema_version'],
            'published_at' => Carbon::parse($publishedAtIso)->utc(),
            'is_yanked' => false,
        ];

        if ($existing !== null) {
            $existing->fill($attributes);
            $existing->save();
            $release = $existing;
        } else {
            /** @var SoftwareRelease $release */
            $release = SoftwareRelease::query()->create(array_merge($attributes, [
                'id' => (string) Str::uuid(),
                'version' => $version,
                'release_channel' => $channel,
                'platform' => $platform,
            ]));
        }

        LicensingAuditLog::query()->create([
            'institution_id' => null,
            'licence_id' => null,
            'event_type' => 'release.published',
            'actor_type' => 'ci_pipeline',
            'actor_identifier' => $actorIdentifier,
            'metadata' => [
                'release_id' => $release->id,
                'version' => $release->version,
                'channel' => $release->release_channel,
                'platform' => $release->platform,
                'sha256' => $release->sha256,
                'key_id' => $release->key_id,
            ],
            'occurred_at' => now(),
        ]);

        return $release;
    }

    public function getLatestManifest(string $channel, string $platform): ?SoftwareRelease
    {
        /** @var EloquentCollection<int, SoftwareRelease> $candidates */
        $candidates = SoftwareRelease::query()
            ->where('release_channel', $channel)
            ->where('platform', $platform)
            ->where('is_yanked', false)
            ->get();

        if ($candidates->isEmpty()) {
            return null;
        }

        return $candidates
            ->sort(static fn (SoftwareRelease $a, SoftwareRelease $b): int => version_compare($b->version, $a->version))
            ->first();
    }

    public function getReleaseByVersion(string $version, string $platform): ?SoftwareRelease
    {
        return SoftwareRelease::query()
            ->where('version', $version)
            ->where('platform', $platform)
            ->where('is_yanked', false)
            ->orderBy('release_channel')
            ->first();
    }

    /**
     * @return array<int, SoftwareRelease>
     */
    public function listReleases(?string $channel = null, ?string $platform = null): array
    {
        $query = SoftwareRelease::query()->where('is_yanked', false);

        if ($channel !== null && $channel !== '') {
            $query->where('release_channel', $channel);
        }
        if ($platform !== null && $platform !== '') {
            $query->where('platform', $platform);
        }

        /** @var EloquentCollection<int, SoftwareRelease> $items */
        $items = $query->get();

        return $items
            ->sort(static fn (SoftwareRelease $a, SoftwareRelease $b): int => version_compare($b->version, $a->version))
            ->values()
            ->all();
    }

    public function yankRelease(string $version, string $platform, string $reason, string $actor = 'vendor-operator'): SoftwareRelease
    {
        /** @var SoftwareRelease|null $release */
        $release = SoftwareRelease::query()
            ->where('version', $version)
            ->where('platform', $platform)
            ->first();

        if ($release === null) {
            throw new DomainException("Release {$version} ({$platform}) not found.");
        }

        $release->is_yanked = true;
        $release->save();

        LicensingAuditLog::query()->create([
            'institution_id' => null,
            'licence_id' => null,
            'event_type' => 'release.yanked',
            'actor_type' => 'vendor',
            'actor_identifier' => $actor,
            'metadata' => [
                'release_id' => $release->id,
                'version' => $release->version,
                'platform' => $release->platform,
                'reason' => $reason,
            ],
            'occurred_at' => now(),
        ]);

        return $release;
    }

    /**
     * @return array<string, mixed>
     */
    public function toManifestArray(SoftwareRelease $release, ?string $currentVersion = null): array
    {
        $payload = [
            'version' => $release->version,
            'channel' => $release->release_channel,
            'platform' => $release->platform,
            'min_os' => $release->min_supported_os,
            'min_schema_version' => (int) $release->min_schema_version,
            'download_url' => $release->download_url,
            'sha256' => $release->sha256,
            'size_bytes' => (int) $release->size_bytes,
            'release_notes_md' => (string) ($release->release_notes_md ?? ''),
            'published_at' => $release->published_at->utc()->format('Y-m-d\TH:i:s\Z'),
            'key_id' => $release->key_id,
            'signature' => (string) ($release->manifest_signature_b64 ?? ''),
        ];

        if ($currentVersion !== null && $currentVersion !== '') {
            $payload['update_available'] = version_compare($release->version, $currentVersion, '>');
        }

        return $payload;
    }
}
