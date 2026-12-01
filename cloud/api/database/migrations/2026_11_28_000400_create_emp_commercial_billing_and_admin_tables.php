<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('commercial_packages', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('code', 64)->unique();
            $table->string('category', 16); // cloud | ai | bundle
            $table->string('name');
            $table->string('currency_code', 4)->default('UGX');
            $table->unsignedBigInteger('monthly_price_minor');
            $table->unsignedBigInteger('annual_price_minor');
            $table->string('cloud_package_code', 32)->nullable();
            $table->string('ai_package_code', 32)->nullable();
            $table->unsignedBigInteger('ai_credits_included')->default(0);
            $table->boolean('is_draft_pricing')->default(true);
            $table->boolean('is_active')->default(true);
            $table->json('metadata')->nullable();
            $table->timestamps();
        });

        Schema::create('ai_subscriptions', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('institution_id')->unique();
            $table->string('package_code', 32);
            $table->string('status', 24)->default('active');
            $table->json('enabled_agents');
            $table->unsignedBigInteger('credits_balance')->default(0);
            $table->timestampTz('starts_at');
            $table->timestampTz('expires_at');
            $table->timestamps();

            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });

        Schema::create('billing_invoices', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('invoice_no', 32)->unique();
            $table->uuid('institution_id');
            $table->string('package_code', 64);
            $table->string('billing_period', 16);
            $table->string('payment_channel', 32);
            $table->string('currency_code', 4)->default('UGX');
            $table->unsignedBigInteger('subtotal_minor');
            $table->unsignedBigInteger('proration_credit_minor')->default(0);
            $table->unsignedInteger('tax_rate_bps')->default(1800);
            $table->unsignedBigInteger('tax_minor')->default(0);
            $table->unsignedBigInteger('total_minor');
            $table->string('status', 24)->default('pending_payment');
            $table->string('gateway_provider', 48);
            $table->string('gateway_tx_ref', 128)->nullable();
            $table->string('checkout_url', 512)->nullable();
            $table->string('verified_by_vendor_user_id', 64)->nullable();
            $table->text('notes')->nullable();
            $table->timestampTz('paid_at')->nullable();
            $table->timestampTz('refunded_at')->nullable();
            $table->timestamps();

            $table->index(['institution_id', 'status']);
            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });

        Schema::create('processed_webhooks', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('provider', 48);
            $table->string('provider_tx_id', 128);
            $table->string('event_hash', 64);
            $table->uuid('invoice_id')->nullable();
            $table->string('status', 24)->default('processed');
            $table->timestampTz('processed_at');
            $table->timestamps();

            $table->unique(['provider', 'provider_tx_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('processed_webhooks');
        Schema::dropIfExists('billing_invoices');
        Schema::dropIfExists('ai_subscriptions');
        Schema::dropIfExists('commercial_packages');
    }
};
