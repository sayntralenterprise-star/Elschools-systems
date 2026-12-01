import type {
  AssessmentResultView,
  AssessmentView,
  ClassView,
  EcDomainView,
  EcMilestoneView,
  InstitutionView,
  StudentView,
  SubjectView,
} from "../../services/ipc";

export type EditionScope = InstitutionView["edition_scope"];

/** Colorblind-safe Okabe/Paul Tol inspired categorical & semantic palette. */
export const DASHBOARD_PALETTE = {
  primary: "#0077BB",
  positive: "#009988",
  caution: "#EE7733",
  alert: "#CC3311",
  context: "#94A3B8",
} as const;

export interface EditionMeta {
  scope: EditionScope;
  title: string;
  shortLabel: string;
  tagline: string;
  pillBgClass: string;
  headerBadgeClass: string;
  accentHex: string;
  sidebarLabels: {
    dashboard: string;
    people: string;
    earlyChildhood: string;
    academics: string;
    higherEd: string;
  };
}

export const EDITION_META: Record<EditionScope, EditionMeta> = {
  early_childhood: {
    scope: "early_childhood",
    title: "Early Childhood Edition",
    shortLabel: "Early Childhood",
    tagline: "Nurture. Track. Grow.",
    pillBgClass: "bg-[#0077BB]/10 text-[#0077BB] border-[#0077BB]/25",
    headerBadgeClass: "bg-slate-100 text-slate-800 border-slate-200",
    accentHex: DASHBOARD_PALETTE.primary,
    sidebarLabels: {
      dashboard: "Dashboard",
      people: "Children",
      earlyChildhood: "Care & Activities",
      academics: "Primary & Secondary",
      higherEd: "Higher Education",
    },
  },
  primary: {
    scope: "primary",
    title: "Primary Edition",
    shortLabel: "Primary",
    tagline: "Build Strong Foundations.",
    pillBgClass: "bg-[#0077BB]/10 text-[#0077BB] border-[#0077BB]/25",
    headerBadgeClass: "bg-slate-100 text-slate-800 border-slate-200",
    accentHex: DASHBOARD_PALETTE.primary,
    sidebarLabels: {
      dashboard: "Dashboard",
      people: "Students & People",
      earlyChildhood: "Early Childhood",
      academics: "Classes & Subjects",
      higherEd: "Higher Education",
    },
  },
  secondary: {
    scope: "secondary",
    title: "Secondary Edition",
    shortLabel: "Secondary",
    tagline: "Excel. Prepare. Achieve.",
    pillBgClass: "bg-[#0077BB]/10 text-[#0077BB] border-[#0077BB]/25",
    headerBadgeClass: "bg-slate-100 text-slate-800 border-slate-200",
    accentHex: DASHBOARD_PALETTE.primary,
    sidebarLabels: {
      dashboard: "Dashboard",
      people: "Students & People",
      earlyChildhood: "Early Childhood",
      academics: "Academics & Results",
      higherEd: "Higher Education",
    },
  },
  higher_ed: {
    scope: "higher_ed",
    title: "Higher Education Edition",
    shortLabel: "Higher Education",
    tagline: "Advance. Innovate. Graduate.",
    pillBgClass: "bg-[#0077BB]/10 text-[#0077BB] border-[#0077BB]/25",
    headerBadgeClass: "bg-slate-100 text-slate-800 border-slate-200",
    accentHex: DASHBOARD_PALETTE.primary,
    sidebarLabels: {
      dashboard: "Dashboard",
      people: "Students & People",
      earlyChildhood: "Early Childhood",
      academics: "Primary & Secondary",
      higherEd: "Registration & Courses",
    },
  },
  institution_suite: {
    scope: "institution_suite",
    title: "Institution Suite",
    shortLabel: "Institution Suite",
    tagline: "Manage All Levels. In One Place.",
    pillBgClass: "bg-[#0077BB]/10 text-[#0077BB] border-[#0077BB]/25",
    headerBadgeClass: "bg-slate-100 text-slate-800 border-slate-200",
    accentHex: DASHBOARD_PALETTE.primary,
    sidebarLabels: {
      dashboard: "Overview",
      people: "Students & People",
      earlyChildhood: "Early Childhood",
      academics: "Academics (P & S)",
      higherEd: "Higher Education",
    },
  },
};

export function formatCompactUgx(
  amountMinor: number,
  currency = "UGX",
): string {
  const sign = amountMinor < 0 ? "-" : "";
  const abs = Math.abs(amountMinor);
  if (abs >= 1_000_000_000) {
    return `${sign}${currency} ${(abs / 1_000_000_000).toFixed(1)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${currency} ${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${currency} ${Math.round(abs / 1_000)}K`;
  }
  return `${sign}${currency} ${abs.toLocaleString("en-UG")}`;
}

