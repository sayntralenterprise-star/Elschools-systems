<?php

declare(strict_types=1);

namespace App\Billing\Http\Controllers;

use App\Billing\Services\BillingService;
use App\Institutions\Models\Institution;
use App\Licensing\Crypto\InstallationJwt;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use Illuminate\Support\Str;

final class BillingController extends Controller
{
    public function __construct(
        private readonly BillingService $billing,
    ) {}

    public function packages(): JsonResponse
    {
        return response()->json([
            'packages' => $this->billing->listPackages(true),
        ]);
    }

    public function invoices(Request $request): JsonResponse
    {
        $institutionId = $this->resolveInstitutionId($request);
        if ($institutionId === null) {
            return $this->errorResponse('VALIDATION_ERROR', 'Provide Bearer JWT or institution_id query parameter.', 422);
        }

        return response()->json([
            'invoices' => $this->billing->listInvoices($institutionId),
        ]);
    }

    public function createInvoice(Request $request): JsonResponse
    {
        /** @var array{
         *   institution_id?: string,
         *   package_code: string,
         *   billing_period: string,
         *   payment_channel: string
         * } $validated */
        $validated = $request->validate([
            'institution_id' => ['sometimes', 'string'],
            'package_code' => ['required', 'string', 'max:64'],
            'billing_period' => ['required', 'string', 'in:monthly,annual,prepaid'],
            'payment_channel' => ['required', 'string', 'in:mobile_money,bank_transfer,card,manual'],
        ]);

        $institutionId = $this->resolveInstitutionId($request, $validated['institution_id'] ?? null);
        if ($institutionId === null) {
            return $this->errorResponse('VALIDATION_ERROR', 'Institution identifier is required.', 422);
        }

        try {
            $invoice = $this->billing->createInvoice(
                $institutionId,
                $validated['package_code'],
                $validated['billing_period'],
                $validated['payment_channel'],
                $request->header('Idempotency-Key'),
            );

            return response()->json($invoice, 201);
        } catch (DomainException $e) {
            $code = (int) $e->getCode();

            return $this->errorResponse('INVOICE_CREATION_FAILED', $e->getMessage(), $code >= 400 && $code < 500 ? $code : 400);
        }
    }

    public function subscriptions(Request $request): JsonResponse
    {
        $institutionId = $this->resolveInstitutionId($request);
        if ($institutionId === null) {
            return $this->errorResponse('VALIDATION_ERROR', 'Provide Bearer JWT or institution_id query parameter.', 422);
        }

        return response()->json([
            'subscriptions' => $this->billing->listSubscriptions($institutionId),
        ]);
    }

    public function webhook(Request $request, string $provider): JsonResponse
    {
        $rawBody = $request->getContent();
        $sig = (string) $request->header('X-Webhook-Signature', '');
        $ts = (int) $request->header('X-Webhook-Timestamp', '0');

        /** @var array<string, mixed> $payload */
        $payload = $request->json()->all();

        try {
            $res = $this->billing->handleWebhook($provider, $rawBody, $payload, $sig, $ts);

            return response()->json($res, 200);
        } catch (DomainException $e) {
            $code = (int) $e->getCode();

            return $this->errorResponse('WEBHOOK_REJECTED', $e->getMessage(), $code >= 400 && $code < 500 ? $code : 400);
        }
    }

    private function resolveInstitutionId(Request $request, ?string $explicitIdOrCode = null): ?string
    {
        $authHeader = (string) $request->header('Authorization', '');
        if (str_starts_with($authHeader, 'Bearer ')) {
            $claims = InstallationJwt::verify(trim(substr($authHeader, 7)));
            if ($claims !== null && ! empty($claims['inst'])) {
                return (string) $claims['inst'];
            }
        }

        $candidate = trim((string) ($explicitIdOrCode ?? $request->query('institution_id', '')));
        if ($candidate === '') {
            return null;
        }

        /** @var Institution|null $inst */
        $inst = Institution::query()
            ->where('id', $candidate)
            ->orWhere('institution_code', $candidate)
            ->first();

        return $inst?->id;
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
