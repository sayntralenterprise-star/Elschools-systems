<?php

declare(strict_types=1);

namespace App\Updates\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $version
 * @property string $release_channel
 * @property string $platform
 * @property string $key_id
 * @property string $artifact_r2_key
 * @property string $download_url
 * @property string $sha256
 * @property int $size_bytes
 * @property string|null $manifest_signature_b64
 * @property string|null $release_notes_md
 * @property string $min_supported_os
 * @property int $min_schema_version
 * @property Carbon $published_at
 * @property bool $is_yanked
 */
final class SoftwareRelease extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'version',
        'release_channel',
        'platform',
        'key_id',
        'artifact_r2_key',
        'download_url',
        'sha256',
        'size_bytes',
        'manifest_signature_b64',
        'release_notes_md',
        'min_supported_os',
        'min_schema_version',
        'published_at',
        'is_yanked',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'size_bytes' => 'integer',
            'min_schema_version' => 'integer',
            'published_at' => 'datetime',
            'is_yanked' => 'boolean',
        ];
    }
}
