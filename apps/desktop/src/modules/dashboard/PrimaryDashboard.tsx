import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  Printer,
  Users,
} from "lucide-react";
import type { NavSection } from "../../layouts/AppShell";
import {
  empApi,
  formatEmpError,
  type AssessmentResultView,
  type AssessmentView,
  type BootstrapStatus,
  type ClassView,
  type FinanceSummaryView,
  type StaffView,
  type StudentView,
  type SubjectView,
} from "../../services/ipc";
import { GroupedBarChart } from "./charts";
import { ChartCard, DashboardTopBar, KpiCard } from "./components";
import {
  buildPrimaryInsight,
  computePrimaryAssessmentStats,
  DASHBOARD_PALETTE,
  formatCompactUgx,
} from "./editionMeta";

interface PrimaryDashboardProps {
  status: BootstrapStatus;
  onNavigate: (section: NavSection) => void;
}

export function PrimaryDashboard({
  status,
  onNavigate,
}: PrimaryDashboardProps) {
  const [students, setStudents] = useState<StudentView[]>([]);
  const [classes, setClasses] = useState<ClassView[]>([]);
  const [subjects, setSubjects] = useState<SubjectView[]>([]);
  const [assessments, setAssessments] = useState<AssessmentView[]>([]);
  const [resultsByAssessment, setResultsByAssessment] = useState<
    Record<string, AssessmentResultView[]>
  >({});
  const [staff, setStaff] = useState<StaffView[]>([]);
  const [finance, setFinance] = useState<FinanceSummaryView | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string>("all");
  const [rightTab, setRightTab] = useState<"subjects" | "teachers">("subjects");
  const [lastUpdated, setLastUpdated] = useState(() => new Date());
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const [st, cat, assmts, stf, fin] = await Promise.all([
        empApi.listStudents("primary"),
        empApi.listAcademicsCatalogue(),
        empApi.listAssessments(),
        empApi.listStaff().catch(() => []),
        empApi.getFinanceSummary().catch(() => null),
      ]);

      const primaryClasses = cat.classes
        .filter((c) => c.edition === "primary")
        .sort((a, b) => a.level_order - b.level_order);
      const primarySubjects = cat.subjects.filter(
        (s) => s.edition === "primary",
      );
      const primaryAssessments = assmts.filter(
        (a) => a.edition === "primary",
      );

      const entries = await Promise.all(
        primaryAssessments.slice(0, 20).map(async (a) => {
          const res = await empApi
            .listAssessmentResults(a.id)
            .catch(() => [] as AssessmentResultView[]);
          return [a.id, res] as const;
        }),
      );

      setStudents(st);
      setClasses(primaryClasses);
      setSubjects(primarySubjects);
      setAssessments(primaryAssessments);
      setResultsByAssessment(Object.fromEntries(entries));
      setStaff(stf);
      setFinance(fin);
      setLastUpdated(new Date());
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const stats = computePrimaryAssessmentStats(
    students,
    assessments,
    resultsByAssessment,
    subjects,
    selectedClassId,
  );

  const gradedTotal = stats.passed + stats.atRisk + stats.needsSupport;
  const passRatePct =
    gradedTotal > 0 ? Math.round((stats.passed / gradedTotal) * 100) : 0;
  const interventionCount = stats.atRisk + stats.needsSupport;

  const billedMinor = finance?.total_billed_minor ?? 0;
  const collectedMinor = finance?.total_collected_minor ?? 0;
  const collectionPct =
    billedMinor > 0 ? Math.round((collectedMinor / billedMinor) * 100) : 0;
  const currency =
    finance?.currency_code ?? status.institution?.currency_code ?? "UGX";

  const selectedClassName =
    selectedClassId === "all"
      ? "All Primary Classes"
      : classes.find((c) => c.id === selectedClassId)?.name ?? "Selected Class";

  const teachers = staff.filter((s) =>
    s.role_category.toLowerCase().includes("teach"),
  );
  const teacherRows = teachers.length > 0 ? teachers : staff;

  const insightTitle = buildPrimaryInsight(stats, subjects);

  return (
    <div className="space-y-6">
      {/* Top Filters & Action Bar */}
      <DashboardTopBar
        title="Primary School Overview"
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0077BB]/10 border border-[#0077BB]/25 text-[#0077BB] text-xs font-semibold">
            <BookOpen className="w-3.5 h-3.5" />
            Primary Edition
          </span>
        }
        tagline="Build Strong Foundations."
        periodLabel={`${status.active_year?.name ?? "2026"} · ${
          status.active_term?.name ?? "Term 1"
        }`}
        lastUpdated={lastUpdated}
        onRefresh={() => void loadData()}
        refreshing={refreshing}
        filters={
          <>
            <select
              aria-label="Filter assessments by class"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="all">
                All Primary · {status.active_term?.name ?? "Term 1"}
              </option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onNavigate("academics")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white text-xs font-semibold transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Generate Report Cards</span>
            </button>
          </>
        }
      />

      {error && (
        <div className="p-3 rounded-lg bg-[#CC3311]/10 border border-[#CC3311]/25 text-sm text-[#CC3311]">
          {error}
        </div>
      )}

      {/* Level-1 Headline KPI Strip (4 Benchmarked Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          featured
          label="Term Pass Rate"
          value={gradedTotal > 0 ? `${passRatePct}%` : "0%"}
          comparison={
            gradedTotal > 0
              ? `${stats.passed} of ${gradedTotal} graded pupils passed vs 85% target`
              : "No assessment marks saved yet for this filter"
          }
          status={
            gradedTotal === 0
              ? "neutral"
              : passRatePct >= 85
                ? "on_track"
                : passRatePct >= 65
                  ? "caution"
                  : "alert"
          }
          statusLabel={
            gradedTotal === 0
              ? "Pending"
              : passRatePct >= 85
                ? "On Target"
                : "Below 85%"
          }
          progressPct={passRatePct}
          targetPct={85}
          icon={<CheckCircle2 className="w-5 h-5" />}
          onClick={() => onNavigate("academics")}
        />
        <KpiCard
          label="Primary Pupils"
          value={stats.totalStudents}
          comparison={`${selectedClassName} across ${subjects.length} active subjects`}
          status={stats.totalStudents > 0 ? "on_track" : "neutral"}
          statusLabel={stats.totalStudents > 0 ? "Enrolled" : "Empty"}
          progressPct={
            stats.totalStudents > 0 ? Math.min(100, stats.totalStudents * 2) : 0
          }
          icon={<Users className="w-5 h-5" />}
          onClick={() => onNavigate("people")}
        />
        <KpiCard
          label="Learners Needing Support"
          value={interventionCount}
          comparison={`${stats.atRisk} at-risk (35–49%) · ${stats.needsSupport} below 35% · Target: 0`}
          status={
            interventionCount === 0
              ? "on_track"
              : interventionCount <= 5
                ? "caution"
                : "alert"
          }
          statusLabel={interventionCount === 0 ? "Zero At-Risk" : "Action Needed"}
          icon={<AlertTriangle className="w-5 h-5" />}
          onClick={() => onNavigate("academics")}
        />
        <KpiCard
          label="Fees Collected"
          value={formatCompactUgx(collectedMinor, currency)}
          comparison={
            billedMinor > 0
              ? `${collectionPct}% of ${formatCompactUgx(billedMinor, currency)} billed`
              : "No term fee invoices billed yet"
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
      </div>

      {/* Level-2 Primary Context Chart + Quick Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 min-w-0">
          <ChartCard
            insightTitle={insightTitle}
            metricUnit={`Subject pass rate (%) vs. mean score (%) — ${selectedClassName}`}
          >
            <GroupedBarChart
              data={stats.subjectSeries}
              primaryLabel="Pass Rate (%)"
              secondaryLabel="Average Score (%)"
              primaryColor={DASHBOARD_PALETTE.primary}
              secondaryColor={DASHBOARD_PALETTE.context}
            />
          </ChartCard>
        </div>

        <div className="xl:col-span-4 min-w-0 bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-slate-900">
              Primary Operations
            </h3>
            <p className="text-xs text-slate-500">
              Jump directly to mark moderation, report card printing, or full
              archive exports.
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("academics")}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-800 text-left"
              >
                <FileText className="w-4 h-4 text-[#0077BB]" />
                <span>Enter &amp; Moderate Class Marks</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("academics")}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-800 text-left"
              >
                <Printer className="w-4 h-4 text-[#0077BB]" />
                <span>Print Commented Report Cards</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("backups")}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-800 text-left"
              >
                <Download className="w-4 h-4 text-[#0077BB]" />
                <span>Export Full CSV / Backup</span>
              </button>
            </div>
          </div>
          <div className="text-xs text-slate-400 border-t border-slate-100 pt-2.5">
            {assessments.length} Primary assessments configured
          </div>
        </div>
      </div>

      {/* Level-3 Supporting Detail: Classes & Subjects / Teachers */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Class &amp; Subject Directory
            </h3>
            <p className="text-xs text-slate-500">
              Filter by class stream to inspect registered Primary subjects and
              teaching staff.
            </p>
          </div>
          <div className="flex gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setRightTab("subjects")}
              className={`px-3 py-1.5 rounded-md border ${
                rightTab === "subjects"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              Subjects ({subjects.length})
            </button>
            <button
              type="button"
              onClick={() => setRightTab("teachers")}
              className={`px-3 py-1.5 rounded-md border ${
                rightTab === "teachers"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              Teachers ({teacherRows.length})
            </button>
          </div>
        </div>

        {rightTab === "subjects" ? (
          subjects.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              No Primary subjects configured yet. Add subjects in{" "}
              <strong>Classes &amp; Subjects</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Subject</th>
                    <th className="py-2.5 px-4 font-medium">Code</th>
                    <th className="py-2.5 px-4 font-medium">Filter Scope</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjects.slice(0, 8).map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-medium text-slate-800">
                        {sub.name}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 font-mono">
                        {sub.code}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {selectedClassName}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onNavigate("academics")}
                          className="text-[#0077BB] hover:underline font-semibold"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : teacherRows.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            No staff profiles created yet. Add teachers in{" "}
            <strong>Students &amp; People</strong>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Staff Name</th>
                  <th className="py-2.5 px-4 font-medium">Staff No</th>
                  <th className="py-2.5 px-4 font-medium">Category</th>
                  <th className="py-2.5 px-4 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teacherRows.slice(0, 8).map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-medium text-slate-800">
                      {t.full_name}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 font-mono">
                      {t.staff_no}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 capitalize">
                      {t.role_category}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <span className="px-2 py-0.5 rounded-full bg-[#009988]/10 text-[#009988] border border-[#009988]/25 font-medium capitalize">
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
