import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  KeyRound,
  Lock,
  RefreshCw,
  UploadCloud,
} from "lucide-react";
import {
  describeStorageAlert,
  empApi,
  formatBytes,
  formatEmpError,
  hasPermission,
  type AuthSession,
  type CloudBackupSnapshotResult,
  type CloudStatusView,
  type CloudStorageUsageView,
} from "../../services/ipc";

interface CloudSyncViewProps {
  session: AuthSession;
  onDatabaseRestored: () => void;
}

export function CloudSyncView({
  session,
  onDatabaseRestored,
}: CloudSyncViewProps) {
  const [cloudStatus, setCloudStatus] = useState<CloudStatusView | null>(null);
  const [usage, setUsage] = useState<CloudStorageUsageView | null>(null);
  const [apiBaseUrl, setApiBaseUrl] = useState("http://127.0.0.1:8000");
  const [jwtToken, setJwtToken] = useState("");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [lastSnapshot, setLastSnapshot] =
    useState<CloudBackupSnapshotResult | null>(null);
  const [restoreFilePath, setRestoreFilePath] = useState("");

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canManageInst = hasPermission(session, "institution.manage");
  const canBackup = hasPermission(session, "backup.manage");
  const canRestore = hasPermission(session, "backup.restore");

  const loadCloud = useCallback(async () => {
    try {
      const data = await empApi.getCloudStatus();
      setCloudStatus(data);
      setApiBaseUrl(data.api_base_url);
    } catch (err) {
      setError(formatEmpError(err));
    }
  }, []);

  useEffect(() => {
    void loadCloud();
  }, [loadCloud]);

  async function handleSaveConnection(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await empApi.configureCloudConnection(apiBaseUrl, jwtToken);
      setJwtToken("");
      setNotice("Saved Cloud API endpoint and installation JWT.");
      await loadCloud();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleRefreshEntitlements() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await empApi.refreshCloudEntitlements();
      const u = await empApi.getCloudStorageUsage();
      setUsage(u);
      setNotice(
        `Cloud entitlement refreshed: ${u.package_code} (${u.subscription_status}).`,
      );
      await loadCloud();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateKey() {
    setError(null);
    try {
      const key = await empApi.generateRecoveryKey();
      setRecoveryKey(key);
      setNotice(
        "Generated fresh Recovery Key. Store this safely outside the PC — EMP Cloud never sees or stores it.",
      );
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleCreateEncryptedSnapshot(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const snap = await empApi.createEncryptedCloudSnapshot(recoveryKey);
      setLastSnapshot(snap);
      setRestoreFilePath(snap.encrypted_file_path);
      setNotice(
        `Created client-side AES-256-GCM snapshot (.empenc) ready for Cloudflare R2 upload.`,
      );
      await loadCloud();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDecryptRestore(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await empApi.decryptAndRestoreCloudBackup(restoreFilePath, recoveryKey);
      setNotice("Encrypted .empenc snapshot decrypted, verified, and restored.");
      await loadCloud();
      onDatabaseRestored();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncPush() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await empApi.syncPushPending();
      setNotice(
        `Pushed ${res.pushed_count} mutation(s): ${res.acked_change_ids.length} acked, ${res.conflicts.length} conflict(s).`,
      );
      await loadCloud();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncPull() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await empApi.syncPullChanges();
      setNotice(
        `Pulled ${res.changes_count} delta event(s). Server cursor is now ${res.next_cursor}.`,
      );
      await loadCloud();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleResolveConflict(
    conflictId: string,
    strategy: "keep_server" | "accept_client",
  ) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await empApi.resolveSyncConflict(conflictId, strategy);
      setNotice(`Resolved sync conflict using '${strategy}'.`);
      await loadCloud();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  const alertBadge = usage ? describeStorageAlert(usage.alert_level) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Cloud Backups (Cloudflare R2) &amp; Sync Engine
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Optional zero-knowledge encrypted off-site backups ({" "}
            <code className="font-mono">.empenc</code>), Cloudflare R2 storage
            metering, and role-scoped multi-device synchronization (CLD-001..006).
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-medium text-slate-800">
            <Cloud className="w-4 h-4 text-teal-700" />
            Package:{" "}
            <strong>
              {cloudStatus?.cloud_entitlement?.package_code ?? "none"}
            </strong>{" "}
            ({cloudStatus?.cloud_entitlement?.status ?? "none"})
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 text-slate-100 font-medium">
            Pending Changes: <strong>{cloudStatus?.pending_changes ?? 0}</strong>
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSaveConnection}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Cloud API Connection &amp; Entitlements
            </h2>
            <button
              type="button"
              disabled={busy || !cloudStatus?.configured}
              onClick={() => void handleRefreshEntitlements()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
              Refresh Usage &amp; Entitlement
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Cloud API URL
              </label>
              <input
                type="url"
                required
                value={apiBaseUrl}
                onChange={(e) => setApiBaseUrl(e.target.value)}
                disabled={!canManageInst}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Installation JWT Bearer Token
              </label>
              <input
                type="password"
                required
                value={jwtToken}
                onChange={(e) => setJwtToken(e.target.value)}
                disabled={!canManageInst}
                placeholder={
                  cloudStatus?.configured
                    ? "Token saved (paste new JWT to rotate)"
                    : "Paste installation_token from online activation"
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
              />
            </div>
          </div>

          {canManageInst && (
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
            >
              Save Cloud Credentials
            </button>
          )}

          {usage && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">
                  Cloudflare R2 Storage Usage
                </span>
                {alertBadge && (
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold ${
                      alertBadge.tone === "emerald"
                        ? "bg-emerald-100 text-emerald-800"
                        : alertBadge.tone === "amber"
                          ? "bg-amber-100 text-amber-900"
                          : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {alertBadge.label}
                  </span>
                )}
              </div>
              <p className="text-slate-600">
                Backups: <strong>{formatBytes(usage.backup_bytes_used)}</strong>{" "}
                · Documents:{" "}
                <strong>{formatBytes(usage.document_bytes_used)}</strong> ·
                Quota: <strong>{formatBytes(usage.quota_bytes)}</strong> (
                {usage.percent_used}%)
              </p>
              {usage.subscription_status === "grace_period" && (
                <p className="text-amber-800 font-medium">
                  30-day recovery grace period active until{" "}
                  {usage.grace_ends_at}. Existing backups remain downloadable;
                  local desktop stays 100% operational.
                </p>
              )}
            </div>
          )}
        </form>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Zero-Knowledge Client Encryption (BAK-005)
              </h2>
            </div>
            {canBackup && (
              <button
                type="button"
                onClick={() => void handleGenerateKey()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50 text-xs font-medium"
              >
                <KeyRound className="w-3.5 h-3.5" /> Generate Key
              </button>
            )}
          </div>

          <p className="text-xs text-slate-600">
            Snapshots are sealed locally with Argon2id + AES-256-GCM before
            leaving this computer. Print or safely store the Recovery Key — losing
            it prevents cloud backup decryption.
          </p>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Institution Backup Recovery Key (min 12 chars)
            </label>
            <input
              type="text"
              value={recoveryKey}
              onChange={(e) => setRecoveryKey(e.target.value)}
              placeholder="EMP-REC-XXXXXX-..."
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
            />
            {cloudStatus?.recovery_key_fingerprint && (
              <p className="text-[11px] text-slate-500 font-mono mt-1">
                Last key fingerprint: {cloudStatus.recovery_key_fingerprint}
              </p>
            )}
          </div>

          <form onSubmit={handleCreateEncryptedSnapshot} className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy || !canBackup || recoveryKey.trim().length < 12}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold"
            >
              Seal Encrypted Snapshot (.empenc)
            </button>
          </form>

          {lastSnapshot && (
            <div className="p-3 rounded bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700 space-y-1">
              <div>File: {lastSnapshot.encrypted_file_path}</div>
              <div>
                Cipher Size: {formatBytes(lastSnapshot.ciphertext_size_bytes)} · SHA-256:{" "}
                {lastSnapshot.ciphertext_sha256}
              </div>
            </div>
          )}

          <form
            onSubmit={handleDecryptRestore}
            className="pt-3 border-t border-slate-200 space-y-2"
          >
            <label className="block text-xs font-medium text-slate-700">
              Decrypt &amp; Restore <code className="font-mono">.empenc</code>{" "}
              Backup File
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={restoreFilePath}
                onChange={(e) => setRestoreFilePath(e.target.value)}
                disabled={!canRestore}
                placeholder="Path to downloaded .empenc snapshot"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
              />
              <button
                type="submit"
                disabled={busy || !canRestore || recoveryKey.trim().length < 12}
                className="px-3 py-1.5 rounded-lg border border-amber-400 text-amber-900 hover:bg-amber-50 disabled:opacity-50 text-xs font-semibold"
              >
                Decrypt &amp; Restore
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Delta Sync Push / Pull &amp; Conflict Resolution Inbox (CLD-004)
            </h2>
            <p className="text-xs text-slate-600">
              Cursor: push seq{" "}
              <code className="font-mono">{cloudStatus?.last_push_seq ?? 0}</code>{" "}
              · pull cursor{" "}
              <code className="font-mono">
                {cloudStatus?.last_pull_cursor ?? 0}
              </code>{" "}
              · Last synced: {cloudStatus?.last_synced_at ?? "Never"}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || !canBackup || !cloudStatus?.configured}
              onClick={() => void handleSyncPush()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold"
            >
              <UploadCloud className="w-3.5 h-3.5" /> Push Pending (
              {cloudStatus?.pending_changes ?? 0})
            </button>
            <button
              type="button"
              disabled={busy || !cloudStatus?.configured}
              onClick={() => void handleSyncPull()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Pull Delta Changes
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2 font-semibold">Entity</th>
                <th className="px-4 py-2 font-semibold">Reason</th>
                <th className="px-4 py-2 font-semibold">Server Ver</th>
                <th className="px-4 py-2 font-semibold text-right">
                  Resolution
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!cloudStatus || cloudStatus.open_conflicts.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-4 text-center text-slate-500"
                  >
                    No unresolved sync conflicts.
                  </td>
                </tr>
              ) : (
                cloudStatus.open_conflicts.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2.5 font-mono">
                      {c.entity_table} / {c.entity_id}
                    </td>
                    <td className="px-4 py-2.5 text-rose-700">{c.reason}</td>
                    <td className="px-4 py-2.5">v{c.server_version}</td>
                    <td className="px-4 py-2.5 text-right space-x-2">
                      {canManageInst && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleResolveConflict(c.id, "keep_server")
                            }
                            className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50 font-semibold"
                          >
                            Keep Server
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleResolveConflict(c.id, "accept_client")
                            }
                            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white font-semibold"
                          >
                            Accept Local
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
