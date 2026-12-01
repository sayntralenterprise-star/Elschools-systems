<?php

declare(strict_types=1);

namespace App\Licensing\Crypto;

use ParagonIE_Sodium_Compat;
use RuntimeException;

final class Ed25519Signer
{
    private string $keyId;

    private string $secretKey;

    private string $publicKey;

    public function __construct(?string $keyId = null, ?string $privateKeyB64 = null, ?string $publicKeyB64 = null)
    {
        $this->keyId = $keyId ?? (string) config('emp.licensing.key_id');
        $skB64 = $privateKeyB64 ?? (string) config('emp.licensing.private_key_b64');
        $pkB64 = $publicKeyB64 ?? (string) config('emp.licensing.public_key_b64');

        $sk = base64_decode($skB64, true);
        $pk = base64_decode($pkB64, true);

        if ($sk === false || strlen($sk) !== 64) {
            throw new RuntimeException('EMP Ed25519 private key must decode to 64 bytes.');
        }
        if ($pk === false || strlen($pk) !== 32) {
            throw new RuntimeException('EMP Ed25519 public key must decode to 32 bytes.');
        }

        $this->secretKey = $sk;
        $this->publicKey = $pk;
    }

    public function keyId(): string
    {
        return $this->keyId;
    }

    /**
     * @param  array<string, mixed>  $certificate
     * @return array{certificate: array<string, mixed>, signature: string}
     */
    public function signCertificate(array $certificate): array
    {
        $certificate['key_id'] = $this->keyId;
        $canonical = CanonicalJson::encode($certificate);
        $rawSignature = ParagonIE_Sodium_Compat::crypto_sign_detached($canonical, $this->secretKey);

        return [
            'certificate' => $certificate,
            'signature' => base64_encode($rawSignature),
        ];
    }

    /**
     * @param  array{certificate: array<string, mixed>, signature: string}  $envelope
     */
    public function verifyEnvelope(array $envelope): bool
    {
        $sig = base64_decode($envelope['signature'], true);
        if ($sig === false || strlen($sig) !== 64) {
            return false;
        }
        $canonical = CanonicalJson::encode($envelope['certificate']);

        return ParagonIE_Sodium_Compat::crypto_sign_verify_detached($sig, $canonical, $this->publicKey);
    }
}
