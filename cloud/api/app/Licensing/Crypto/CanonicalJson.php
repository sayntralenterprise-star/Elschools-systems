<?php

declare(strict_types=1);

namespace App\Licensing\Crypto;

use InvalidArgumentException;

final class CanonicalJson
{
    /**
     * Produces deterministic key-sorted compact UTF-8 JSON matching Rust `canonical_certificate_json`.
     *
     * @param  array<string, mixed>  $data
     */
    public static function encode(array $data): string
    {
        $normalized = self::sortRecursive($data);
        $json = json_encode($normalized, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if ($json === false) {
            throw new InvalidArgumentException('Failed to encode canonical JSON: '.json_last_error_msg());
        }

        return $json;
    }

    private static function sortRecursive(mixed $value): mixed
    {
        if (! is_array($value)) {
            return $value;
        }

        if (array_is_list($value)) {
            return array_map(static fn (mixed $item): mixed => self::sortRecursive($item), $value);
        }

        ksort($value, SORT_STRING);
        foreach ($value as $k => $v) {
            $value[$k] = self::sortRecursive($v);
        }

        return $value;
    }
}
