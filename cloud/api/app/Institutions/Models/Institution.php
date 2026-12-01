<?php

declare(strict_types=1);

namespace App\Institutions\Models;

use App\Licensing\Models\Licence;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property string $id
 * @property string $institution_code
 * @property string $name
 * @property string $country_code
 * @property string|null $contact_email
 * @property string|null $contact_phone
 */
class Institution extends Model
{
    use HasUuids;

    protected $table = 'institutions';

    protected $fillable = [
        'institution_code',
        'name',
        'country_code',
        'contact_email',
        'contact_phone',
    ];

    /**
     * @return HasMany<Licence, $this>
     */
    public function licences(): HasMany
    {
        return $this->hasMany(Licence::class, 'institution_id');
    }
}
