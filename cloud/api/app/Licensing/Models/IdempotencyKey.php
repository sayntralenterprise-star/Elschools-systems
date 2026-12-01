<?php

declare(strict_types=1);

namespace App\Licensing\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/**
 * @property string $id
 * @property string $idempotency_key
 * @property string $endpoint
 * @property int $status_code
 * @property array<string, mixed> $response_json
 */
class IdempotencyKey extends Model
{
    use HasUuids;

    protected $table = 'idempotency_keys';

    protected $fillable = [
        'idempotency_key',
        'endpoint',
        'status_code',
        'response_json',
    ];

    protected function casts(): array
    {
        return [
            'status_code' => 'integer',
            'response_json' => 'array',
        ];
    }
}
