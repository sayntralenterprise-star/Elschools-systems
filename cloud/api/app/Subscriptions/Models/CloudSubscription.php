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
 * @property int $storage_limit_bytes
 * @property bool $sync_enabled
 * @property bool $mobile_access_included
 * @property bool $remote_access_enabled
 * @property Carbon $starts_at
 * @property Carbon $expires_at
 * @property Carbon $grace_ends_at
 */
final class CloudSubscription extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'institution_id',
        'package_code',
        'status',
        'storage_limit_bytes',
        'sync_enabled',
        'mobile_access_included',
        'remote_access_enabled',
        'starts_at',
        'expires_at',
        'grace_ends_at',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'storage_limit_bytes' => 'integer',
            'sync_enabled' => 'boolean',
            'mobile_access_included' => 'boolean',
            'remote_access_enabled' => 'boolean',
            'starts_at' => 'datetime',
            'expires_at' => 'datetime',
            'grace_ends_at' => 'datetime',
        ];
    }
}
