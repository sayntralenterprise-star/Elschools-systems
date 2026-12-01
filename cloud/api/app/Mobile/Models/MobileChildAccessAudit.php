<?php

declare(strict_types=1);

namespace App\Mobile\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $institution_id
 * @property string|null $mobile_device_id
 * @property string $actor_user_identifier
 * @property string $role
 * @property string $action
 * @property int $records_count
 * @property Carbon $occurred_at
 */
final class MobileChildAccessAudit extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'institution_id',
        'mobile_device_id',
        'actor_user_identifier',
        'role',
        'action',
        'records_count',
        'occurred_at',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'records_count' => 'integer',
            'occurred_at' => 'datetime',
        ];
    }
}
