import { useEffect, useState, type FormEvent } from "react";
import { KeyRound, ShieldAlert, UserPlus } from "lucide-react";
import {
  empApi,
  formatEmpError,
  type RoleView,
  type UserListItem,
} from "../../services/ipc";

export function UsersRolesView() {
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [roles, setRoles] = useState<RoleView[]>([]);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [roleCode, setRoleCode] = useState("teacher_lecturer");
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");

  const [currentPwd, setCurrentPwd] = useState("");
  const [newOwnPwd, setNewOwnPwd] = useState("");
  const [generatedRecoveryCode, setGeneratedRecoveryCode] = useState<string | null>(
    null,
  );

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const [u, r] = await Promise.all([
        empApi.listUsers(),
        empApi.listRoles(),
      ]);
      setUsers(u);
      setRoles(r);
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleChangeOwn(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await empApi.changeOwnPassword(currentPwd, newOwnPwd);
      setCurrentPwd("");
      setNewOwnPwd("");
      setMessage("Your password has been updated cleanly.");
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleGenerateRecoveryCode() {
    setError(null);
    setMessage(null);
    try {
      const code = await empApi.generateAdminRecoveryCode();
      setGeneratedRecoveryCode(code);
      setMessage(
        "Generated a one-time Offline Admin Recovery Code. Print or store it safely.",
      );
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await empApi.createUser({
        username,
        full_name: fullName,
        email: null,
        phone: null,
        password,
        role_code: roleCode,
      });
      setUsername("");
      setFullName("");
      setPassword("");
      setMessage("User created successfully with Argon2id password hash.");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleReset(e: FormEvent) {
    e.preventDefault();
    if (!resetTargetId) return;
    setError(null);
    setMessage(null);
    try {
      await empApi.resetUserPassword(resetTargetId, resetPasswordValue);
      setResetTargetId(null);
      setResetPasswordValue("");
      setMessage(
        "Password reset offline. User will be flagged for password update.",
      );
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Users & RBAC Roles (FR-003, FR-004)
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Unlimited staff and user accounts — zero per-teacher or per-login
          licence fees.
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form
          onSubmit={handleChangeOwn}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
        >
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-blue-700" />
            <span>Change My Password</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="password"
              required
              placeholder="Current password"
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="New password (8+ chars)"
              value={newOwnPwd}
              onChange={(e) => setNewOwnPwd(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium"
          >
            Update Password
          </button>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-blue-700" />
            <span>Offline Admin Recovery Code</span>
          </h2>
          <p className="text-xs text-slate-600">
            Generate a one-time recovery code to regain Director/Admin access on
            the sign-in screen without internet if locked out.
          </p>
          {generatedRecoveryCode && (
            <div className="p-3 rounded-lg bg-slate-950 text-white font-mono text-sm tracking-wide">
              {generatedRecoveryCode}
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleGenerateRecoveryCode()}
            className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-900 text-sm font-medium"
          >
            {generatedRecoveryCode
              ? "Rotate Recovery Code"
              : "Generate Recovery Code"}
          </button>
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-teal-600" />
          <span>Create Offline User Account</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            required
            minLength={3}
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={roleCode}
            onChange={(e) => setRoleCode(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {roles.map((r) => (
              <option key={r.id} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
          <input
            type="password"
            required
            minLength={8}
            placeholder="Password (8+ chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium"
        >
          Create User
        </button>
      </form>

      {resetTargetId && (
        <form
          onSubmit={handleReset}
          className="bg-amber-50 rounded-xl border border-amber-200 p-4 flex flex-wrap items-center gap-3"
        >
          <KeyRound className="w-4 h-4 text-amber-700" />
          <span className="text-sm font-medium text-amber-900">
            Enter temporary password:
          </span>
          <input
            type="password"
            required
            minLength={8}
            value={resetPasswordValue}
            onChange={(e) => setResetPasswordValue(e.target.value)}
            className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded bg-amber-700 text-white text-xs font-medium"
          >
            Confirm Reset
          </button>
          <button
            type="button"
            onClick={() => setResetTargetId(null)}
            className="px-3 py-1.5 rounded border border-amber-300 text-xs"
          >
            Cancel
          </button>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Roles</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Last Login</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-900">{u.full_name}</div>
                  <div className="text-xs text-slate-500">@{u.username}</div>
                </td>
                <td className="px-4 py-3">
                  {u.roles.map((r) => (
                    <span
                      key={r}
                      className="inline-block mr-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-medium"
                    >
                      {r}
                    </span>
                  ))}
                </td>
                <td className="px-4 py-3 text-xs">
                  {u.locked_until ? (
                    <span className="text-rose-700 font-medium">
                      Locked ({u.failed_login_attempts} fails)
                    </span>
                  ) : u.is_active ? (
                    <span className="text-emerald-700 font-medium">Active</span>
                  ) : (
                    <span className="text-slate-500">Inactive</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {u.last_login_at ?? "Never"}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => setResetTargetId(u.id)}
                    className="px-3 py-1 rounded border border-slate-300 text-xs font-medium hover:bg-slate-50"
                  >
                    Reset Password
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
