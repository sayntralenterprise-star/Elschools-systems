import { useState, type FormEvent } from "react";
import { KeyRound, Lock, RotateCcw } from "lucide-react";
import {
  empApi,
  formatEmpError,
  type AuthSession,
  type BootstrapStatus,
} from "../../services/ipc";

interface LoginScreenProps {
  status: BootstrapStatus;
  onSuccess: (session: AuthSession) => void;
  onDatabaseRestored: () => void;
}

export function LoginScreen({
  status,
  onSuccess,
  onDatabaseRestored,
}: LoginScreenProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [showRecovery, setShowRecovery] = useState(false);
  const [recUsername, setRecUsername] = useState("");
  const [recSecret, setRecSecret] = useState("");
  const [recNewPassword, setRecNewPassword] = useState("");
  const [recError, setRecError] = useState<string | null>(null);
  const [recBusy, setRecBusy] = useState(false);

  const [showRestore, setShowRestore] = useState(false);
  const [backupPath, setBackupPath] = useState("");
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const session = await empApi.login(username, password);
      onSuccess(session);
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleOfflineRecovery(e: FormEvent) {
    e.preventDefault();
    setRecError(null);
    setNotice(null);
    setRecBusy(true);
    try {
      await empApi.recoverPasswordOffline(recUsername, recSecret, recNewPassword);
      setUsername(recUsername);
      setPassword("");
      setRecSecret("");
      setRecNewPassword("");
      setShowRecovery(false);
      setNotice(
        "Password updated. Sign in with your username and new password.",
      );
    } catch (err) {
      setRecError(formatEmpError(err));
    } finally {
      setRecBusy(false);
    }
  }

  async function handleEmergencyRestore(e: FormEvent) {
    e.preventDefault();
    setRestoreMsg(null);
    try {
      await empApi.restoreFromBackupFile(backupPath);
      onDatabaseRestored();
    } catch (err) {
      setRestoreMsg(formatEmpError(err));
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] border border-slate-200/90 border-t-2 border-t-[#0077BB] p-6 space-y-5">
        <div className="text-center">
          <div className="mx-auto w-11 h-11 rounded-xl bg-[#0077BB]/10 text-[#0077BB] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 mt-3">
            {status.institution?.name ?? "Education Management Platform"}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Offline Authentication (Argon2id) · Local SQLite Engine
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-[#CC3311]/10 border border-[#CC3311]/25 text-sm text-[#CC3311]"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="p-3 rounded-lg bg-[#009988]/10 border border-[#009988]/25 text-sm text-[#009988]"
          >
            {notice}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Username</span>
            <input
              type="text"
              required
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0077BB]"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Password</span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0077BB]"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            {loading ? "Verifying..." : "Sign In"}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-200 space-y-3 text-center">
          <button
            type="button"
            onClick={() => {
              setShowRecovery(!showRecovery);
              setShowRestore(false);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0077BB]"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Set / Reset My Password</span>
          </button>

          {showRecovery && (
            <form
              onSubmit={handleOfflineRecovery}
              className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5 text-left"
            >
              <p className="text-xs text-slate-600">
                Any user role can set or reset their own password locally by
                entering their username and choosing a new password.
              </p>
              <input
                type="text"
                required
                value={recUsername}
                onChange={(e) => setRecUsername(e.target.value)}
                placeholder="Your username (e.g. director, bursar, teacher1)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={recSecret}
                onChange={(e) => setRecSecret(e.target.value)}
                placeholder="Optional recovery code (if issued)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <input
                type="password"
                required
                minLength={8}
                value={recNewPassword}
                onChange={(e) => setRecNewPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              {recError && <p className="text-xs text-[#CC3311]">{recError}</p>}
              <button
                type="submit"
                disabled={recBusy}
                className="w-full py-2 rounded-lg bg-[#0077BB] hover:bg-[#005F96] disabled:opacity-50 text-white text-xs font-semibold"
              >
                {recBusy ? "Saving..." : "Set / Reset Password"}
              </button>
            </form>
          )}

          <div>
            <button
              type="button"
              onClick={() => {
                setShowRestore(!showRestore);
                setShowRecovery(false);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0077BB]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Recovery Wizard (Restore from Backup File)</span>
            </button>
          </div>

          {showRestore && (
            <form onSubmit={handleEmergencyRestore} className="space-y-2 text-left">
              <input
                type="text"
                required
                value={backupPath}
                onChange={(e) => setBackupPath(e.target.value)}
                placeholder="Path to .empbak or external .zip bundle"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              {restoreMsg && (
                <p className="text-xs text-[#CC3311]">{restoreMsg}</p>
              )}
              <button
                type="submit"
                className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium"
              >
                Verify & Restore Backup
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
