import { useCallback, useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  Eye,
  Layers,
  TrendingUp,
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
  type StudentView,
  type SubjectCombinationView,
  type SubjectView,
} from "../../services/ipc";
import { DonutChart, HorizontalRankedBarChart } from "./charts";
import { ChartCard, DashboardTopBar, KpiCard } from "./components";
import { buildSecondaryInsight, computeSecondaryExamStats } from "./editionMeta";

interface SecondaryDashboardProps {
  status: BootstrapStatus;
  onNavigate: (section: NavSection) => void;
}

export function SecondaryDashboard({
  status,
  onNavigate,
}: SecondaryDashboardProps) {
  const [students, setStudents] = useState<StudentView[]>([]);
  const [classes, setClasses] = useState<ClassView[]>([]);
  const [subjects, setSubjects] = useState<SubjectView[]>([]);
  const [combinations, setCombinations] = useState<SubjectCombinationView[]>([]);
  const [assessments, setAssessments] = useState<AssessmentView[]>([]);
  const [resultsByAssessment, setResultsByAssessment] = useState<
    Record<string, AssessmentResultView[]>
  >({});
  const [programLevel, setProgramLevel] = useState<"o_level" | "a_level">(
    "a_level",
  );
  const [comboTab, setComboTab] = useState<"combinations" | "classes">(
    "combinations",
  );
  const [lastUpdated, setLastUpdated] = useState(() => new Date());
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const [st, cat, combos, assmts] = await Promise.all([
        empApi.listStudents("secondary"),
        empApi.listAcademicsCatalogue(),
        empApi.listCombinations(),
        empApi.listAssessments(),
      ]);
      const secAssessments = assmts.filter((a) => a.edition === "secondary");
      const entries = await Promise.all(
        secAssessments.slice(0, 20).map(async (a) => {
          const res = await empApi
            .listAssessmentResults(a.id)
            .catch(() => [] as AssessmentResultView[]);
          return [a.id, res] as const;
        }),
      );
      setStudents(st);
      setClasses(
        cat.classes
          .filter((c) => c.edition === "secondary")
          .sort((a, b) => a.level_order - b.level_order),
      );
      setSubjects(cat.subjects.filter((s) => s.edition === "secondary"));
      setCombinations(combos);
      setAssessments(secAssessments);
      setResultsByAssessment(Object.fromEntries(entries));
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

  const subjectById = new Map(subjects.map((s) => [s.id, s.name]));

  const filteredCombinations = combinations.filter((c) => {
    const norm = c.level.toLowerCase().replace(/[\s-]+/g, "_");
    if (programLevel === "o_level") {
      return norm.includes("o") || norm === "ordinary";
    }
    return norm.includes("a") || norm === "advanced";
  });

  function resolveSubjectNames(idsJson: string): string {
    try {
      const parsed = JSON.parse(idsJson) as unknown;
      if (Array.isArray(parsed)) {
        const names = parsed
          .map((id) => subjectById.get(String(id)) ?? String(id))
          .filter(Boolean);
        return names.length > 0 ? names.join(", ") : "Configured subjects";
      }
    } catch {
      // fall through
    }
    return "Configured subjects";
  }

  const examStats = computeSecondaryExamStats(
    students,
    assessments,
    resultsByAssessment,
  );

  const hasGraded = examStats.topPerformers.length > 0;
  const insightTitle = buildSecondaryInsight(examStats, programLevel);

  return (
    <div className="space-y-6">
      {/* Top Level Filter & Action Bar */}
      <DashboardTopBar
        title="Secondary School Overview"
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0077BB]/10 border border-[#0077BB]/25 text-[#0077BB] text-xs font-semibold">
            <Layers className="w-3.5 h-3.5" />
            Secondary Edition
          </span>
        }
        tagline="Excel. Prepare. Achieve."
        periodLabel={`${status.active_year?.name ?? "2026"} · ${
          status.active_term?.name ?? "Term 1"
        }`}
        lastUpdated={lastUpdated}
        onRefresh={() => void loadData()}
        refreshing={refreshing}
        filters={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
              {(
                [
                  { id: "o_level", label: "O-Level (S1–S4)" },
                  { id: "a_level", label: "A-Level (S5–S6)" },
                ] as const
              ).map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setProgramLevel(lvl.id)}
                  className={`px-2.5 py-1 rounded-md ${
                    programLevel === lvl.id
                      ? "bg-white text-slate-900 border border-slate-200 font-semibold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onNavigate("academics")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white text-xs font-semibold transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Manage Results</span>
            </button>
          </>
        }
      />

      {error && (
        <div className="p-3 rounded-lg bg-[#CC3311]/10 border border-[#CC3311]/25 text-sm text-[#CC3311]">
          {error}
        </div>
      )}

      {/* Level-1 Headline KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          featured
          label="Candidate Pass Rate"
          value={`${examStats.passRatePct}%`}
          comparison={
            hasGraded
              ? `Target: >= 85% across ${assessments.length} moderated assessments`
              : "No Secondary exam marks entered yet"
          }
          status={
            !hasGraded
              ? "neutral"
              : examStats.passRatePct >= 85
                ? "on_track"
                : examStats.passRatePct >= 65
                  ? "caution"
                  : "alert"
          }
          statusLabel={
            !hasGraded
              ? "Pending"
              : examStats.passRatePct >= 85
                ? "On Target"
                : "Below 85%"
          }
          progressPct={examStats.passRatePct}
          targetPct={85}
          icon={<CheckCircle2 className="w-5 h-5" />}
          onClick={() => onNavigate("academics")}
        />
        <KpiCard
          label="Distinction Rate"
          value={`${examStats.distinctionPct}%`}
          comparison="Learners scoring >= 80% vs 15% distinction benchmark"
          status={
            !hasGraded
              ? "neutral"
              : examStats.distinctionPct >= 15
                ? "on_track"
                : "caution"
          }
          statusLabel={
            !hasGraded
              ? "Pending"
              : examStats.distinctionPct >= 15
                ? "Above 15%"
                : "Growing"
          }
          progressPct={examStats.distinctionPct}
          targetPct={15}
          icon={<TrendingUp className="w-5 h-5" />}
          onClick={() => onNavigate("academics")}
        />
        <KpiCard
          label="Total Candidates"
          value={examStats.totalCandidates}
          comparison={`Registered across ${classes.length} S1–S6 streams`}
          status={examStats.totalCandidates > 0 ? "on_track" : "neutral"}
          statusLabel={examStats.totalCandidates > 0 ? "Active" : "Empty"}
          icon={<Users className="w-5 h-5" />}
          onClick={() => onNavigate("people")}
        />
        <KpiCard
          label="Subject Combinations"
          value={filteredCombinations.length}
          comparison={`${combinations.length} total O/A-Level combinations configured`}
          status={filteredCombinations.length > 0 ? "on_track" : "neutral"}
          statusLabel={
            programLevel === "a_level" ? "A-Level" : "O-Level"
          }
          icon={<Award className="w-5 h-5" />}
          onClick={() => onNavigate("academics")}
        />
      </div>

      {/* Level-2 Primary Context Chart + Top Performers */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6 min-w-0">
          <ChartCard
            insightTitle={insightTitle}
            metricUnit="Division & achievement distribution (count & share of graded candidates)"
          >
            <DonutChart
              slices={examStats.gradeBuckets}
              centerValue={`${examStats.passRatePct}%`}
              centerLabel="Pass Rate"
            />
          </ChartCard>
        </div>

        <div className="xl:col-span-6 min-w-0">
          <ChartCard
            insightTitle="Top Performing Candidates"
            metricUnit="Mean percentage score (%) ranked across moderated assessments"
            action={
              <button
                type="button"
                onClick={() => onNavigate("people")}
                className="text-xs font-semibold text-[#0077BB] hover:underline"
              >
                View Full Students →
              </button>
            }
          >
            <HorizontalRankedBarChart
              items={examStats.topPerformers.map((p, idx) => ({
                label: `${p.studentName} (${p.grade})`,
                value: Math.round(p.scorePct),
                displayValue: `${p.scorePct.toFixed(1)}% · ${p.grade}`,
                highlight: idx === 0,
              }))}
              maxValue={100}
              unitLabel="Score %"
              emptyText="No Secondary examination marks entered yet. Enter scores in Academics & Results."
            />
          </ChartCard>
        </div>
      </div>

      {/* Level-3 Supporting Detail: Combinations & Subjects */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Subject Combinations, Streams &amp; Subjects
            </h3>
            <p className="text-xs text-slate-500">
              Inspect configured {programLevel === "a_level" ? "A-Level" : "O-Level"}{" "}
              subject combinations and academic classes.
            </p>
          </div>
          <div className="flex gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setComboTab("combinations")}
              className={`px-3 py-1.5 rounded-md border ${
                comboTab === "combinations"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              Combinations ({filteredCombinations.length})
            </button>
            <button
              type="button"
              onClick={() => setComboTab("classes")}
              className={`px-3 py-1.5 rounded-md border ${
                comboTab === "classes"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              Classes &amp; Subjects ({classes.length} / {subjects.length})
            </button>
          </div>
        </div>

        {comboTab === "combinations" ? (
          filteredCombinations.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              No {programLevel === "o_level" ? "O-Level" : "A-Level"}{" "}
              combinations configured yet. Add combinations (e.g. PCM, PCB,
              arts) in <strong>Academics &amp; Results</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Combination</th>
                    <th className="py-2.5 px-4 font-medium">Name</th>
                    <th className="py-2.5 px-4 font-medium">Subjects</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCombinations.map((combo) => (
                    <tr key={combo.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-semibold text-slate-900 font-mono">
                        {combo.code}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">
                        {combo.name}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {resolveSubjectNames(combo.subject_ids_json)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onNavigate("academics")}
                          className="text-[#0077BB] hover:underline font-semibold"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg bg-slate-50 p-4 border border-slate-200 space-y-2">
              <div className="font-semibold text-slate-800">
                Secondary Classes
              </div>
              {classes.length === 0 ? (
                <p className="text-slate-500">No Secondary classes yet.</p>
              ) : (
                classes.map((c) => (
                  <div
                    key={c.id}
                    className="flex justify-between text-slate-700"
                  >
                    <span>{c.name}</span>
                    <span className="font-mono text-slate-400">{c.code}</span>
                  </div>
                ))
              )}
            </div>
            <div className="rounded-lg bg-slate-50 p-4 border border-slate-200 space-y-2">
              <div className="font-semibold text-slate-800">
                Registered Subjects
              </div>
              {subjects.length === 0 ? (
                <p className="text-slate-500">No Secondary subjects yet.</p>
              ) : (
                subjects.slice(0, 8).map((s) => (
                  <div
                    key={s.id}
                    className="flex justify-between text-slate-700"
                  >
                    <span>{s.name}</span>
                    <span className="font-mono text-slate-400">{s.code}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
