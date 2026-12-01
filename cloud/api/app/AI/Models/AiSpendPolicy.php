<?php

declare(strict_types=1);

namespace App\AI\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property string $id
 * @property string $institution_id
 * @property int|null $monthly_credit_cap
 * @property bool $early_childhood_strict_mode
 */
final class AiSpendPolicy extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'institution_id',
        'monthly_credit_cap',
        'early_childhood_strict_mode',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'monthly_credit_cap' => 'integer',
            'early_childhood_strict_mode' => 'boolean',
        ];
    }
}
