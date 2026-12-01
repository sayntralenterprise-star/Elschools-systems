<?php

declare(strict_types=1);

namespace App\Billing\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $provider
 * @property string $provider_tx_id
 * @property string $event_hash
 * @property string|null $invoice_id
 * @property string $status
 * @property Carbon $processed_at
 */
final class ProcessedWebhook extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'provider',
        'provider_tx_id',
        'event_hash',
        'invoice_id',
        'status',
        'processed_at',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'processed_at' => 'datetime',
        ];
    }
}
