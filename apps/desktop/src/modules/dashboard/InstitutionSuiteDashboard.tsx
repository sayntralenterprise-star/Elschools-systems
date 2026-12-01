import { useCallback, useEffect, useState } from "react";
import {
  Banknote,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Settings,
  Users,
} from "lucide-react";
import type { NavSection } from "../../layouts/AppShell";
import {
  empApi,
  formatEmpError,
  type AttendanceSummary,
  type BootstrapStatus,
  type ClassView,
  type FinanceSummaryView,
  type StaffView,
  type StudentView,
} from "../../services/ipc";
import { EnrollmentTrendChart, GroupedBarChart } from "./charts";
import { ChartCard, DashboardTopBar, KpiCard } from "./components";
import { EarlyChildhoodDashboard } from "./EarlyChildhoodDashboard";
import {
  buildSuiteInsight,
  computeEnrollmentTrend,
  computeInstitutionLevelBreakdown,
  DASHBOARD_PALETTE,
  formatCompactUgx,
  type EditionScope,
} from "./editionMeta";
import { HigherEdDashboard } from "./HigherEdDashboard";
import { PrimaryDashboard } from "./PrimaryDashboard";
import { SecondaryDashboard } from "./SecondaryDashboard";

interface InstitutionSuiteDashboardProps {
  status: BootstrapStatus;
  onNavigate: (section: NavSection) => void;
}

type SuiteSubView = EditionScope;

