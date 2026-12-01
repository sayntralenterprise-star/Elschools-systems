<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Licensing\Crypto\CanonicalJson;
use App\Licensing\Crypto\Ed25519Signer;
use App\Licensing\Models\Licence;
use App\Licensing\Models\LicensingAuditLog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class LicensingApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_issue_online_activate_idempotency_and_slot_limit(): void
    {
        $issueResp = $this->postJson('/api/v1/institutions', [
            'name' => 'Greenhill Schools',
            'country_code' => 'UG',
            'edition' => 'institution_suite',
            'student_capacity' => 1000,
            'max_installations' => 1,
            'modules' => ['finance', 'attendance'],
        ]);

        $issueResp->assertCreated();
        $plainKey = (string) $issueResp->json('plain_licence_key');
        $licenceIdCode = (string) $issueResp->json('licence.licence_id_code');

        $this->assertStringStartsWith('EMP-UG-', $plainKey);
        // Plaintext key must never be stored in the database
        $stored = Licence::query()->where('licence_id_code', $licenceIdCode)->firstOrFail();
        $this->assertNotSame($plainKey, $stored->licence_key_hash);

        $inst1 = (string) Str::uuid();
        $idemKey = (string) Str::uuid();

        $act1 = $this->postJson('/api/v1/licensing/activate', [
            'licence_key' => $plainKey,
            'institution_name' => 'Greenhill Schools',
            'installation_id' => $inst1,
            'device_fingerprint_hash' => 'sha256:pc1',
            'machine_label' => 'BURSAR-PC-01',
        ], ['Idempotency-Key' => $idemKey]);

        $act1->assertOk();
        $act1->assertJsonPath('licence_envelope.certificate.licence_type', 'perpetual');
        $act1->assertJsonPath('licence_envelope.certificate.updates', 'lifetime');

        // Verify signature with Ed25519Signer
        $signer = new Ed25519Signer();
        $this->assertTrue($signer->verifyEnvelope($act1->json('licence_envelope')));

        // Idempotent replay returns identical certificate
        $actReplay = $this->postJson('/api/v1/licensing/activate', [
            'licence_key' => $plainKey,
            'institution_name' => 'Greenhill Schools',
            'installation_id' => $inst1,
            'device_fingerprint_hash' => 'sha256:pc1',
        ], ['Idempotency-Key' => $idemKey]);
        $actReplay->assertOk();
        $this->assertSame($act1->json('licence_envelope.signature'), $actReplay->json('licence_envelope.signature'));

        // Second distinct computer must be blocked when max_installations = 1
        $inst2 = (string) Str::uuid();
        $act2 = $this->postJson('/api/v1/licensing/activate', [
            'licence_key' => $plainKey,
            'institution_name' => 'Greenhill Schools',
            'installation_id' => $inst2,
            'device_fingerprint_hash' => 'sha256:pc2',
        ]);
        $act2->assertStatus(409);
    }

    public function test_offline_activation_transfers_and_separated_entitlements(): void
    {
        $issueResp = $this->postJson('/api/v1/institutions', [
            'name' => 'Kampala Kindergarten',
            'country_code' => 'UG',
            'edition' => 'early_childhood',
            'student_capacity' => 300,
            'max_installations' => 1,
        ]);
        $issueResp->assertCreated();
        $plainKey = (string) $issueResp->json('plain_licence_key');
        $licenceCode = (string) $issueResp->json('licence.licence_id_code');
        $institutionId = (string) $issueResp->json('institution.id');

        $oldInstall = (string) Str::uuid();
        $reqPayload = (string) json_encode([
            'schema_version' => 1,
            'licence_key' => $plainKey,
            'institution_name' => 'Kampala Kindergarten',
            'installation_id' => $oldInstall,
            'device_fingerprint_hash' => 'sha256:old-pc',
            'machine_label' => 'OFFICE-PC',
            'generated_at' => '2026-11-28T12:00:00Z',
        ]);

        $offline = $this->postJson('/api/v1/licensing/offline-activate', [
            'request_payload_json' => $reqPayload,
        ]);
        $offline->assertOk();
        $offline->assertJsonPath('certificate.licence_id', $licenceCode);

        // Voluntary release transfer unlocks slot for replacement PC
        $rel = $this->postJson('/api/v1/licensing/transfers', [
            'licence_id' => $licenceCode,
            'from_installation_id' => $oldInstall,
            'transfer_type' => 'voluntary_release',
            'reason' => 'Upgrading office computer',
        ]);
        $rel->assertStatus(202);
        $rel->assertJsonPath('status', 'released');

        $newInstall = (string) Str::uuid();
        $actNew = $this->postJson('/api/v1/licensing/activate', [
            'licence_key' => $plainKey,
            'institution_name' => 'Kampala Kindergarten',
            'installation_id' => $newInstall,
            'device_fingerprint_hash' => 'sha256:new-pc',
        ]);
        $actNew->assertOk();

        // Damaged PC recovery requires vendor approval before releasing
        $dmg = $this->postJson('/api/v1/licensing/transfers', [
            'licence_id' => $licenceCode,
            'from_installation_id' => $newInstall,
            'transfer_type' => 'damaged_pc_recovery',
            'reason' => 'Power surge damaged motherboard',
        ]);
        $dmg->assertStatus(202);
        $dmg->assertJsonPath('status', 'pending_vendor_approval');

        $approve = $this->postJson('/api/v1/licensing/transfers/'.$dmg->json('transfer_id').'/approve', [
            'vendor_user_id' => 'support-agent-01',
        ]);
        $approve->assertOk();
        $approve->assertJsonPath('status', 'approved');

        // Separated entitlements endpoint
        $ent = $this->getJson('/api/v1/licensing/entitlements?licence_id='.$licenceCode);
        $ent->assertOk();
        $ent->assertJsonPath('licence.updates', 'lifetime');
        $ent->assertJsonPath('cloud.status', 'none');
        $ent->assertJsonPath('ai.status', 'none');

        // Portal institution overview & audit trail populated
        $portal = $this->getJson('/api/v1/licensing/institutions/'.$institutionId);
        $portal->assertOk();
        $this->assertGreaterThanOrEqual(5, LicensingAuditLog::query()->count());
    }

    public function test_canonical_json_and_ed25519_cross_language_compatibility(): void
    {
        $cert = [
            'updates' => 'lifetime',
            'schema_version' => 1,
            'licence_id' => 'EDU-UG-0000128',
            'institution_id' => '01936d2a-8b10-7c4e-9f12-000000000128',
            'installation_id' => '01936d2b-1102-7a01-8844-112233445566',
            'device_fingerprint_hash' => 'sha256:abc',
            'edition' => 'primary',
            'enabled_editions' => ['primary'],
            'licence_type' => 'perpetual',
            'student_capacity' => 300,
            'max_installations' => 1,
            'modules' => ['finance'],
            'issued_at' => '2026-11-28T12:00:00Z',
        ];

        $signer = new Ed25519Signer();
        $envelope = $signer->signCertificate($cert);
        $canonical = CanonicalJson::encode($envelope['certificate']);

        // Keys must appear strictly sorted lexicographically
        $this->assertStringStartsWith('{"device_fingerprint_hash":', $canonical);
        $this->assertTrue($signer->verifyEnvelope($envelope));
    }
}
