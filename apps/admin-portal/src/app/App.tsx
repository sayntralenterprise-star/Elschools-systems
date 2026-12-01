import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  Cloud,
  FileClock,
  HardDrive,
  LayoutDashboard,
  Lock,
  Menu,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  adminApi,
  canPerformFinanceAction,
  formatBytes,
  formatRevenueUgx,
  type VendorAuditItem,
  type VendorCredentials,
  type VendorDashboardKpis,
  type VendorInstitutionItem,
  type VendorInvoiceItem,
  type VendorPackageItem,
  type VendorRole,
} from "../services/adminApi";

type AdminTab = "dashboard" | "institutions" | "billing" | "audit";

export function App() {
  const [baseUrl, setBaseUrl] = useState("http://127.0.0.1:8000");
  const [adminToken, setAdminToken] = useState("emp-dev-vendor-admin-token");
  const [role, setRole] = useState<VendorRole>("finance_admin");
  const [mfaVerified, setMfaVerified] = useState(true);
  const [operatorId, setOperatorId] = useState("vendor-ops-01");

  const [tab, setTab] = useState<AdminTab>("dashboard");
  const [dashboard, setDashboard] = useState<VendorDashboardKpis | null>(null);
  const [institutions, setInstitutions] = useState<VendorInstitutionItem[]>([]);
  const [invoices, setInvoices] = useState<VendorInvoiceItem[]>([]);
  const [packages, setPackages] = useState<VendorPackageItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<VendorAuditItem[]>([]);

  const [newInstName, setNewInstName] = useState("");
  const [newEdition, setNewEdition] = useState("institution_suite");
  const [newCapacity, setNewCapacity] = useState(1000);
  const [issuedKey, setIssuedKey] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState(() => new Date());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const creds: VendorCredentials = {
    baseUrl,
    adminToken,
    role,
    mfaVerified,
    operatorId,
  };

  const canFinance = canPerformFinanceAction(role, mfaVerified);

  const refreshAll = useCallback(async () => {
    setError(null);
    const currentCreds: VendorCredentials = {
      baseUrl,
      adminToken,
      role,
      mfaVerified,
      operatorId,
    };
    try {
      const [dash, insts, bill, logs] = await Promise.all([
        adminApi.getDashboard(currentCreds),
        adminApi.listInstitutions(currentCreds),
        adminApi.listBilling(currentCreds),
        adminApi.listAuditLogs(currentCreds),
      ]);
      setDashboard(dash);
      setInstitutions(insts.items);
      setInvoices(bill.invoices);
      setPackages(bill.packages);
      setAuditLogs(logs.items);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin data.");
    }
  }, [adminToken, baseUrl, mfaVerified, operatorId, role]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  async function handleIssueInstitution(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await adminApi.issueInstitutionLicence(creds, {
        name: newInstName,
        edition: newEdition,
        student_capacity: Number(newCapacity),
        max_installations: 1,
      });
      setIssuedKey(
        `${res.licence.licence_id_code} · Save once: ${res.plain_licence_key}`,
      );
      setNewInstName("");
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed issuing licence.");
    }
  }

  async function handleManualVerify(invoiceId: string) {
    setError(null);
    try {
      await adminApi.verifyManualPayment(
        creds,
        invoiceId,
        "Verified via Vendor Finance Admin Portal",
      );
      setNotice("Manual payment verified and subscriptions activated.");
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    }
  }

  async function handleRefund(invoiceId: string) {
    setError(null);
    try {
      await adminApi.refundInvoice(
        creds,
        invoiceId,
        "Audited refund via Vendor Finance Admin Portal",
      );
      setNotice("Invoice refunded and Cloud/AI subscriptions suspended.");
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refund failed.");
    }
  }

  async function handleUpdateDraftPrice(code: string, currentPrice: number) {
    const next = currentPrice + 5000;
    setError(null);
    try {
      await adminApi.updatePackagePrice(creds, code, next);
      setNotice(`Updated draft pricing for ${code} to ${formatRevenueUgx(next)}/mo.`);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Price update failed.");
    }
  }

  const editionCounts = institutions.reduce<Record<string, number>>(
    (acc, item) => {
      const edition = item.licences[0]?.edition ?? "institution_suite";
      acc[edition] = (acc[edition] ?? 0) + 1;
      return acc;
    },
    {},
  );
  const editionOrder: Array<{ key: string; label: string }> = [
    { key: "institution_suite", label: "Institution Suite" },
    { key: "secondary", label: "Secondary Edition" },
    { key: "primary", label: "Primary Edition" },
    { key: "early_childhood", label: "Early Childhood" },
    { key: "higher_ed", label: "Higher Education" },
  ];
  const rankedEditions = editionOrder
    .map((ed) => ({
      key: ed.key,
      label: ed.label,
      count: editionCounts[ed.key] ?? 0,
    }))
    .sort((a, b) => b.count - a.count);
  const maxEditionCount = Math.max(1, ...rankedEditions.map((e) => e.count));
  const leadEdition = rankedEditions[0];

  const paidInvoicesCount = invoices.filter((i) => i.status === "paid").length;
  const pendingInvoicesCount = invoices.filter(
    (i) => i.status === "pending_payment",
  ).length;
  const refundedInvoicesCount = invoices.filter(
    (i) => i.status === "refunded",
  ).length;
  const totalInvoicesCount = invoices.length;
  const invoiceSlices = [
    {
      label: "Paid",
      count: paidInvoicesCount,
      percent:
        totalInvoicesCount > 0
          ? Math.round((paidInvoicesCount / totalInvoicesCount) * 100)
          : 0,
      color: "#009988",
    },
    {
      label: "Pending Verification",
      count: pendingInvoicesCount,
      percent:
        totalInvoicesCount > 0
          ? Math.round((pendingInvoicesCount / totalInvoicesCount) * 100)
          : 0,
      color: "#EE7733",
    },
    {
      label: "Refunded",
      count: refundedInvoicesCount,
      percent:
        totalInvoicesCount > 0
          ? Math.round((refundedInvoicesCount / totalInvoicesCount) * 100)
          : 0,
      color: "#CC3311",
    },
  ];
  const invoicePaidPct =
    totalInvoicesCount > 0
      ? Math.round((paidInvoicesCount / totalInvoicesCount) * 100)
      : 0;

  const r2QuotaTotalBytes = institutions.reduce(
    (sum, item) => sum + (item.storage_usage.quota_bytes || 0),
    0,
  );
  const r2UtilPct =
    dashboard && r2QuotaTotalBytes > 0
      ? Math.min(
          100,
          Math.round((dashboard.total_r2_bytes_used / r2QuotaTotalBytes) * 100),
        )
      : 0;
  const licenceCoveragePct =
    dashboard && dashboard.institutions_count > 0
      ? Math.min(
          100,
          Math.round(
            (dashboard.active_licences_count / dashboard.institutions_count) *
              100,
          ),
        )
      : 0;
  const cloudAdoptionPct =
    dashboard && dashboard.institutions_count > 0
      ? Math.min(
          100,
          Math.round(
            (dashboard.active_cloud_customers_count /
              dashboard.institutions_count) *
              100,
          ),
        )
      : 0;

  const updatedTimeText = lastUpdated.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let donutCumulative = 0;

  return (
    <div className="min-h-screen flex bg-[#F6F8FB] text-slate-900 overflow-x-hidden">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-4 border-b border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-tight text-slate-900 truncate">
                  EMP <span className="text-[#0077BB]">Vendor Admin</span>
                </div>
                <p className="text-[11px] text-slate-500 truncate">
                  Zero School-Data Isolation (ADM-002)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 text-xs">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-3 pt-1 pb-1">
            Platform Control
          </div>
          {(
            [
              { id: "dashboard", label: "Executive Dashboard", icon: LayoutDashboard },
              { id: "institutions", label: "Institutions & Licences", icon: Building2 },
              { id: "billing", label: "Billing & Packages", icon: Banknote },
              { id: "audit", label: "Vendor Audit Trail", icon: FileClock },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                  active
                    ? "bg-[#0077BB]/[0.08] text-[#0077BB] font-semibold border-l-2 border-[#0077BB] rounded-r-lg rounded-l-none"
                    : "text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900 rounded-lg border-l-2 border-transparent"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 bg-slate-50/80 border-t border-slate-200 space-y-2 text-[11px]">
          <label className="block font-medium text-slate-500">
            Operator Role (RBAC)
          </label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as VendorRole)}
            className="w-full rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-slate-900 font-medium"
          >
            <option value="super_admin">super_admin</option>
            <option value="finance_admin">finance_admin</option>
            <option value="support_agent">support_agent</option>
            <option value="release_manager">release_manager</option>
          </select>
          <label className="flex items-center gap-2 text-slate-700">
            <input
              type="checkbox"
              checked={mfaVerified}
              onChange={(e) => setMfaVerified(e.target.checked)}
              className="rounded border-slate-300"
            />
            MFA Verified Session
          </label>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-slate-500 font-medium">API:</span>
            <input
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono w-full sm:w-44 focus:bg-white focus:border-[#0077BB]"
            />
            <span className="text-slate-500 font-medium">Token:</span>
            <input
              type="password"
              value={adminToken}
              onChange={(e) => setAdminToken(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono w-full sm:w-40 focus:bg-white focus:border-[#0077BB]"
            />
            <span className="text-slate-500 font-medium">Operator:</span>
            <input
              type="text"
              value={operatorId}
              onChange={(e) => setOperatorId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono w-full sm:w-28 focus:bg-white focus:border-[#0077BB]"
            />
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Updated {updatedTimeText}</span>
            </span>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white font-semibold transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6 min-w-0">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#CC3311]/10 border border-[#CC3311]/25 text-sm text-[#CC3311] flex items-center gap-2"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-lg bg-[#009988]/10 border border-[#009988]/25 text-sm text-[#009988] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}
          {issuedKey && (
            <div className="p-3 rounded-lg bg-[#EE7733]/10 border border-[#EE7733]/30 text-xs font-mono text-slate-900">
              {issuedKey}
            </div>
          )}

          {tab === "dashboard" && dashboard && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                    Vendor Commercial Overview
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Commercial licences, Cloud/AI subscriptions, and Cloudflare
                    R2 footprint across onboarded schools
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#009988]/10 border border-[#009988]/25 text-[#009988] text-xs font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Zero School-Data Isolation Active
                </span>
              </div>

              {/* Level-1 Benchmarked KPI Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-slate-200/90 border-t-2 border-t-[#0077BB] shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Total Verified Revenue
                    </span>
                    <Banknote className="w-5 h-5 text-[#0077BB]" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2 flex-wrap">
                    <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {formatRevenueUgx(dashboard.total_revenue_minor)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#009988]/10 text-[#009988] border border-[#009988]/25 text-xs font-semibold">
                      Verified
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {paidInvoicesCount} paid · {pendingInvoicesCount} awaiting
                    verification
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Active Licences
                    </span>
                    <Building2 className="w-5 h-5 text-slate-400" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2 flex-wrap">
                    <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {dashboard.active_licences_count} /{" "}
                      {dashboard.institutions_count}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#0077BB]/10 text-[#0077BB] border border-[#0077BB]/25 text-xs font-semibold">
                      {licenceCoveragePct}% Active
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0077BB]"
                      style={{ width: `${licenceCoveragePct}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    {dashboard.pending_transfers_count} pending PC transfers
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Cloud &amp; AI Adoption
                    </span>
                    <Cloud className="w-5 h-5 text-slate-400" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2 flex-wrap">
                    <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {dashboard.active_cloud_customers_count} /{" "}
                      {dashboard.active_ai_customers_count}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#009988]/10 text-[#009988] border border-[#009988]/25 text-xs font-semibold">
                      {cloudAdoptionPct}% Cloud
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#009988]"
                      style={{ width: `${cloudAdoptionPct}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    Active Cloud Sync vs. AI Gateway seats
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Cloudflare R2 Storage
                    </span>
                    <HardDrive className="w-5 h-5 text-slate-400" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2 flex-wrap">
                    <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {formatBytes(dashboard.total_r2_bytes_used)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold">
                      {r2UtilPct}% Quota
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#EE7733]"
                      style={{ width: `${r2UtilPct}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    Encrypted school backup &amp; document blobs
                  </p>
                </div>
              </div>

              {/* Level-2 Insight Charts */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-6 min-w-0 bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-base font-semibold tracking-tight text-slate-900">
                        {institutions.length > 0 && leadEdition
                          ? `${leadEdition.label} leads commercial deployments (${leadEdition.count} schools)`
                          : "Institutions by Edition Scope"}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Ranked count of onboarded institutions by primary licensed
                        edition
                      </p>
                    </div>
                    <div className="space-y-2.5">
                      {rankedEditions.map((item, idx) => {
                        const pct = Math.round(
                          (item.count / maxEditionCount) * 100,
                        );
                        return (
                          <div key={item.key} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-800">
                                {item.label}
                              </span>
                              <span className="font-semibold text-slate-900 tabular-nums">
                                {item.count}
                              </span>
                            </div>
                            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${item.count > 0 ? Math.max(4, pct) : 0}%`,
                                  backgroundColor:
                                    idx === 0 && item.count > 0
                                      ? "#0077BB"
                                      : "#94A3B8",
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <table className="sr-only">
                      <thead>
                        <tr>
                          <th>Edition</th>
                          <th>Institutions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rankedEditions.map((e) => (
                          <tr key={e.key}>
                            <td>{e.label}</td>
                            <td>{e.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="pt-2.5 border-t border-slate-100 text-xs text-slate-400">
                    Source: Cloud licensing registry · Metadata only
                  </div>
                </div>

                <div className="xl:col-span-6 min-w-0 bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-base font-semibold tracking-tight text-slate-900">
                        {totalInvoicesCount > 0
                          ? `${invoicePaidPct}% of commercial invoices verified paid`
                          : "Commercial Invoice Verification Breakdown"}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Paid vs. pending manual verification vs. refunded invoices
                        (count &amp; share)
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-6 py-1">
                      <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                        <svg
                          viewBox="0 0 120 120"
                          className="w-full h-full -rotate-90"
                          role="img"
                          aria-label={`Paid invoices: ${invoicePaidPct}%`}
                        >
                          <circle
                            cx="60"
                            cy="60"
                            r={radius}
                            fill="none"
                            stroke="#e2e8f0"
                            strokeWidth="16"
                          />
                          {totalInvoicesCount > 0 &&
                            invoiceSlices.map((s) => {
                              const frac = s.count / totalInvoicesCount;
                              const dash = frac * circumference;
                              const offset = -donutCumulative * circumference;
                              donutCumulative += frac;
                              if (s.count === 0) return null;
                              return (
                                <circle
                                  key={s.label}
                                  cx="60"
                                  cy="60"
                                  r={radius}
                                  fill="none"
                                  stroke={s.color}
                                  strokeWidth="16"
                                  strokeDasharray={`${dash} ${circumference}`}
                                  strokeDashoffset={offset}
                                />
                              );
                            })}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                          <span className="text-lg font-bold text-slate-900 leading-none">
                            {invoicePaidPct}%
                          </span>
                          <span className="text-xs text-slate-500 mt-0.5">
                            Paid
                          </span>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 sm:min-w-[160px] w-full space-y-2.5">
                        {invoiceSlices.map((s) => (
                          <div
                            key={s.label}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="inline-flex items-center gap-2 text-slate-700">
                              <span
                                className="w-3 h-3 rounded-sm"
                                style={{ backgroundColor: s.color }}
                              />
                              {s.label}
                            </span>
                            <span className="font-semibold text-slate-900 tabular-nums">
                              {s.count} ({s.percent}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-slate-100 text-xs text-slate-400">
                    Source: Vendor commercial ledger · Offline-audit synchronized
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200/90 border-l-4 border-l-[#0077BB] p-5 text-xs text-slate-700 space-y-1">
                <div className="font-semibold text-slate-900">
                  Zero School-Data Rule Enforced ({dashboard.school_data_access})
                </div>
                <p>
                  Vendor Support &amp; Finance operators view institution, licence,
                  R2 usage bytes, and commercial billing records only. Student,
                  guardian, academic, and school-fee ledger tables never exist in
                  Vendor Admin APIs.
                </p>
              </div>
            </div>
          )}

          {tab === "institutions" && (
            <div className="space-y-6">
              <form
                onSubmit={handleIssueInstitution}
                className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-xs"
              >
                <div>
                  <label className="block font-medium mb-1">Institution Name</label>
                  <input
                    type="text"
                    required
                    value={newInstName}
                    onChange={(e) => setNewInstName(e.target.value)}
                    placeholder="e.g. Mengo Senior School"
                    className="w-full rounded border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Edition</label>
                  <select
                    value={newEdition}
                    onChange={(e) => setNewEdition(e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-1.5"
                  >
                    <option value="institution_suite">Institution Suite</option>
                    <option value="early_childhood">Early Childhood</option>
                    <option value="primary">Primary</option>
                    <option value="secondary">Secondary</option>
                    <option value="higher_ed">Higher Ed</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Student Capacity</label>
                  <input
                    type="number"
                    min={1}
                    value={newCapacity}
                    onChange={(e) => setNewCapacity(Number(e.target.value))}
                    className="w-full rounded border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white font-semibold"
                >
                  Issue Institution Licence
                </button>
              </form>

              <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                {institutions.map((item) => (
                  <div key={item.institution.id} className="p-4 text-xs space-y-2">
                    <div className="flex flex-wrap justify-between gap-2">
                      <div>
                        <span className="font-semibold text-sm text-slate-900">
                          {item.institution.name}
                        </span>{" "}
                        <code className="font-mono text-slate-500">
                          ({item.institution.institution_code})
                        </code>
                      </div>
                      <span className="text-slate-600">
                        R2 Backups: {formatBytes(item.storage_usage.backup_bytes_used)} ·
                        Docs: {formatBytes(item.storage_usage.document_bytes_used)}
                      </span>
                    </div>
                    {item.licences.map((lic) => (
                      <div key={lic.id} className="text-slate-600 flex flex-wrap items-center gap-2">
                        <code className="font-mono">{lic.licence_id_code}</code> ·{" "}
                        {lic.edition} (cap {lic.student_capacity})
                        {lic.transfers
                          .filter((t) => t.status === "pending_vendor_approval")
                          .map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => void adminApi.approveTransfer(creds, t.id).then(refreshAll)}
                              className="px-2 py-0.5 rounded bg-amber-600 text-white font-semibold"
                            >
                              Approve Damaged-PC Transfer
                            </button>
                          ))}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "billing" && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Invoice #</th>
                      <th className="px-4 py-2.5">Package</th>
                      <th className="px-4 py-2.5">Total</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Finance Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="px-4 py-2.5 font-mono">{inv.invoice_no}</td>
                        <td className="px-4 py-2.5">
                          {inv.package_code} ({inv.payment_channel})
                        </td>
                        <td className="px-4 py-2.5 font-medium">
                          {formatRevenueUgx(inv.total_minor)}
                        </td>
                        <td className="px-4 py-2.5 uppercase font-semibold">
                          {inv.status}
                        </td>
                        <td className="px-4 py-2.5 text-right space-x-2">
                          {canFinance && inv.status === "pending_payment" && (
                            <button
                              type="button"
                              onClick={() => void handleManualVerify(inv.id)}
                              className="px-2.5 py-1 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white font-semibold"
                            >
                              Verify Payment
                            </button>
                          )}
                          {canFinance && inv.status === "paid" && (
                            <button
                              type="button"
                              onClick={() => void handleRefund(inv.id)}
                              className="px-2.5 py-1 rounded border border-rose-300 text-rose-700 font-semibold"
                            >
                              Refund
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 text-xs">
                <h2 className="font-semibold text-sm text-slate-900">
                  Editable Draft Commercial Packages (PRD §18)
                </h2>
                <div className="divide-y divide-slate-100">
                  {packages.map((p) => (
                    <div
                      key={p.code}
                      className="py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-semibold">{p.name}</span>{" "}
                        <code className="text-slate-500">({p.code})</code>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-semibold">
                          {formatRevenueUgx(p.monthly_price_minor)}/mo
                        </span>
                        {canFinance && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateDraftPrice(p.code, p.monthly_price_minor)
                            }
                            className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50"
                          >
                            +5,000 UGX Draft
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "audit" && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Occurred</th>
                    <th className="px-4 py-2.5">Event</th>
                    <th className="px-4 py-2.5">Actor</th>
                    <th className="px-4 py-2.5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-2 font-mono">{a.occurred_at}</td>
                      <td className="px-4 py-2 font-semibold">{a.event_type}</td>
                      <td className="px-4 py-2">
                        {a.actor_type} ({a.actor_identifier ?? "system"})
                      </td>
                      <td className="px-4 py-2 font-mono text-[11px] text-slate-600">
                        {JSON.stringify(a.metadata)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
