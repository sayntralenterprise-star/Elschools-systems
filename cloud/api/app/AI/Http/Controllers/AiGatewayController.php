<?php

declare(strict_types=1);

namespace App\AI\Http\Controllers;

use App\AI\Services\AiGatewayService;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use Illuminate\Support\Str;

final class AiGatewayController extends Controller
{
    public function __construct(
        private readonly AiGatewayService $gateway,
    ) {}

    public function estimate(Request $request): JsonResponse
    {
        $claims = $this->claims($request);
        /** @var array{
         *   agent_code: string,
         *   edition_domain: string,
         *   prompt: string,
         *   structured_context_json?: array<string, mixed>
         * } $validated */
        $validated = $request->validate([
            'agent_code' => ['required', 'string', 'in:academic,finance,admin,communication,teaching,reporting'],
            'edition_domain' => ['required', 'string', 'in:early_childhood,primary,secondary,higher_ed'],
            'prompt' => ['required', 'string', 'max:8000'],
            'structured_context_json' => ['sometimes', 'array'],
        ]);

        try {
            return response()->json($this->gateway->estimate(
                (string) $claims['inst'],
                (string) ($claims['role'] ?? 'desktop_primary'),
                $validated['agent_code'],
                $validated['prompt'],
                (array) ($validated['structured_context_json'] ?? []),
            ));
        } catch (DomainException $e) {
            return $this->errorFromDomain($e, 402);
        }
    }

    public function query(Request $request): JsonResponse
    {
        $claims = $this->claims($request);
        /** @var array{
         *   agent_code: string,
         *   edition_domain: string,
         *   prompt: string,
         *   structured_context_json?: array<string, mixed>,
         *   user_consented: bool,
         *   child_privacy_acknowledged?: bool
         * } $validated */
        $validated = $request->validate([
            'agent_code' => ['required', 'string', 'in:academic,finance,admin,communication,teaching,reporting'],
            'edition_domain' => ['required', 'string', 'in:early_childhood,primary,secondary,higher_ed'],
            'prompt' => ['required', 'string', 'max:8000'],
            'structured_context_json' => ['sometimes', 'array'],
            'user_consented' => ['required', 'boolean'],
            'child_privacy_acknowledged' => ['sometimes', 'boolean'],
        ]);

        try {
            $res = $this->gateway->query(
                (string) $claims['inst'],
                (string) $claims['sub'],
                (string) ($claims['role'] ?? 'desktop_primary'),
                $validated['agent_code'],
                $validated['edition_domain'],
                $validated['prompt'],
                (array) ($validated['structured_context_json'] ?? []),
                (bool) $validated['user_consented'],
                (bool) ($validated['child_privacy_acknowledged'] ?? false),
                $request->header('Idempotency-Key'),
            );

            return response()->json($res, 200);
        } catch (DomainException $e) {
            return $this->errorFromDomain($e, 402);
        }
    }

    public function balance(Request $request): JsonResponse
    {
        $claims = $this->claims($request);

        return response()->json($this->gateway->getBalance((string) $claims['inst']));
    }

    public function updatePolicy(Request $request): JsonResponse
    {
        $claims = $this->claims($request);
        $role = (string) ($claims['role'] ?? 'desktop_primary');
        if (! in_array($role, ['desktop_primary', 'owner_director', 'admin_registrar'], true)) {
            return $this->errorResponse('FORBIDDEN', 'Only school administrators can update AI spend policy.', 403);
        }

        /** @var array{monthly_credit_cap?: int|null, early_childhood_strict_mode?: bool} $validated */
        $validated = $request->validate([
            'monthly_credit_cap' => ['nullable', 'integer', 'min:1'],
            'early_childhood_strict_mode' => ['sometimes', 'boolean'],
        ]);

        $policy = $this->gateway->updateSpendPolicy(
            (string) $claims['inst'],
            $validated['monthly_credit_cap'] ?? null,
            (bool) ($validated['early_childhood_strict_mode'] ?? true),
        );

        return response()->json($policy);
    }

    public function usage(Request $request): JsonResponse
    {
        $claims = $this->claims($request);

        return response()->json([
            'entries' => $this->gateway->listUsage((string) $claims['inst']),
        ]);
    }

    public function indexKnowledge(Request $request): JsonResponse
    {
        $claims = $this->claims($request);
        /** @var array{document_title: string, edition_domain: string, content: string} $validated */
        $validated = $request->validate([
            'document_title' => ['required', 'string', 'max:255'],
            'edition_domain' => ['required', 'string', 'in:early_childhood,primary,secondary,higher_ed,all'],
            'content' => ['required', 'string', 'max:50000'],
        ]);

        return response()->json(
            $this->gateway->indexKnowledge(
                (string) $claims['inst'],
                $validated['document_title'],
                $validated['edition_domain'],
                $validated['content'],
            ),
            201,
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function claims(Request $request): array
    {
        /** @var array<string, mixed> $claims */
        $claims = (array) $request->attributes->get('emp_jwt', []);

        return $claims;
    }

    private function errorFromDomain(DomainException $e, int $fallback): JsonResponse
    {
        $code = (int) $e->getCode();
        $status = in_array($code, [400, 401, 402, 403, 404, 409, 422], true) ? $code : $fallback;

        return $this->errorResponse('AI_GATEWAY_REJECTED', $e->getMessage(), $status);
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
