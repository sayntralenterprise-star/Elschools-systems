<?php

declare(strict_types=1);

namespace App\Storage\Services;

use DomainException;

/**
 * Generates AWS-SigV4-compatible presigned URLs strictly targeting Cloudflare R2.
 * Explicitly rejects any AWS S3 endpoint (enforcing zero AWS S3 dependency).
 */
final class CloudflareR2Presigner
{
    public function presignObject(
        string $method,
        string $objectKey,
        ?int $ttlSeconds = null,
    ): string {
        $endpoint = rtrim((string) config('emp.r2.endpoint', ''), '/');
        if ($endpoint === '' || str_contains(strtolower($endpoint), 'amazonaws.com')) {
            throw new DomainException('Cloudflare R2 endpoint is required; AWS S3 endpoints are prohibited.');
        }

        $parsed = parse_url($endpoint);
        if (! is_array($parsed) || empty($parsed['host']) || empty($parsed['scheme'])) {
            throw new DomainException('Invalid Cloudflare R2 endpoint URL.');
        }

        $bucket = trim((string) config('emp.r2.bucket', 'emp-school-cloud'), '/');
        $accessKey = (string) config('emp.r2.access_key_id', '');
        $secretKey = (string) config('emp.r2.secret_access_key', '');
        $ttl = $ttlSeconds ?? (int) config('emp.r2.presign_ttl_seconds', 900);

        $cleanKey = ltrim($objectKey, '/');
        $host = (string) $parsed['host'];
        $encodedPath = '/'.rawurlencode($bucket).'/'.implode('/', array_map('rawurlencode', explode('/', $cleanKey)));

        $now = gmdate('Ymd\THis\Z');
        $date = substr($now, 0, 8);
        $scope = "{$date}/auto/s3/aws4_request";

        $query = [
            'X-Amz-Algorithm' => 'AWS4-HMAC-SHA256',
            'X-Amz-Credential' => "{$accessKey}/{$scope}",
            'X-Amz-Date' => $now,
            'X-Amz-Expires' => (string) $ttl,
            'X-Amz-SignedHeaders' => 'host',
        ];
        ksort($query, SORT_STRING);
        $canonicalQuery = http_build_query($query, '', '&', PHP_QUERY_RFC3986);

        $canonicalHeaders = "host:{$host}\n";
        $canonicalRequest = implode("\n", [
            strtoupper($method),
            $encodedPath,
            $canonicalQuery,
            $canonicalHeaders,
            'host',
            'UNSIGNED-PAYLOAD',
        ]);

        $stringToSign = implode("\n", [
            'AWS4-HMAC-SHA256',
            $now,
            $scope,
            hash('sha256', $canonicalRequest),
        ]);

        $kDate = hash_hmac('sha256', $date, 'AWS4'.$secretKey, true);
        $kRegion = hash_hmac('sha256', 'auto', $kDate, true);
        $kService = hash_hmac('sha256', 's3', $kRegion, true);
        $kSigning = hash_hmac('sha256', 'aws4_request', $kService, true);
        $signature = hash_hmac('sha256', $stringToSign, $kSigning);

        return "{$parsed['scheme']}://{$host}{$encodedPath}?{$canonicalQuery}&X-Amz-Signature={$signature}";
    }
}
