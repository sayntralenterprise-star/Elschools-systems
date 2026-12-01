<?php

declare(strict_types=1);

namespace App\Licensing\Http\Controllers;

use App\Institutions\Models\Institution;
use App\Institutions\Services\InstitutionService;
use App\Licensing\Models\IdempotencyKey;
use App\Licensing\Models\Licence;
use App\Licensing\Services\LicensingService;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use Illuminate\Support\Str;

final class LicensingController extends Controller
{
    public function __construct(
        private readonly InstitutionService $institutionService,
        private readonly LicensingService $licensingService,
    ) {}

    public function createInstitutionWithLicence(Request $request): JsonResponse
    {
        /** @var array{
         *   name: string,
         *   country_code?: string,
         *   contact_email?: string|null,
         *   contact_phone?: string|null,
         *   edition: string,
         *   student_capacity: int,
         *   max_installations?: int,
         *   modules?: array<int, string>
         * } $validated */
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'country_code' => ['sometimes', 'string', 'size:2'],
            'contact_email' => ['nullable', 'email'],
            'contact_phone' => ['nullable', 'string', 'max:64'],
            'edition' => ['required', 'string', 'in:early_childhood,primary,secondary,higher_ed,institution_suite'],
            'student_capacity' => ['required', 'integer', 'min:1'],
            'max_installations' => ['sometimes', 'integer', 'min:1'],
            'modules' => ['sometimes', 'array'],
        ]);

        $institution = $this->institutionService->createInstitution($validated);
        $issued = $this->licensingService->issueLicence($institution, $validated);

        return response()->json([
            'institution' => $institution,
            'licence' => $issued['licence'],
            'plain_licence_key' => $issued['plain_licence_key'],
        ], 201);
    }

    public function getInstitutionPortalOverview(string $institutionId): JsonResponse
    {
        /** @var Institution|null $institution */
        $institution = Institution::query()
            ->where('id', $institutionId)
            ->orWhere('institution_code', $institutionId)
            ->first();

        if ($institution === null) {
            return $this->errorResponse('NOT_FOUND', 'Institution not found.', 404);
        }

        $licences = Licence::query()
            ->with(['modules', 'installations', 'transfers'])
            ->where('institution_id', $institution->id)
            ->get();

        return response()->json([
            'institution' => $institution,
            'licences' => $licences,
        ]);
    }

    public function activateOnline(Request $request): JsonResponse
    {
        $idemKey = (string) $request->header('Idempotency-Key', '');
        if ($idemKey !== '') {
            /** @var IdempotencyKey|null $existing */
            $existing = IdempotencyKey::query()
                ->where('idempotency_key', $idemKey)
                ->where('endpoint', 'licensing.activate')
                ->first();
            if ($existing !== null) {
                return response()->json($existing->response_json, $existing->status_code);
            }
        }

        /** @var array{
         *   licence_key: string,
         *   institution_name: string,
         *   installation_id: string,
         *   device_fingerprint_hash: string,
         *   machine_label?: string|null
         * } $validated */
        $validated = $request->validate([
            'licence_key' => ['required', 'string'],
            'institution_name' => ['required', 'string'],
            'installation_id' => ['required', 'uuid'],
            'device_fingerprint_hash' => ['required', 'string'],
            'machine_label' => ['nullable', 'string', 'max:255'],
        ]);

        try {
            $result = $this->licensingService->activateOnline(
                $validated['licence_key'],
                $validated['institution_name'],
                $validated['installation_id'],
                $validated['device_fingerprint_hash'],
                $validated['machine_label'] ?? null,
            );

            if ($idemKey !== '') {
                IdempotencyKey::query()->create([
                    'id' => (string) Str::uuid(),
                    'idempotency_key' => $idemKey,
                    'endpoint' => 'licensing.activate',
                    'status_code' => 200,
                    'response_json' => $result,
                ]);
            }

            return response()->json($result, 200);
        } catch (DomainException $e) {
            $status = str_contains($e->getMessage(), 'slot') ? 409 : 403;

            return $this->errorResponse('ACTIVATION_REJECTED', $e->getMessage(), $status);
        }
    }

    public function activateOffline(Request $request): JsonResponse
    {
        /** @var array{request_payload_json: string} $validated */
        $validated = $request->validate([
            'request_payload_json' => ['required', 'string'],
        ]);

        $decoded = json_decode($validated['request_payload_json'], true);
        if (! is_array($decoded)
            || empty($decoded['licence_key'])
            || empty($decoded['institution_name'])
            || empty($decoded['installation_id'])
            || empty($decoded['device_fingerprint_hash'])
        ) {
            return $this->errorResponse('INVALID_REQUEST_FILE', 'Malformed .emp-req payload.', 400);
        }

        try {
            $envelope = $this->licensingService->activateOffline([
                'licence_key' => (string) $decoded['licence_key'],
                'institution_name' => (string) $decoded['institution_name'],
                'installation_id' => (string) $decoded['installation_id'],
                'device_fingerprint_hash' => (string) $decoded['device_fingerprint_hash'],
                'machine_label' => isset($decoded['machine_label']) ? (string) $decoded['machine_label'] : null,
            ]);

            return response()->json($envelope, 200);
        } catch (DomainException $e) {
            return $this->errorResponse('OFFLINE_ACTIVATION_REJECTED', $e->getMessage(), 403);
        }
    }

    public function requestTransfer(Request $request): JsonResponse
    {
        /** @var array{
         *   licence_id: string,
         *   from_installation_id: string,
         *   transfer_type: string,
         *   reason: string
         * } $validated */
        $validated = $request->validate([
            'licence_id' => ['required', 'string'],
            'from_installation_id' => ['required', 'uuid'],
            'transfer_type' => ['required', 'string', 'in:voluntary_release,damaged_pc_recovery'],
            'reason' => ['required', 'string', 'max:1000'],
        ]);

        try {
            $transfer = $this->licensingService->requestTransfer(
                $validated['licence_id'],
                $validated['from_installation_id'],
                $validated['transfer_type'],
                $validated['reason'],
            );

            return response()->json([
                'transfer_id' => $transfer->id,
                'status' => $transfer->status,
            ], 202);
        } catch (DomainException $e) {
            return $this->errorResponse('TRANSFER_REJECTED', $e->getMessage(), 403);
        }
    }

    public function approveTransfer(Request $request, string $transferId): JsonResponse
    {
        /** @var array{vendor_user_id: string} $validated */
        $validated = $request->validate([
            'vendor_user_id' => ['required', 'string', 'max:64'],
        ]);

        try {
            $transfer = $this->licensingService->approveDamagedTransfer(
                $transferId,
                $validated['vendor_user_id'],
            );

            return response()->json([
                'transfer_id' => $transfer->id,
                'status' => $transfer->status,
            ], 200);
        } catch (DomainException $e) {
            return $this->errorResponse('TRANSFER_APPROVAL_FAILED', $e->getMessage(), 400);
        }
    }

    public function getEntitlements(Request $request): JsonResponse
    {
        $licenceId = (string) $request->query('licence_id', '');
        if ($licenceId === '') {
            return $this->errorResponse('VALIDATION_ERROR', 'Query parameter licence_id is required.', 422);
        }

        try {
            return response()->json($this->licensingService->getEntitlements($licenceId), 200);
        } catch (DomainException $e) {
            return $this->errorResponse('NOT_FOUND', $e->getMessage(), 404);
        }
    }

    private function errorResponse(string $code, string $message, int $status): JsonResponse
    {
        return response()->json([
            'code' => $code,
            'message' => $message,
            'request_id' => (string) Str::uuid(),
        ], $status);
    }
}
