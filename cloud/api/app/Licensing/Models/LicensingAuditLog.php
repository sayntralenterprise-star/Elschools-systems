<?php

declare(strict_types=1);

namespace App\Licensing\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/**
 * @property string $id
 * @property string|null $institution_id
 * @property string|null $licence_id
 * @property string $event_type
 * @property string $actor_type
 * @property string|null $actor_identifier
 * @property array<string, mixed> $metadata
 */
class LicensingAuditLog extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $table = 'licensing_audit_logs';

    protected $fillable = [
        'institution_id',
        'licence_id',
        'event_type',
        'actor_type',
        'actor_identifier',
        'metadata',
        'occurred_at',
    ];

    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'occurred_at' => 'datetime',
        ];
    }
}
