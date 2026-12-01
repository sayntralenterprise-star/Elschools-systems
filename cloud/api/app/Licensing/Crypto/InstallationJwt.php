<?php

declare(strict_types=1);

namespace App\Licensing\Crypto;

use RuntimeException;

final class InstallationJwt
{
    /**
     * @param  array<string, mixed>  $claims
     */
    public static function issue(array $claims, ?int $ttlSeconds = null): string
    {
        $secret = (string) config('emp.auth.jwt_secret', '');
        if ($secret === '') {
            throw new RuntimeException('EMP JWT secret is not configured.');
        }

        $now = time();
        $ttl = $ttlSeconds ?? (int) config('emp.auth.jwt_ttl_seconds', 2_592_000);
        $payload = array_merge($claims, [
            'iat' => $now,
            'exp' => $now + $ttl,
        ]);

        $headerB64 = self::base64UrlEncode((string) json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
        $payloadB64 = self::base64UrlEncode((string) json_encode($payload, JSON_UNESCAPED_SLASHES));
        $signingInput = $headerB64.'.'.$payloadB64;
        $sig = hash_hmac('sha256', $signingInput, $secret, true);

        return $signingInput.'.'.self::base64UrlEncode($sig);
    }

    /**
     * @return array<string, mixed>|null
     */
    public static function verify(string $token): ?array
    {
        $secret = (string) config('emp.auth.jwt_secret', '');
        if ($secret === '') {
            return null;
        }

        $parts = explode('.', trim($token));
        if (count($parts) !== 3) {
            return null;
        }

        [$headerB64, $payloadB64, $sigB64] = $parts;
        $headerJson = self::base64UrlDecode($headerB64);
        $payloadJson = self::base64UrlDecode($payloadB64);
        $sig = self::base64UrlDecode($sigB64);
        if ($headerJson === null || $payloadJson === null || $sig === null) {
            return null;
        }

        $header = json_decode($headerJson, true);
        $payload = json_decode($payloadJson, true);
        if (! is_array($header) || ! is_array($payload) || ($header['alg'] ?? null) !== 'HS256') {
            return null;
        }

        $expected = hash_hmac('sha256', $headerB64.'.'.$payloadB64, $secret, true);
        if (! hash_equals($expected, $sig)) {
            return null;
        }

        $exp = isset($payload['exp']) ? (int) $payload['exp'] : 0;
        if ($exp < time()) {
            return null;
        }

        return $payload;
    }

    private static function base64UrlEncode(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $encoded): ?string
    {
        $pad = strlen($encoded) % 4;
        if ($pad > 0) {
            $encoded .= str_repeat('=', 4 - $pad);
        }
        $decoded = base64_decode(strtr($encoded, '-_', '+/'), true);

        return $decoded === false ? null : $decoded;
    }
}
