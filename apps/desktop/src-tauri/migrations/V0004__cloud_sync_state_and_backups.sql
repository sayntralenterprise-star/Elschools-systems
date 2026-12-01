-- Education Management Platform (EMP)
-- Migration V0004: Cloud Sync Cursor State & Conflict Inbox (Phase 5)

CREATE TABLE IF NOT EXISTS cloud_sync_state (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL,
    api_base_url TEXT NOT NULL,
    installation_jwt TEXT,
    last_push_seq INTEGER NOT NULL DEFAULT 0,
    last_pull_cursor INTEGER NOT NULL DEFAULT 0,
    recovery_key_fingerprint TEXT,
    last_synced_at TEXT,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cloud_sync_conflicts (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL,
    change_id TEXT NOT NULL,
    entity_table TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    server_version INTEGER NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
    client_payload_json TEXT NOT NULL,
    server_payload_json TEXT NOT NULL,
    resolved_strategy TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cloud_sync_conflicts_status
    ON cloud_sync_conflicts(institution_id, status, created_at DESC);
