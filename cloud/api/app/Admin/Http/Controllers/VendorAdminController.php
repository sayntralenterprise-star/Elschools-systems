<?php

declare(strict_types=1);

namespace App\Admin\Http\Controllers;

use App\Backups\Models\CloudBackup;
use App\Billing\Models\BillingInvoice;
use App\Billing\Services\BillingService;
use App\Institutions\Models\Institution;
use App\Licensing\Models\Licence;
use App\Licensing\Models\LicenceTransfer;
use App\Licensing\Models\LicensingAuditLog;
use App\Storage\Models\CloudDocument;
use App\Storage\Services\CloudStorageService;
use App\Subscriptions\Models\AiSubscription;
use App\Subscriptions\Models\CloudSubscription;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use Illuminate\Support\Str;

/**
 * Vendor Administration API enforcing ADM-002 (Zero School-Data Isolation),
 * vendor role RBAC, and MFA verification.
 */
final class VendorAdminController extends Controller
{
    /** @var list<string> */
    private const ALLOWED_ROLES = ['super_admin', 'finance_admin', 'support_agent', 'release_manager'];

    public function __construct(
        private readonly BillingService $billing,
        private readonly CloudStorageService $storage,
    ) {}

    public function dashboard(Request $request): JsonResponse
    {
        if ($err = $this->authorizeVendor($request, self::ALLOWED_ROLES)) {
            return $err;
        }

        $paidInvoices = BillingInvoice::query()->where('status', 'paid')->get();
        $packages = collect($this->billing->listPackages(false))->keyBy('code');

        $cloudRevenue = 0;
        $aiRevenue = 0;
        $bundleRevenue = 0;
        foreach ($paidInvoices as $inv) {
            /** @var BillingInvoice $inv */
            $pkg = $packages->get($inv->package_code);
            $cat = $pkg !== null ? $pkg->category : 'cloud';
            if ($cat === 'ai') {
                $aiRevenue += (int) $inv->total_minor;
            } elseif ($cat === 'bundle') {
                $bundleRevenue += (int) $inv->total_minor;
            } else {
                $cloudRevenue += (int) $inv->total_minor;
            }
        }

        $totalR2Bytes = (int) CloudBackup::query()->where('status', 'completed')->sum('ciphertext_size_bytes')
            + (int) CloudDocument::query()->where('status', 'completed')->sum('size_bytes');

        return response()->json([
            'institutions_count' => Institution::query()->count(),
            'active_licences_count' => Licence::query()->where('status', 'active')->count(),
            'active_cloud_customers_count' => CloudSubscription::query()->where('status', 'active')->count(),
            'active_ai_customers_count' => AiSubscription::query()->where('status', 'active')->count(),
            'pending_transfers_count' => LicenceTransfer::query()->where('status', 'pending_vendor_approval')->count(),
            'pending_invoices_count' => BillingInvoice::query()->where('status', 'pending_payment')->count(),
            'cloud_revenue_minor' => $cloudRevenue,
            'ai_revenue_minor' => $aiRevenue,
            'bundle_revenue_minor' => $bundleRevenue,
            'total_revenue_minor' => $cloudRevenue + $aiRevenue + $bundleRevenue,
            'total_r2_bytes_used' => $totalR2Bytes,
            'school_data_access' => 'isolated_zero_access',
        ]);
    }

    public function institutions(Request $request): JsonResponse
    {
        if ($err = $this->authorizeVendor($request, self::ALLOWED_ROLES)) {
            return $err;
        }

        $items = Institution::query()
            ->orderByDesc('created_at')
            ->get()
            ->map(function (Institution $inst): array {
                $licences = Licence::query()
                    ->with(['installations', 'transfers', 'modules'])
                    ->where('institution_id', $inst->id)
                    ->get();
                $usage = $this->storage->getUsage($inst->id);
                $subs = $this->billing->listSubscriptions($inst->id);

                return [
                    'institution' => $inst,
                    'licences' => $licences,
                    'subscriptions' => $subs,
                    'storage_usage' => $usage,
                ];
            })
            ->values()
            ->all();

        return response()->json(['items' => $items]);
    }

