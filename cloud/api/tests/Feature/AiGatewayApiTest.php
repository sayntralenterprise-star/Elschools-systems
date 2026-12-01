<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\AI\Models\AiCreditLedger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AiGatewayApiTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<string, string> */
    private const ADMIN_HEADERS = [
        'X-Vendor-Admin-Token' => 'emp-dev-vendor-admin-token',
        'X-Vendor-Role' => 'finance_admin',
        'X-Vendor-Mfa-Verified' => 'true',
    ];

    private const CLOUD_ADMIN_HEADERS = [
        'X-Cloud-Admin-Token' => 'emp-dev-cloud-admin-token',
    ];

    /**
     * @return array{institution_id: string, installation_id: string, licence_id_code: string, token: string}
     */
    private function bootstrapInstitutionWithAiOnly(string $packageCode = 'ai_standard'): array
    {
        $issue = $this->postJson('/api/v1/institutions', [
            'name' => 'Gulu High School',
            'country_code' => 'UG',
            'edition' => 'secondary',
            'student_capacity' => 900,
            'max_installations' => 1,
        ])->assertCreated();

        $instId = (string) $issue->json('institution.id');
        $licenceCode = (string) $issue->json('licence.licence_id_code');
        $plainKey = (string) $issue->json('plain_licence_key');
        $installId = (string) Str::uuid();

        $act = $this->postJson('/api/v1/licensing/activate', [
            'licence_key' => $plainKey,
            'institution_name' => 'Gulu High School',
            'installation_id' => $installId,
            'device_fingerprint_hash' => 'sha256:gulu-main',
        ])->assertOk();

        // Provision AI subscription ONLY (NO Cloud storage subscription!)
        $inv = $this->postJson('/api/v1/billing/invoices', [
            'institution_id' => $instId,
            'package_code' => $packageCode,
            'billing_period' => 'monthly',
            'payment_channel' => 'bank_transfer',
        ])->assertCreated();

        $this->postJson('/api/v1/admin/invoices/'.$inv->json('id').'/verify-manual', [
            'vendor_user_id' => 'fin-admin-1',
            'reference_note' => 'AI Pack EFT',
        ], self::ADMIN_HEADERS)->assertOk();

        return [
            'institution_id' => $instId,
            'installation_id' => $installId,
            'licence_id_code' => $licenceCode,
            'token' => (string) $act->json('installation_token'),
        ];
    }

    public function test_ai_works_without_cloud_storage_and_enforces_consent_roles_and_credit_ledger(): void
    {
        $ctx = $this->bootstrapInstitutionWithAiOnly('ai_standard');
        $headers = ['Authorization' => 'Bearer '.$ctx['token']];

        // Confirm Cloud is 'none' while AI is 'active' (independent third pillar)
        $this->getJson('/api/v1/licensing/entitlements?licence_id='.$ctx['licence_id_code'])
            ->assertOk()
            ->assertJsonPath('cloud.status', 'none')
            ->assertJsonPath('ai.status', 'active')
            ->assertJsonPath('ai.credits_remaining', 5000);

        // Unconsented query -> 422
        $this->postJson('/api/v1/ai/query', [
            'agent_code' => 'academic',
            'edition_domain' => 'secondary',
            'prompt' => 'Analyse S4 Mathematics scores for [STUDENT_01]',
            'user_consented' => false,
        ], $headers)->assertStatus(422);

        // Early Childhood strict acknowledgement required -> 422 without child_privacy_acknowledged
        $this->postJson('/api/v1/ai/query', [
            'agent_code' => 'communication',
            'edition_domain' => 'early_childhood',
            'prompt' => 'Draft pickup policy reminder',
            'user_consented' => true,
            'child_privacy_acknowledged' => false,
        ], $headers)->assertStatus(422);

        // Teacher role blocked from invoking Finance agent -> 403
        $teacherToken = (string) $this->postJson('/api/v1/cloud/auth/token', [
            'institution_id' => $ctx['institution_id'],
            'installation_id' => (string) Str::uuid(),
            'role' => 'teacher_lecturer',
        ], self::CLOUD_ADMIN_HEADERS)->assertOk()->json('token');

        $this->postJson('/api/v1/ai/estimate', [
            'agent_code' => 'finance',
            'edition_domain' => 'secondary',
            'prompt' => 'Show term fee arrears summary',
        ], ['Authorization' => 'Bearer '.$teacherToken])->assertStatus(403);

        // Valid consented query with idempotency key debits credits ONCE and emits advisory flag
        $secretMarker = 'UNIQUE-SECRET-PROMPT-TOKEN-XYZ';
        $idem = (string) Str::uuid();
        $q1 = $this->postJson('/api/v1/ai/query', [
            'agent_code' => 'academic',
            'edition_domain' => 'secondary',
            'prompt' => "Summarise UNEB CBC weighting {$secretMarker}",
            'structured_context_json' => ['assessments' => 12, 'avg_score' => 76.4],
            'user_consented' => true,
        ], array_merge($headers, ['Idempotency-Key' => $idem]))->assertOk();

        $q1->assertJsonPath('ai_generated_advisory', true);
        $charged = (int) $q1->json('credits_charged');
        $this->assertGreaterThan(0, $charged);
        $this->assertSame(5000 - $charged, (int) $q1->json('credits_remaining'));

        // Idempotent replay does NOT double-debit
        $q2 = $this->postJson('/api/v1/ai/query', [
            'agent_code' => 'academic',
            'edition_domain' => 'secondary',
            'prompt' => "Summarise UNEB CBC weighting {$secretMarker}",
            'user_consented' => true,
        ], array_merge($headers, ['Idempotency-Key' => $idem]))->assertOk();
        $this->assertSame(5000 - $charged, (int) $q2->json('credits_remaining'));

        // Metadata-only retention: ledger does not store raw prompt text (AI-001)
        $ledgerRows = AiCreditLedger::query()->where('institution_id', $ctx['institution_id'])->get();
        foreach ($ledgerRows as $row) {
            $this->assertStringNotContainsString($secretMarker, (string) json_encode($row->toArray()));
        }

        // Spend cap enforcement -> 402 when monthly_credit_cap exceeded
        $this->putJson('/api/v1/ai/credits/policy', [
            'monthly_credit_cap' => $charged,
            'early_childhood_strict_mode' => true,
        ], $headers)->assertOk();

        $this->postJson('/api/v1/ai/query', [
            'agent_code' => 'academic',
            'edition_domain' => 'secondary',
            'prompt' => 'Another analysis',
            'user_consented' => true,
        ], $headers)->assertStatus(402);
    }

    public function test_tenant_isolated_pgvector_retrieval_never_leaks_across_institutions(): void
    {
        $instA = $this->bootstrapInstitutionWithAiOnly('ai_standard');
        $instB = $this->bootstrapInstitutionWithAiOnly('ai_standard');

        // Institution B indexes confidential policy
        $this->postJson('/api/v1/ai/knowledge', [
            'document_title' => 'InstB Confidential Scholarship Charter',
            'edition_domain' => 'secondary',
            'content' => 'Institution Bravo secret bursary fund code BETA-ONLY-9988.',
        ], ['Authorization' => 'Bearer '.$instB['token']])->assertCreated();

        // Institution A indexes its own handbook
        $this->postJson('/api/v1/ai/knowledge', [
            'document_title' => 'Gulu CBC Handbook',
            'edition_domain' => 'secondary',
            'content' => 'Gulu High School continuous assessment 20 percent guideline.',
        ], ['Authorization' => 'Bearer '.$instA['token']])->assertCreated();

        // Query by Institution A never retrieves Institution B chunks
        $res = $this->postJson('/api/v1/ai/query', [
            'agent_code' => 'academic',
            'edition_domain' => 'secondary',
            'prompt' => 'continuous assessment bursary charter guideline',
            'user_consented' => true,
        ], ['Authorization' => 'Bearer '.$instA['token']])->assertOk();

        $sources = (array) $res->json('retrieved_sources');
        $this->assertContains('Gulu CBC Handbook', $sources);
        $this->assertNotContains('InstB Confidential Scholarship Charter', $sources);
        $this->assertStringNotContainsString('BETA-ONLY-9988', (string) $res->json('response_text'));
    }
}
