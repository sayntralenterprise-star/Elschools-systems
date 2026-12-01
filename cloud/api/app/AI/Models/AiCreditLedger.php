<?php

declare(strict_types=1);

namespace App\AI\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $institution_id
 * @property string $entry_type
 * @property int $credits_delta
 * @property int $balance_after
 * @property string|null $agent_code
 * @property string|null $model_used
 * @property int $input_tokens
 * @property int $output_tokens
 * @property int $provider_cost_usd_micros
 * @property int $latency_ms
 * @property string|null $actor_identifier
 * @property string|null $idempotency_key
 * @property array<string, mixed>|null $metadata
 * @property Carbon $occurred_at
 */
final class AiCreditLedger extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    protected $keyType = 'string';

    protected $table = 'ai_credit_ledger';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'institution_id',
        'entry_type',
        'credits_delta',
        'balance_after',
        'agent_code',
        'model_used',
        'input_tokens',
        'output_tokens',
        'provider_cost_usd_micros',
        'latency_ms',
        'actor_identifier',
        'idempotency_key',
        'metadata',
        'occurred_at',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'credits_delta' => 'integer',
            'balance_after' => 'integer',
            'input_tokens' => 'integer',
            'output_tokens' => 'integer',
            'provider_cost_usd_micros' => 'integer',
            'latency_ms' => 'integer',
            'metadata' => 'array',
            'occurred_at' => 'datetime',
        ];
    }
}
