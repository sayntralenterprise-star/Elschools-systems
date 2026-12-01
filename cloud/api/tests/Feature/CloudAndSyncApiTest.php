<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Storage\Services\CloudflareR2Presigner;
use DomainException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Tests\TestCase;

class CloudAndSyncApiTest extends TestCase
{
    use RefreshDatabase;

    private const ADMIN_HEADERS = ['X-Cloud-Admin-Token' => 'emp-dev-cloud-admin-token'];

    /**
     * @return array{institution_id: string, installation_id: string, licence_id_code: string, token: string}
     */
    private function bootstrapActiveInstitution(string $packageCode = 'professional', int $durationDays = 30): array
    {
        $issue = $this->postJson('/api/v1/institutions', [
            'name' => 'Makerere Model College',
            'country_code' => 'UG',
            'edition' => 'secondary',
            'student_capacity' => 800,
            'max_installations' => 2,
        ])->assertCreated();

        $institutionId = (string) $issue->json('institution.id');
        $licenceCode = (string) $issue->json('licence.licence_id_code');
        $plainKey = (string) $issue->json('plain_licence_key');
        $installId = (string) Str::uuid();

        $this->postJson('/api/v1/cloud/accounts/provision', [
            'institution_id' => $institutionId,
            'package_code' => $packageCode,
            'duration_days' => $durationDays,
        ], self::ADMIN_HEADERS)->assertCreated();

        $act = $this->postJson('/api/v1/licensing/activate', [
            'licence_key' => $plainKey,
            'institution_name' => 'Makerere Model College',
            'installation_id' => $installId,
            'device_fingerprint_hash' => 'sha256:primary-server',
            'machine_label' => 'PRIMARY-ADMIN',
        ])->assertOk();

        return [
            'institution_id' => $institutionId,
            'installation_id' => $installId,
            'licence_id_code' => $licenceCode,
            'token' => (string) $act->json('installation_token'),
        ];
    }

    public function test_r2_presigner_rejects_aws_s3_and_issues_r2_urls(): void
    {
        $presigner = new CloudflareR2Presigner();
        $url = $presigner->presignObject('PUT', 'institutions/abc/backups/daily/b1.empenc');
        $this->assertStringContainsString('r2.cloudflarestorage.com', $url);
        $this->assertStringContainsString('X-Amz-Signature=', $url);
        $this->assertStringContainsString('%2Fauto%2Fs3%2Faws4_request', $url);

        config()->set('emp.r2.endpoint', 'https://s3.us-east-1.amazonaws.com');
        try {
            $this->expectException(DomainException::class);
            $presigner->presignObject('PUT', 'institutions/abc/test');
        } finally {
            config()->set('emp.r2.endpoint', 'https://dev-cloudflare-r2-account.r2.cloudflarestorage.com');
        }
    }

