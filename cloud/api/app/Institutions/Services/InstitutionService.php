<?php

declare(strict_types=1);

namespace App\Institutions\Services;

use App\Institutions\Models\Institution;
use Illuminate\Support\Str;

final class InstitutionService
{
    /**
     * @param  array{name: string, country_code?: string, contact_email?: string|null, contact_phone?: string|null}  $data
     */
    public function createInstitution(array $data): Institution
    {
        $seq = Institution::query()->count() + 1;
        $code = sprintf('INST-%06d', $seq);

        while (Institution::query()->where('institution_code', $code)->exists()) {
            $seq++;
            $code = sprintf('INST-%06d', $seq);
        }

        return Institution::query()->create([
            'id' => (string) Str::uuid(),
            'institution_code' => $code,
            'name' => trim($data['name']),
            'country_code' => strtoupper($data['country_code'] ?? 'UG'),
            'contact_email' => $data['contact_email'] ?? null,
            'contact_phone' => $data['contact_phone'] ?? null,
        ]);
    }
}
