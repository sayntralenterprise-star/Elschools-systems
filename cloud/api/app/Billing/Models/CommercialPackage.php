<?php

declare(strict_types=1);

namespace App\Billing\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property string $id
 * @property string $code
 * @property string $category
 * @property string $name
 * @property string $currency_code
 * @property int $monthly_price_minor
 * @property int $annual_price_minor
 * @property string|null $cloud_package_code
 * @property string|null $ai_package_code
 * @property int $ai_credits_included
 * @property bool $is_draft_pricing
 * @property bool $is_active
 * @property array<string, mixed>|null $metadata
 */
final class CommercialPackage extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'code',
        'category',
        'name',
        'currency_code',
        'monthly_price_minor',
        'annual_price_minor',
        'cloud_package_code',
        'ai_package_code',
        'ai_credits_included',
        'is_draft_pricing',
        'is_active',
        'metadata',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'monthly_price_minor' => 'integer',
            'annual_price_minor' => 'integer',
            'ai_credits_included' => 'integer',
            'is_draft_pricing' => 'boolean',
            'is_active' => 'boolean',
            'metadata' => 'array',
        ];
    }
}
