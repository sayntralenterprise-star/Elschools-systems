import { describe, expect, it } from "vitest";
import {
  buildEcInsight,
  buildPrimaryInsight,
  buildSecondaryInsight,
  buildSuiteInsight,
  computeAgeLabel,
  computeEcDomainProgress,
  computeEnrollmentTrend,
  computeInstitutionLevelBreakdown,
  computePrimaryAssessmentStats,
  computeSecondaryExamStats,
  DASHBOARD_PALETTE,
  EDITION_META,
  formatCompactUgx,
} from "./editionMeta";
import type {
  AssessmentResultView,
  AssessmentView,
  ClassView,
  EcDomainView,
  EcMilestoneView,
  StudentView,
  SubjectView,
} from "../../services/ipc";

function makeStudent(
  id: string,
  first: string,
  last: string,
  edition: StudentView["edition"],
  classId: string | null = null,
  admissionDate = "2026-02-10",
): StudentView {
  return {
    id,
    admission_no: `ADM-${id}`,
    first_name: first,
    last_name: last,
    other_names: null,
    date_of_birth: "2022-09-10",
    gender: "F",
    edition,
    status: "active",
    admission_date: admissionDate,
    class_id: classId,
  };
}

describe("editionMeta & dashboard calculations", () => {
  it("defines distinct labels, taglines, and colorblind-safe palette", () => {
    expect(EDITION_META.early_childhood.tagline).toBe("Nurture. Track. Grow.");
    expect(EDITION_META.primary.tagline).toBe("Build Strong Foundations.");
    expect(EDITION_META.secondary.tagline).toBe("Excel. Prepare. Achieve.");
    expect(EDITION_META.higher_ed.tagline).toBe("Advance. Innovate. Graduate.");
    expect(EDITION_META.institution_suite.tagline).toBe(
      "Manage All Levels. In One Place.",
    );
    expect(Object.keys(EDITION_META)).toHaveLength(5);
    expect(DASHBOARD_PALETTE.primary).toBe("#0077BB");
    expect(DASHBOARD_PALETTE.positive).toBe("#009988");
    expect(DASHBOARD_PALETTE.caution).toBe("#EE7733");
    expect(DASHBOARD_PALETTE.alert).toBe("#CC3311");
  });

  it("formats compact UGX currency figures with appropriate precision", () => {
    expect(formatCompactUgx(84_200_000)).toBe("UGX 84.2M");
    expect(formatCompactUgx(450_000)).toBe("UGX 450K");
    expect(formatCompactUgx(1_500_000_000)).toBe("UGX 1.5B");
    expect(formatCompactUgx(800)).toBe("UGX 800");
  });

  it("formats early childhood pupil age from DOB", () => {
    const label = computeAgeLabel("2022-09-10", new Date("2026-11-29"));
    expect(label).toBe("4 years 2 months");
  });

  it("computes Early Childhood domain progress percentages and insight title", () => {
    const domains: EcDomainView[] = [
      { id: "d1", code: "SOC", name: "Social Skills", age_band: "3-5", description: null },
      { id: "d2", code: "COG", name: "Cognitive", age_band: "3-5", description: null },
    ];
    const milestones: EcMilestoneView[] = [
      {
        id: "m1",
        student_id: "s1",
        student_name: "Aisha Nakato",
        domain_name: "Social Skills",
        milestone_text: "Shares blocks",
        rating: "achieved",
        caregiver_note: null,
        observed_at: "2026-11-26",
      },
      {
        id: "m2",
        student_id: "s1",
        student_name: "Aisha Nakato",
        domain_name: "Social Skills",
        milestone_text: "Group singing",
        rating: "in_progress",
        caregiver_note: null,
        observed_at: "2026-11-26",
      },
    ];
    const progress = computeEcDomainProgress(domains, milestones, "s1");
    expect(progress).toEqual([
      { id: "d1", name: "Social Skills", percent: 85, count: 2 },
      { id: "d2", name: "Cognitive", percent: 0, count: 0 },
    ]);
    expect(buildEcInsight("Aisha Nakato", progress, 2)).toContain(
      "Aisha Nakato leads in Social Skills at 85%",
    );
  });

  it("computes Primary pass, at-risk, needs-support counts, and insight title", () => {
    const students = [
      makeStudent("s1", "A", "One", "primary", "p3"),
      makeStudent("s2", "B", "Two", "primary", "p3"),
      makeStudent("s3", "C", "Three", "primary", "p3"),
    ];
    const subjects: SubjectView[] = [
      { id: "sub1", edition: "primary", code: "MATH", name: "Mathematics", is_compulsory: true, subject_group: null },
    ];
    const assessments: AssessmentView[] = [
      {
        id: "a1",
        name: "Midterm Math",
        edition: "primary",
        class_id: "p3",
        subject_id: "sub1",
        assessment_type: "exam",
        max_score_x100: 10000,
        weight_percent_x100: 10000,
      },
    ];
    const results: Record<string, AssessmentResultView[]> = {
      a1: [
        { id: "r1", assessment_id: "a1", student_id: "s1", student_name: "A One", raw_score_x100: 8000, is_absent: false, teacher_remark: null, lock_status: "draft", amendment_reason: null },
        { id: "r2", assessment_id: "a1", student_id: "s2", student_name: "B Two", raw_score_x100: 4200, is_absent: false, teacher_remark: null, lock_status: "draft", amendment_reason: null },
        { id: "r3", assessment_id: "a1", student_id: "s3", student_name: "C Three", raw_score_x100: 2500, is_absent: false, teacher_remark: null, lock_status: "draft", amendment_reason: null },
      ],
    };

    const stats = computePrimaryAssessmentStats(students, assessments, results, subjects, "p3");
    expect(stats.totalStudents).toBe(3);
    expect(stats.passed).toBe(1);
    expect(stats.atRisk).toBe(1);
    expect(stats.needsSupport).toBe(1);
    expect(stats.subjectSeries[0]).toEqual({
      label: "MATH",
      primaryPct: 33,
      secondaryPct: 49,
    });
    expect(buildPrimaryInsight(stats, subjects)).toContain("33% pass rate overall");
  });

  it("computes Secondary pass rate, distinction %, buckets, and insight title", () => {
    const students = [
      makeStudent("s1", "Okello", "Brian", "secondary", "s4"),
      makeStudent("s2", "Nakimuli", "Grace", "secondary", "s4"),
      makeStudent("s3", "Mutebi", "Daniel", "secondary", "s4"),
    ];
    const assessments: AssessmentView[] = [
      {
        id: "a1",
        name: "Term 1 Physics",
        edition: "secondary",
        class_id: "s4",
        subject_id: "phy",
        assessment_type: "exam",
        max_score_x100: 10000,
        weight_percent_x100: 10000,
      },
    ];
    const results: Record<string, AssessmentResultView[]> = {
      a1: [
        { id: "r1", assessment_id: "a1", student_id: "s1", student_name: "Okello Brian", raw_score_x100: 9600, is_absent: false, teacher_remark: null, lock_status: "draft", amendment_reason: null },
        { id: "r2", assessment_id: "a1", student_id: "s2", student_name: "Nakimuli Grace", raw_score_x100: 6800, is_absent: false, teacher_remark: null, lock_status: "draft", amendment_reason: null },
        { id: "r3", assessment_id: "a1", student_id: "s3", student_name: "Mutebi Daniel", raw_score_x100: 4000, is_absent: false, teacher_remark: null, lock_status: "draft", amendment_reason: null },
      ],
    };
    const stats = computeSecondaryExamStats(students, assessments, results);
    expect(stats.totalCandidates).toBe(3);
    expect(stats.passRatePct).toBe(67);
    expect(stats.distinctionPct).toBe(33);
    expect(stats.topPerformers[0]?.studentName).toBe("Okello Brian");
    expect(stats.topPerformers[0]?.grade).toBe("A");
    expect(buildSecondaryInsight(stats, "a_level")).toContain("67% candidate pass rate");
  });

  it("computes Institution Suite level breakdown, trend, and insight title", () => {
    const students = [
      makeStudent("1", "A", "EC", "early_childhood", null, "2026-01-15"),
      makeStudent("2", "B", "P", "primary", null, "2026-02-15"),
      makeStudent("3", "C", "S", "secondary", null, "2026-03-15"),
      makeStudent("4", "D", "H", "higher_ed", null, "2025-02-15"),
    ];
    const classes: ClassView[] = [
      { id: "c1", edition: "primary", code: "P1", name: "Primary 1", level_order: 1 },
    ];
    const breakdown = computeInstitutionLevelBreakdown(students, classes, 2, {
      early_childhood: true,
      primary: true,
      secondary: false,
      higher_ed: true,
    });
    expect(breakdown.map((b) => b.key)).toEqual([
      "early_childhood",
      "primary",
      "higher_ed",
    ]);
    expect(breakdown.find((b) => b.key === "higher_ed")?.structureCount).toBe(2);

    const trend = computeEnrollmentTrend(students, 2026);
    expect(trend[0]?.currentYear).toBe(1);
    expect(trend[2]?.currentYear).toBe(3);
    expect(trend[1]?.previousYear).toBe(1);
    expect(buildSuiteInsight(breakdown, trend)).toContain("3 learners");
  });
});
