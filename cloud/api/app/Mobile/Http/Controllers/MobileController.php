<?php

declare(strict_types=1);

namespace App\Mobile\Http\Controllers;

use App\Mobile\Services\MobileDeviceService;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use Illuminate\Support\Str;

final class MobileController extends Controller
{
    public function __construct(
        private readonly MobileDeviceService $mobile,
    ) {}

    public function registerDevice(Request $request): JsonResponse
    {
        /** @var array{
         *   institution_id: string,
         *   device_fingerprint: string,
         *   platform: string,
         *   role: string,
         *   user_identifier: string,
         *   device_label?: string|null
         * } $validated */
        $validated = $request->validate([
            'institution_id' => ['required', 'uuid'],
            'device_fingerprint' => ['required', 'string', 'max:128'],
            'platform' => ['required', 'string', 'in:mobile-android,mobile-ios'],
            'role' => ['required', 'string', 'max:32'],
            'user_identifier' => ['required', 'string', 'max:128'],
            'device_label' => ['nullable', 'string', 'max:128'],
        ]);

        try {
            $res = $this->mobile->registerDevice(
                $validated['institution_id'],
                $validated['device_fingerprint'],
                $validated['platform'],
                $validated['role'],
                $validated['user_identifier'],
                $validated['device_label'] ?? null,
            );

            return response()->json($res, 201);
        } catch (DomainException $e) {
            return $this->errorFrom($e, 403);
        }
    }

    public function listDevices(Request $request): JsonResponse
    {
        $claims = $this->claims($request);

        return response()->json($this->mobile->listDevicesAndAudits((string) $claims['inst']));
    }

    public function revokeDevice(Request $request, string $deviceId): JsonResponse
    {
        $claims = $this->claims($request);
        /** @var array{reason: string} $validated */
        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:255'],
        ]);

        try {
            $device = $this->mobile->revokeDevice(
                (string) $claims['inst'],
                $deviceId,
                (string) ($claims['role'] ?? 'desktop_primary'),
                (string) ($claims['uid'] ?? $claims['sub']),
                $validated['reason'],
            );

            return response()->json([
                'device_id' => $device->id,
                'status' => $device->status,
                'wipe_required' => $device->wipe_required,
            ]);
        } catch (DomainException $e) {
            return $this->errorFrom($e, 403);
        }
    }

    public function wipeAck(Request $request, string $deviceId): JsonResponse
    {
        $claims = $this->claims($request);
        try {
            $device = $this->mobile->acknowledgeWipe((string) $claims['inst'], $deviceId);

            return response()->json([
                'device_id' => $device->id,
                'status' => $device->status,
                'wipe_required' => $device->wipe_required,
            ]);
        } catch (DomainException $e) {
            return $this->errorFrom($e, 404);
        }
    }

    public function registerPush(Request $request): JsonResponse
    {
        $claims = $this->claims($request);
        $deviceId = (string) ($claims['dev'] ?? $claims['sub']);
        /** @var array{push_provider: string, push_token: string} $validated */
        $validated = $request->validate([
            'push_provider' => ['required', 'string', 'in:fcm,apns'],
            'push_token' => ['required', 'string', 'max:512'],
        ]);

        try {
            $device = $this->mobile->registerPushToken(
                (string) $claims['inst'],
                $deviceId,
                $validated['push_provider'],
                $validated['push_token'],
            );

            return response()->json([
                'device_id' => $device->id,
                'push_provider' => $device->push_provider,
                'alert_mode' => 'generic_badge',
            ]);
        } catch (DomainException $e) {
            return $this->errorFrom($e, 404);
        }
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

    private function errorFrom(DomainException $e, int $fallback): JsonResponse
    {
        $code = (int) $e->getCode();
        $status = in_array($code, [400, 401, 402, 403, 404, 409, 422], true) ? $code : $fallback;

        return response()->json([
            'code' => 'MOBILE_REQUEST_REJECTED',
            'message' => $e->getMessage(),
            'request_id' => (string) Str::uuid(),
        ], $status);
    }
}
