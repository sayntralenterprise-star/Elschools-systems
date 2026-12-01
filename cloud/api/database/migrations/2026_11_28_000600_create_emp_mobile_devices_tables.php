<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mobile_devices', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('institution_id');
            $table->string('user_identifier', 128);
            $table->string('role', 32);
            $table->string('platform', 32); // mobile-android | mobile-ios
            $table->string('device_fingerprint', 128);
            $table->string('device_label', 128)->nullable();
            $table->string('push_provider', 16)->nullable(); // fcm | apns
            $table->string('push_token', 512)->nullable();
            $table->string('status', 24)->default('active'); // active | revoked | wiped
            $table->boolean('wipe_required')->default(false);
            $table->string('revoked_reason', 255)->nullable();
            $table->timestampTz('last_seen_at')->nullable();
            $table->timestampTz('revoked_at')->nullable();
            $table->timestampTz('wiped_at')->nullable();
            $table->timestamps();

            $table->index(['institution_id', 'status']);
            $table->unique(['institution_id', 'device_fingerprint']);
            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });

        Schema::create('mobile_child_access_audits', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('institution_id');
            $table->uuid('mobile_device_id')->nullable();
            $table->string('actor_user_identifier', 128);
            $table->string('role', 32);
            $table->string('action', 64);
            $table->unsignedInteger('records_count')->default(0);
            $table->timestampTz('occurred_at');

            $table->index(['institution_id', 'occurred_at']);
            $table->foreign('institution_id')->references('id')->on('institutions')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mobile_child_access_audits');
        Schema::dropIfExists('mobile_devices');
    }
};
