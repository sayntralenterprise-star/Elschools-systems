<?php

declare(strict_types=1);

namespace App\Updates\Crypto;

use App\Licensing\Crypto\CanonicalJson;
use ParagonIE_Sodium_Compat;

final class ReleaseManifestVerifier
{
    /**
     * Builds the unsigned canonical manifest structure matching Rust `UnsignedReleaseManifest`.
     *
     * @param  array<string, mixed>  $manifest
     * @return array<string, mixed>
     */
    public static function canonicalPayload(array $manifest): array
    {
        return [
            'channel' => (string) ($manifest['channel'] ?? ''),
            'download_url' => (string) ($manifest['download_url'] ?? ''),
            'key_id' => (string) ($manifest['key_id'] ?? ''),
            'min_os' => (string) ($manifest['min_os'] ?? ''),
            'min_schema_version' => (int) ($manifest['min_schema_version'] ?? 1),
            'platform' => (string) ($manifest['platform'] ?? ''),
            'published_at' => (string) ($manifest['published_at'] ?? ''),
            'release_notes_md' => (string) ($manifest['release_notes_md'] ?? ''),
            'sha256' => strtolower((string) ($manifest['sha256'] ?? '')),
            'size_bytes' => (int) ($manifest['size_bytes'] ?? 0),
            'version' => (string) ($manifest['version'] ?? ''),
        ];
    }

    /**
     * Verifies a detached Ed25519 signature against public keys configured in `emp.updates.public_keys`.
     * Note: private keys are never configured on the API server (ADM-003).
     *
     * @param  array<string, mixed>  $manifest
     */
    public function verify(array $manifest): bool
    {
        $keyId = (string) ($manifest['key_id'] ?? '');
        /** @var array<string, string> $keys */
        $keys = (array) config('emp.updates.public_keys', []);
        if (! isset($keys[$keyId])) {
            return false;
        }

        $pk = base64_decode((string) $keys[$keyId], true);
        if ($pk === false || strlen($pk) !== 32) {
            return false;
        }

        $sigB64 = (string) ($manifest['signature'] ?? '');
        $sig = base64_decode($sigB64, true);
        if ($sig === false || strlen($sig) !== 64) {
            return false;
        }

        $canonical = CanonicalJson::encode(self::canonicalPayload($manifest));

        return ParagonIE_Sodium_Compat::crypto_sign_verify_detached($sig, $canonical, $pk);
    }
}