export function computeAgeLabel(dob: string | null, now = new Date()): string {
  if (!dob) return "Age not set";
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return "Age not set";
  let months =
    (now.getFullYear() - parsed.getFullYear()) * 12 +
    (now.getMonth() - parsed.getMonth());
  if (now.getDate() < parsed.getDate()) months -= 1;
  if (months < 0) return "0 months";
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  if (years === 0) return `${remMonths} months`;
  if (remMonths === 0) return `${years} ${years === 1 ? "year" : "years"}`;
  return `${years} ${years === 1 ? "year" : "years"} ${remMonths} ${
    remMonths === 1 ? "month" : "months"
  }`;
}

function ratingToPercent(rating: string): number {
  const norm = rating.trim().toLowerCase();
  if (norm === "achieved" || norm === "mastered" || norm === "exceeding") {
    return 95;
  }
  if (norm === "in_progress" || norm === "developing" || norm === "progressing") {
    return 75;
  }
  if (norm === "emerging" || norm === "beginning") {
    return 50;
  }
  if (norm === "needs_support" || norm === "support") {
    return 35;
  }
  return 70;
}

export interface EcDomainProgressItem {
  id: string;
  name: string;
  percent: number;
  count: number;
}

export function computeEcDomainProgress(
  domains: EcDomainView[],
  milestones: EcMilestoneView[],
  studentId?: string,
): EcDomainProgressItem[] {
  const filtered = studentId
    ? milestones.filter((m) => m.student_id === studentId)
    : milestones;

  return domains.map((domain) => {
    const matches = filtered.filter(
      (m) => m.domain_name.toLowerCase() === domain.name.toLowerCase(),
    );
    if (matches.length === 0) {
      return { id: domain.id, name: domain.name, percent: 0, count: 0 };
    }
    const sum = matches.reduce((acc, m) => acc + ratingToPercent(m.rating), 0);
    return {
      id: domain.id,
      name: domain.name,
      percent: Math.round(sum / matches.length),
      count: matches.length,
    };
  });
}

export interface GroupedSeriesBar {
  label: string;
  primaryPct: number;
  secondaryPct: number;
}

export interface PrimaryAssessmentStats {
  totalStudents: number;
  passed: number;
  atRisk: number;
  needsSupport: number;
  subjectSeries: GroupedSeriesBar[];
}

function toScorePct(
  result: AssessmentResultView,
  assessment: AssessmentView | undefined,
): number | null {
  if (result.is_absent || result.raw_score_x100 === null) return null;
  const max = assessment?.max_score_x100 ?? 10000;
  if (max <= 0) return null;
  return Math.max(0, Math.min(100, (result.raw_score_x100 / max) * 100));
}

export function computePrimaryAssessmentStats(
  students: StudentView[],
  assessments: AssessmentView[],
  resultsByAssessment: Record<string, AssessmentResultView[]>,
  subjects: SubjectView[],
  selectedClassId: string | "all",
): PrimaryAssessmentStats {
  const classStudents =
    selectedClassId === "all"
      ? students
      : students.filter((s) => s.class_id === selectedClassId);

  const filteredAssessments =
    selectedClassId === "all"
      ? assessments
      : assessments.filter(
          (a) => a.class_id === null || a.class_id === selectedClassId,
        );

  const studentScores = new Map<string, number[]>();
  const subjectScores = new Map<string, number[]>();

  for (const assessment of filteredAssessments) {
    const results = resultsByAssessment[assessment.id] ?? [];
    for (const r of results) {
      if (
        selectedClassId !== "all" &&
        !classStudents.some((s) => s.id === r.student_id)
      ) {
        continue;
      }
      const pct = toScorePct(r, assessment);
      if (pct === null) continue;

      const sList = studentScores.get(r.student_id) ?? [];
      sList.push(pct);
      studentScores.set(r.student_id, sList);

      if (assessment.subject_id) {
        const subList = subjectScores.get(assessment.subject_id) ?? [];
        subList.push(pct);
        subjectScores.set(assessment.subject_id, subList);
      }
    }
  }

  let passed = 0;
  let atRisk = 0;
  let needsSupport = 0;

  for (const scores of studentScores.values()) {
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    if (avg >= 50) passed += 1;
    else if (avg >= 35) atRisk += 1;
    else needsSupport += 1;
  }

  const subjectSeries: GroupedSeriesBar[] = subjects
    .filter((sub) => sub.edition === "primary")
    .slice(0, 6)
    .map((sub) => {
      const scores = subjectScores.get(sub.id) ?? [];
      if (scores.length === 0) {
        return {
          label: sub.code || sub.name.slice(0, 8),
          primaryPct: 0,
          secondaryPct: 0,
        };
      }
      const passRate = Math.round(
        (scores.filter((s) => s >= 50).length / scores.length) * 100,
      );
      const avgScore = Math.round(
        scores.reduce((a, b) => a + b, 0) / scores.length,
      );
      return {
        label: sub.code || sub.name.slice(0, 8),
        primaryPct: passRate,
        secondaryPct: avgScore,
      };
    });

  return {
    totalStudents: classStudents.length,
    passed,
    atRisk,
    needsSupport,
    subjectSeries,
  };
}

