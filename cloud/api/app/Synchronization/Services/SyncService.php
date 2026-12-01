<?php

declare(strict_types=1);

namespace App\Synchronization\Services;

use App\Licensing\Models\IdempotencyKey;
use App\Mobile\Models\MobileChildAccessAudit;
use App\Subscriptions\Services\CloudSubscriptionService;
use App\Synchronization\Models\SyncConflict;
use App\Synchronization\Models\SyncEntityState;
use App\Synchronization\Models\SyncEvent;
use DomainException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class SyncService
{
    /** @var list<string> */
    private const PRIMARY_ONLY_TABLES = [
        'invoices',
        'invoice_lines',
        'payments',
        'receipts',
        'void_events',
        'budgets',
        'expenses',
        'fee_structures',
        'licence_cache',
    ];

    /** @var array<string, list<string>> */
    private const ROLE_READ_SCOPES = [
        'teacher_lecturer' => [
            'students',
            'classes',
            'subjects',
            'student_enrolments',
            'student_attendance',
            'assessments',
            'assessment_results',
            'lesson_plans',
            'timetables',
        ],
        'caregiver' => [
            'students',
            'classes',
            'student_attendance',
            'ec_pickup_logs',
            'ec_milestone_observations',
            'ec_daily_care_logs',
            'ec_health_allergies',
        ],
        'bursar' => [
            'students',
            'classes',
            'fee_structures',
            'fee_adjustments',
            'invoices',
            'invoice_lines',
            'payments',
            'receipts',
            'void_events',
            'budgets',
            'expenses',
        ],
    ];

    public function __construct(
        private readonly CloudSubscriptionService $subscriptions,
    ) {}

    public function checkMinAppVersion(?string $platform, ?string $version): ?string
    {
        if ($platform === null || $platform === '' || $version === null || $version === '') {
            return null;
        }
        /** @var array<string, string> $mins */
        $mins = (array) config('emp.auth.min_app_versions', []);
        if (! isset($mins[$platform])) {
            return null;
        }
        $minVer = $mins[$platform];
        if (version_compare($version, $minVer, '<')) {
            return $minVer;
        }

        return null;
    }

    /**
     * @param  array<int, array<string, mixed>>  $mutations
     * @return array<string, mixed>
     */
    public function push(
        string $institutionId,
        string $installationId,
        string $actorRole,
        array $mutations,
        ?string $idempotencyKey = null,
    ): array {
        $ent = $this->subscriptions->resolveForInstitution($institutionId);
        if (! $ent['sync_enabled']) {
            throw new DomainException('Active Cloud Professional or Enterprise subscription required for sync.', 402);
        }

        if ($idempotencyKey !== null && $idempotencyKey !== '') {
            $scopedKey = $institutionId.':'.$idempotencyKey;
            /** @var IdempotencyKey|null $existing */
            $existing = IdempotencyKey::query()
                ->where('idempotency_key', $scopedKey)
                ->where('endpoint', 'sync.push')
                ->first();
            if ($existing !== null) {
                return (array) $existing->response_json;
            }
        }

        $result = DB::transaction(function () use (
            $institutionId,
            $installationId,
            $actorRole,
            $mutations,
            $idempotencyKey
        ): array {
            $acked = [];
            $conflicts = [];
            $rejected = [];

            foreach ($mutations as $mut) {
                $changeId = (string) $mut['change_id'];
                $table = (string) $mut['entity_table'];
                $entityId = (string) $mut['entity_id'];
                $operation = (string) $mut['operation'];
                $expectedVersion = (int) $mut['expected_version'];
                /** @var array<string, mixed> $payload */
                $payload = (array) $mut['payload_json'];
                $payloadSha = strtolower((string) $mut['payload_sha256']);
                $occurredAt = Carbon::parse((string) $mut['occurred_at'])->utc();

                // Already recorded via idempotency/retry -> acknowledge
                if (SyncEvent::query()->where('change_id', $changeId)->exists()) {
                    $acked[] = $changeId;
                    continue;
                }

                // Rule 1: Finance & licensing tables are strictly desktop_primary only
                if (in_array($table, self::PRIMARY_ONLY_TABLES, true) && $actorRole !== 'desktop_primary') {
                    $rejected[] = [
                        'change_id' => $changeId,
                        'entity_table' => $table,
                        'entity_id' => $entityId,
                        'reason' => 'Finance and licensing entities may only be modified by desktop_primary.',
                    ];
                    continue;
                }

                /** @var SyncEntityState|null $state */
                $state = SyncEntityState::query()
                    ->where('institution_id', $institutionId)
                    ->where('entity_table', $table)
                    ->where('entity_id', $entityId)
                    ->first();

                // Rule 2: Locked assessment results cannot be overwritten by non-primary roles
                if ($state !== null
                    && $table === 'assessment_results'
                    && $state->lock_status === 'locked'
                    && $actorRole !== 'desktop_primary'
                ) {
                    $conflict = $this->createConflict(
                        $institutionId,
                        $changeId,
                        $installationId,
                        $table,
                        $entityId,
                        $expectedVersion,
                        $state->current_version,
                        $payload,
                        $state->latest_payload_json,
                        'locked_assessment_result',
                    );
                    $conflicts[] = $this->conflictSummary($conflict);
                    continue;
                }

                // Rule 3: Deleted tombstone protection
                if ($state !== null && $state->is_deleted && $operation !== 'DELETE') {
                    $conflict = $this->createConflict(
                        $institutionId,
                        $changeId,
                        $installationId,
                        $table,
                        $entityId,
                        $expectedVersion,
                        $state->current_version,
                        $payload,
                        $state->latest_payload_json,
                        'deleted_tombstone_conflict',
                    );
                    $conflicts[] = $this->conflictSummary($conflict);
                    continue;
                }

                // Rule 4: Optimistic concurrency check
                $currentVer = $state !== null ? (int) $state->current_version : 0;
                $versionValid = $state === null
                    ? ($expectedVersion === 0 || $expectedVersion === 1)
                    : ($expectedVersion === $currentVer);

                if (! $versionValid && $state !== null) {
                    $conflict = $this->createConflict(
                        $institutionId,
                        $changeId,
                        $installationId,
                        $table,
                        $entityId,
                        $expectedVersion,
                        $state->current_version,
                        $payload,
                        $state->latest_payload_json,
                        'version_mismatch',
                    );
                    $conflicts[] = $this->conflictSummary($conflict);
                    continue;
                }

                $newVersion = $currentVer + 1;
                $lockStatus = isset($payload['lock_status']) ? (string) $payload['lock_status'] : ($state->lock_status ?? null);
                $isDeleted = $operation === 'DELETE';

                if ($state === null) {
                    SyncEntityState::query()->create([
                        'id' => (string) Str::uuid(),
                        'institution_id' => $institutionId,
                        'entity_table' => $table,
                        'entity_id' => $entityId,
                        'current_version' => $newVersion,
                        'latest_payload_json' => $payload,
                        'lock_status' => $lockStatus,
                        'is_deleted' => $isDeleted,
                        'last_installation_id' => $installationId,
                        'updated_at_client' => $occurredAt,
                    ]);
                } else {
                    $state->update([
                        'current_version' => $newVersion,
                        'latest_payload_json' => $payload,
                        'lock_status' => $lockStatus,
                        'is_deleted' => $isDeleted,
                        'last_installation_id' => $installationId,
                        'updated_at_client' => $occurredAt,
                    ]);
                }

                SyncEvent::query()->create([
                    'change_id' => $changeId,
                    'institution_id' => $institutionId,
                    'installation_id' => $installationId,
                    'actor_role' => $actorRole,
                    'entity_table' => $table,
                    'entity_id' => $entityId,
                    'operation' => $operation,
                    'entity_version' => $newVersion,
                    'payload_json' => $payload,
                    'payload_sha256' => $payloadSha,
                    'occurred_at' => $occurredAt,
                ]);

                $acked[] = $changeId;
            }

            $maxCursor = (int) (SyncEvent::query()
                ->where('institution_id', $institutionId)
                ->max('cursor') ?? 0);

            $response = [
                'acked_change_ids' => $acked,
                'conflicts' => $conflicts,
                'rejected' => $rejected,
                'new_cursor' => (string) $maxCursor,
            ];

            if ($idempotencyKey !== null && $idempotencyKey !== '') {
                IdempotencyKey::query()->create([
                    'id' => (string) Str::uuid(),
                    'idempotency_key' => $institutionId.':'.$idempotencyKey,
                    'endpoint' => 'sync.push',
                    'status_code' => 200,
                    'response_json' => $response,
                ]);
            }

            return $response;
        });

        return $result;
    }

    /**
     * Pulls role-scoped delta changes after cursor (MOB-008).
     *
     * @return array{changes: array<int, array<string, mixed>>, next_cursor: string, has_more: bool}
     */
    public function pull(
        string $institutionId,
        string $actorRole,
        int $cursor,
        int $limit = 500,
        ?string $mobileDeviceId = null,
        ?string $actorUserIdentifier = null,
    ): array {
        $ent = $this->subscriptions->resolveForInstitution($institutionId);
        if (! $ent['sync_enabled']) {
            throw new DomainException('Active Cloud Professional or Enterprise subscription required for sync pull.', 402);
        }

        $query = SyncEvent::query()
            ->where('institution_id', $institutionId)
            ->where('cursor', '>', max(0, $cursor))
            ->orderBy('cursor');

        if (isset(self::ROLE_READ_SCOPES[$actorRole])) {
            $query->whereIn('entity_table', self::ROLE_READ_SCOPES[$actorRole]);
        }

        $rows = $query->limit($limit + 1)->get();
        $hasMore = $rows->count() > $limit;
        $slice = $hasMore ? $rows->slice(0, $limit) : $rows;

        $nextCursor = $cursor;
        $changes = [];
        foreach ($slice as $event) {
            /** @var SyncEvent $event */
            $nextCursor = max($nextCursor, (int) $event->cursor);
            $changes[] = [
                'cursor' => (int) $event->cursor,
                'change_id' => $event->change_id,
                'entity_table' => $event->entity_table,
                'entity_id' => $event->entity_id,
                'operation' => $event->operation,
                'expected_version' => (int) $event->entity_version,
                'payload_json' => $event->payload_json,
                'payload_sha256' => $event->payload_sha256,
                'occurred_at' => $event->occurred_at->utc()->format('Y-m-d\TH:i:s\Z'),
            ];
        }

        if ($mobileDeviceId !== null && $mobileDeviceId !== '') {
            MobileChildAccessAudit::query()->create([
                'id' => (string) Str::uuid(),
                'institution_id' => $institutionId,
                'mobile_device_id' => $mobileDeviceId,
                'actor_user_identifier' => $actorUserIdentifier ?? $mobileDeviceId,
                'role' => $actorRole,
                'action' => 'sync_pull_child_scope',
                'records_count' => count($changes),
                'occurred_at' => Carbon::now('UTC'),
            ]);
        }

        return [
            'changes' => $changes,
            'next_cursor' => (string) $nextCursor,
            'has_more' => $hasMore,
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function listConflicts(string $institutionId): array
    {
        return SyncConflict::query()
            ->where('institution_id', $institutionId)
            ->where('status', 'open')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (SyncConflict $c): array => [
                'conflict_id' => $c->id,
                'change_id' => $c->change_id,
                'entity_table' => $c->entity_table,
                'entity_id' => $c->entity_id,
                'expected_version' => $c->expected_version,
                'server_version' => $c->server_version,
                'reason' => $c->reason,
                'status' => $c->status,
                'client_payload_json' => $c->client_payload_json,
                'server_payload_json' => $c->server_payload_json,
            ])
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function resolveConflict(
        string $institutionId,
        string $conflictId,
        string $strategy,
        string $actorRole,
        string $installationId,
    ): array {
        if ($actorRole !== 'desktop_primary' && $actorRole !== 'owner_director' && $actorRole !== 'admin_registrar') {
            throw new DomainException('Only Desktop administrators can resolve sync conflicts.', 403);
        }

        return DB::transaction(function () use ($institutionId, $conflictId, $strategy, $actorRole, $installationId): array {
            /** @var SyncConflict|null $conflict */
            $conflict = SyncConflict::query()
                ->where('id', $conflictId)
                ->where('institution_id', $institutionId)
                ->first();
            if ($conflict === null) {
                throw new DomainException('Sync conflict not found.', 404);
            }
            if ($conflict->status !== 'open') {
                throw new DomainException('Sync conflict has already been resolved.', 409);
            }

            $now = Carbon::now('UTC');
            if ($strategy === 'accept_client') {
                /** @var SyncEntityState|null $state */
                $state = SyncEntityState::query()
                    ->where('institution_id', $institutionId)
                    ->where('entity_table', $conflict->entity_table)
                    ->where('entity_id', $conflict->entity_id)
                    ->first();
                if ($state !== null) {
                    $newVer = $state->current_version + 1;
                    $state->update([
                        'current_version' => $newVer,
                        'latest_payload_json' => $conflict->client_payload_json,
                        'last_installation_id' => $installationId,
                        'updated_at_client' => $now,
                    ]);
                    $payloadJson = (string) json_encode($conflict->client_payload_json, JSON_UNESCAPED_SLASHES);
                    SyncEvent::query()->create([
                        'change_id' => (string) Str::uuid(),
                        'institution_id' => $institutionId,
                        'installation_id' => $installationId,
                        'actor_role' => $actorRole,
                        'entity_table' => $conflict->entity_table,
                        'entity_id' => $conflict->entity_id,
                        'operation' => 'UPDATE',
                        'entity_version' => $newVer,
                        'payload_json' => $conflict->client_payload_json,
                        'payload_sha256' => hash('sha256', $payloadJson),
                        'occurred_at' => $now,
                    ]);
                }
            }

            $conflict->update([
                'status' => 'resolved',
                'resolved_strategy' => $strategy,
                'resolved_by' => $installationId,
                'resolved_at' => $now,
            ]);

            return [
                'conflict_id' => $conflict->id,
                'status' => $conflict->status,
                'resolved_strategy' => $conflict->resolved_strategy,
            ];
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function remoteSummary(string $institutionId, string $actorRole): array
    {
        $ent = $this->subscriptions->resolveForInstitution($institutionId);
        if (! $ent['remote_access_enabled']) {
            throw new DomainException('Active Cloud Professional or Enterprise subscription required for remote access.', 402);
        }

        $query = SyncEntityState::query()
            ->where('institution_id', $institutionId)
            ->where('is_deleted', false);
        if (isset(self::ROLE_READ_SCOPES[$actorRole])) {
            $query->whereIn('entity_table', self::ROLE_READ_SCOPES[$actorRole]);
        }

        /** @var array<string, int> $counts */
        $counts = $query
            ->select('entity_table', DB::raw('COUNT(*) as total'))
            ->groupBy('entity_table')
            ->pluck('total', 'entity_table')
            ->map(static fn (mixed $v): int => (int) $v)
            ->all();

        $latestCursor = (int) (SyncEvent::query()->where('institution_id', $institutionId)->max('cursor') ?? 0);
        $openConflicts = SyncConflict::query()
            ->where('institution_id', $institutionId)
            ->where('status', 'open')
            ->count();

        return [
            'institution_id' => $institutionId,
            'actor_role' => $actorRole,
            'package_code' => $ent['package_code'],
            'latest_cursor' => $latestCursor,
            'open_conflicts' => $openConflicts,
            'entity_counts' => $counts,
        ];
    }

    /**
     * @param  array<string, mixed>  $clientPayload
     * @param  array<string, mixed>  $serverPayload
     */
    private function createConflict(
        string $institutionId,
        string $changeId,
        string $installationId,
        string $entityTable,
        string $entityId,
        int $expectedVersion,
        int $serverVersion,
        array $clientPayload,
        array $serverPayload,
        string $reason,
    ): SyncConflict {
        /** @var SyncConflict $conflict */
        $conflict = SyncConflict::query()->create([
            'id' => (string) Str::uuid(),
            'institution_id' => $institutionId,
            'change_id' => $changeId,
            'installation_id' => $installationId,
            'entity_table' => $entityTable,
            'entity_id' => $entityId,
            'expected_version' => $expectedVersion,
            'server_version' => $serverVersion,
            'client_payload_json' => $clientPayload,
            'server_payload_json' => $serverPayload,
            'reason' => $reason,
            'status' => 'open',
        ]);

        return $conflict;
    }

    /**
     * @return array<string, mixed>
     */
    private function conflictSummary(SyncConflict $c): array
    {
        return [
            'conflict_id' => $c->id,
            'change_id' => $c->change_id,
            'entity_table' => $c->entity_table,
            'entity_id' => $c->entity_id,
            'server_version' => $c->server_version,
            'reason' => $c->reason,
        ];
    }
}
