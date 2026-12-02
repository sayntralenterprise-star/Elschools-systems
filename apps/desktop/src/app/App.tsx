import { Suspense, lazy, useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, KeyRound } from "lucide-react";
import { AppShell, type NavSection } from "../layouts/AppShell";
import { AiAssistantView } from "../modules/ai/AiAssistantView";
import { AttendanceView } from "../modules/attendance/AttendanceView";
import { AuditLogView } from "../modules/audit/AuditLogView";
import { LoginScreen } from "../modules/auth/LoginScreen";
import { BackupRecoveryView } from "../modules/backups/BackupRecoveryView";
import { CalendarView } from "../modules/calendar/CalendarView";
import { CloudSyncView } from "../modules/cloud/CloudSyncView";
import { CommunicationView } from "../modules/communication/CommunicationView";
import { FoundationDashboard } from "../modules/dashboard/FoundationDashboard";
import { FinanceView } from "../modules/finance/FinanceView";
import { LicensingView } from "../modules/licensing/LicensingView";
import { PeopleView } from "../modules/people/PeopleView";
import { SetupWizard } from "../modules/setup/SetupWizard";
import { UpdatesView } from "../modules/updates/UpdatesView";
import { UsersRolesView } from "../modules/users/UsersRolesView";
import {
  empApi,
  formatEmpError,
  type AuthSession,
  type BootstrapStatus,
} from "../services/ipc";

const EarlyChildhoodView = lazy(() =>
  import("../modules/early_childhood/EarlyChildhoodView").then((m) => ({
    default: m.EarlyChildhoodView,
  })),
);
const AcademicsView = lazy(() =>
  import("../modules/academics/AcademicsView").then((m) => ({
    default: m.AcademicsView,
  })),
);
const HigherEdView = lazy(() =>
  import("../modules/higher_ed/HigherEdView").then((m) => ({
    default: m.HigherEdView,
  })),
);