export interface SecondaryExamStats {
  totalCandidates: number;
  passRatePct: number;
  distinctionPct: number;
  gradeBuckets: Array<{
    label: string;
    count: number;
    percent: number;
    color: string;
  }>;
  topPerformers: Array<{
    studentId: string;
    studentName: string;
    scorePct: number;
    grade: string;
  }>;
}

function classifySecondaryGrade(scorePct: number): string {
  if (scorePct >= 85) return "A";
  if (scorePct >= 75) return "B";
  if (scorePct >= 60) return "C";
  if (scorePct >= 50) return "D";
  return "F";
}

export function computeSecondaryExamStats(
  students: StudentView[],
  assessments: AssessmentView[],
  resultsByAssessment: Record<string, AssessmentResultView[]>,
): SecondaryExamStats {
  const byStudent = new Map<string, { name: string; scores: number[] }>();

  for (const s of students) {
    byStudent.set(s.id, {
      name: `${s.first_name} ${s.last_name}`.trim(),
      scores: [],
    });
  }

  for (const a of assessments) {
    const results = resultsByAssessment[a.id] ?? [];
    for (const r of results) {
      const pct = toScorePct(r, a);
      if (pct === null) continue;
      const existing = byStudent.get(r.student_id) ?? {
        name: r.student_name,
        scores: [],
      };
      existing.scores.push(pct);
      byStudent.set(r.student_id, existing);
    }
  }

  const gradedStudents: Array<{
    studentId: string;
    studentName: string;
    scorePct: number;
    grade: string;
  }> = [];

  for (const [studentId, entry] of byStudent.entries()) {
    if (entry.scores.length === 0) continue;
    const avg =
      entry.scores.reduce((sum, val) => sum + val, 0) / entry.scores.length;
    const rounded = Math.round(avg * 10) / 10;
    gradedStudents.push({
      studentId,
      studentName: entry.name,
      scorePct: rounded,
      grade: classifySecondaryGrade(avg),
    });
  }

  const totalCandidates = Math.max(students.length, gradedStudents.length);
  const gradedCount = gradedStudents.length;

  let firstClass = 0;
  let secondClass = 0;
  let passCount = 0;
  let failCount = 0;
  let distinctionCount = 0;

  for (const row of gradedStudents) {
    if (row.scorePct >= 80) distinctionCount += 1;
    if (row.scorePct >= 75) firstClass += 1;
    else if (row.scorePct >= 60) secondClass += 1;
    else if (row.scorePct >= 50) passCount += 1;
    else failCount += 1;
  }

  const denom = gradedCount > 0 ? gradedCount : 1;
  const passedTotal = firstClass + secondClass + passCount;

  const gradeBuckets = [
    {
      label: "First Class",
      count: firstClass,
      percent: gradedCount ? Math.round((firstClass / denom) * 100) : 0,
      color: DASHBOARD_PALETTE.primary,
    },
    {
      label: "Second Class",
      count: secondClass,
      percent: gradedCount ? Math.round((secondClass / denom) * 100) : 0,
      color: DASHBOARD_PALETTE.positive,
    },
    {
      label: "Pass",
      count: passCount,
      percent: gradedCount ? Math.round((passCount / denom) * 100) : 0,
      color: DASHBOARD_PALETTE.caution,
    },
    {
      label: "Fail",
      count: failCount,
      percent: gradedCount ? Math.round((failCount / denom) * 100) : 0,
      color: DASHBOARD_PALETTE.alert,
    },
  ];

  const topPerformers = [...gradedStudents]
    .sort((a, b) => b.scorePct - a.scorePct)
    .slice(0, 5);

  return {
    totalCandidates,
    passRatePct: gradedCount ? Math.round((passedTotal / denom) * 100) : 0,
    distinctionPct: gradedCount
      ? Math.round((distinctionCount / denom) * 100)
      : 0,
    gradeBuckets,
    topPerformers,
  };
}

export interface InstitutionLevelBreakdownItem {
  key: "early_childhood" | "primary" | "secondary" | "higher_ed";
  label: string;
  studentCount: number;
  structureCount: number;
  sharePct: number;
}

