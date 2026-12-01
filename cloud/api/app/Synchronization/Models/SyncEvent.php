<?php

declare(strict_types=1);

namespace App\Synchronization\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $cursor
 * @property string $change_id
 * @property string $institution_id
 * @property string $installation_id
 * @property string $actor_role
 * @property string $entity_table
 * @property string $entity_id
 * @property int $entity_version
 * @property string $operation
 * @property array<string, mixed> $payload_json
 * @property string $payload_sha256
 * @property Carbon $occurred_at
 */
final class SyncEvent extends Model
{
    protected $primaryKey = 'cursor';

    /** @var list<string> */
    protected $fillable = [
        'change_id',
        'institution_id',
        'installation_id',
        'actor_role',
        'entity_table',
        'entity_id',
        'operation',
        'entity_version',
        'payload_json',
        'payload_sha256',
        'occurred_at',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'cursor' => 'integer',
            'entity_version' => 'integer',
            'payload_json' => 'array',
            'occurred_at' => 'datetime',
        ];
    }
}
