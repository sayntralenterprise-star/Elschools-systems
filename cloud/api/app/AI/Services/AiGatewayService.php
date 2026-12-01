<?php

declare(strict_types=1);

namespace App\AI\Services;

use App\AI\Models\AiCreditLedger;
use App\AI\Models\AiKnowledgeChunk;
use App\AI\Models\AiSpendPolicy;
use App\Licensing\Models\LicensingAuditLog;
use App\Subscriptions\Models\AiSubscription;
use App\Subscriptions\Services\AiSubscriptionService;
use DomainException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class AiGatewayService
{
    public function __construct(
        private readonly AiSubscriptionService $aiSubscriptions,
        private readonly AgentDomainRegistry $agents,
        private readonly TenantVectorRetriever $retriever,
        private readonly LiteLlmRouter $router,
    ) {}

    /**
     * Estimates credit consumption without debiting (AI-005).
     *
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>
     */
    public function estimate(
        string $institutionId,
        string $actorRole,
        string $agentCode,
        string $prompt,
        array $context = [],
    ): array {
        $this->agents->assertRoleAllowed($agentCode, $actorRole);
        $ent = $this->aiSubscriptions->resolveForInstitution($institutionId);
        if ($ent['status'] !== 'active') {
            throw new DomainException('Active AI subscription required (independent of Cloud storage).', 402);
        }
        if (! in_array($agentCode, $ent['enabled_agents'], true)) {
            throw new DomainException("Your current AI package ({$ent['package_code']}) does not include the '{$agentCode}' agent.", 403);
        }

        $estimatedCredits = $this->computeCreditCost($agentCode, $prompt, $context);
        $policy = AiSpendPolicy::query()->where('institution_id', $institutionId)->first();
        $monthlyUsed = $this->monthlyCreditsDebited($institutionId);
        $withinCap = $policy === null
            || $policy->monthly_credit_cap === null
            || ($monthlyUsed + $estimatedCredits) <= $policy->monthly_credit_cap;

        return [
            'estimated_credits' => $estimatedCredits,
            'balance_sufficient' => $ent['credits_remaining'] >= $estimatedCredits && $withinCap,
            'credits_remaining' => $ent['credits_remaining'],
            'monthly_cap' => $policy?->monthly_credit_cap,
            'monthly_credits_used' => $monthlyUsed,
            'model_tier' => $this->agents->modelTierForAgent($agentCode),
        ];
    }

    /**
     * Executes consent-verified, pseudonymised AI agent request with atomic credit ledger debit.
     *
     * @param  array<string, mixed>  $structuredContext
     * @return array<string, mixed>
     */
    public function query(
        string $institutionId,
        string $actorIdentifier,
        string $actorRole,
        string $agentCode,
        string $editionDomain,
        string $prompt,
        array $structuredContext,
        bool $userConsented,
        bool $childPrivacyAcknowledged,
        ?string $idempotencyKey = null,
    ): array {
        if (! $userConsented) {
            throw new DomainException('Explicit user consent is required before sending context to Cloud AI.', 422);
        }
        if ($editionDomain === 'early_childhood' && ! $childPrivacyAcknowledged) {
            throw new DomainException('Early Childhood strict privacy acknowledgement is required.', 422);
        }

        $this->agents->assertRoleAllowed($agentCode, $actorRole);

        if ($idempotencyKey !== null && $idempotencyKey !== '') {
            /** @var AiCreditLedger|null $replay */
            $replay = AiCreditLedger::query()
                ->where('institution_id', $institutionId)
                ->where('idempotency_key', $idempotencyKey)
                ->first();
            if ($replay !== null) {
                $sub = AiSubscription::query()->where('institution_id', $institutionId)->first();

                return [
                    'response_text' => 'Idempotent replay: query already debited and completed.',
                    'ai_generated_advisory' => true,
                    'credits_charged' => abs($replay->credits_delta),
                    'credits_remaining' => $sub !== null ? (int) $sub->credits_balance : $replay->balance_after,
                    'model_tier' => $this->agents->modelTierForAgent($agentCode),
                    'model_used' => (string) ($replay->model_used ?? 'cached'),
                    'retrieved_sources' => [],
                    'replayed' => true,
                ];
            }
        }

        $estimate = $this->estimate($institutionId, $actorRole, $agentCode, $prompt, $structuredContext);
        if (! $estimate['balance_sufficient']) {
            throw new DomainException('Insufficient AI credit balance or monthly spend cap reached.', 402);
        }

        $creditsRequired = (int) $estimate['estimated_credits'];
        $modelTier = (string) $estimate['model_tier'];
        $systemPrompt = $this->agents->buildSystemInstructions($agentCode, $editionDomain);
        $retrieved = $this->retriever->search($institutionId, $editionDomain, $prompt, 3);

        $llmRes = $this->router->complete(
            $modelTier,
            $systemPrompt,
            $prompt,
            $structuredContext,
            $retrieved,
        );

        return DB::transaction(function () use (
            $institutionId,
            $actorIdentifier,
            $agentCode,
            $editionDomain,
            $creditsRequired,
            $modelTier,
            $idempotencyKey,
            $llmRes,
            $retrieved
        ): array {
            /** @var AiSubscription|null $sub */
            $sub = AiSubscription::query()
                ->where('institution_id', $institutionId)
                ->lockForUpdate()
                ->first();
            if ($sub === null || $sub->credits_balance < $creditsRequired) {
                throw new DomainException('Insufficient AI credit balance.', 402);
            }

            $newBalance = $sub->credits_balance - $creditsRequired;
            $sub->update(['credits_balance' => $newBalance]);

            $now = Carbon::now('UTC');
            // Metadata-only retention by default: never persist raw prompt or response text (AI-001)
            AiCreditLedger::query()->create([
                'id' => (string) Str::uuid(),
                'institution_id' => $institutionId,
                'entry_type' => 'debit',
                'credits_delta' => -$creditsRequired,
                'balance_after' => $newBalance,
                'agent_code' => $agentCode,
                'model_used' => $llmRes['model_used'],
                'input_tokens' => $llmRes['input_tokens'],
                'output_tokens' => $llmRes['output_tokens'],
                'provider_cost_usd_micros' => $llmRes['provider_cost_usd_micros'],
                'latency_ms' => $llmRes['latency_ms'],
                'actor_identifier' => $actorIdentifier,
                'idempotency_key' => $idempotencyKey !== '' ? $idempotencyKey : null,
                'metadata' => ['edition_domain' => $editionDomain, 'rag_hits' => count($retrieved)],
                'occurred_at' => $now,
            ]);

            LicensingAuditLog::query()->create([
                'id' => (string) Str::uuid(),
                'institution_id' => $institutionId,
                'licence_id' => null,
                'event_type' => 'ai.query_executed',
                'actor_type' => 'installation',
                'actor_identifier' => $actorIdentifier,
                'metadata' => [
                    'agent_code' => $agentCode,
                    'edition_domain' => $editionDomain,
                    'credits_charged' => $creditsRequired,
                    'model_used' => $llmRes['model_used'],
                ],
                'occurred_at' => $now,
            ]);

            return [
                'response_text' => $llmRes['response_text'],
                'ai_generated_advisory' => true,
                'credits_charged' => $creditsRequired,
                'credits_remaining' => $newBalance,
                'model_tier' => $modelTier,
                'model_used' => $llmRes['model_used'],
                'retrieved_sources' => array_map(
                    static fn (array $r): string => $r['document_title'],
                    $retrieved,
                ),
            ];
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function getBalance(string $institutionId): array
    {
        $ent = $this->aiSubscriptions->resolveForInstitution($institutionId);
        $policy = AiSpendPolicy::query()->where('institution_id', $institutionId)->first();

        return [
            'status' => $ent['status'],
            'package_code' => $ent['package_code'],
            'enabled_agents' => $ent['enabled_agents'],
            'credits_remaining' => $ent['credits_remaining'],
            'monthly_cap' => $policy?->monthly_credit_cap,
            'monthly_credits_used' => $this->monthlyCreditsDebited($institutionId),
            'early_childhood_strict_mode' => $policy !== null ? $policy->early_childhood_strict_mode : true,
        ];
    }

    public function updateSpendPolicy(
        string $institutionId,
        ?int $monthlyCreditCap,
        bool $earlyChildhoodStrictMode,
    ): AiSpendPolicy {
        /** @var AiSpendPolicy $policy */
        $policy = AiSpendPolicy::query()->updateOrCreate(
            ['institution_id' => $institutionId],
            [
                'id' => (string) Str::uuid(),
                'monthly_credit_cap' => $monthlyCreditCap,
                'early_childhood_strict_mode' => $earlyChildhoodStrictMode,
            ],
        );

        return $policy;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function listUsage(string $institutionId): array
    {
        return AiCreditLedger::query()
            ->where('institution_id', $institutionId)
            ->orderByDesc('occurred_at')
            ->limit(100)
            ->get()
            ->map(static fn (AiCreditLedger $row): array => [
                'id' => $row->id,
                'entry_type' => $row->entry_type,
                'agent_code' => $row->agent_code ?? 'system',
                'model_used' => $row->model_used,
                'credits_charged' => $row->credits_delta < 0 ? abs($row->credits_delta) : 0,
                'credits_delta' => $row->credits_delta,
                'balance_after' => $row->balance_after,
                'input_tokens' => $row->input_tokens,
                'output_tokens' => $row->output_tokens,
                'occurred_at' => $row->occurred_at->utc()->format('Y-m-d\TH:i:s\Z'),
            ])
            ->values()
            ->all();
    }

    /**
     * @return array{chunks_indexed: int, document_title: string}
     */
    public function indexKnowledge(
        string $institutionId,
        string $title,
        string $editionDomain,
        string $content,
    ): array {
        /** @var array<int, AiKnowledgeChunk> $chunks */
        $chunks = $this->retriever->indexDocument($institutionId, $title, $editionDomain, $content);

        return [
            'chunks_indexed' => count($chunks),
            'document_title' => $title,
        ];
    }

    /**
     * @param  array<string, mixed>  $context
     */
    private function computeCreditCost(string $agentCode, string $prompt, array $context): int
    {
        /** @var array<string, int> $weights */
        $weights = (array) config('emp.ai.agent_weights', []);
        $baseWeight = (int) ($weights[$agentCode] ?? 2);
        $totalChars = strlen($prompt) + strlen((string) json_encode($context));
        $sizeUnits = (int) ceil($totalChars / 800);

        return max($baseWeight, $baseWeight + $sizeUnits - 1);
    }

    private function monthlyCreditsDebited(string $institutionId): int
    {
        $monthStart = Carbon::now('UTC')->startOfMonth();
        $sum = (int) AiCreditLedger::query()
            ->where('institution_id', $institutionId)
            ->where('entry_type', 'debit')
            ->where('occurred_at', '>=', $monthStart)
            ->sum('credits_delta');

        return abs($sum);
    }
}
