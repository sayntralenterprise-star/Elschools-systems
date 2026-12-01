<?php

declare(strict_types=1);

namespace App\Storage\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $institution_id
 * @property string $category
 * @property string $file_name
 * @property string $r2_object_key
 * @property int $size_bytes
 * @property string $sha256
 * @property string $status
 * @property Carbon|null $completed_at
 */
final class CloudDocument extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'institution_id',
        'category',
        'file_name',
        'r2_object_key',
        'size_bytes',
        'sha256',
        'status',
        'completed_at',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'size_bytes' => 'integer',
            'completed_at' => 'datetime',
        ];
    }
}
