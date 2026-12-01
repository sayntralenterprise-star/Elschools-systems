<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Mobile\Models\MobileChildAccessAudit;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class MobileCompanionApiTest extends TestCase
{
    use RefreshDatabase;

    private const CLOUD_ADMIN_HEADERS = [
        'X-Cloud-Admin-Token' => 'emp-dev-cloud-admin-token',
    ];

    public function test_mobile_bundled_registration_role_guard_sync_moderation_audit_and_remote_wipe(): void
    {
        $issue = $this->postJson('/api/v1/institutions', [
            'name' => 'Mbale Parents School',
            'country_code' => 'UG',
            'edition' => 'primary',
            'student_capacity' => 1000,
            'max_installations' => 1,
        ])->assertCreated();

        $instId = (string) $issue->json('institution.id');
        $plainKey = (string) $issue->json('plain_licence_key');
        $desktopInstall = (string) Str::uuid();
        $act = $this->postJson('/api/v1/licensing/activate', [
            'licence_key' => $plainKey,
            'institution_name' => 'Mbale Parents School',
            'installation_id' => $desktopInstall,
            'device_fingerprint_hash' => 'sha256:mbale-main',
        ])->assertOk();
        $desktopJwt = (string) $act->json('installation_token');

        // 1) Cloud Starter does NOT include mobile companion -> 402
        $this->postJson('/api/v1/cloud/accounts/provision', [
            'institution_id' => $instId,
            'package_code' => 'starter',
        ], self::CLOUD_ADMIN_HEADERS)->assertCreated();

        $this->postJson('/api/v1/mobile/devices/register', [
            'institution_id' => $instId,
            'device_fingerprint' => 'android-fp-01',
            'platform' => 'mobile-android',
            'role' => 'teacher_lecturer',
            'user_identifier' => 'teacher.okello',
        ])->assertStatus(402);

        // 2) Upgrade to Cloud Professional -> bundled mobile unlocked with zero per-user fees
        $this->postJson('/api/v1/cloud/accounts/provision', [
            'institution_id' => $instId,
            'package_code' => 'professional',
        ], self::CLOUD_ADMIN_HEADERS)->assertCreated();

        // Phase 9 roles (guardian/student) strictly rejected in Phase 8
        $this->postJson('/api/v1/mobile/devices/register', [
            'institution_id' => $instId,
            'device_fingerprint' => 'android-parent-01',
            'platform' => 'mobile-android',
            'role' => 'guardian',
            'user_identifier' => 'parent.jane',
        ])->assertStatus(403);

        $teacherReg = $this->postJson('/api/v1/mobile/devices/register', [
            'institution_id' => $instId,
            'device_fingerprint' => 'android-teacher-01',
            'platform' => 'mobile-android',
            'role' => 'teacher_lecturer',
            'user_identifier' => 'teacher.okello',
            'device_label' => 'Tecno Spark Teacher',
        ])->assertCreated();

        $deviceId = (string) $teacherReg->json('device_id');
        $teacherJwt = (string) $teacherReg->json('device_token');
        $teacherHeaders = [
            'Authorization' => 'Bearer '.$teacherJwt,
            'X-App-Platform' => 'mobile-android',
            'X-App-Version' => '0.1.0',
        ];

        // 3) Register privacy-safe FCM push token
        $this->postJson('/api/v1/mobile/notifications/register-push', [
            'push_provider' => 'fcm',
            'push_token' => 'fcm-token-demo-999',
        ], $teacherHeaders)->assertOk()->assertJsonPath('alert_mode', 'generic_badge');

        // 4) Desktop pushes locked assessment result; Teacher pushes attendance + draft marks + disallowed finance write
        $lockedResId = (string) Str::uuid();
        $lockedPayload = ['score_x100' => 8800, 'lock_status' => 'locked'];
        $this->postJson('/api/v1/sync/push', [
            'installation_id' => $desktopInstall,
            'mutations' => [[
                'change_id' => (string) Str::uuid(),
                'entity_table' => 'assessment_results',
                'entity_id' => $lockedResId,
                'operation' => 'INSERT',
                'expected_version' => 0,
                'payload_json' => $lockedPayload,
                'payload_sha256' => hash('sha256', (string) json_encode($lockedPayload)),
                'occurred_at' => '2026-11-28T13:00:00Z',
            ]],
        ], ['Authorization' => 'Bearer '.$desktopJwt])->assertOk();

        $draftPayload = ['score_x100' => 7500, 'lock_status' => 'draft'];
        $attPayload = ['student_id' => (string) Str::uuid(), 'status' => 'present'];
        $teacherPush = $this->postJson('/api/v1/sync/push', [
            'installation_id' => $deviceId,
            'mutations' => [
                [
                    'change_id' => (string) Str::uuid(),
                    'entity_table' => 'student_attendance',
                    'entity_id' => (string) Str::uuid(),
                    'operation' => 'INSERT',
                    'expected_version' => 0,
                    'payload_json' => $attPayload,
                    'payload_sha256' => hash('sha256', (string) json_encode($attPayload)),
                    'occurred_at' => '2026-11-28T13:02:00Z',
                ],
                [
                    'change_id' => (string) Str::uuid(),
                    'entity_table' => 'assessment_results',
                    'entity_id' => (string) Str::uuid(),
                    'operation' => 'INSERT',
                    'expected_version' => 0,
                    'payload_json' => $draftPayload,
                    'payload_sha256' => hash('sha256', (string) json_encode($draftPayload)),
                    'occurred_at' => '2026-11-28T13:02:05Z',
                ],
                [
                    'change_id' => (string) Str::uuid(),
                    'entity_table' => 'payments',
                    'entity_id' => (string) Str::uuid(),
                    'operation' => 'INSERT',
                    'expected_version' => 0,
                    'payload_json' => ['amount_minor' => 50000],
                    'payload_sha256' => str_repeat('f', 64),
                    'occurred_at' => '2026-11-28T13:02:10Z',
                ],
            ],
        ], $teacherHeaders)->assertOk();
        $this->assertCount(2, $teacherPush->json('acked_change_ids'));
        $this->assertCount(1, $teacherPush->json('rejected'));

        // 5) Pull records child_data_access_audits entry
        $this->getJson('/api/v1/sync/pull?cursor=0&limit=100', $teacherHeaders)->assertOk();
        $this->assertSame(1, MobileChildAccessAudit::query()->where('mobile_device_id', $deviceId)->count());

        // 6) Remote revocation immediately blocks API with wipe_required=true, then /wipe-ack completes wipe
        $this->postJson("/api/v1/mobile/devices/{$deviceId}/revoke", [
            'reason' => 'Lost device reported by teacher',
        ], ['Authorization' => 'Bearer '.$desktopJwt])->assertOk()->assertJsonPath('wipe_required', true);

        $this->getJson('/api/v1/sync/pull?cursor=0', $teacherHeaders)
            ->assertStatus(401)
            ->assertJsonPath('code', 'DEVICE_REVOKED')
            ->assertJsonPath('wipe_required', true);

        $this->postJson("/api/v1/mobile/devices/{$deviceId}/wipe-ack", [], $teacherHeaders)
            ->assertOk()
            ->assertJsonPath('status', 'wiped');
    }
}
