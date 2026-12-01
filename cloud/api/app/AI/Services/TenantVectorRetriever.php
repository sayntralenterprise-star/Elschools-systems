<?php

declare(strict_types=1);

namespace App\AI\Services;

use App\AI\Models\AiKnowledgeChunk;
use Illuminate\Support\Str;

/**
 * Tenant-isolated RAG vector retrieval (AI-003).
 * Every index and search query strictly partitions chunks by institution_id.
 */
final class TenantVectorRetriever
{
    private const DIMENSIONS = 24;

    /**
     * @return array<int, float>
     */
    public function embedText(string $text): array
    {
        $vec = array_fill(0, self::DIMENSIONS, 0.0);
        $tokens = preg_split('/[^a-z0-9]+/', strtolower($text), -1, PREG_SPLIT_NO_EMPTY);
        if ($tokens === false || $tokens === []) {
            return $vec;
        }

        foreach ($tokens as $tok) {
            $hash = crc32($tok);
            $idx = (int) ($hash % self::DIMENSIONS);
            $vec[$idx] += 1.0;
        }

        $norm = sqrt(array_sum(array_map(static fn (float $v): float => $v * $v, $vec)));
        if ($norm > 0.0) {
            foreach ($vec as $i => $v) {
                $vec[$i] = round($v / $norm, 6);
            }
        }

        return $vec;
    }

    /**
     * @return array<int, AiKnowledgeChunk>
     */
    public function indexDocument(
        string $institutionId,
        string $documentTitle,
        string $editionDomain,
        string $content,
    ): array {
        $chunks = preg_split('/\R{2,}/', trim($content), -1, PREG_SPLIT_NO_EMPTY);
        if ($chunks === false || $chunks === []) {
            $chunks = [trim($content)];
        }

        $created = [];
        foreach ($chunks as $idx => $chunkText) {
            $clean = trim($chunkText);
            if ($clean === '') {
                continue;
            }
            /** @var AiKnowledgeChunk $row */
            $row = AiKnowledgeChunk::query()->create([
                'id' => (string) Str::uuid(),
                'institution_id' => $institutionId,
                'document_title' => $documentTitle,
                'edition_domain' => $editionDomain,
                'chunk_index' => $idx,
                'content_text' => $clean,
                'embedding_json' => $this->embedText($clean),
            ]);
            $created[] = $row;
        }

        return $created;
    }

    /**
     * @return array<int, array{document_title: string, content_text: string, score: float}>
     */
    public function search(
        string $institutionId,
        string $editionDomain,
        string $queryText,
        int $limit = 3,
    ): array {
        $qVec = $this->embedText($queryText);

        $rows = AiKnowledgeChunk::query()
            ->where('institution_id', $institutionId)
            ->where(function ($q) use ($editionDomain): void {
                $q->where('edition_domain', $editionDomain)
                    ->orWhere('edition_domain', 'all');
            })
            ->get();

        $scored = [];
        foreach ($rows as $row) {
            /** @var AiKnowledgeChunk $row */
            $score = $this->cosine($qVec, (array) $row->embedding_json);
            if ($score > 0.0) {
                $scored[] = [
                    'document_title' => $row->document_title,
                    'content_text' => $row->content_text,
                    'score' => round($score, 4),
                ];
            }
        }

        usort($scored, static fn (array $a, array $b): int => $b['score'] <=> $a['score']);

        return array_slice($scored, 0, $limit);
    }

    /**
     * @param  array<int, float>  $a
     * @param  array<int, float>  $b
     */
    private function cosine(array $a, array $b): float
    {
        $dot = 0.0;
        $count = min(count($a), count($b));
        for ($i = 0; $i < $count; $i++) {
            $dot += $a[$i] * (float) $b[$i];
        }

        return $dot;
    }
}
