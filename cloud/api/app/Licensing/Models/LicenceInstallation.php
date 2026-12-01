<?php

declare(strict_types=1);

namespace App\Licensing\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $licence_id
 * @property string $installation_id
 * @property string $device_fingerprint_hash
 * @property string|null $machine_label
 * @property string $activation_mode
 * @property string $status
 * @property Carbon $activation_date
 * @property Carbon|null $last_seen_at
 * @property Carbon|null $released_at
 */
class LicenceInstallation extends Model
{
    use HasUuids;

    protected $table = 'licence_installations';

    protected $fillable = [
        'licence_id',
        'installation_id',
        'device_fingerprint_hash',
        'machine_label',
        'activation_mode',
        'status',
        'activation_date',
        'last_seen_at',
        'released_at',
    ];

    protected function casts(): array
    {
        return [
            'activation_date' => 'datetime',
            'last_seen_at' => 'datetime',
            'released_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Licence, $this>
     */
    public function licence(): BelongsTo
    {
        return $this->belongsTo(Licence::class, 'licence_id');
    }
}
