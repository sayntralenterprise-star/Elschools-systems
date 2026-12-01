<?php

declare(strict_types=1);

namespace App\Synchronization\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $institution_id
 * @property string $change_id
 * @property string $installation_id
 * @property string $entity_table
 * @property string $entity_id
 * @property int $expected_version
 * @property int $server_version
 * @property array<string, mixed> $client_payload_json
 * @property array<string, mixed> $server_payload_json
 * @property string $reason
 * @property string $status
 * @property string|null $resolved_strategy
 * @property string|null $resolved_by
 * @property Carbon|null $resolved_at
 */
final class SyncConflict extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'institution_id',
        'change_id',
        'installation_id',
        'entity_table',
        'entity_id',
        'expected_version',
        'server_version',
        'client_payload_json',
        'server_payload_json',
        'reason',
        'status',
        'resolved_strategy',
        'resolved_by',
        'resolved_at',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'expected_version' => 'integer',
            'server_version' => 'integer',
            'client_payload_json' => 'array',
            'server_payload_json' => 'array',
            'resolved_at' => 'datetime',
        ];
    }
}
