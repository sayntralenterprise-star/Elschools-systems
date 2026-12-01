<?php

declare(strict_types=1);

namespace App\Subscriptions\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $institution_id
 * @property string $package_code
 * @property string $status
 * @property array<int, string> $enabled_agents
 * @property int $credits_balance
 * @property Carbon $starts_at
 * @property Carbon $expires_at
 */
final class AiSubscription extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'institution_id',
        'package_code',
        'status',
        'enabled_agents',
        'credits_balance',
        'starts_at',
        'expires_at',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'enabled_agents' => 'array',
            'credits_balance' => 'integer',
            'starts_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }
}
