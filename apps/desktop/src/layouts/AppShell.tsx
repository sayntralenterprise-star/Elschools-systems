import { useState, type FormEvent, type ReactNode } from "react";
import {
  Award,
  Baby,
  Banknote,
  BookOpen,
  Calendar,
  ClipboardCheck,
  Cloud,
  DatabaseBackup,
  FileClock,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { EDITION_META } from "../modules/dashboard/editionMeta";
import {
  empApi,
  formatEmpError,
  hasPermission,
  type AuthSession,
  type BootstrapStatus,
  type GlobalSearchHit,
} from "../services/ipc";

export type NavSection =
  | "dashboard"
  | "people"
  | "attendance"
  | "early_childhood"
  | "academics"
  | "higher_ed"
  | "finance"
  | "communication"
  | "calendar"
  | "users"
  | "licensing"
  | "updates"
  | "cloud"
  | "ai"
  | "backups"
  | "audit";

interface AppShellProps {
  status: BootstrapStatus;
  session: AuthSession;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onLogout: () => void;
  children: ReactNode;
}

export function AppShell({
  status,
  session,
  activeSection,
  onSelectSection,
  onLogout,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchHits, setSearchHits] = useState<GlobalSearchHit[]>([]);
  const [showHits, setShowHits] = useState(false);

  const [showPwdModal, setShowPwdModal] = useState(false);
  const [curPwd, setCurPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);
  const [pwdBusy, setPwdBusy] = useState(false);

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);
    setPwdBusy(true);
    try {
      await empApi.changeOwnPassword(curPwd, newPwd);
      setCurPwd("");
      setNewPwd("");
      setPwdSuccess("Password updated.");
    } catch (err) {
      setPwdError(formatEmpError(err));
    } finally {
      setPwdBusy(false);
    }
  }

  const scope = status.institution?.edition_scope ?? "institution_suite";
  const editionMeta = EDITION_META[scope];
  const showEc = scope === "institution_suite" || scope === "early_childhood";
  const showSchool =
    scope === "institution_suite" ||
    scope === "primary" ||
    scope === "secondary";
  const showHe = scope === "institution_suite" || scope === "higher_ed";

  async function handleSearch(q: string) {
    setSearchQuery(q);
    if (q.trim().length < 2) {
      setSearchHits([]);
      setShowHits(false);
      return;
    }
    try {
      const hits = await empApi.searchGlobal(q);
      setSearchHits(hits);
      setShowHits(true);
    } catch {
      setSearchHits([]);
    }
  }

  const navGroups: Array<{
    heading: string;
    items: Array<{
      id: NavSection;
      label: string;
      icon: typeof LayoutDashboard;
      visible: boolean;
    }>;
  }> = [
    {
      heading: "Overview",
      items: [
        {
          id: "dashboard",
          label: editionMeta.sidebarLabels.dashboard,
          icon: LayoutDashboard,
          visible: true,
        },
      ],
    },
    {
      heading: "Academic & Care",
      items: [
        {
          id: "people",
          label: editionMeta.sidebarLabels.people,
          icon: Users,
          visible: hasPermission(session, "students.read"),
        },
        {
          id: "attendance",
          label: "Attendance",
          icon: ClipboardCheck,
          visible:
            hasPermission(session, "attendance.write") ||
            hasPermission(session, "students.read"),
        },
        {
          id: "early_childhood",
          label: editionMeta.sidebarLabels.earlyChildhood,
          icon: Baby,
          visible: showEc && hasPermission(session, "students.read"),
        },
        {
          id: "academics",
          label: editionMeta.sidebarLabels.academics,
          icon: BookOpen,
          visible: showSchool,
        },
        {
          id: "higher_ed",
          label: editionMeta.sidebarLabels.higherEd,
          icon: GraduationCap,
          visible: showHe,
        },
      ],
    },
    {
      heading: "Operations",
      items: [
        {
          id: "finance",
          label: "Fees & Finance",
          icon: Banknote,
          visible: hasPermission(session, "finance.read"),
        },
        {
          id: "communication",
          label: "Communication",
          icon: MessageSquare,
          visible: true,
        },
        {
          id: "calendar",
          label: "Academic Calendar",
          icon: Calendar,
          visible: true,
        },
      ],
    },
    {
      heading: "Administration",
      items: [
        {
          id: "users",
          label: "Users & RBAC",
          icon: Users,
          visible: hasPermission(session, "users.manage"),
        },
        { id: "licensing", label: "Licensing", icon: Award, visible: true },
        {
          id: "backups",
          label: "Backups & Export",
          icon: DatabaseBackup,
          visible:
            hasPermission(session, "backup.manage") ||
            hasPermission(session, "export.full"),
        },
        { id: "cloud", label: "Cloud & Sync", icon: Cloud, visible: true },
        { id: "ai", label: "AI Assistant", icon: Sparkles, visible: true },
        { id: "updates", label: "Software Updates", icon: RefreshCw, visible: true },
        {
          id: "audit",
          label: "Audit & Sync Log",
          icon: FileClock,
          visible: hasPermission(session, "audit.read"),
        },
      ],
    },
  ];

  return (
    <div className="h-screen flex bg-[#F6F8FB] text-slate-900 overflow-hidden">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 h-screen shrink-0 bg-[#10243A] text-slate-100 flex flex-col border-r border-[#1F3852] shadow-xl transition-all duration-200 print:hidden lg:static lg:translate-x-0 lg:shadow-none ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        } ${sidebarCollapsed ? "lg:w-[76px]" : "lg:w-72"}`}
      >
        <div className="px-4 py-4 border-b border-[#1F3852]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 font-bold text-sm tracking-tight min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#0077BB] flex items-center justify-center text-white shrink-0 shadow-lg shadow-sky-950/30">
                <GraduationCap className="w-4 h-4" />
              </div>
              {!sidebarCollapsed && (
                <div className="truncate">
                  <span className="text-white">EduManage</span>{" "}
                  <span className="text-sky-300">Pro</span>
                  <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                    School management
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!sidebarCollapsed && (
            <>
              <p className="mt-4 font-semibold text-sm text-white truncate">
                {status.institution?.name ?? "Institution"}
              </p>
              <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                <span
                  className="px-2.5 py-1 rounded-full border border-sky-300/25 bg-sky-300/10 text-sky-200 text-[10px] font-semibold tracking-wide uppercase"
                >
                  {editionMeta.shortLabel}
                </span>
                <span className="text-[11px] text-slate-400 font-medium">
                  {status.institution?.currency_code ?? "UGX"}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1.5 truncate">
                {editionMeta.tagline}
              </p>
            </>
          )}
        </div>

        <nav
          className="flex-1 min-h-0 px-3 py-3 overflow-y-auto"
          aria-label="Primary navigation"
        >
          {navGroups.map((group) => {
            const visibleItems = group.items.filter((item) => item.visible);
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.heading} className="mb-2">
                {!sidebarCollapsed && (
                  <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500 px-3 pt-4 pb-2">
                    {group.heading}
                  </div>
                )}
                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={item.label}
                        aria-current={active ? "page" : undefined}
                        onClick={() => {
                          onSelectSection(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`relative w-full flex items-center ${
                          sidebarCollapsed
                            ? "justify-center px-2 py-3"
                            : "gap-3 px-3 py-2.5"
                        } rounded-xl text-[12px] transition-all duration-150 text-left ${
                          active
                            ? "bg-[#0077BB] text-white font-semibold shadow-md shadow-sky-950/25"
                            : "text-slate-300 font-medium hover:bg-white/[0.07] hover:text-white"
                        }`}
                      >
                        <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? "text-sky-100" : "text-slate-400"}`} />
                        {!sidebarCollapsed && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {!sidebarCollapsed ? (
          <div className="p-4 bg-[#0C1C2D] border-t border-[#1F3852] text-[11px] text-slate-300 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Local engine</span>
              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-emerald-400/10 text-emerald-300 border border-emerald-300/20 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
                Ready
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Current period</span>
              <span className="text-white font-medium truncate max-w-[130px]">
                {status.active_year?.name ?? "—"} / {status.active_term?.name ?? "—"}
              </span>
            </div>
          </div>
        ) : (
          <div
            className="p-3 bg-[#0C1C2D] border-t border-[#1F3852] flex justify-center"
            title="Local engine ready"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,0.65)]" />
          </div>
        )}
      </aside>

      <div className="flex-1 min-h-0 flex flex-col min-w-0">
        <header className="min-h-16 py-2.5 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden">
          <div className="flex items-center gap-2.5 flex-1 min-w-[200px] max-w-md">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="relative flex-1 min-w-[150px]">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => void handleSearch(e.target.value)}
                  onBlur={() => setTimeout(() => setShowHits(false), 180)}
                  placeholder="Search students, guardians, staff, receipts..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:border-[#0077BB]"
                />
              </div>
              {showHits && searchHits.length > 0 && (
                <div className="absolute z-30 mt-1 w-full bg-white rounded-lg border border-slate-200 shadow-lg max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {searchHits.map((h) => (
                    <button
                      key={`${h.entity_type}-${h.entity_id}`}
                      type="button"
                      onMouseDown={() => {
                        setShowHits(false);
                        onSelectSection(
                          h.entity_type === "receipt" ? "finance" : "people",
                        );
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50"
                    >
                      <div className="text-xs font-medium text-slate-900">
                        {h.display_title}
                      </div>
                      <div className="text-[11px] text-slate-500 uppercase">
                        {h.entity_type} · {h.secondary_text}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
            <span
              className={`hidden xl:inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-semibold ${editionMeta.headerBadgeClass}`}
            >
              {editionMeta.title}
            </span>
            <div className="hidden md:block text-right">
              <p className="text-sm font-medium text-slate-900">
                {session.full_name}
              </p>
              <p className="text-xs text-slate-500">
                @{session.username} · {session.roles.join(", ")}
              </p>
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowPwdModal((v) => !v);
                  setPwdError(null);
                  setPwdSuccess(null);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Set Password</span>
              </button>

              {showPwdModal && (
                <form
                  onSubmit={handleChangePassword}
                  className="absolute right-0 mt-2 w-[min(18rem,calc(100vw-2rem))] z-40 bg-white rounded-xl border border-slate-200 shadow-lg p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Set My Password
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowPwdModal(false)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Close
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    placeholder="Current password"
                    value={curPwd}
                    onChange={(e) => setCurPwd(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="New password (min 8 chars)"
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  {pwdError && (
                    <p className="text-xs text-[#CC3311]">{pwdError}</p>
                  )}
                  {pwdSuccess && (
                    <p className="text-xs text-[#009988]">{pwdSuccess}</p>
                  )}
                  <button
                    type="submit"
                    disabled={pwdBusy}
                    className="w-full py-1.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] disabled:opacity-50 text-white text-xs font-semibold"
                  >
                    {pwdBusy ? "Saving..." : "Update Password"}
                  </button>
                </form>
              )}
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden min-w-0">
          <div className="max-w-[1440px] mx-auto w-full p-4 sm:p-6 lg:p-8 min-w-0">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
