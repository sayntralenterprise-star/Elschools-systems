<?php

declare(strict_types=1);

namespace App\Licensing\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $licence_id
 * @property string $from_installation_id
 * @property string|null $to_installation_id
 * @property string $transfer_type
 * @property string $status
 * @property string $reason
 * @property string|null $approved_by_vendor_user_id
 * @property Carbon|null $completed_at
 */
class LicenceTransfer extends Model
{
    use HasUuids;

    protected $table = 'licence_transfers';

    protected $fillable = [
        'licence_id',
        'from_installation_id',
        'to_installation_id',
        'transfer_type',
        'status',
        'reason',
        'approved_by_vendor_user_id',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'completed_at' => 'datetime',
        ];
    }
}