    public function invoices(Request $request): JsonResponse
    {
        if ($err = $this->authorizeVendor($request, ['super_admin', 'finance_admin', 'support_agent'])) {
            return $err;
        }

        return response()->json([
            'invoices' => $this->billing->listInvoices(null),
            'packages' => $this->billing->listPackages(false),
        ]);
    }

    public function verifyManualPayment(Request $request, string $invoiceId): JsonResponse
    {
        if ($err = $this->authorizeVendor($request, ['super_admin', 'finance_admin'])) {
            return $err;
        }

        /** @var array{vendor_user_id: string, reference_note: string} $validated */
        $validated = $request->validate([
            'vendor_user_id' => ['required', 'string', 'max:64'],
            'reference_note' => ['required', 'string', 'max:255'],
        ]);

        try {
            $invoice = $this->billing->verifyManualPayment(
                $invoiceId,
                $validated['vendor_user_id'],
                $validated['reference_note'],
            );

            return response()->json($invoice, 200);
        } catch (DomainException $e) {
            return $this->errorResponse('MANUAL_VERIFY_FAILED', $e->getMessage(), 400);
        }
    }

    public function refundInvoice(Request $request, string $invoiceId): JsonResponse
    {
        if ($err = $this->authorizeVendor($request, ['super_admin', 'finance_admin'])) {
            return $err;
        }

        /** @var array{vendor_user_id: string, reason: string} $validated */
        $validated = $request->validate([
            'vendor_user_id' => ['required', 'string', 'max:64'],
            'reason' => ['required', 'string', 'max:500'],
        ]);

        try {
            $invoice = $this->billing->refundInvoice(
                $invoiceId,
                $validated['vendor_user_id'],
                $validated['reason'],
            );

            return response()->json($invoice, 200);
        } catch (DomainException $e) {
            return $this->errorResponse('REFUND_FAILED', $e->getMessage(), 400);
        }
    }

    public function updatePackage(Request $request, string $code): JsonResponse
    {
        if ($err = $this->authorizeVendor($request, ['super_admin', 'finance_admin'])) {
            return $err;
        }

        /** @var array{monthly_price_minor?: int, annual_price_minor?: int, is_draft_pricing?: bool, is_active?: bool, vendor_user_id?: string} $validated */
        $validated = $request->validate([
            'monthly_price_minor' => ['sometimes', 'integer', 'min:0'],
            'annual_price_minor' => ['sometimes', 'integer', 'min:0'],
            'is_draft_pricing' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'vendor_user_id' => ['sometimes', 'string', 'max:64'],
        ]);

        $actor = (string) ($validated['vendor_user_id'] ?? $request->header('X-Vendor-Role', 'finance_admin'));
        unset($validated['vendor_user_id']);

        try {
            return response()->json($this->billing->updatePackage($code, $validated, $actor));
        } catch (DomainException $e) {
            return $this->errorResponse('PACKAGE_UPDATE_FAILED', $e->getMessage(), 404);
        }
    }

    public function auditLogs(Request $request): JsonResponse
    {
        if ($err = $this->authorizeVendor($request, self::ALLOWED_ROLES)) {
            return $err;
        }

        $logs = LicensingAuditLog::query()
            ->orderByDesc('occurred_at')
            ->limit(100)
            ->get();

        return response()->json(['items' => $logs]);
    }

    /**
     * @param  list<string>  $allowedRoles
     */
    private function authorizeVendor(Request $request, array $allowedRoles): ?JsonResponse
    {
        $expectedToken = (string) config('emp.vendor_admin.token', '');
        $providedToken = (string) $request->header('X-Vendor-Admin-Token', '');
        if ($expectedToken === '' || ! hash_equals($expectedToken, $providedToken)) {
            return $this->errorResponse('UNAUTHORIZED_VENDOR', 'Valid X-Vendor-Admin-Token is required.', 401);
        }

        if (strtolower((string) $request->header('X-Vendor-Mfa-Verified', '')) !== 'true') {
            return $this->errorResponse('MFA_REQUIRED', 'Vendor Admin MFA verification header is required.', 403);
        }

        $role = strtolower(trim((string) $request->header('X-Vendor-Role', '')));
        if (! in_array($role, $allowedRoles, true)) {
            return $this->errorResponse('FORBIDDEN_VENDOR_ROLE', "Role '{$role}' is not permitted for this action.", 403);
        }

        return null;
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
