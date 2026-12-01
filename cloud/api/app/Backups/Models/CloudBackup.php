<?php

declare(strict_types=1);

namespace App\Backups\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $institution_id
 * @property string|null $installation_id
 * @property string $tier
 * @property string $r2_object_key
 * @property int $ciphertext_size_bytes
 * @property string $ciphertext_sha256
 * @property string $encryption_algorithm
 * @property string $status
 * @property Carbon|null $completed_at
 * @property Carbon|null $created_at
 */
final class CloudBackup extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'institution_id',
        'installation_id',
        'tier',
        'r2_object_key',
        'ciphertext_size_bytes',
        'ciphertext_sha256',
        'encryption_algorithm',
        'status',
        'completed_at',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'ciphertext_size_bytes' => 'integer',
            'completed_at' => 'datetime',
        ];
    }
}
