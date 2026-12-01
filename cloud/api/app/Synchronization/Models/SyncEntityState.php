<?php

declare(strict_types=1);

namespace App\Synchronization\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $institution_id
 * @property string $entity_table
 * @property string $entity_id
 * @property int $current_version
 * @property array<string, mixed> $latest_payload_json
 * @property string|null $lock_status
 * @property bool $is_deleted
 * @property string $last_installation_id
 * @property Carbon $updated_at_client
 */
final class SyncEntityState extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'institution_id',
        'entity_table',
        'entity_id',
        'current_version',
        'latest_payload_json',
        'lock_status',
        'is_deleted',
        'last_installation_id',
        'updated_at_client',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'current_version' => 'integer',
            'latest_payload_json' => 'array',
            'is_deleted' => 'boolean',
            'updated_at_client' => 'datetime',
        ];
    }
}
