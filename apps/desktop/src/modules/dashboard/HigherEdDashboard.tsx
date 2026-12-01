import { useCallback, useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  Download,
  GraduationCap,
  TrendingUp,
  Users,
} from "lucide-react";
import type { NavSection } from "../../layouts/AppShell";
import {
  empApi,
  formatEmpError,
  formatFixedX100,
  type AcademicStandingView,
  type BootstrapStatus,
  type HigherEdCatalogue,
  type StudentView,
} from "../../services/ipc";
import { GpaGaugeRing } from "./charts";
import { ChartCard, DashboardTopBar, KpiCard } from "./components";

interface HigherEdDashboardProps {
  status: BootstrapStatus;
  onNavigate: (section: NavSection) => void;
}

export function HigherEdDashboard({
  status,
  onNavigate,
}: HigherEdDashboardProps) {
  const [students, setStudents] = useState<StudentView[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [catalogue, setCatalogue] = useState<HigherEdCatalogue>({
    faculties: [],
    departments: [],
    programmes: [],
    courses: [],
  });
  const [selectedProgrammeId, setSelectedProgrammeId] = useState("");
  const [standing, setStanding] = useState<AcademicStandingView | null>(null);
  const [courseTab, setCourseTab] = useState<"courses" | "programmes">(
    "courses",
  );
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState(() => new Date());
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const [st, cat] = await Promise.all([
        empApi.listStudents("higher_ed"),
        empApi.listHigherEdCatalogue(),
      ]);
      setStudents(st);
      setCatalogue(cat);
      setSelectedStudentId((prev) => prev || st[0]?.id || "");
      setSelectedProgrammeId((prev) => prev || cat.programmes[0]?.id || "");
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

  useEffect(() => {
    if (!selectedStudentId) {
      setStanding(null);
      return;
    }
    let mounted = true;
    void empApi
      .computeStanding(selectedStudentId)
      .then((s) => {
        if (mounted) setStanding(s);
      })
      .catch(() => {
        if (mounted) setStanding(null);
      });
    return () => {
      mounted = false;
    };
  }, [selectedStudentId]);

  async function handleQuickEnroll(courseId: string, title: string) {
    if (!selectedStudentId) return;
    setError(null);
    setNotice(null);
    setEnrollingId(courseId);
    try {
      await empApi.registerCourse(
        selectedStudentId,
        courseId,
        selectedProgrammeId || null,
      );
      setNotice(`Enrolled student in "${title}".`);
      const nextStanding = await empApi
        .computeStanding(selectedStudentId)
        .catch(() => null);
      if (nextStanding) setStanding(nextStanding);
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setEnrollingId(null);
    }
  }

  const student =
    students.find((s) => s.id === selectedStudentId) ?? students[0] ?? null;
  const activeProgramme =
    catalogue.programmes.find((p) => p.id === selectedProgrammeId) ??
    catalogue.programmes[0] ??
    null;

  const gpaNumeric = standing ? standing.cgpa_x100 / 100 : 0;
  const gpaFormatted = standing ? formatFixedX100(standing.cgpa_x100) : "0.00";
  const semGpaFormatted = standing
    ? formatFixedX100(standing.semester_gpa_x100)
    : "0.00";
  const earnedCreditsNum = standing ? standing.credits_earned_x100 / 100 : 0;
  const earnedCredits = standing
    ? formatFixedX100(standing.credits_earned_x100)
    : "0.00";
  const minCredits = activeProgramme?.min_credits_graduation ?? 120;
  const creditProgressPct =
    minCredits > 0 ? Math.min(100, Math.round((earnedCreditsNum / minCredits) * 100)) : 0;

  const studentFullName = student
    ? `${student.first_name} ${student.last_name}`.trim()
    : null;
  const standingInsight = studentFullName
    ? standing
      ? `${studentFullName} holds a ${gpaFormatted} CGPA (${standing.standing.replace("_", " ")})`
      : `${studentFullName} — register courses and record grades to compute GPA`
    : "Select a Higher Education student to inspect GPA and credits";

  const initials = student
    ? `${student.first_name[0] ?? ""}${student.last_name[0] ?? ""}`.toUpperCase()
    : "HE";

  return (
    <div className="space-y-6">
      {/* Top Filters & Action Bar */}
      <DashboardTopBar
        title="Higher Education Overview"
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0077BB]/10 border border-[#0077BB]/25 text-[#0077BB] text-xs font-semibold">
            <GraduationCap className="w-3.5 h-3.5" />
            Higher Education Edition
          </span>
        }
        tagline="Advance. Innovate. Graduate."
        periodLabel={`${status.active_year?.name ?? "2026"} · ${
          status.active_term?.name ?? "Semester 1"
        }`}
        lastUpdated={lastUpdated}
        onRefresh={() => void loadData()}
        refreshing={refreshing}
        filters={
          <>
            <select
              aria-label="Select Higher Education student"
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 w-full sm:w-auto sm:min-w-[200px]"
            >
              {students.length === 0 && (
                <option value="">No Higher Ed students</option>
              )}
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.first_name} {s.last_name} ({s.admission_no})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onNavigate("higher_ed")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Issue Transcript</span>
            </button>
          </>
        }
      />

      {error && (
        <div className="p-3 rounded-lg bg-[#CC3311]/10 border border-[#CC3311]/25 text-sm text-[#CC3311]">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-lg bg-[#009988]/10 border border-[#009988]/25 text-sm text-[#009988]">
          {notice}
        </div>
      )}

      {/* Level-1 Headline KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          featured
          label="Cumulative GPA"
          value={gpaFormatted}
          comparison={`Scale: 5.00 · Minimum Good Standing: 2.00 GPA`}
          status={
            !standing || gpaNumeric === 0
              ? "neutral"
              : gpaNumeric >= 3.5
                ? "on_track"
                : gpaNumeric >= 2.0
                  ? "caution"
                  : "alert"
          }
          statusLabel={
            standing
              ? standing.standing.replace("_", " ")
              : "Uncomputed"
          }
          progressPct={Math.round((gpaNumeric / 5) * 100)}
          targetPct={70}
          icon={<TrendingUp className="w-5 h-5" />}
          onClick={() => onNavigate("higher_ed")}
        />
        <KpiCard
          label="Credits Earned"
          value={`${earnedCredits} / ${minCredits}`}
          comparison={`${creditProgressPct}% toward ${activeProgramme?.code ?? "programme"} graduation requirement`}
          status={
            creditProgressPct >= 100
              ? "on_track"
              : earnedCreditsNum > 0
                ? "caution"
                : "neutral"
          }
          statusLabel={`${creditProgressPct}% Complete`}
          progressPct={creditProgressPct}
          targetPct={100}
          icon={<Award className="w-5 h-5" />}
          onClick={() => onNavigate("higher_ed")}
        />
        <KpiCard
          label="Higher Ed Students"
          value={students.length}
          comparison={`Across ${catalogue.faculties.length} faculties · ${catalogue.programmes.length} programmes`}
          status={students.length > 0 ? "on_track" : "neutral"}
          statusLabel={students.length > 0 ? "Enrolled" : "Empty"}
          icon={<Users className="w-5 h-5" />}
          onClick={() => onNavigate("people")}
        />
        <KpiCard
          label="Active Courses"
          value={catalogue.courses.length}
          comparison={`Max ${activeProgramme?.max_credits_per_semester ?? 24} credit units per semester`}
          status={catalogue.courses.length > 0 ? "on_track" : "neutral"}
          statusLabel={catalogue.courses.length > 0 ? "Open" : "Unset"}
          icon={<BookOpen className="w-5 h-5" />}
          onClick={() => onNavigate("higher_ed")}
        />
      </div>

      {/* Level-2 Primary Context: GPA Standing & Academic Records */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6 min-w-0">
          <ChartCard
            insightTitle={standingInsight}
            metricUnit="5.00 senate GPA scale with earned vs. minimum graduation credits"
            action={
              <button
                type="button"
                onClick={() => onNavigate("higher_ed")}
                className="text-xs font-semibold text-[#0077BB] hover:underline"
              >
                Clearance &amp; Transcripts →
              </button>
            }
          >
            <div className="flex flex-wrap items-center gap-6">
              <GpaGaugeRing gpaText={gpaFormatted} numericGpa={gpaNumeric} />
              <div className="flex-1 min-w-[200px] space-y-2.5 text-xs">
                <div className="flex items-center gap-3 pb-2 border-b border-slate-100">
                  <div className="w-9 h-9 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">
                      {studentFullName ?? "No Student Selected"}
                    </div>
                    <div className="text-slate-500 font-mono">
                      Reg: {student?.admission_no ?? "—"}
                    </div>
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Current Semester GPA</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {semGpaFormatted}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Programme</span>
                  <span className="font-medium text-slate-800 truncate max-w-[180px]">
                    {activeProgramme?.name ?? "Not set"}
                  </span>
                </div>
              </div>
            </div>
          </ChartCard>
        </div>

        <div className="xl:col-span-6 min-w-0 bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                Academic Standing Summary
              </h3>
              <button
                type="button"
                onClick={() => onNavigate("higher_ed")}
                className="text-xs font-semibold text-[#0077BB] hover:underline"
              >
                Full Academic Record →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 font-medium">Metric</th>
                    <th className="py-2 px-3 font-medium text-right">Value</th>
                    <th className="py-2 px-3 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 px-3 font-medium text-slate-800">
                      {status.active_term?.name ?? "Current Semester"} (
                      {status.active_year?.name ?? "2026"})
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                      {semGpaFormatted} GPA
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <span className="px-2 py-0.5 rounded-full bg-[#009988]/10 text-[#009988] border border-[#009988]/25 font-medium capitalize">
                        {standing?.standing.replace("_", " ") ?? "Active"}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-medium text-slate-800">
                      Cumulative Progress
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                      {earnedCredits} / {minCredits} CU
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600">
                      {creditProgressPct}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="pt-2.5 border-t border-slate-100 text-xs text-slate-400">
            Deterministic fixed-point GPA computation (rounded half-up)
          </div>
        </div>
      </div>

      {/* Level-3 Supporting Detail: Course Catalogue & 1-Click Enrol */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Semester Registration &amp; Course Catalogue
            </h3>
            <p className="text-xs text-slate-500">
              Enroll the selected student with automatic prerequisite and credit
              unit checks.
            </p>
          </div>
          <div className="flex gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setCourseTab("courses")}
              className={`px-3 py-1.5 rounded-md border ${
                courseTab === "courses"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              Available Courses ({catalogue.courses.length})
            </button>
            <button
              type="button"
              onClick={() => setCourseTab("programmes")}
              className={`px-3 py-1.5 rounded-md border ${
                courseTab === "programmes"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              Programmes ({catalogue.programmes.length})
            </button>
          </div>
        </div>

        {courseTab === "courses" ? (
          catalogue.courses.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              No Higher Education courses configured yet. Create faculties,
              programmes, and courses in{" "}
              <strong>Registration &amp; Courses</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Course Code</th>
                    <th className="py-2.5 px-4 font-medium">Course Title</th>
                    <th className="py-2.5 px-4 font-medium text-right">
                      Credits
                    </th>
                    <th className="py-2.5 px-4 font-medium text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {catalogue.courses.slice(0, 8).map((course) => (
                    <tr key={course.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">
                        {course.code}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">
                        {course.title}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-slate-600">
                        {formatFixedX100(course.credit_units_x100)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          disabled={
                            !selectedStudentId || enrollingId === course.id
                          }
                          onClick={() =>
                            void handleQuickEnroll(course.id, course.title)
                          }
                          className="px-3 py-1 rounded bg-[#0077BB] hover:bg-[#005F96] disabled:opacity-50 text-white font-semibold"
                        >
                          {enrollingId === course.id ? "..." : "Enrol"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {catalogue.programmes.length === 0 ? (
              <p className="text-slate-500 col-span-full py-4 text-center">
                No degree/diploma programmes configured yet.
              </p>
            ) : (
              catalogue.programmes.map((prog) => (
                <button
                  key={prog.id}
                  type="button"
                  onClick={() => setSelectedProgrammeId(prog.id)}
                  className={`p-3.5 rounded-lg border text-left transition-colors ${
                    selectedProgrammeId === prog.id
                      ? "border-[#0077BB]/40 bg-[#0077BB]/[0.06]"
                      : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                  }`}
                >
                  <div className="font-semibold text-slate-900">
                    {prog.code} — {prog.name}
                  </div>
                  <div className="text-slate-600 mt-1">
                    {prog.award_level} · Min {prog.min_credits_graduation}{" "}
                    credits
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
