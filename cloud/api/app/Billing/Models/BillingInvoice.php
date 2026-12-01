<?php

declare(strict_types=1);

namespace App\Billing\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $invoice_no
 * @property string $institution_id
 * @property string $package_code
 * @property string $billing_period
 * @property string $payment_channel
 * @property string $currency_code
 * @property int $subtotal_minor
 * @property int $proration_credit_minor
 * @property int $tax_rate_bps
 * @property int $tax_minor
 * @property int $total_minor
 * @property string $status
 * @property string $gateway_provider
 * @property string|null $gateway_tx_ref
 * @property string|null $checkout_url
 * @property string|null $verified_by_vendor_user_id
 * @property string|null $notes
 * @property Carbon|null $paid_at
 * @property Carbon|null $refunded_at
 * @property Carbon|null $created_at
 */
final class BillingInvoice extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'invoice_no',
        'institution_id',
        'package_code',
        'billing_period',
        'payment_channel',
        'currency_code',
        'subtotal_minor',
        'proration_credit_minor',
        'tax_rate_bps',
        'tax_minor',
        'total_minor',
        'status',
        'gateway_provider',
        'gateway_tx_ref',
        'checkout_url',
        'verified_by_vendor_user_id',
        'notes',
        'paid_at',
        'refunded_at',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'subtotal_minor' => 'integer',
            'proration_credit_minor' => 'integer',
            'tax_rate_bps' => 'integer',
            'tax_minor' => 'integer',
            'total_minor' => 'integer',
            'paid_at' => 'datetime',
            'refunded_at' => 'datetime',
        ];
    }
}
