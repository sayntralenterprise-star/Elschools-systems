import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Check,
  KeyRound,
  Lock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  UserPlus,
} from "lucide-react";
import {
  empApi,
  formatEmpError,
  type PermissionView,
  type RoleView,
  type UserListItem,
} from "../../services/ipc";

interface UsersRolesViewProps {
  onRefreshSession?: () => void;
}

type RbcTab = "users" | "matrix";

const MODULE_LABELS: Record<string, string> = {
  foundation: "Institution & Calendar",
  security: "Users, RBAC & Audit",
  recovery: "Backups & Restore",
  portability: "Full Data Export",
  people: "Students & People",
  attendance: "Attendance & Care",
  academics: "Academics & Grading",
  finance: "Fees & Finance",
};

interface PermissionChecklistProps {
  groupedPermissions: Array<{ module: string; items: PermissionView[] }>;
  selectedCodes: string[];
  lockedCodes?: string[];
  onToggle: (code: string) => void;
}

function PermissionChecklist({
  groupedPermissions,
  selectedCodes,
  lockedCodes = [],
  onToggle,
}: PermissionChecklistProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {groupedPermissions.map((group) => (
        <div
          key={group.module}
          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5"
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {MODULE_LABELS[group.module] ?? group.module}
          </div>
          <div className="space-y-2">
            {group.items.map((perm) => {
              const checked = selectedCodes.includes(perm.code);
              const locked = lockedCodes.includes(perm.code);
              return (
                <label
                  key={perm.id}
                  className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors ${
                    checked
                      ? "bg-white border-[#0077BB]/35"
                      : "bg-white/70 border-slate-200 hover:bg-white"
                  } ${locked ? "opacity-85 cursor-not-allowed" : "cursor-pointer"}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={locked}
                    onChange={() => onToggle(perm.code)}
                    className="mt-0.5 rounded border-slate-300 text-[#0077BB]"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900 break-all">
                        {perm.code}
                      </span>
                      {locked && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0077BB] shrink-0">
                          <Lock className="w-3 h-3" /> Required
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      {perm.description}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function toggleCode(list: string[], code: string): string[] {
  return list.includes(code)
    ? list.filter((item) => item !== code)
    : [...list, code].sort();
}

export function UsersRolesView({ onRefreshSession }: UsersRolesViewProps) {
  const [activeTab, setActiveTab] = useState<RbcTab>("users");
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [roles, setRoles] = useState<RoleView[]>([]);
  const [permissions, setPermissions] = useState<PermissionView[]>([]);

  // Create user state
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [roleCode, setRoleCode] = useState("teacher_lecturer");

  // Reset password state
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");

  // Edit user roles state
  const [editingUser, setEditingUser] = useState<UserListItem | null>(null);
  const [editingUserRoles, setEditingUserRoles] = useState<string[]>([]);
  const [savingUserRoles, setSavingUserRoles] = useState(false);

  // Own password & recovery code state
  const [currentPwd, setCurrentPwd] = useState("");
  const [newOwnPwd, setNewOwnPwd] = useState("");
  const [generatedRecoveryCode, setGeneratedRecoveryCode] = useState<string | null>(
    null,
  );

  // Role permission editor state
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [draftRolePerms, setDraftRolePerms] = useState<string[]>([]);
  const [savingRolePerms, setSavingRolePerms] = useState(false);

  // Create custom role state
  const [showCreateRole, setShowCreateRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDesc, setNewRoleDesc] = useState("");
  const [newRolePerms, setNewRolePerms] = useState<string[]>(["students.read"]);
  const [creatingRole, setCreatingRole] = useState(false);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const [u, r, p] = await Promise.all([
        empApi.listUsers(),
        empApi.listRoles(),
        empApi.listPermissions(),
      ]);
      setUsers(u);
      setRoles(r);
      setPermissions(p);
      setSelectedRoleId((prev) => {
        if (prev && r.some((role) => role.id === prev)) return prev;
        return r[0]?.id ?? "";
      });
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) ?? roles[0] ?? null,
    [roles, selectedRoleId],
  );

  useEffect(() => {
    if (selectedRole) {
      setDraftRolePerms([...selectedRole.permissions].sort());
    }
  }, [selectedRole]);

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, PermissionView[]>();
    for (const perm of permissions) {
      const existing = groups.get(perm.module) ?? [];
      existing.push(perm);
      groups.set(perm.module, existing);
    }
    return Array.from(groups.entries()).map(([module, items]) => ({
      module,
      items,
    }));
  }, [permissions]);

  const roleNameByCode = useMemo(
    () => new Map(roles.map((r) => [r.code, r.name])),
    [roles],
  );

  const isRoleDirty = useMemo(() => {
    if (!selectedRole) return false;
    const saved = [...selectedRole.permissions].sort();
    const current = [...draftRolePerms].sort();
    return (
      saved.length !== current.length ||
      saved.some((code, idx) => code !== current[idx])
    );
  }, [selectedRole, draftRolePerms]);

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

  function startEditUserRoles(user: UserListItem) {
    setEditingUser(user);
    setEditingUserRoles([...user.roles]);
    setResetTargetId(null);
    setError(null);
    setMessage(null);
  }

  async function handleSaveUserRoles(e: FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setError(null);
    setMessage(null);
    setSavingUserRoles(true);
    try {
      await empApi.updateUserRoles(editingUser.id, editingUserRoles);
      const updatedName = editingUser.full_name;
      setEditingUser(null);
      setEditingUserRoles([]);
      setMessage(`Updated assigned roles for ${updatedName}.`);
      await refresh();
      onRefreshSession?.();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setSavingUserRoles(false);
    }
  }

  async function handleSaveRolePermissions() {
    if (!selectedRole) return;
    setError(null);
    setMessage(null);
    setSavingRolePerms(true);
    try {
      const updated = await empApi.updateRolePermissions(
        selectedRole.id,
        draftRolePerms,
      );
      setMessage(
        `Saved ${updated.permissions.length} access right(s) for ${updated.name}.`,
      );
      await refresh();
      onRefreshSession?.();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setSavingRolePerms(false);
    }
  }

  async function handleCreateCustomRole(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setCreatingRole(true);
    try {
      const created = await empApi.createRole({
        name: newRoleName,
        description: newRoleDesc || null,
        permissions: newRolePerms,
      });
      setNewRoleName("");
      setNewRoleDesc("");
      setNewRolePerms(["students.read"]);
      setShowCreateRole(false);
      setSelectedRoleId(created.id);
      setMessage(`Created custom role "${created.name}" (${created.code}).`);
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setCreatingRole(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Users &amp; RBAC Roles (FR-003, FR-004)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Unlimited staff accounts, live role assignment, and configurable
            role access rights.
          </p>
        </div>

        <div
          className="inline-flex rounded-lg border border-slate-200 bg-white p-1 gap-1 text-xs font-semibold"
          role="tablist"
          aria-label="Users and RBAC sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "users"}
            onClick={() => setActiveTab("users")}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              activeTab === "users"
                ? "bg-[#0077BB] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Users &amp; Role Assignment ({users.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "matrix"}
            onClick={() => setActiveTab("matrix")}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              activeTab === "matrix"
                ? "bg-[#0077BB] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Role &amp; Permission Matrix ({roles.length})
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-[#CC3311]/10 border border-[#CC3311]/25 text-sm text-[#CC3311]"
        >
          {error}
        </div>
      )}
      {message && (
        <div
          role="status"
          className="p-3 rounded-lg bg-[#009988]/10 border border-[#009988]/25 text-sm text-[#009988]"
        >
          {message}
        </div>
      )}

      {activeTab === "users" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form
              onSubmit={handleChangeOwn}
              className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-3"
            >
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#0077BB]" />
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
                className="px-4 py-2 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white text-sm font-medium transition-colors"
              >
                Update Password
              </button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#0077BB]" />
                <span>Offline Admin Recovery Code</span>
              </h2>
              <p className="text-xs text-slate-600">
                Generate a one-time recovery code to regain Director/Admin access
                on the sign-in screen without internet if locked out.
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
            className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#0077BB]" />
              <span>Create Offline User Account</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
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
              className="px-4 py-2 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white text-sm font-semibold transition-colors"
            >
              Create User
            </button>
          </form>

          {editingUser && (
            <form
              onSubmit={handleSaveUserRoles}
              className="bg-white rounded-xl border border-[#0077BB]/35 border-l-4 border-l-[#0077BB] shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCog className="w-4 h-4 text-[#0077BB]" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Edit Assigned Roles — {editingUser.full_name} (@
                    {editingUser.username})
                  </h3>
                </div>
                <span className="text-xs text-slate-500">
                  {editingUserRoles.length} role(s) selected
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {roles.map((role) => {
                  const checked = editingUserRoles.includes(role.code);
                  return (
                    <label
                      key={role.id}
                      className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs cursor-pointer transition-colors ${
                        checked
                          ? "bg-[#0077BB]/[0.06] border-[#0077BB]/40"
                          : "bg-slate-50 border-slate-200 hover:bg-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setEditingUserRoles((prev) =>
                            toggleCode(prev, role.code),
                          )
                        }
                        className="mt-0.5 rounded border-slate-300 text-[#0077BB]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-900">
                          {role.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {role.permissions.length} access right(s) ·{" "}
                          {role.is_system_role ? "System" : "Custom"}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={savingUserRoles || editingUserRoles.length === 0}
                  className="px-4 py-2 rounded-lg bg-[#0077BB] hover:bg-[#005F96] disabled:opacity-50 text-white text-xs font-semibold"
                >
                  {savingUserRoles ? "Saving..." : "Save User Roles"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingUser(null);
                    setEditingUserRoles([]);
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {resetTargetId && (
            <form
              onSubmit={handleReset}
              className="bg-[#EE7733]/10 rounded-xl border border-[#EE7733]/35 p-4 flex flex-wrap items-center gap-3"
            >
              <KeyRound className="w-4 h-4 text-[#EE7733]" />
              <span className="text-sm font-medium text-slate-900">
                Enter temporary password:
              </span>
              <input
                type="password"
                required
                minLength={8}
                value={resetPasswordValue}
                onChange={(e) => setResetPasswordValue(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#EE7733] hover:opacity-95 text-white text-xs font-semibold"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setResetTargetId(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium"
              >
                Cancel
              </button>
            </form>
          )}

          <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Assigned Roles</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {u.full_name}
                      </div>
                      <div className="text-xs text-slate-500">@{u.username}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {u.roles.map((r) => (
                          <span
                            key={r}
                            title={r}
                            className="inline-block px-2 py-0.5 rounded-full bg-[#0077BB]/10 text-[#0077BB] border border-[#0077BB]/20 text-xs font-medium"
                          >
                            {roleNameByCode.get(r) ?? r}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {u.locked_until ? (
                        <span className="text-[#CC3311] font-medium">
                          Locked ({u.failed_login_attempts} fails)
                        </span>
                      ) : u.is_active ? (
                        <span className="text-[#009988] font-medium">
                          Active
                        </span>
                      ) : (
                        <span className="text-slate-500">Inactive</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {u.last_login_at ?? "Never"}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => startEditUserRoles(u)}
                        className="px-3 py-1 rounded-lg border border-[#0077BB]/35 text-[#0077BB] text-xs font-semibold hover:bg-[#0077BB]/[0.06]"
                      >
                        Edit Roles
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetTargetId(u.id);
                          setEditingUser(null);
                        }}
                        className="px-3 py-1 rounded-lg border border-slate-300 text-xs font-medium hover:bg-slate-50"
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
      )}

      {activeTab === "matrix" && (
        <div className="space-y-6">
          {/* Role Selector + Create Custom Role Header */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0077BB]" />
                  <span>Edit Role Access Rights</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select any role below to inspect or toggle its allowed actions
                  across the school system.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateRole((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white text-xs font-semibold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {showCreateRole ? "Close New Role Form" : "New Custom Role"}
                </span>
              </button>
            </div>

            {showCreateRole && (
              <form
                onSubmit={handleCreateCustomRole}
                className="rounded-xl border border-[#0077BB]/30 bg-slate-50/80 p-4 space-y-4"
              >
                <div className="text-xs font-semibold text-slate-900">
                  Create Custom Staff Role
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    minLength={2}
                    placeholder="Role name (e.g. Senior Matron / Lab Technician)"
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Short description (optional)"
                    value={newRoleDesc}
                    onChange={(e) => setNewRoleDesc(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <PermissionChecklist
                  groupedPermissions={groupedPermissions}
                  selectedCodes={newRolePerms}
                  onToggle={(code) =>
                    setNewRolePerms((prev) => toggleCode(prev, code))
                  }
                />
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={creatingRole}
                    className="px-4 py-2 rounded-lg bg-[#0077BB] hover:bg-[#005F96] disabled:opacity-50 text-white text-xs font-semibold"
                  >
                    {creatingRole
                      ? "Creating Role..."
                      : `Create Custom Role (${newRolePerms.length} rights)`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreateRole(false)}
                    className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* Role Pills */}
            <div className="flex flex-wrap gap-2">
              {roles.map((r) => {
                const active = selectedRole?.id === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRoleId(r.id)}
                    className={`px-3 py-2 rounded-lg border text-left transition-colors ${
                      active
                        ? "bg-[#0077BB]/[0.08] border-[#0077BB] text-slate-900"
                        : "bg-white border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span>{r.name}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          r.is_system_role
                            ? "bg-slate-100 text-slate-600"
                            : "bg-[#009988]/10 text-[#009988]"
                        }`}
                      >
                        {r.is_system_role ? "System" : "Custom"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {r.permissions.length} / {permissions.length} access rights
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedRole && (
              <div className="pt-3 border-t border-slate-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {selectedRole.name}{" "}
                      <code className="text-xs font-mono text-slate-500">
                        ({selectedRole.code})
                      </code>
                    </div>
                    {selectedRole.description && (
                      <p className="text-xs text-slate-600 mt-0.5">
                        {selectedRole.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftRolePerms(
                          permissions.map((p) => p.code).sort(),
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftRolePerms(
                          selectedRole.code === "owner_director"
                            ? ["users.manage"]
                            : [],
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
                    >
                      Clear Non-Required
                    </button>
                    <button
                      type="button"
                      disabled={!isRoleDirty || savingRolePerms}
                      onClick={() => void handleSaveRolePermissions()}
                      className="px-4 py-1.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] disabled:opacity-50 text-white text-xs font-semibold"
                    >
                      {savingRolePerms
                        ? "Saving..."
                        : isRoleDirty
                          ? `Save Access Rights (${draftRolePerms.length})`
                          : "Saved"}
                    </button>
                  </div>
                </div>

                <PermissionChecklist
                  groupedPermissions={groupedPermissions}
                  selectedCodes={draftRolePerms}
                  lockedCodes={
                    selectedRole.code === "owner_director"
                      ? ["users.manage"]
                      : []
                  }
                  onToggle={(code) => {
                    if (
                      selectedRole.code === "owner_director" &&
                      code === "users.manage"
                    ) {
                      return;
                    }
                    setDraftRolePerms((prev) => toggleCode(prev, code));
                  }}
                />
              </div>
            )}
          </div>

          {/* All-Roles Comparison Matrix */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                All-Roles Access Rights Comparison Matrix
              </h3>
              <span className="text-xs text-slate-500">
                Click any permission row or role pill above to modify rights
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold sticky left-0 bg-slate-50 z-10 min-w-[200px]">
                      Permission
                    </th>
                    {roles.map((r) => (
                      <th
                        key={r.id}
                        className="px-3 py-2.5 text-center font-semibold min-w-[110px]"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedRoleId(r.id)}
                          className={`hover:text-[#0077BB] ${
                            selectedRole?.id === r.id ? "text-[#0077BB]" : ""
                          }`}
                        >
                          {r.name}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {permissions.map((perm) => (
                    <tr key={perm.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2 sticky left-0 bg-white z-10 border-r border-slate-100">
                        <div className="font-mono font-semibold text-slate-900">
                          {perm.code}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[220px]">
                          {perm.description}
                        </div>
                      </td>
                      {roles.map((r) => {
                        const allowed = r.permissions.includes(perm.code);
                        return (
                          <td
                            key={`${r.id}-${perm.id}`}
                            className="px-3 py-2 text-center"
                          >
                            {allowed ? (
                              <span
                                className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#009988]/15 text-[#009988]"
                                title={`${r.name}: ${perm.code} allowed`}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </span>
                            ) : (
                              <span
                                className="text-slate-300 font-medium"
                                title={`${r.name}: ${perm.code} not assigned`}
                              >
                                —
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
