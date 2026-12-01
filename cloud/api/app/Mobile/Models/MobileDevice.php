<?php

declare(strict_types=1);

namespace App\Mobile\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $institution_id
 * @property string $user_identifier
 * @property string $role
 * @property string $platform
 * @property string $device_fingerprint
 * @property string|null $device_label
 * @property string|null $push_provider
 * @property string|null $push_token
 * @property string $status
 * @property bool $wipe_required
 * @property string|null $revoked_reason
 * @property Carbon|null $last_seen_at
 * @property Carbon|null $revoked_at
 * @property Carbon|null $wiped_at
 */
final class MobileDevice extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'institution_id',
        'user_identifier',
        'role',
        'platform',
        'device_fingerprint',
        'device_label',
        'push_provider',
        'push_token',
        'status',
        'wipe_required',
        'revoked_reason',
        'last_seen_at',
        'revoked_at',
        'wiped_at',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'wipe_required' => 'boolean',
            'last_seen_at' => 'datetime',
            'revoked_at' => 'datetime',
            'wiped_at' => 'datetime',
        ];
    }
}
