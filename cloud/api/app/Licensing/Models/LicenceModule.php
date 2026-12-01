<?php

declare(strict_types=1);

namespace App\Licensing\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/**
 * @property string $id
 * @property string $licence_id
 * @property string $module_code
 */
class LicenceModule extends Model
{
    use HasUuids;

    protected $table = 'licence_modules';

    protected $fillable = [
        'licence_id',
        'module_code',
        'enabled_at',
    ];

    protected function casts(): array
    {
        return [
            'enabled_at' => 'datetime',
        ];
    }
}
