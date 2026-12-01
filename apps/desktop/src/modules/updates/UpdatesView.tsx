import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HardDriveUpload,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  describeUpdateStatus,
  empApi,
  formatBytes,
  formatEmpError,
  hasPermission,
  type AuthSession,
  type UpdateCheckResult,
  type UpdateStatusView,
} from "../../services/ipc";

interface UpdatesViewProps {
  session: AuthSession;
  onDatabaseRestored: () => void;
}

export function UpdatesView({ session, onDatabaseRestored }: UpdatesViewProps) {
  const [statusView, setStatusView] = useState<UpdateStatusView | null>(null);
  const [channel, setChannel] = useState<"stable" | "beta">("stable");
  const [autoCheck, setAutoCheck] = useState(true);
  const [apiBaseUrl, setApiBaseUrl] = useState("http://127.0.0.1:8000");

  const [checkResult, setCheckResult] = useState<UpdateCheckResult | null>(null);
  const [offlinePath, setOfflinePath] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canManageUpdates = hasPermission(session, "backup.manage");
  const canRestore = hasPermission(session, "backup.restore");

  const loadStatus = useCallback(async () => {
    try {
      const data = await empApi.getUpdateStatus();
      setStatusView(data);
      setChannel(data.preferences.channel === "beta" ? "beta" : "stable");
      setAutoCheck(data.preferences.auto_check);
      setApiBaseUrl(data.preferences.api_base_url);
    } catch (err) {
      setError(formatEmpError(err));
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  async function handleSavePreferences(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const saved = await empApi.saveUpdatePreferences({
        channel,
        auto_check: autoCheck,
        api_base_url: apiBaseUrl,
      });
      setNotice(
        `Saved update preferences (${saved.channel} channel · ${saved.api_base_url}).`,
      );
      await loadStatus();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckOnline() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await empApi.checkOnlineUpdates(apiBaseUrl, channel);
      setCheckResult(res);
      setNotice(
        res.update_available
          ? `Signed release ${res.manifest.version} (${res.manifest.channel}) is available and Ed25519 verified.`
          : `You are up to date on version ${res.current_version} (latest published: ${res.manifest.version}).`,
      );
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadAndStage() {
    if (!checkResult) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const staged = await empApi.downloadAndStageUpdate(checkResult.manifest);
      setNotice(
        `Downloaded and verified update v${staged.to_version} (SHA-256 confirmed).`,
      );
      await loadStatus();
    } catch (err) {
      setError(formatEmpError(err));
      await loadStatus();
    } finally {
      setBusy(false);
    }
  }

  async function handleStageOffline(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const staged = await empApi.stageOfflineUpdatePackage(offlinePath);
      setOfflinePath("");
      setNotice(
        `Offline USB package v${staged.to_version} passed Ed25519 + SHA-256 verification and is staged.`,
      );
      await loadStatus();
    } catch (err) {
      setError(formatEmpError(err));
      await loadStatus();
    } finally {
      setBusy(false);
    }
  }

  async function handlePrepareInstall(historyId: string) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const prepared = await empApi.prepareSafeUpdateInstall(historyId);
      setNotice(
        `Pre-update SQLite backup verified and install handoff prepared for v${prepared.to_version}.`,
      );
      await loadStatus();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleRollback(historyId: string) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await empApi.rollbackPreUpdateBackup(historyId);
      setNotice(
        "Database rolled back cleanly to the verified pre-update snapshot.",
      );
      await loadStatus();
      onDatabaseRestored();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Software Update Centre
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Lifetime perpetual updates (UPD-001..007) — Ed25519 manifest
            signing, offline USB <code className="font-mono">.emp-upd</code>{" "}
            packages, and automatic pre-update SQLite backup &amp; rollback.
          </p>
        </div>

        {statusView && (
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-medium text-slate-800">
              Installed: <strong>v{statusView.current_version}</strong> (Schema V
              {statusView.current_schema_version})
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 font-semibold text-emerald-800">
              <ShieldCheck className="w-4 h-4" />
              Updates: {statusView.updates_entitlement.toUpperCase()}
            </span>
          </div>
        )}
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

      {statusView?.pending_install && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-amber-950">
              Install Handoff Staged: v{statusView.pending_install.from_version}{" "}
              &rarr; v{statusView.pending_install.to_version}
            </h2>
            <span className="text-xs font-mono text-amber-800">
              {statusView.pending_install.prepared_at}
            </span>
          </div>
          <p className="text-xs text-amber-900">
            Verified pre-migration SQLite backup saved at{" "}
            <code className="font-mono">
              {statusView.pending_install.pre_backup_path}
            </code>
            . Restart the desktop app or run the staged installer{" "}
            <code className="font-mono">
              {statusView.pending_install.staged_artifact_path}
            </code>
            . If any migration step fails, automatic rollback restores this
            snapshot intact.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Online Release Check (Cloud API + R2)
            </h2>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCheckOnline()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
              Check Now
            </button>
          </div>

          <form onSubmit={handleSavePreferences} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Release Channel
                </label>
                <select
                  value={channel}
                  onChange={(e) =>
                    setChannel(e.target.value === "beta" ? "beta" : "stable")
                  }
                  disabled={!canManageUpdates}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                >
                  <option value="stable">Stable (Recommended)</option>
                  <option value="beta">Beta / Early Access</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Update API Base URL
                </label>
                <input
                  type="url"
                  required
                  value={apiBaseUrl}
                  onChange={(e) => setApiBaseUrl(e.target.value)}
                  disabled={!canManageUpdates}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={autoCheck}
                  onChange={(e) => setAutoCheck(e.target.checked)}
                  disabled={!canManageUpdates}
                />
                Automatically check for signed updates when online
              </label>

              {canManageUpdates && (
                <button
                  type="submit"
                  disabled={busy}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700"
                >
                  Save Preferences
                </button>
              )}
            </div>
          </form>

          {checkResult && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">
                  v{checkResult.manifest.version} ({checkResult.manifest.channel})
                </span>
                <span className="font-mono text-slate-600">
                  {formatBytes(checkResult.manifest.size_bytes)} · Key{" "}
                  {checkResult.manifest.key_id}
                </span>
              </div>
              <p className="font-mono text-[11px] text-slate-500 break-all">
                SHA-256: {checkResult.manifest.sha256}
              </p>
              {checkResult.manifest.release_notes_md && (
                <p className="text-slate-700 whitespace-pre-wrap">
                  {checkResult.manifest.release_notes_md}
                </p>
              )}
              {canManageUpdates && checkResult.update_available && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDownloadAndStage()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download &amp; Verify Update
                </button>
              )}
            </div>
          )}
        </div>

        <form
          onSubmit={handleStageOffline}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <HardDriveUpload className="w-4 h-4 text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Offline USB Update Package (.emp-upd) (UPD-005)
            </h2>
          </div>
          <p className="text-xs text-slate-600">
            For schools without reliable internet, download an official{" "}
            <code className="font-mono">.emp-upd</code> bundle from the
            Licensing Portal onto USB and stage it here. Signature and SHA-256
            are strictly verified; tampered packages are quarantined automatically.
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Path to Offline Update File (.emp-upd)
            </label>
            <input
              type="text"
              required
              value={offlinePath}
              onChange={(e) => setOfflinePath(e.target.value)}
              disabled={!canManageUpdates}
              placeholder="D:\EMP-Updates\emp-1.4.0.emp-upd"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !canManageUpdates}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold"
          >
            <ShieldCheck className="w-4 h-4" />
            Verify &amp; Stage Offline Package
          </button>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Update Staging, Pre-Migration Backups &amp; Rollback History
          </h2>
          <span className="text-xs text-slate-500">
            Platform: {statusView?.platform ?? "windows-x86_64"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Version Transition</th>
                <th className="px-4 py-2.5 font-semibold">Source / Channel</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold">Checksum / Details</th>
                <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!statusView || statusView.history.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-6 text-center text-slate-500"
                  >
                    No staged or historical updates recorded on this
                    installation yet.
                  </td>
                </tr>
              ) : (
                statusView.history.map((item) => {
                  const badge = describeUpdateStatus(item.status);
                  const badgeClasses =
                    badge.tone === "emerald"
                      ? "bg-emerald-100 text-emerald-800"
                      : badge.tone === "amber"
                        ? "bg-amber-100 text-amber-900"
                        : badge.tone === "rose"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-slate-100 text-slate-700";

                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        v{item.from_version} &rarr; v{item.to_version}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {item.source_mode} · {item.channel}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full font-semibold ${badgeClasses}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-sm">
                        <div className="font-mono text-[11px] truncate">
                          {item.package_sha256}
                        </div>
                        {item.error_message && (
                          <div className="text-rose-700 mt-0.5">
                            {item.error_message}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        {canManageUpdates && item.status === "verified" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handlePrepareInstall(item.id)}
                            className="px-2.5 py-1 rounded bg-teal-700 hover:bg-teal-800 text-white font-semibold"
                          >
                            Prepare Safe Install
                          </button>
                        )}
                        {canRestore && item.pre_backup_path && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRollback(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-amber-400 text-amber-900 hover:bg-amber-50 font-semibold"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Rollback DB
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
