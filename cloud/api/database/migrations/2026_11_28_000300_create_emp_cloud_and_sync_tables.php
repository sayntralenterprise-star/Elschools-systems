<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cloud_subscriptions', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('institution_id')->unique();
            $table->string('package_code', 32);
            $table->string('status', 24)->default('active');
            $table->unsignedBigInteger('storage_limit_bytes');
            $table->boolean('sync_enabled')->default(false);
            $table->boolean('mobile_access_included')->default(false);
            $table->boolean('remote_access_enabled')->default(false);
            $table->timestampTz('starts_at');
            $table->timestampTz('expires_at');
            $table->timestampTz('grace_ends_at');
            $table->timestamps();

            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });

        Schema::create('cloud_backups', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('institution_id');
            $table->uuid('installation_id')->nullable();
            $table->string('tier', 24);
            $table->string('r2_object_key', 512);
            $table->unsignedBigInteger('ciphertext_size_bytes');
            $table->string('ciphertext_sha256', 64);
            $table->string('encryption_algorithm', 32);
            $table->string('status', 24)->default('initiated');
            $table->timestampTz('completed_at')->nullable();
            $table->timestamps();

            $table->index(['institution_id', 'status']);
            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });

        Schema::create('cloud_documents', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('institution_id');
            $table->string('category', 64);
            $table->string('file_name', 255);
            $table->string('r2_object_key', 512);
            $table->unsignedBigInteger('size_bytes');
            $table->string('sha256', 64);
            $table->string('status', 24)->default('initiated');
            $table->timestampTz('completed_at')->nullable();
            $table->timestamps();

            $table->index(['institution_id', 'status']);
            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });

        Schema::create('sync_events', function (Blueprint $table): void {
            $table->bigIncrements('cursor');
            $table->uuid('change_id')->unique();
            $table->uuid('institution_id');
            $table->uuid('installation_id');
            $table->string('actor_role', 32);
            $table->string('entity_table', 64);
            $table->uuid('entity_id');
            $table->string('operation', 16);
            $table->unsignedInteger('entity_version');
            $table->json('payload_json');
            $table->string('payload_sha256', 64);
            $table->timestampTz('occurred_at');
            $table->timestamps();

            $table->index(['institution_id', 'cursor']);
            $table->index(['institution_id', 'entity_table', 'entity_id']);
            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });

        Schema::create('sync_entity_states', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('institution_id');
            $table->string('entity_table', 64);
            $table->uuid('entity_id');
            $table->unsignedInteger('current_version');
            $table->json('latest_payload_json');
            $table->string('lock_status', 32)->nullable();
            $table->boolean('is_deleted')->default(false);
            $table->uuid('last_installation_id');
            $table->timestampTz('updated_at_client');
            $table->timestamps();

            $table->unique(['institution_id', 'entity_table', 'entity_id']);
            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });

        Schema::create('sync_conflicts', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('institution_id');
            $table->uuid('change_id');
            $table->uuid('installation_id');
            $table->string('entity_table', 64);
            $table->uuid('entity_id');
            $table->unsignedInteger('expected_version');
            $table->unsignedInteger('server_version');
            $table->json('client_payload_json');
            $table->json('server_payload_json');
            $table->string('reason', 128);
            $table->string('status', 24)->default('open');
            $table->string('resolved_strategy', 32)->nullable();
            $table->string('resolved_by', 64)->nullable();
            $table->timestampTz('resolved_at')->nullable();
            $table->timestamps();

            $table->index(['institution_id', 'status']);
            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sync_conflicts');
        Schema::dropIfExists('sync_entity_states');
        Schema::dropIfExists('sync_events');
        Schema::dropIfExists('cloud_documents');
        Schema::dropIfExists('cloud_backups');
        Schema::dropIfExists('cloud_subscriptions');
    }
};
