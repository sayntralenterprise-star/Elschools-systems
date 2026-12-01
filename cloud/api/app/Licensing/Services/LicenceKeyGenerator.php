<?php

declare(strict_types=1);

namespace App\Licensing\Services;

final class LicenceKeyGenerator
{
    private const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

    public static function generate(string $countryCode = 'UG'): string
    {
        $cc = strtoupper(substr(preg_replace('/[^A-Za-z]/', '', $countryCode) ?: 'UG', 0, 2));
        $segments = [];
        for ($s = 0; $s < 3; $s++) {
            $chunk = '';
            for ($i = 0; $i < 4; $i++) {
                $chunk .= self::ALPHABET[random_int(0, 31)];
            }
            $segments[] = $chunk;
        }

        return sprintf('EMP-%s-%s', $cc, implode('-', $segments));
    }

    public static function hashKey(string $plainKey): string
    {
        $normalized = strtoupper(trim($plainKey));
        $pepper = (string) config('emp.licensing.key_pepper');

        return hash_hmac('sha256', $normalized, $pepper);
    }
}