    public function test_encrypted_backups_separate_storage_metering_and_30_day_grace(): void
    {
        // Requires JWT auth
        $this->getJson('/api/v1/cloud/storage/usage')->assertStatus(401);

        // Provision Starter (10 GB = 10,737,418,240 B) to verify 80% threshold & backup flow
        $ctx = $this->bootstrapActiveInstitution('starter');
        $headers = ['Authorization' => 'Bearer '.$ctx['token']];

        // Initiate encrypted backup (~8.5 GB = ~79.1%) and document (~0.5 GB -> pushes total >= 84% => warn_80)
        $bakInit = $this->postJson('/api/v1/cloud/backups/initiate', [
            'tier' => 'daily',
            'ciphertext_size_bytes' => 8_500_000_000,
            'ciphertext_sha256' => str_repeat('a', 64),
            'encryption_algorithm' => 'aes-256-gcm',
        ], $headers)->assertOk();
        $this->assertStringContainsString('r2.cloudflarestorage.com', (string) $bakInit->json('upload_url'));
        $backupId = (string) $bakInit->json('backup_id');

        $this->postJson('/api/v1/cloud/backups/complete', [
            'backup_id' => $backupId,
            'ciphertext_sha256' => str_repeat('a', 64),
        ], $headers)->assertOk();

        $docInit = $this->postJson('/api/v1/cloud/documents/initiate', [
            'category' => 'certificates',
            'file_name' => 'ple-2026.pdf',
            'size_bytes' => 500_000_000,
            'sha256' => str_repeat('b', 64),
        ], $headers)->assertOk();
        $this->postJson('/api/v1/cloud/documents/complete', [
            'document_id' => $docInit->json('document_id'),
            'sha256' => str_repeat('b', 64),
        ], $headers)->assertOk();

        $usage = $this->getJson('/api/v1/cloud/storage/usage', $headers)->assertOk();
        $usage->assertJsonPath('backup_bytes_used', 8_500_000_000);
        $usage->assertJsonPath('document_bytes_used', 500_000_000);
        $usage->assertJsonPath('alert_level', 'warn_80');

        // Enter 30-day grace_period: expired 5 days ago, grace ends in 25 days
        $this->postJson('/api/v1/cloud/accounts/provision', [
            'institution_id' => $ctx['institution_id'],
            'package_code' => 'starter',
            'expires_at' => Carbon::now('UTC')->subDays(5)->toIso8601String(),
            'grace_ends_at' => Carbon::now('UTC')->addDays(25)->toIso8601String(),
        ], self::ADMIN_HEADERS)->assertCreated();

        // New uploads blocked with 402 during grace_period
        $this->postJson('/api/v1/cloud/backups/initiate', [
            'tier' => 'manual',
            'ciphertext_size_bytes' => 1024,
            'ciphertext_sha256' => str_repeat('c', 64),
            'encryption_algorithm' => 'aes-256-gcm',
        ], $headers)->assertStatus(402);

        // Existing backups list and Cloudflare R2 restore URL remain OPEN during 30-day grace
        $list = $this->getJson('/api/v1/cloud/backups/list', $headers)->assertOk();
        $this->assertCount(1, $list->json('items'));
        $restore = $this->postJson('/api/v1/cloud/backups/restore-url', [
            'backup_id' => $backupId,
        ], $headers)->assertOk();
        $this->assertStringContainsString('r2.cloudflarestorage.com', (string) $restore->json('download_url'));
    }

