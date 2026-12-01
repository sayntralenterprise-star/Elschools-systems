-- Education Management Platform (EMP)
-- Migration V0003: Software Update History & Rollback Metadata (Phase 4)

CREATE TABLE IF NOT EXISTS update_history (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL,
    from_version TEXT NOT NULL,
    to_version TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('stable', 'beta')),
    source_mode TEXT NOT NULL CHECK (source_mode IN ('online', 'offline_usb')),
    package_sha256 TEXT NOT NULL,
    pre_backup_path TEXT,
    staged_artifact_path TEXT,
    status TEXT NOT NULL CHECK (status IN ('verified', 'pre_backup_ready', 'quarantined', 'applied', 'rolled_back', 'failed')),
    release_notes_md TEXT,
    error_message TEXT,
    actor_user_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    origin_installation_id TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_update_history_created
    ON update_history(institution_id, created_at DESC);
