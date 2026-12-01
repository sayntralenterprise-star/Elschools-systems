<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('software_releases', function (Blueprint $table): void {
            $table->string('key_id', 64)->default('emp-upd-ed25519-dev-01')->after('platform');
            $table->string('download_url', 512)->default('')->after('artifact_r2_key');
            $table->unsignedBigInteger('size_bytes')->default(0)->after('sha256');
            $table->unsignedInteger('min_schema_version')->default(1)->after('min_supported_os');
            $table->boolean('is_yanked')->default(false)->after('published_at');
        });
    }

    public function down(): void
    {
        Schema::table('software_releases', function (Blueprint $table): void {
            $table->dropColumn([
                'key_id',
                'download_url',
                'size_bytes',
                'min_schema_version',
                'is_yanked',
            ]);
        });
    }
};