export function App() {
  const [status, setStatus] = useState<BootstrapStatus | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>("dashboard");
  const [bootError, setBootError] = useState<string | null>(null);

  const [recoveryPath, setRecoveryPath] = useState("");
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const [tempCurrentPassword, setTempCurrentPassword] = useState("");
  const [tempNewPassword, setTempNewPassword] = useState("");
  const [tempChangeError, setTempChangeError] = useState<string | null>(null);
  const [tempChangeBusy, setTempChangeBusy] = useState(false);

  const loadBootstrap = useCallback(async () => {
    setBootError(null);
    try {
      const [nextStatus, nextSession] = await Promise.all([
        empApi.getBootstrapStatus(),
        empApi.getSession(),
      ]);
      setStatus(nextStatus);
      setSession(nextSession);
    } catch (err) {
      setBootError(formatEmpError(err));
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  async function handleEmergencyRestore(e: FormEvent) {
    e.preventDefault();
    setRecoveryError(null);
    try {
      await empApi.restoreFromBackupFile(recoveryPath);
      await loadBootstrap();
    } catch (err) {
      setRecoveryError(formatEmpError(err));
    }
  }

  async function handleForcedPasswordChange(e: FormEvent) {
    e.preventDefault();
    setTempChangeError(null);
    setTempChangeBusy(true);
    try {
      const updated = await empApi.changeOwnPassword(
        tempCurrentPassword,
        tempNewPassword,
      );
      setTempCurrentPassword("");
      setTempNewPassword("");
      setSession(updated);
    } catch (err) {
      setTempChangeError(formatEmpError(err));
    } finally {
      setTempChangeBusy(false);
    }
  }

  async function handleLogout() {
    await empApi.logout();
    setSession(null);
    setActiveSection("dashboard");
  }

  if (bootError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-100">
        <div className="max-w-lg bg-white border border-rose-200 rounded-xl p-6 space-y-3">
          <h1 className="text-lg font-semibold text-rose-800">
            Unable to Connect to Local Desktop Engine
          </h1>
          <p className="text-sm text-slate-700">{bootError}</p>
        </div>
      </div>
    );
  }

  if (!status) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-sm text-slate-600">
        Starting local database engine and verifying integrity...
      </div>
    );
  }

  if (!status.integrity.ok) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="max-w-lg w-full bg-white border border-rose-300 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-rose-700 font-semibold">
            <AlertTriangle className="w-5 h-5" />
            <span>Database Integrity Check Failed (DSK-006)</span>
          </div>
          <p className="text-sm text-slate-700">
            Startup integrity verification detected an issue with{" "}
            <code className="font-mono text-xs">{status.db_path}</code>.
            Normal writes are halted to protect institutional records.
          </p>
          <pre className="p-3 rounded bg-slate-50 border border-slate-200 text-xs overflow-auto">
            {status.integrity.details.join("\n")}
          </pre>
          <form onSubmit={handleEmergencyRestore} className="space-y-3">
            <input
              type="text"
              required
              value={recoveryPath}
              onChange={(e) => setRecoveryPath(e.target.value)}
              placeholder="Path to verified .empbak or external .zip backup"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {recoveryError && (
              <p className="text-xs text-rose-700">{recoveryError}</p>
            )}
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold"
            >
              Verify & Restore Backup
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!status.setup_completed) {
    return (
      <SetupWizard
        status={status}
        onComplete={(_inst, nextSession) => {
          setSession(nextSession);
          void loadBootstrap();
        }}
      />
    );
  }

  if (!session) {
    return (
      <LoginScreen
        status={status}
        onSuccess={(nextSession) => setSession(nextSession)}
        onDatabaseRestored={() => void loadBootstrap()}
      />
    );
  }

  if (session.must_change_password) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
          <div className="text-center">
            <div className="mx-auto w-11 h-11 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <h1 className="text-lg font-semibold text-slate-900 mt-3">
              Update Your Temporary Password
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              An administrator reset your password for @{session.username}. Choose
              a new personal password before continuing.
            </p>
          </div>

          {tempChangeError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800"
            >
              {tempChangeError}
            </div>
          )}

          <form onSubmit={handleForcedPasswordChange} className="space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">
                Temporary Password
              </span>
              <input
                type="password"
                required
                autoFocus
                value={tempCurrentPassword}
                onChange={(e) => setTempCurrentPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">
                New Password (min 8 chars)
              </span>
              <input
                type="password"
                required
                minLength={8}
                value={tempNewPassword}
                onChange={(e) => setTempNewPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={tempChangeBusy}
                className="flex-1 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold"
              >
                {tempChangeBusy ? "Updating..." : "Set New Password"}
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Sign out
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <AppShell
      status={status}
      session={session}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      onLogout={() => void handleLogout()}
    >
      <Suspense
        fallback={
          <div className="py-12 text-center text-sm text-slate-500">
            Loading workspace module...
          </div>
        }
      >
        {activeSection === "dashboard" && (
          <FoundationDashboard
            status={status}
            session={session}
            onNavigate={setActiveSection}
          />
        )}
        {activeSection === "people" && <PeopleView status={status} />}
        {activeSection === "attendance" && <AttendanceView />}
        {activeSection === "early_childhood" && (
          <EarlyChildhoodView status={status} />
        )}
        {activeSection === "academics" && (
          <AcademicsView status={status} session={session} />
        )}
        {activeSection === "higher_ed" && <HigherEdView />}
        {activeSection === "finance" && <FinanceView session={session} />}
        {activeSection === "communication" && <CommunicationView />}
        {activeSection === "calendar" && (
          <CalendarView
            session={session}
            onCalendarUpdated={() => void loadBootstrap()}
          />
        )}
        {activeSection === "users" && (
          <UsersRolesView
            onRefreshSession={() => {
              void empApi.getSession().then((s) => {
                if (s) setSession(s);
              });
            }}
          />
        )}
        {activeSection === "licensing" && (
          <LicensingView status={status} session={session} />
        )}
        {activeSection === "updates" && (
          <UpdatesView
            session={session}
            onDatabaseRestored={() => void loadBootstrap()}
          />
        )}
        {activeSection === "cloud" && (
          <CloudSyncView
            session={session}
            onDatabaseRestored={() => void loadBootstrap()}
          />
        )}
        {activeSection === "ai" && (
          <AiAssistantView status={status} session={session} />
        )}
        {activeSection === "backups" && (
          <BackupRecoveryView
            session={session}
            onDatabaseRestored={() => void loadBootstrap()}
          />
        )}
        {activeSection === "audit" && <AuditLogView />}
      </Suspense>
    </AppShell>
  );
}
