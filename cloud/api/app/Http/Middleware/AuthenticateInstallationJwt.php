<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Licensing\Crypto\InstallationJwt;
use App\Mobile\Models\MobileDevice;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

final class AuthenticateInstallationJwt
{
    public function handle(Request $request, Closure $next): Response
    {
        $header = (string) $request->header('Authorization', '');
        if (! str_starts_with($header, 'Bearer ')) {
            return response()->json([
                'code' => 'UNAUTHORIZED',
                'message' => 'Missing Bearer installation JWT.',
                'request_id' => (string) Str::uuid(),
            ], 401);
        }

        $token = trim(substr($header, 7));
        $claims = InstallationJwt::verify($token);
        if ($claims === null || empty($claims['inst']) || empty($claims['sub'])) {
            return response()->json([
                'code' => 'INVALID_TOKEN',
                'message' => 'Invalid or expired installation JWT.',
                'request_id' => (string) Str::uuid(),
            ], 401);
        }

        // MOB-006: Enforce instant remote revocation & wipe mandate on bound mobile devices
        if (! empty($claims['dev'])) {
            /** @var MobileDevice|null $device */
            $device = MobileDevice::query()->find((string) $claims['dev']);
            $isWipeAck = str_ends_with($request->path(), '/wipe-ack');
            if ($device === null || ($device->status !== 'active' && ! $isWipeAck)) {
                return response()->json([
                    'code' => 'DEVICE_REVOKED',
                    'message' => 'This mobile device has been remotely revoked by your school administrator.',
                    'wipe_required' => true,
                    'request_id' => (string) Str::uuid(),
                ], 401);
            }
        }

        $request->attributes->set('emp_jwt', $claims);

        return $next($request);
    }
}
