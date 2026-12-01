<?php

declare(strict_types=1);

namespace App\Licensing\Models;

use App\Institutions\Models\Institution;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $institution_id
 * @property string $licence_id_code
 * @property string $licence_key_hash
 * @property string $edition
 * @property array<int, string> $enabled_editions
 * @property int $student_capacity
 * @property int $max_installations
 * @property string $licence_type
 * @property string $updates
 * @property string $status
 * @property Carbon $issued_at
 */
class Licence extends Model
{
    use HasUuids;

    protected $table = 'licences';

    protected $fillable = [
        'institution_id',
        'licence_id_code',
        'licence_key_hash',
        'edition',
        'enabled_editions',
        'student_capacity',
        'max_installations',
        'licence_type',
        'updates',
        'status',
        'issued_at',
    ];

    protected function casts(): array
    {
        return [
            'enabled_editions' => 'array',
            'student_capacity' => 'integer',
            'max_installations' => 'integer',
            'issued_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Institution, $this>
     */
    public function institution(): BelongsTo
    {
        return $this->belongsTo(Institution::class, 'institution_id');
    }

    /**
     * @return HasMany<LicenceModule, $this>
     */
    public function modules(): HasMany
    {
        return $this->hasMany(LicenceModule::class, 'licence_id');
    }

    /**
     * @return HasMany<LicenceInstallation, $this>
     */
    public function installations(): HasMany
    {
        return $this->hasMany(LicenceInstallation::class, 'licence_id');
    }

    /**
     * @return HasMany<LicenceTransfer, $this>
     */
    public function transfers(): HasMany
    {
        return $this->hasMany(LicenceTransfer::class, 'licence_id');
    }
}