export function InstitutionSuiteDashboard({
  status,
  onNavigate,
}: InstitutionSuiteDashboardProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [subView, setSubView] = useState<SuiteSubView>("institution_suite");
  const [students, setStudents] = useState<StudentView[]>([]);
  const [staff, setStaff] = useState<StaffView[]>([]);
  const [classes, setClasses] = useState<ClassView[]>([]);
  const [heProgrammesCount, setHeProgrammesCount] = useState(0);
  const [attendanceSummary, setAttendanceSummary] =
    useState<AttendanceSummary | null>(null);
  const [finance, setFinance] = useState<FinanceSummaryView | null>(null);
  const [enabledLevels, setEnabledLevels] = useState<Record<string, boolean>>({
    early_childhood: true,
    primary: true,
    secondary: true,
    higher_ed: true,
  });
  const [lastUpdated, setLastUpdated] = useState(() => new Date());
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const [st, stf, cat, heCat, attSum, fin] = await Promise.all([
        empApi.listStudents(),
        empApi.listStaff().catch(() => []),
        empApi.listAcademicsCatalogue().catch(() => ({ classes: [], subjects: [] })),
        empApi
          .listHigherEdCatalogue()
          .catch(() => ({ faculties: [], departments: [], programmes: [], courses: [] })),
        empApi.getAttendanceSummary(today).catch(() => null),
        empApi.getFinanceSummary().catch(() => null),
      ]);
      setStudents(st);
      setStaff(stf);
      setClasses(cat.classes);
      setHeProgrammesCount(heCat.programmes.length);
      setAttendanceSummary(attSum);
      setFinance(fin);
      setLastUpdated(new Date());
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setRefreshing(false);
    }
  }, [today]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const viewTabs: Array<{ id: SuiteSubView; label: string }> = [
    { id: "institution_suite", label: "Unified Overview" },
    { id: "early_childhood", label: "Early Childhood" },
    { id: "primary", label: "Primary" },
    { id: "secondary", label: "Secondary" },
    { id: "higher_ed", label: "Higher Education" },
  ];

  const breakdown = computeInstitutionLevelBreakdown(
    students,
    classes,
    heProgrammesCount,
    enabledLevels,
  );

  const maxLevelCount = Math.max(1, ...breakdown.map((b) => b.studentCount));
  const analyticsData = breakdown.map((b) => ({
    label: b.label,
    primaryPct: Math.round((b.studentCount / maxLevelCount) * 100),
    secondaryPct: b.sharePct,
  }));

  const trendPoints = computeEnrollmentTrend(students);
  const totalProgramsAndClasses = classes.length + heProgrammesCount;

  const presentCount = attendanceSummary?.present ?? 0;
  const attTotal = attendanceSummary?.total ?? 0;
  const attRatePct =
    attTotal > 0 ? Math.round((presentCount / attTotal) * 100) : 0;

  const billedMinor = finance?.total_billed_minor ?? 0;
  const collectedMinor = finance?.total_collected_minor ?? 0;
  const collectionPct =
    billedMinor > 0 ? Math.round((collectedMinor / billedMinor) * 100) : 0;
  const currency =
    finance?.currency_code ?? status.institution?.currency_code ?? "UGX";

  const suiteInsight = buildSuiteInsight(breakdown, trendPoints);

  return (
    <div className="space-y-6">
      {/* Top Switcher Bar */}
      <DashboardTopBar
        title="Institution Suite Overview"
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0077BB]/10 border border-[#0077BB]/25 text-[#0077BB] text-xs font-semibold">
            <Building2 className="w-3.5 h-3.5" />
            Institution Suite
          </span>
        }
        tagline="Manage All Levels. In One Place."
        periodLabel={`${status.active_year?.name ?? "2026"} · ${
          status.active_term?.name ?? "Term 1"
        }`}
        lastUpdated={lastUpdated}
        onRefresh={() => void loadData()}
        refreshing={refreshing}
        filters={
          <div
            className="inline-flex flex-wrap rounded-lg bg-slate-50 border border-slate-200 p-0.5 gap-0.5"
            role="tablist"
            aria-label="Edition dashboard view switcher"
          >
            {viewTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={subView === t.id}
                onClick={() => setSubView(t.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  subView === t.id
                    ? "bg-[#0077BB] text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      />

      {subView === "early_childhood" && (
        <EarlyChildhoodDashboard status={status} onNavigate={onNavigate} />
      )}
      {subView === "primary" && (
        <PrimaryDashboard status={status} onNavigate={onNavigate} />
      )}
      {subView === "secondary" && (
        <SecondaryDashboard status={status} onNavigate={onNavigate} />
      )}
      {subView === "higher_ed" && (
        <HigherEdDashboard status={status} onNavigate={onNavigate} />
      )}

      {subView === "institution_suite" && (
        <>
          {error && (
            <div className="p-3 rounded-lg bg-[#CC3311]/10 border border-[#CC3311]/25 text-sm text-[#CC3311]">
              {error}
            </div>
          )}

          {/* Level-1 Headline Executive KPIs (4 Benchmarked Cards) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              featured
              label="Total Learners"
              value={students.length}
              comparison={`Across ${breakdown.length} visible academic levels`}
              status={students.length > 0 ? "on_track" : "neutral"}
              statusLabel={students.length > 0 ? "Enrolled" : "Empty"}
              progressPct={
                students.length > 0 ? Math.min(100, students.length * 2) : 0
              }
              icon={<Users className="w-5 h-5" />}
              onClick={() => onNavigate("people")}
            />
            <KpiCard
              label="Attendance Today"
              value={attTotal > 0 ? `${attRatePct}%` : "0%"}
              comparison={
                attTotal > 0
                  ? `${presentCount} of ${attTotal} present vs 95% target`
                  : `No daily roll call submitted yet for ${today}`
              }
              status={
                attTotal === 0
                  ? "neutral"
                  : attRatePct >= 95
                    ? "on_track"
                    : attRatePct >= 80
                      ? "caution"
                      : "alert"
              }
              statusLabel={
                attTotal === 0
                  ? "Pending"
                  : attRatePct >= 95
                    ? "On Target"
                    : "Below 95%"
              }
              progressPct={attRatePct}
              targetPct={95}
              icon={<CheckCircle2 className="w-5 h-5" />}
              onClick={() => onNavigate("attendance")}
            />
            <KpiCard
              label="Fees Collected"
              value={formatCompactUgx(collectedMinor, currency)}
              comparison={
                billedMinor > 0
                  ? `${collectionPct}% of ${formatCompactUgx(billedMinor, currency)} billed`
                  : "No institution invoices billed yet"
              }
              status={
                billedMinor === 0
                  ? "neutral"
                  : collectionPct >= 80
                    ? "on_track"
                    : "caution"
              }
              statusLabel={
                billedMinor === 0
                  ? "Unbilled"
                  : collectionPct >= 80
                    ? "Healthy"
                    : `${collectionPct}% Paid`
              }
              progressPct={collectionPct}
              targetPct={80}
              icon={<Banknote className="w-5 h-5" />}
              onClick={() => onNavigate("finance")}
            />
            <KpiCard
              label="Staff & Programmes"
              value={`${staff.length} / ${totalProgramsAndClasses}`}
              comparison={`${staff.length} active staff · ${totalProgramsAndClasses} classes & programmes`}
              status={staff.length > 0 ? "on_track" : "neutral"}
              statusLabel={staff.length > 0 ? "Staffed" : "Setup"}
              icon={<BookOpen className="w-5 h-5" />}
              onClick={() => onNavigate("users")}
            />
          </div>

          {/* Level-2 Primary Context Charts */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-6 min-w-0">
              <ChartCard
                insightTitle={suiteInsight}
                metricUnit="Cumulative January–June admissions: this year vs. prior year context"
              >
                <EnrollmentTrendChart points={trendPoints} />
              </ChartCard>
            </div>

            <div className="xl:col-span-6 min-w-0">
              <ChartCard
                insightTitle="Cross-level enrolment distribution & share"
                metricUnit="Relative headcount & share (%) across checked academic levels"
                action={
                  <div className="flex flex-wrap gap-2.5 text-xs text-slate-700">
                    {(
                      [
                        { key: "early_childhood", label: "EC" },
                        { key: "primary", label: "Primary" },
                        { key: "secondary", label: "Secondary" },
                        { key: "higher_ed", label: "Higher Ed" },
                      ] as const
                    ).map((lvl) => (
                      <label
                        key={lvl.key}
                        className="inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={enabledLevels[lvl.key] !== false}
                          onChange={(e) =>
                            setEnabledLevels((prev) => ({
                              ...prev,
                              [lvl.key]: e.target.checked,
                            }))
                          }
                          className="rounded border-slate-300 text-[#0077BB]"
                        />
                        <span>{lvl.label}</span>
                      </label>
                    ))}
                  </div>
                }
              >
                <GroupedBarChart
                  data={analyticsData}
                  primaryLabel="Relative Enrolment (%)"
                  secondaryLabel="Level Share (%)"
                  primaryColor={DASHBOARD_PALETTE.primary}
                  secondaryColor={DASHBOARD_PALETTE.positive}
                />
              </ChartCard>
            </div>
          </div>

          {/* Level-3 Supporting Detail: Level Breakdown Table & Reports */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 min-w-0 bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Academic Level Breakdown
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate("people")}
                  className="text-xs font-semibold text-[#0077BB] hover:underline"
                >
                  Manage People →
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Level</th>
                      <th className="py-2.5 px-4 font-medium text-right">
                        Students
                      </th>
                      <th className="py-2.5 px-4 font-medium text-right">
                        Classes / Programmes
                      </th>
                      <th className="py-2.5 px-4 font-medium text-right">
                        Share
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {breakdown.map((row) => (
                      <tr key={row.key} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {row.label}
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                          {row.studentCount}
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-slate-600">
                          {row.structureCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-semibold text-slate-900 tabular-nums">
                          {row.sharePct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="xl:col-span-5 min-w-0 bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Cross-Level Reports &amp; Operations
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => onNavigate("people")}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-700 text-left"
                >
                  <Users className="w-4 h-4 text-[#0077BB]" />
                  <span>Enrolment Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("academics")}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-700 text-left"
                >
                  <BookOpen className="w-4 h-4 text-[#0077BB]" />
                  <span>Academic Results</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("attendance")}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-700 text-left"
                >
                  <ClipboardCheck className="w-4 h-4 text-[#0077BB]" />
                  <span>Attendance Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("finance")}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-700 text-left"
                >
                  <Banknote className="w-4 h-4 text-[#0077BB]" />
                  <span>Financial Summary</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("backups")}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-700 text-left"
                >
                  <FileText className="w-4 h-4 text-[#0077BB]" />
                  <span>Full Data Export</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("users")}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-700 text-left"
                >
                  <Settings className="w-4 h-4 text-[#0077BB]" />
                  <span>Users &amp; RBAC</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