export function computeInstitutionLevelBreakdown(
  students: StudentView[],
  classes: ClassView[],
  heProgrammesCount: number,
  enabledLevels: Record<string, boolean>,
): InstitutionLevelBreakdownItem[] {
  const levels: Array<{
    key: InstitutionLevelBreakdownItem["key"];
    label: string;
  }> = [
    { key: "early_childhood", label: "EC" },
    { key: "primary", label: "Primary" },
    { key: "secondary", label: "Secondary" },
    { key: "higher_ed", label: "Higher Ed" },
  ];

  const visibleLevels = levels.filter((lvl) => enabledLevels[lvl.key] !== false);
  const totalStudents = visibleLevels.reduce(
    (sum, lvl) => sum + students.filter((s) => s.edition === lvl.key).length,
    0,
  );

  return visibleLevels.map((lvl) => {
    const count = students.filter((s) => s.edition === lvl.key).length;
    const structureCount =
      lvl.key === "higher_ed"
        ? heProgrammesCount
        : classes.filter((c) => c.edition === lvl.key).length;
    return {
      key: lvl.key,
      label: lvl.label,
      studentCount: count,
      structureCount,
      sharePct:
        totalStudents > 0 ? Math.round((count / totalStudents) * 100) : 0,
    };
  });
}

export interface EnrollmentTrendPoint {
  month: string;
  currentYear: number;
  previousYear: number;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];

export function computeEnrollmentTrend(
  students: StudentView[],
  referenceYear = new Date().getFullYear(),
): EnrollmentTrendPoint[] {
  const prevYear = referenceYear - 1;
  return MONTH_NAMES.map((month, idx) => {
    const monthIndex = idx;
    let current = 0;
    let previous = 0;
    for (const s of students) {
      const d = new Date(s.admission_date);
      if (Number.isNaN(d.getTime())) continue;
      if (d.getFullYear() === referenceYear && d.getMonth() <= monthIndex) {
        current += 1;
      } else if (d.getFullYear() === prevYear && d.getMonth() <= monthIndex) {
        previous += 1;
      }
    }
    return {
      month,
      currentYear: current,
      previousYear: previous,
    };
  });
}

export function buildEcInsight(
  studentName: string | null,
  progress: EcDomainProgressItem[],
  pendingPickups: number,
): string {
  const withObs = progress.filter((p) => p.count > 0);
  if (withObs.length === 0) {
    return pendingPickups > 0
      ? `${pendingPickups} pupil check-outs still pending verification today`
      : "Ready for milestone observations and daily care tracking";
  }
  const top = [...withObs].sort((a, b) => b.percent - a.percent)[0]!;
  const who = studentName ?? "Pupil";
  return `${who} leads in ${top.name} at ${top.percent}% (${pendingPickups} pending pick-ups today)`;
}

export function buildPrimaryInsight(
  stats: PrimaryAssessmentStats,
  subjects: SubjectView[],
): string {
  const graded = stats.passed + stats.atRisk + stats.needsSupport;
  if (graded === 0 || stats.subjectSeries.every((s) => s.primaryPct === 0)) {
    return `${stats.totalStudents} pupils enrolled — record term marks to view subject pass rates`;
  }
  const passPct = Math.round((stats.passed / graded) * 100);
  const topSeries = [...stats.subjectSeries].sort(
    (a, b) => b.secondaryPct - a.secondaryPct,
  )[0];
  const matchedSubj = topSeries
    ? subjects.find((s) => s.code === topSeries.label)?.name ?? topSeries.label
    : "Top subject";
  return `${passPct}% pass rate overall — ${matchedSubj} leads at ${topSeries?.secondaryPct ?? 0}% avg`;
}

export function buildSecondaryInsight(
  stats: SecondaryExamStats,
  programLevel: "o_level" | "a_level",
): string {
  const levelLabel = programLevel === "a_level" ? "A-Level" : "O-Level";
  if (stats.totalCandidates === 0 || stats.topPerformers.length === 0) {
    return `${levelLabel} records ready — enter exam marks to surface candidate divisions`;
  }
  return `${stats.passRatePct}% candidate pass rate across ${stats.totalCandidates} ${levelLabel} learners`;
}

export function buildSuiteInsight(
  breakdown: InstitutionLevelBreakdownItem[],
  trend: EnrollmentTrendPoint[],
): string {
  const total = breakdown.reduce((sum, b) => sum + b.studentCount, 0);
  if (total === 0) {
    return "Multi-level enrolment overview ready — admit learners to populate trends";
  }
  const largest = [...breakdown].sort(
    (a, b) => b.studentCount - a.studentCount,
  )[0];
  const latest = trend[trend.length - 1];
  const prevTotal = latest?.previousYear ?? 0;
  const curTotal = latest?.currentYear ?? 0;
  const deltaText =
    prevTotal > 0
      ? ` (${curTotal >= prevTotal ? "+" : ""}${curTotal - prevTotal} vs last year)`
      : "";
  return `${largest?.label ?? "Primary"} holds largest share (${largest?.sharePct ?? 0}% of ${total} learners)${deltaText}`;
}
