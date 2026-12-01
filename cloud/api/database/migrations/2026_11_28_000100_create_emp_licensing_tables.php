<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('institutions', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('institution_code', 32)->unique();
            $table->string('name');
            $table->string('country_code', 4)->default('UG');
            $table->string('contact_email')->nullable();
            $table->string('contact_phone', 64)->nullable();
            $table->timestamps();
        });

        Schema::create('licences', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('institution_id');
            $table->string('licence_id_code', 32)->unique();
            $table->string('licence_key_hash', 128)->unique();
            $table->string('edition', 32);
            $table->json('enabled_editions');
            $table->integer('student_capacity');
            $table->integer('max_installations')->default(1);
            $table->string('licence_type', 16)->default('perpetual');
            $table->string('updates', 16)->default('lifetime');
            $table->string('status', 24)->default('active');
            $table->timestampTz('issued_at');
            $table->timestamps();

            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });

        Schema::create('licence_modules', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('licence_id');
            $table->string('module_code', 64);
            $table->timestampTz('enabled_at');
            $table->timestamps();

            $table->unique(['licence_id', 'module_code']);
            $table->foreign('licence_id')->references('id')->on('licences')->cascadeOnDelete();
        });

        Schema::create('licence_installations', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('licence_id');
            $table->uuid('installation_id')->unique();
            $table->string('device_fingerprint_hash', 128);
            $table->string('machine_label')->nullable();
            $table->string('activation_mode', 16)->default('online');
            $table->string('status', 24)->default('active');
            $table->timestampTz('activation_date');
            $table->timestampTz('last_seen_at')->nullable();
            $table->timestampTz('released_at')->nullable();
            $table->timestamps();

            $table->foreign('licence_id')->references('id')->on('licences')->cascadeOnDelete();
        });

        Schema::create('licence_transfers', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('licence_id');
            $table->uuid('from_installation_id');
            $table->uuid('to_installation_id')->nullable();
            $table->string('transfer_type', 32);
            $table->string('status', 32);
            $table->text('reason');
            $table->string('approved_by_vendor_user_id', 64)->nullable();
            $table->timestampTz('completed_at')->nullable();
            $table->timestamps();

            $table->foreign('licence_id')->references('id')->on('licences')->cascadeOnDelete();
        });

        Schema::create('software_releases', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('version', 32);
            $table->string('release_channel', 16)->default('stable');
            $table->string('platform', 32);
            $table->string('artifact_r2_key');
            $table->string('sha256', 64);
            $table->text('manifest_signature_b64');
            $table->text('release_notes_md')->nullable();
            $table->string('min_supported_os', 64);
            $table->timestampTz('published_at');
            $table->timestamps();

            $table->unique(['version', 'release_channel', 'platform']);
        });

        Schema::create('licensing_audit_logs', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('institution_id')->nullable();
            $table->uuid('licence_id')->nullable();
            $table->string('event_type', 48);
            $table->string('actor_type', 32);
            $table->string('actor_identifier', 128)->nullable();
            $table->json('metadata');
            $table->timestampTz('occurred_at');
        });

        Schema::create('idempotency_keys', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('idempotency_key', 128);
            $table->string('endpoint', 128);
            $table->integer('status_code');
            $table->json('response_json');
            $table->timestamps();

            $table->unique(['idempotency_key', 'endpoint']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('idempotency_keys');
        Schema::dropIfExists('licensing_audit_logs');
        Schema::dropIfExists('software_releases');
        Schema::dropIfExists('licence_transfers');
        Schema::dropIfExists('licence_installations');
        Schema::dropIfExists('licence_modules');
        Schema::dropIfExists('licences');
        Schema::dropIfExists('institutions');
    }
};
