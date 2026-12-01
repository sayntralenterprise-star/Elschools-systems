<?php

declare(strict_types=1);

namespace App\AI\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property string $id
 * @property string $institution_id
 * @property string $document_title
 * @property string $edition_domain
 * @property int $chunk_index
 * @property string $content_text
 * @property array<int, float> $embedding_json
 */
final class AiKnowledgeChunk extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'id',
        'institution_id',
        'document_title',
        'edition_domain',
        'chunk_index',
        'content_text',
        'embedding_json',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'chunk_index' => 'integer',
            'embedding_json' => 'array',
        ];
    }
}
