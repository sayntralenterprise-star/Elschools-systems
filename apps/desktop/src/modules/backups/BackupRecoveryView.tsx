import { useEffect, useState, type FormEvent } from "react";
import {
  Download,
  FolderArchive,
  HardDriveDownload,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  empApi,
  formatBytes,
  formatEmpError,
  hasPermission,
  type AuthSession,
  type BackupRecordView,
  type FullExportResult,
} from "../../services/ipc";

interface BackupRecoveryViewProps {
  session: AuthSession;
  onDatabaseRestored: () => void;
}

export function BackupRecoveryView({
  session,
  onDatabaseRestored,
}: BackupRecoveryViewProps) {
  const [backups, setBackups] = useState<BackupRecordView[]>([]);
  const [externalDir, setExternalDir] = useState("");
  const [restoreFile, setRestoreFile] = useState("");
  const [exportResult, setExportResult] = useState<FullExportResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canBackup = hasPermission(session, "backup.manage");
  const canRestore = hasPermission(session, "backup.restore");
  const canExport = hasPermission(session, "export.full");

  async function refresh() {
    if (!canBackup) return;
    try {
      setBackups(await empApi.listBackups());
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleRunBackup() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const b = await empApi.createBackupNow("daily");
      setMessage(
        `Verified SQLite Online Backup created (${formatBytes(b.size_bytes)}, SHA-256: ${b.sha256.slice(0, 12)}...).`,
      );
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleExternalExport(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const b = await empApi.exportExternalBackup(externalDir);
      setMessage(`External drive ZIP bundle written to: ${b.file_path}`);
      setExternalDir("");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleFullExport() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await empApi.exportFullInstitutionData();
      setExportResult(res);
      setMessage(
        `Full open-format institution export saved (${formatBytes(res.size_bytes)}).`,
      );
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await empApi.restoreFromBackupFile(restoreFile);
      onDatabaseRestored();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Backups, Recovery & Open Data Export
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Verified SQLite Online Backup snapshots (BAK-001..004) and ungated
          open-format Full Data Export (FR-102, Business Rule 5).
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {canBackup && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-600" />
              <span>Local & External Drive Backups</span>
            </h2>
            <button
              type="button"
              disabled={busy}
              onClick={handleRunBackup}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-medium"
            >
              <HardDriveDownload className="w-4 h-4" />
              <span>Create Verified Local Backup Now</span>
            </button>

            <form
              onSubmit={handleExternalExport}
              className="pt-3 border-t border-slate-200 space-y-2"
            >
              <label className="block text-xs font-medium text-slate-700">
                External / USB Drive Folder Path (BAK-003)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="e.g. D:\EMP-Backups"
                  value={externalDir}
                  onChange={(e) => setExternalDir(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium"
                >
                  Export Bundle
                </button>
              </div>
            </form>
          </div>
        )}

        {canExport && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <FolderArchive className="w-4 h-4 text-teal-600" />
              <span>Full Data Export (FR-102 — Always Unlocked)</span>
            </h2>
            <p className="text-xs text-slate-600">
              Exports every institutional table as UTF-8 CSVs, a JSON manifest,
              and all files in SchoolData/documents/ with zero licence or
              vendor gate.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleFullExport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-medium"
            >
              <Download className="w-4 h-4" />
              <span>Generate Full Open-Format Archive</span>
            </button>
            {exportResult && (
              <p className="text-xs font-mono text-slate-600 break-all">
                Saved: {exportResult.archive_path} ({exportResult.document_count}{" "}
                documents)
              </p>
            )}
          </div>
        )}
      </div>

      {canRestore && (
        <form
          onSubmit={handleRestore}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
        >
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-amber-600" />
            <span>Recovery Restore Wizard (BAK-004)</span>
          </h2>
          <p className="text-xs text-slate-600">
            Validates SHA-256 checksums and PRAGMA integrity_check on a staged
            copy before replacing the active database.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              required
              placeholder="Full path to .empbak or external .zip bundle"
              value={restoreFile}
              onChange={(e) => setRestoreFile(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-sm font-medium"
            >
              Verify & Restore
            </button>
          </div>
        </form>
      )}

      {canBackup && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3">Path</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Integrity</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {backups.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 font-medium uppercase text-xs">
                    {b.tier}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600 max-w-md truncate">
                    {b.file_path}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {formatBytes(b.size_bytes)}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-emerald-700">
                    {b.integrity_status}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {b.created_at}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
