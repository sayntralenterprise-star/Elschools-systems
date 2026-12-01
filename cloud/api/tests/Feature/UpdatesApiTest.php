<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Licensing\Crypto\CanonicalJson;
use App\Updates\Crypto\ReleaseManifestVerifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use ParagonIE_Sodium_Compat;
use Tests\TestCase;

class UpdatesApiTest extends TestCase
{
    use RefreshDatabase;

    private const DEV_RELEASE_SECRET_KEY_B64 = 'Wu/wkKUcmhC5Wey89yaG5Uz31xPFoy+WZmXsynoCZ0U2W6s2IkECrddxxF2ISJidesA2kDKRWo4Yqd0DNksPNw==';

    /**
     * Simulates the isolated offline/CI Ed25519 release signer (ADM-003).
     *
     * @param  array<string, mixed>  $fields
     * @return array<string, mixed>
     */
    private function signManifestOffline(array $fields): array
    {
        $sk = base64_decode(self::DEV_RELEASE_SECRET_KEY_B64, true);
        $this->assertNotFalse($sk);

        $canonical = CanonicalJson::encode(ReleaseManifestVerifier::canonicalPayload($fields));
        $sig = ParagonIE_Sodium_Compat::crypto_sign_detached($canonical, $sk);

        return array_merge($fields, [
            'signature' => base64_encode($sig),
        ]);
    }

    public function test_publish_requires_token_and_verifies_ed25519_signature(): void
    {
        $unsigned = [
            'version' => '1.1.0',
            'channel' => 'stable',
            'platform' => 'windows-x86_64',
            'min_os' => 'Windows 10 1809',
            'min_schema_version' => 2,
            'artifact_r2_key' => 'win-x64/emp-1.1.0-x64.msi',
            'download_url' => 'https://releases.emp.example/win-x64/emp-1.1.0-x64.msi',
            'sha256' => str_repeat('a', 64),
            'size_bytes' => 45_000_000,
            'release_notes_md' => '## Stability release',
            'published_at' => '2026-11-28T16:00:00Z',
            'key_id' => 'emp-upd-ed25519-dev-01',
        ];
        $signed = $this->signManifestOffline($unsigned);

        // Missing token -> 401
        $unauth = $this->postJson('/api/v1/updates/releases', $signed);
        $unauth->assertStatus(401);

        // Tampered sha256 with original signature -> 422
        $tampered = $signed;
        $tampered['sha256'] = str_repeat('b', 64);
        $tamperedRes = $this->postJson('/api/v1/updates/releases', $tampered, [
            'X-Release-Publish-Token' => 'emp-dev-release-publisher-token',
        ]);
        $tamperedRes->assertStatus(422);

        // Valid signed manifest -> 201
        $okRes = $this->postJson('/api/v1/updates/releases', $signed, [
            'X-Release-Publish-Token' => 'emp-dev-release-publisher-token',
        ]);
        $okRes->assertCreated();
        $okRes->assertJsonPath('version', '1.1.0');
        $okRes->assertJsonPath('signature', $signed['signature']);
    }

    public function test_manifest_selects_highest_semver_by_channel_and_supports_yank_fallback(): void
    {
        $headers = ['X-Release-Publish-Token' => 'emp-dev-release-publisher-token'];

        $v100 = $this->signManifestOffline([
            'version' => '1.0.0',
            'channel' => 'stable',
            'platform' => 'windows-x86_64',
            'min_os' => 'Windows 10 1809',
            'min_schema_version' => 1,
            'artifact_r2_key' => 'win-x64/emp-1.0.0-x64.msi',
            'download_url' => 'https://releases.emp.example/win-x64/emp-1.0.0-x64.msi',
            'sha256' => str_repeat('1', 64),
            'size_bytes' => 42_000_000,
            'release_notes_md' => 'Initial stable release',
            'published_at' => '2026-11-20T09:00:00Z',
            'key_id' => 'emp-upd-ed25519-dev-01',
        ]);
        $v120 = $this->signManifestOffline([
            'version' => '1.2.0',
            'channel' => 'stable',
            'platform' => 'windows-x86_64',
            'min_os' => 'Windows 10 1809',
            'min_schema_version' => 3,
            'artifact_r2_key' => 'win-x64/emp-1.2.0-x64.msi',
            'download_url' => 'https://releases.emp.example/win-x64/emp-1.2.0-x64.msi',
            'sha256' => str_repeat('2', 64),
            'size_bytes' => 43_000_000,
            'release_notes_md' => 'Feature pack 1.2.0',
            'published_at' => '2026-11-28T09:00:00Z',
            'key_id' => 'emp-upd-ed25519-dev-01',
        ]);
        $v200Beta = $this->signManifestOffline([
            'version' => '2.0.0-beta.1',
            'channel' => 'beta',
            'platform' => 'windows-x86_64',
            'min_os' => 'Windows 10 1809',
            'min_schema_version' => 3,
            'artifact_r2_key' => 'win-x64/emp-2.0.0-beta.1-x64.msi',
            'download_url' => 'https://releases.emp.example/win-x64/emp-2.0.0-beta.1-x64.msi',
            'sha256' => str_repeat('3', 64),
            'size_bytes' => 44_000_000,
            'release_notes_md' => 'Beta preview',
            'published_at' => '2026-11-28T10:00:00Z',
            'key_id' => 'emp-upd-ed25519-dev-01',
        ]);

        $this->postJson('/api/v1/updates/releases', $v100, $headers)->assertCreated();
        $this->postJson('/api/v1/updates/releases', $v120, $headers)->assertCreated();
        $this->postJson('/api/v1/updates/releases', $v200Beta, $headers)->assertCreated();

        // Stable channel selects 1.2.0 and ignores 2.0.0-beta.1
        $manifest = $this->getJson('/api/v1/updates/manifest?channel=stable&platform=windows-x86_64&current_version=0.1.0');
        $manifest->assertOk();
        $manifest->assertJsonPath('version', '1.2.0');
        $manifest->assertJsonPath('update_available', true);

        // Same version -> update_available = false
        $upToDate = $this->getJson('/api/v1/updates/manifest?channel=stable&platform=windows-x86_64&current_version=1.2.0');
        $upToDate->assertOk();
        $upToDate->assertJsonPath('update_available', false);

        // Beta channel selects 2.0.0-beta.1
        $beta = $this->getJson('/api/v1/updates/manifest?channel=beta&platform=windows-x86_64');
        $beta->assertOk();
        $beta->assertJsonPath('version', '2.0.0-beta.1');

        // Releases list for Licensing Portal
        $list = $this->getJson('/api/v1/updates/releases?channel=stable');
        $list->assertOk();
        $this->assertCount(2, $list->json('items'));
        $this->assertSame('1.2.0', $list->json('items.0.version'));

        // Release by version
        $show = $this->getJson('/api/v1/updates/releases/1.0.0?platform=windows-x86_64');
        $show->assertOk();
        $show->assertJsonPath('sha256', str_repeat('1', 64));

        // Yank 1.2.0 -> manifest falls back to 1.0.0
        $yank = $this->postJson('/api/v1/updates/releases/1.2.0/yank', [
            'platform' => 'windows-x86_64',
            'reason' => 'Regression in print layout',
        ], $headers);
        $yank->assertOk();
        $yank->assertJsonPath('is_yanked', true);

        $fallback = $this->getJson('/api/v1/updates/manifest?channel=stable&platform=windows-x86_64');
        $fallback->assertOk();
        $fallback->assertJsonPath('version', '1.0.0');
    }
}
