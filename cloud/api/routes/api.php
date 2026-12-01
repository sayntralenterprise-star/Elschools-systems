<?php

declare(strict_types=1);

use App\AI\Http\Controllers\AiGatewayController;
use App\Admin\Http\Controllers\VendorAdminController;
use App\Backups\Http\Controllers\CloudBackupController;
use App\Billing\Http\Controllers\BillingController;
use App\Http\Middleware\AuthenticateInstallationJwt;
use App\Licensing\Http\Controllers\LicensingController;
use App\Mobile\Http\Controllers\MobileController;
use App\Synchronization\Http\Controllers\SyncController;
use App\Updates\Http\Controllers\UpdateController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::post('/institutions', [LicensingController::class, 'createInstitutionWithLicence']);

    Route::prefix('licensing')->group(function (): void {
        Route::get('/institutions/{institutionId}', [LicensingController::class, 'getInstitutionPortalOverview']);
        Route::post('/activate', [LicensingController::class, 'activateOnline']);
        Route::post('/offline-activate', [LicensingController::class, 'activateOffline']);
        Route::post('/transfers', [LicensingController::class, 'requestTransfer']);
        Route::post('/transfers/{transferId}/approve', [LicensingController::class, 'approveTransfer']);
        Route::get('/entitlements', [LicensingController::class, 'getEntitlements']);
    });

    Route::prefix('updates')->group(function (): void {
        Route::get('/manifest', [UpdateController::class, 'manifest']);
        Route::get('/releases', [UpdateController::class, 'index']);
        Route::post('/releases', [UpdateController::class, 'publish']);
        Route::get('/releases/{version}', [UpdateController::class, 'show']);
        Route::post('/releases/{version}/yank', [UpdateController::class, 'yank']);
    });

    Route::prefix('cloud')->group(function (): void {
        Route::post('/accounts/provision', [CloudBackupController::class, 'provisionAccount']);
        Route::post('/auth/token', [CloudBackupController::class, 'issueScopedToken']);

        Route::middleware([AuthenticateInstallationJwt::class])->group(function (): void {
            Route::get('/entitlements', [CloudBackupController::class, 'entitlements']);
            Route::post('/backups/initiate', [CloudBackupController::class, 'initiateBackup']);
            Route::post('/backups/complete', [CloudBackupController::class, 'completeBackup']);
            Route::get('/backups/list', [CloudBackupController::class, 'listBackups']);
            Route::post('/backups/restore-url', [CloudBackupController::class, 'restoreUrl']);
            Route::get('/storage/usage', [CloudBackupController::class, 'storageUsage']);
            Route::post('/documents/initiate', [CloudBackupController::class, 'initiateDocument']);
            Route::post('/documents/complete', [CloudBackupController::class, 'completeDocument']);
        });
    });

    Route::prefix('sync')->middleware([AuthenticateInstallationJwt::class])->group(function (): void {
        Route::post('/push', [SyncController::class, 'push']);
        Route::get('/pull', [SyncController::class, 'pull']);
        Route::get('/conflicts', [SyncController::class, 'listConflicts']);
        Route::post('/conflicts/{id}/resolve', [SyncController::class, 'resolveConflict']);
        Route::get('/remote/summary', [SyncController::class, 'remoteSummary']);
    });

    Route::prefix('billing')->group(function (): void {
        Route::get('/packages', [BillingController::class, 'packages']);
        Route::get('/invoices', [BillingController::class, 'invoices']);
        Route::post('/invoices', [BillingController::class, 'createInvoice']);
        Route::get('/subscriptions', [BillingController::class, 'subscriptions']);
        Route::post('/webhooks/{provider}', [BillingController::class, 'webhook']);
    });

    Route::prefix('admin')->group(function (): void {
        Route::get('/dashboard', [VendorAdminController::class, 'dashboard']);
        Route::get('/institutions', [VendorAdminController::class, 'institutions']);
        Route::get('/invoices', [VendorAdminController::class, 'invoices']);
        Route::post('/invoices/{invoiceId}/verify-manual', [VendorAdminController::class, 'verifyManualPayment']);
        Route::post('/invoices/{invoiceId}/refund', [VendorAdminController::class, 'refundInvoice']);
        Route::patch('/packages/{code}', [VendorAdminController::class, 'updatePackage']);
        Route::get('/audit-logs', [VendorAdminController::class, 'auditLogs']);
    });

    Route::prefix('ai')->middleware([AuthenticateInstallationJwt::class])->group(function (): void {
        Route::post('/estimate', [AiGatewayController::class, 'estimate']);
        Route::post('/query', [AiGatewayController::class, 'query']);
        Route::get('/credits/balance', [AiGatewayController::class, 'balance']);
        Route::put('/credits/policy', [AiGatewayController::class, 'updatePolicy']);
        Route::get('/usage', [AiGatewayController::class, 'usage']);
        Route::post('/knowledge', [AiGatewayController::class, 'indexKnowledge']);
    });

    Route::prefix('mobile')->group(function (): void {
        Route::post('/devices/register', [MobileController::class, 'registerDevice']);

        Route::middleware([AuthenticateInstallationJwt::class])->group(function (): void {
            Route::get('/devices', [MobileController::class, 'listDevices']);
            Route::post('/devices/{deviceId}/revoke', [MobileController::class, 'revokeDevice']);
            Route::post('/devices/{deviceId}/wipe-ack', [MobileController::class, 'wipeAck']);
            Route::post('/notifications/register-push', [MobileController::class, 'registerPush']);
        });
    });
});