    public function test_sync_push_pull_conflicts_role_isolation_and_min_version_gate(): void
    {
        $ctx = $this->bootstrapActiveInstitution('professional');
        $primaryHeaders = [
            'Authorization' => 'Bearer '.$ctx['token'],
            'Idempotency-Key' => (string) Str::uuid(),
            'X-App-Platform' => 'desktop-windows',
            'X-App-Version' => '0.1.0',
        ];

        $studentId = (string) Str::uuid();
        $paymentId = (string) Str::uuid();
        $resultId = (string) Str::uuid();

        $studentPayload = ['full_name' => 'Kato Emmanuel', 'status' => 'active'];
        $paymentPayload = ['amount_minor' => 450000, 'method' => 'mobile_money'];
        $resultPayload = ['score_x100' => 8400, 'lock_status' => 'locked'];

        $push = $this->postJson('/api/v1/sync/push', [
            'installation_id' => $ctx['installation_id'],
            'mutations' => [
                [
                    'change_id' => (string) Str::uuid(),
                    'entity_table' => 'students',
                    'entity_id' => $studentId,
                    'operation' => 'INSERT',
                    'expected_version' => 0,
                    'payload_json' => $studentPayload,
                    'payload_sha256' => hash('sha256', (string) json_encode($studentPayload)),
                    'occurred_at' => '2026-11-28T12:00:00Z',
                ],
                [
                    'change_id' => (string) Str::uuid(),
                    'entity_table' => 'payments',
                    'entity_id' => $paymentId,
                    'operation' => 'INSERT',
                    'expected_version' => 0,
                    'payload_json' => $paymentPayload,
                    'payload_sha256' => hash('sha256', (string) json_encode($paymentPayload)),
                    'occurred_at' => '2026-11-28T12:00:01Z',
                ],
                [
                    'change_id' => (string) Str::uuid(),
                    'entity_table' => 'assessment_results',
                    'entity_id' => $resultId,
                    'operation' => 'INSERT',
                    'expected_version' => 0,
                    'payload_json' => $resultPayload,
                    'payload_sha256' => hash('sha256', (string) json_encode($resultPayload)),
                    'occurred_at' => '2026-11-28T12:00:02Z',
                ],
            ],
        ], $primaryHeaders)->assertOk();
        $this->assertCount(3, $push->json('acked_change_ids'));
        $this->assertSame('3', $push->json('new_cursor'));

        // Issue mobile teacher token -> verify server-side row/table pull filter (MOB-008)
        $teacherInstall = (string) Str::uuid();
        $teacherToken = (string) $this->postJson('/api/v1/cloud/auth/token', [
            'institution_id' => $ctx['institution_id'],
            'installation_id' => $teacherInstall,
            'role' => 'teacher_lecturer',
        ], self::ADMIN_HEADERS)->assertOk()->json('token');

        $teacherHeaders = ['Authorization' => 'Bearer '.$teacherToken];
        $pull = $this->getJson('/api/v1/sync/pull?cursor=0', $teacherHeaders)->assertOk();
        $tables = array_column((array) $pull->json('changes'), 'entity_table');
        $this->assertContains('students', $tables);
        $this->assertContains('assessment_results', $tables);
        $this->assertNotContains('payments', $tables);

        // Teacher cannot write finance table or overwrite locked assessment_results
        $teacherPush = $this->postJson('/api/v1/sync/push', [
            'installation_id' => $teacherInstall,
            'mutations' => [
                [
                    'change_id' => (string) Str::uuid(),
                    'entity_table' => 'payments',
                    'entity_id' => (string) Str::uuid(),
                    'operation' => 'INSERT',
                    'expected_version' => 0,
                    'payload_json' => ['amount_minor' => 999],
                    'payload_sha256' => str_repeat('d', 64),
                    'occurred_at' => '2026-11-28T12:05:00Z',
                ],
                [
                    'change_id' => (string) Str::uuid(),
                    'entity_table' => 'assessment_results',
                    'entity_id' => $resultId,
                    'operation' => 'UPDATE',
                    'expected_version' => 1,
                    'payload_json' => ['score_x100' => 9500],
                    'payload_sha256' => str_repeat('e', 64),
                    'occurred_at' => '2026-11-28T12:05:01Z',
                ],
            ],
        ], $teacherHeaders)->assertOk();
        $this->assertCount(1, $teacherPush->json('rejected'));
        $this->assertCount(1, $teacherPush->json('conflicts'));

        $conflictId = (string) $teacherPush->json('conflicts.0.conflict_id');
        $this->postJson("/api/v1/sync/conflicts/{$conflictId}/resolve", [
            'strategy' => 'keep_server',
        ], $primaryHeaders)->assertOk()->assertJsonPath('status', 'resolved');

        // Remote access summary reflects synced counts
        $this->getJson('/api/v1/sync/remote/summary', ['Authorization' => 'Bearer '.$ctx['token']])
            ->assertOk()
            ->assertJsonPath('open_conflicts', 0)
            ->assertJsonPath('entity_counts.students', 1);

        // Outdated app triggers 426 Upgrade Required (MOB-009)
        $this->getJson('/api/v1/sync/pull?cursor=0', [
            'Authorization' => 'Bearer '.$teacherToken,
            'X-App-Platform' => 'mobile-android',
            'X-App-Version' => '0.0.1',
        ])->assertStatus(426)->assertHeader('X-Min-App-Version', '0.1.0');
    }
}
