<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ai_credit_ledger', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('institution_id');
            $table->string('entry_type', 24); // grant | topup | debit | refund | expiry
            $table->bigInteger('credits_delta');
            $table->unsignedBigInteger('balance_after');
            $table->string('agent_code', 32)->nullable();
            $table->string('model_used', 64)->nullable();
            $table->unsignedInteger('input_tokens')->default(0);
            $table->unsignedInteger('output_tokens')->default(0);
            $table->unsignedBigInteger('provider_cost_usd_micros')->default(0);
            $table->unsignedInteger('latency_ms')->default(0);
            $table->string('actor_identifier', 128)->nullable();
            $table->string('idempotency_key', 128)->nullable();
            $table->json('metadata')->nullable();
            $table->timestampTz('occurred_at');

            $table->index(['institution_id', 'occurred_at']);
            $table->unique(['institution_id', 'idempotency_key']);
            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });

        Schema::create('ai_spend_policies', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('institution_id')->unique();
            $table->unsignedBigInteger('monthly_credit_cap')->nullable();
            $table->boolean('early_childhood_strict_mode')->default(true);
            $table->timestamps();

            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });

        Schema::create('ai_knowledge_chunks', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('institution_id');
            $table->string('document_title', 255);
            $table->string('edition_domain', 32);
            $table->unsignedInteger('chunk_index');
            $table->text('content_text');
            $table->json('embedding_json');
            $table->timestamps();

            $table->index(['institution_id', 'edition_domain']);
            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_knowledge_chunks');
        Schema::dropIfExists('ai_spend_policies');
        Schema::dropIfExists('ai_credit_ledger');
    }
};
