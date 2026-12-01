import { useEffect, useState } from "react";
import { Award, CheckCircle2, Database, HardDrive, RefreshCw } from "lucide-react";
import type { NavSection } from "../../layouts/AppShell";
import {
  empApi,
  formatBytes,
  formatEmpError,
  type AuthSession,
  type BackupRecordView,
  type BootstrapStatus,
  type ChangeJournalStats,
  type EntitlementSnapshot,
} from "../../services/ipc";
import { EarlyChildhoodDashboard } from "./EarlyChildhoodDashboard";
import { HigherEdDashboard } from "./HigherEdDashboard";
import { InstitutionSuiteDashboard } from "./InstitutionSuiteDashboard";
import { PrimaryDashboard } from "./PrimaryDashboard";
import { SecondaryDashboard } from "./SecondaryDashboard";

interface FoundationDashboardProps {
  status: BootstrapStatus;
  session: AuthSession;
  onNavigate: (section: NavSection) => void;
}

export function FoundationDashboard({
  status,
  session,
  onNavigate,
}: FoundationDashboardProps) {
  const [backups, setBackups] = useState<BackupRecordView[]>([]);
  const [journal, setJournal] = useState<ChangeJournalStats | null>(null);
  const [licence, setLicence] = useState<EntitlementSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function loadHealth() {
      try {
        const [baks, stats, lic] = await Promise.all([
          empApi.listBackups().catch(() => [] as BackupRecordView[]),
          empApi.getChangeJournalStats(),
          empApi.getLicenceStatus().catch(() => null),
        ]);
        if (mounted) {
          setBackups(baks);
          setJournal(stats);
          setLicence(lic);
        }
      } catch (err) {
        if (mounted) setError(formatEmpError(err));
      }
    }
    void loadHealth();
    return () => {
      mounted = false;
    };
  }, []);

  const scope = status.institution?.edition_scope ?? "institution_suite";
  const latestBackup = backups[0] ?? null;

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
          {error}
        </div>
      )}

      {scope === "early_childhood" && (
        <EarlyChildhoodDashboard status={status} onNavigate={onNavigate} />
      )}
      {scope === "primary" && (
        <PrimaryDashboard status={status} onNavigate={onNavigate} />
      )}
      {scope === "secondary" && (
        <SecondaryDashboard status={status} onNavigate={onNavigate} />
      )}
      {scope === "higher_ed" && (
        <HigherEdDashboard status={status} onNavigate={onNavigate} />
      )}
      {scope === "institution_suite" && (
        <InstitutionSuiteDashboard status={status} onNavigate={onNavigate} />
      )}

      {/* Compact Local Engine & Compliance Strip */}
      <section
        aria-label="Local engine and compliance status"
        className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] px-5 py-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 text-[#009988] font-semibold">
            <Database className="w-4 h-4 text-[#0077BB]" />
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {status.integrity.ok
                ? `SQLite ${status.journal_mode.toUpperCase()} · Integrity OK · Signed in as ${session.full_name}`
                : "Integrity Check Warning"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-slate-600">
            <button
              type="button"
              onClick={() => onNavigate("backups")}
              className="inline-flex items-center gap-1.5 hover:text-[#0077BB] font-medium transition-colors"
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>
                Backups: {backups.length}
                {latestBackup ? ` (${formatBytes(latestBackup.size_bytes)})` : ""}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("cloud")}
              className="inline-flex items-center gap-1.5 hover:text-[#0077BB] font-medium transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                Sync Journal: {journal ? `${journal.pending_entries} pending` : "..."}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("licensing")}
              className="inline-flex items-center gap-1.5 hover:text-[#0077BB] font-medium transition-colors"
            >
              <Award className="w-3.5 h-3.5" />
              <span>
                Licence:{" "}
                {licence?.licence_valid
                  ? `Active (${licence.active_student_count}/${licence.student_capacity_limit})`
                  : "Offline / Trial"}
              </span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
