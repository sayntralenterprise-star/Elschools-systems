export type GradingPluginId =
  | 'letter-gpa-4'
  | 'uneb-division'
  | 'university-cgpa-5'
  | 'competency-cbc'
  | 'ug-ple-draft'
  | 'ug-uce-cbc-draft'
  | 'ug-uce-legacy-draft'
  | 'ug-uace-draft'
  | 'ug-he-gpa-draft'

export interface AssessmentComponentSchema {
  id: string
  label: string
  maxMarks: number
  isExam?: boolean
}

export interface GradeScaleBand {
  grade: string
  min: number
  max: number
  points: string
  remark: string
}

export interface GradeEvaluation {
  grade: string
  points: string
  remark: string
  passed: boolean
}

export interface GradingPlugin {
  id: GradingPluginId
  name: string
  description: string
  pointsLabel: string
  ruleStatus?: 'draft_unverified' | 'verified'
  bands: GradeScaleBand[]
  evaluate: (total: number, absent: boolean, passMark: number) => GradeEvaluation
}

export interface UgandaDraftRulePack {
  code: string
  name: string
  countryCode: string
  edition: 'primary' | 'secondary' | 'higher_ed'
  ruleStatus: 'draft_unverified'
  pluginId: GradingPluginId
  passMark: number
  assessmentSchema: AssessmentComponentSchema[]
  rulesJson: string
}

function makeBandEvaluator(
  bands: GradeScaleBand[],
  defaultFailGrade: string
): (total: number, absent: boolean, passMark: number) => GradeEvaluation {
  return (total, absent, passMark) => {
    if (absent) {
      return {
        grade: 'ABS',
        points: '—',
        remark: 'Absent from Exam',
        passed: false,
      }
    }
    const rounded = Math.round(total)
    const matched =
      bands.find((b) => rounded >= b.min && rounded <= b.max) ??
      bands[bands.length - 1]
    return {
      grade: matched?.grade ?? defaultFailGrade,
      points: matched?.points ?? '0.0',
      remark: matched?.remark ?? 'Review',
      passed: rounded >= passMark,
    }
  }
}

const LETTER_GPA_4_BANDS: GradeScaleBand[] = [
  { grade: 'A', min: 90, max: 100, points: '4.0', remark: 'Distinction' },
  { grade: 'A-', min: 85, max: 89, points: '3.7', remark: 'Excellent' },
  { grade: 'B+', min: 80, max: 84, points: '3.3', remark: 'Very Good' },
  { grade: 'B', min: 75, max: 79, points: '3.0', remark: 'Good' },
  { grade: 'C', min: 65, max: 74, points: '2.3', remark: 'Satisfactory' },
  { grade: 'F', min: 0, max: 64, points: '0.0', remark: 'Fail / Retake' },
]

const UNEB_DIVISION_BANDS: GradeScaleBand[] = [
  { grade: 'D1', min: 85, max: 100, points: '1', remark: 'Distinction 1' },
  { grade: 'D2', min: 75, max: 84, points: '2', remark: 'Distinction 2' },
  { grade: 'C3', min: 68, max: 74, points: '3', remark: 'Credit 3' },
  { grade: 'C4', min: 60, max: 67, points: '4', remark: 'Credit 4' },
  { grade: 'C5', min: 55, max: 59, points: '5', remark: 'Credit 5' },
  { grade: 'C6', min: 50, max: 54, points: '6', remark: 'Credit 6' },
  { grade: 'P7', min: 45, max: 49, points: '7', remark: 'Pass 7' },
  { grade: 'P8', min: 40, max: 44, points: '8', remark: 'Pass 8' },
  { grade: 'F9', min: 0, max: 39, points: '9', remark: 'Fail 9' },
]

const UG_PLE_BANDS: GradeScaleBand[] = [
  { grade: 'D1', min: 90, max: 100, points: '1', remark: 'Distinction 1' },
  { grade: 'D2', min: 80, max: 89, points: '2', remark: 'Distinction 2' },
  { grade: 'C3', min: 70, max: 79, points: '3', remark: 'Credit 3' },
  { grade: 'C4', min: 60, max: 69, points: '4', remark: 'Credit 4' },
  { grade: 'C5', min: 55, max: 59, points: '5', remark: 'Credit 5' },
  { grade: 'C6', min: 50, max: 54, points: '6', remark: 'Credit 6' },
  { grade: 'P7', min: 45, max: 49, points: '7', remark: 'Pass 7' },
  { grade: 'P8', min: 40, max: 44, points: '8', remark: 'Pass 8' },
  { grade: 'F9', min: 0, max: 39, points: '9', remark: 'Ungraded 9' },
]

const UG_UCE_CBC_BANDS: GradeScaleBand[] = [
  { grade: 'A', min: 80, max: 100, points: '3', remark: 'Exceptional (CBC)' },
  { grade: 'B', min: 70, max: 79, points: '2.5', remark: 'Outstanding (CBC)' },
  { grade: 'C', min: 60, max: 69, points: '2', remark: 'Satisfactory (CBC)' },
  { grade: 'D', min: 40, max: 59, points: '1.5', remark: 'Basic (CBC)' },
  { grade: 'E', min: 0, max: 39, points: '1', remark: 'Elementary (CBC)' },
]

const UG_UACE_BANDS: GradeScaleBand[] = [
  { grade: 'A', min: 80, max: 100, points: '6', remark: 'Principal A (6 pts)' },
  { grade: 'B', min: 70, max: 79, points: '5', remark: 'Principal B (5 pts)' },
  { grade: 'C', min: 60, max: 69, points: '4', remark: 'Principal C (4 pts)' },
  { grade: 'D', min: 55, max: 59, points: '3', remark: 'Principal D (3 pts)' },
  { grade: 'E', min: 50, max: 54, points: '2', remark: 'Principal E (2 pts)' },
  { grade: 'O', min: 40, max: 49, points: '1', remark: 'Subsidiary Pass (1 pt)' },
  { grade: 'F', min: 0, max: 39, points: '0', remark: 'Fail (0 pts)' },
]

const UNIVERSITY_CGPA_5_BANDS: GradeScaleBand[] = [
  { grade: 'A', min: 80, max: 100, points: '5.0', remark: 'First Class' },
  { grade: 'B+', min: 75, max: 79, points: '4.5', remark: 'Second Upper' },
  { grade: 'B', min: 70, max: 74, points: '4.0', remark: 'Second Upper' },
  { grade: 'C+', min: 65, max: 69, points: '3.5', remark: 'Second Lower' },
  { grade: 'C', min: 60, max: 64, points: '3.0', remark: 'Second Lower' },
  { grade: 'D', min: 50, max: 59, points: '2.0', remark: 'Pass' },
  { grade: 'F', min: 0, max: 49, points: '0.0', remark: 'Retake' },
]

const COMPETENCY_CBC_BANDS: GradeScaleBand[] = [
  { grade: 'EE', min: 80, max: 100, points: '4', remark: 'Exceeding Expectations' },
  { grade: 'ME', min: 60, max: 79, points: '3', remark: 'Meeting Expectations' },
  { grade: 'AE', min: 40, max: 59, points: '2', remark: 'Approaching Expectations' },
  { grade: 'BE', min: 0, max: 39, points: '1', remark: 'Below Expectations' },
]

export const GRADING_PLUGINS: Record<GradingPluginId, GradingPlugin> = {
  'letter-gpa-4': {
    id: 'letter-gpa-4',
    name: 'Letter Grades + 4.0 GPA',
    description: 'Standard A through F grading with 4.0 GPA scale.',
    pointsLabel: 'GPA',
    bands: LETTER_GPA_4_BANDS,
    evaluate: makeBandEvaluator(LETTER_GPA_4_BANDS, 'F'),
  },
  'uneb-division': {
    id: 'uneb-division',
    name: 'National Divisions (D1–F9)',
    description: 'East African secondary aggregate scale (D1–D2, C3–C6, P7–P8, F9).',
    pointsLabel: 'Agg.',
    bands: UNEB_DIVISION_BANDS,
    evaluate: makeBandEvaluator(UNEB_DIVISION_BANDS, 'F9'),
  },
  'university-cgpa-5': {
    id: 'university-cgpa-5',
    name: 'University Honours (5.0 CGPA)',
    description: 'Credit-unit higher education grading with 5.0 CGPA points.',
    pointsLabel: 'CGPA',
    bands: UNIVERSITY_CGPA_5_BANDS,
    evaluate: makeBandEvaluator(UNIVERSITY_CGPA_5_BANDS, 'F'),
  },
  'competency-cbc': {
    id: 'competency-cbc',
    name: 'Competency Rubric (EE–BE)',
    description: 'Outcome-based rubric (Exceeding, Meeting, Approaching, Below).',
    pointsLabel: 'Level',
    bands: COMPETENCY_CBC_BANDS,
    evaluate: makeBandEvaluator(COMPETENCY_CBC_BANDS, 'BE'),
  },
  'ug-ple-draft': {
    id: 'ug-ple-draft',
    name: 'UG PLE Draft (4 Subjects · 4–36 Agg)',
    description: 'Uganda Primary Leaving Exam draft rule pack (D1–F9, Div I–IV/U).',
    pointsLabel: 'Agg.',
    ruleStatus: 'draft_unverified',
    bands: UG_PLE_BANDS,
    evaluate: makeBandEvaluator(UG_PLE_BANDS, 'F9'),
  },
  'ug-uce-cbc-draft': {
    id: 'ug-uce-cbc-draft',
    name: 'UG UCE CBC Draft (20% CA / 80% EOT)',
    description: 'Uganda Lower Secondary Competency-Based Curriculum (A–E descriptors).',
    pointsLabel: 'CBC',
    ruleStatus: 'draft_unverified',
    bands: UG_UCE_CBC_BANDS,
    evaluate: makeBandEvaluator(UG_UCE_CBC_BANDS, 'E'),
  },
  'ug-uce-legacy-draft': {
    id: 'ug-uce-legacy-draft',
    name: 'UG UCE Legacy Draft (Best-8 Agg 8–72)',
    description: 'Uganda O-Level Best-8 aggregate draft with compulsory English & Math checks.',
    pointsLabel: 'Agg.',
    ruleStatus: 'draft_unverified',
    bands: UNEB_DIVISION_BANDS,
    evaluate: makeBandEvaluator(UNEB_DIVISION_BANDS, 'F9'),
  },
  'ug-uace-draft': {
    id: 'ug-uace-draft',
    name: 'UG UACE Draft (A-Level 20-Pt Scale)',
    description: '3 Principals (A=6..O=1, F=0) + General Paper (1) + Subsidiary (1).',
    pointsLabel: 'Pts',
    ruleStatus: 'draft_unverified',
    bands: UG_UACE_BANDS,
    evaluate: makeBandEvaluator(UG_UACE_BANDS, 'F'),
  },
  'ug-he-gpa-draft': {
    id: 'ug-he-gpa-draft',
    name: 'UG Higher Ed 5.0 GPA Draft',
    description: 'Uganda NCHE-aligned 5.0 CGPA scale computed in fixed-point x100 arithmetic.',
    pointsLabel: 'GPA',
    ruleStatus: 'draft_unverified',
    bands: UNIVERSITY_CGPA_5_BANDS,
    evaluate: makeBandEvaluator(UNIVERSITY_CGPA_5_BANDS, 'F'),
  },
}

export const UGANDA_DRAFT_RULE_PACKS: UgandaDraftRulePack[] = [
  {
    code: 'UG_PLE_DRAFT',
    name: 'Uganda PLE Assessment Pack (Draft Unverified)',
    countryCode: 'UG',
    edition: 'primary',
    ruleStatus: 'draft_unverified',
    pluginId: 'ug-ple-draft',
    passMark: 45,
    assessmentSchema: [
      { id: 'bot', label: 'BOT Assessment', maxMarks: 15 },
      { id: 'mid', label: 'Mid-Term Check', maxMarks: 15 },
      { id: 'eot', label: 'PLE / EOT Exam', maxMarks: 70, isExam: true },
    ],
    rulesJson: JSON.stringify(
      {
        code: 'UG_PLE_DRAFT',
        rule_status: 'draft_unverified',
        subjects_count: 4,
        aggregate_range: [4, 36],
        divisions: { I: [4, 12], II: [13, 23], III: [24, 29], IV: [30, 34], U: [35, 36] },
        note: 'School-editable JSON draft rule pack.',
      },
      null,
      2
    ),
  },
  {
    code: 'UG_UCE_CBC_DRAFT',
    name: 'Uganda UCE New Lower Secondary CBC Pack (Draft Unverified)',
    countryCode: 'UG',
    edition: 'secondary',
    ruleStatus: 'draft_unverified',
    pluginId: 'ug-uce-cbc-draft',
    passMark: 40,
    assessmentSchema: [
      { id: 'ao1', label: 'School CA Portfolio', maxMarks: 20 },
      { id: 'eot', label: 'End-of-Cycle Exam', maxMarks: 80, isExam: true },
    ],
    rulesJson: JSON.stringify(
      {
        code: 'UG_UCE_CBC_DRAFT',
        rule_status: 'draft_unverified',
        weights: { ca_percent: 20, eoc_percent: 80 },
        descriptors: { A: '80-100 Exceptional', B: '70-79 Outstanding', C: '60-69 Satisfactory', D: '40-59 Basic', E: '0-39 Elementary' },
      },
      null,
      2
    ),
  },
  {
    code: 'UG_UCE_LEGACY_DRAFT',
    name: 'Uganda UCE Legacy Best-8 Pack (Draft Unverified)',
    countryCode: 'UG',
    edition: 'secondary',
    ruleStatus: 'draft_unverified',
    pluginId: 'ug-uce-legacy-draft',
    passMark: 45,
    assessmentSchema: [
      { id: 'bot', label: 'BOT Test', maxMarks: 10 },
      { id: 'mot', label: 'MOT Test', maxMarks: 10 },
      { id: 'eot', label: 'EOT Exam', maxMarks: 80, isExam: true },
    ],
    rulesJson: JSON.stringify(
      {
        code: 'UG_UCE_LEGACY_DRAFT',
        rule_status: 'draft_unverified',
        best_subjects_count: 8,
        aggregate_range: [8, 72],
        compulsory_pass: ['ENG', 'MTH'],
      },
      null,
      2
    ),
  },
  {
    code: 'UG_UACE_DRAFT',
    name: 'Uganda UACE A-Level 20-Point Pack (Draft Unverified)',
    countryCode: 'UG',
    edition: 'secondary',
    ruleStatus: 'draft_unverified',
    pluginId: 'ug-uace-draft',
    passMark: 40,
    assessmentSchema: [
      { id: 'coursework', label: 'Practical / CA', maxMarks: 20 },
      { id: 'paper', label: 'Principal Paper Exam', maxMarks: 80, isExam: true },
    ],
    rulesJson: JSON.stringify(
      {
        code: 'UG_UACE_DRAFT',
        rule_status: 'draft_unverified',
        principals_count: 3,
        principal_points: { A: 6, B: 5, C: 4, D: 3, E: 2, O: 1, F: 0 },
        general_paper_pass: 1,
        subsidiary_pass: 1,
        max_points: 20,
      },
      null,
      2
    ),
  },
  {
    code: 'UG_HIGHER_ED_GPA_DRAFT',
    name: 'Uganda Higher Education 5.0 GPA Pack (Draft Unverified)',
    countryCode: 'UG',
    edition: 'higher_ed',
    ruleStatus: 'draft_unverified',
    pluginId: 'ug-he-gpa-draft',
    passMark: 50,
    assessmentSchema: [
      { id: 'cw', label: 'Coursework', maxMarks: 20 },
      { id: 'midsem', label: 'Mid-Sem', maxMarks: 20 },
      { id: 'final', label: 'Final Exam', maxMarks: 60, isExam: true },
    ],
    rulesJson: JSON.stringify(
      {
        code: 'UG_HIGHER_ED_GPA_DRAFT',
        rule_status: 'draft_unverified',
        scale_max_x100: 500,
        pass_mark: 50,
        honours: { first_class: 440, second_upper: 360, second_lower: 280, pass: 200 },
      },
      null,
      2
    ),
  },
]

export function resolveComponentScore(
  scores: Record<string, number> | undefined,
  legacy: { test1: number; assignment: number; examScore: number },
  col: AssessmentComponentSchema,
  colIndex: number,
  totalCols: number
): number {
  const explicit = scores?.[col.id]
  if (typeof explicit === 'number' && !Number.isNaN(explicit)) {
    return Math.min(col.maxMarks, Math.max(0, explicit))
  }

  let ratio = 0.8
  if (col.isExam) {
    ratio = legacy.examScore / 70
  } else if (colIndex === 0) {
    ratio = legacy.test1 / 15
  } else if (colIndex < totalCols - 1) {
    ratio = legacy.assignment / 15
  }
  return Math.min(col.maxMarks, Math.max(0, Math.round(col.maxMarks * ratio)))
}

export function computeRowTotal(
  scores: Record<string, number> | undefined,
  legacy: { test1: number; assignment: number; examScore: number },
  schema: AssessmentComponentSchema[],
  absent: boolean
): { caTotal: number; examTotal: number; total: number } {
  let caTotal = 0
  let examTotal = 0

  schema.forEach((col, idx) => {
    const val =
      absent && col.isExam
        ? 0
        : resolveComponentScore(scores, legacy, col, idx, schema.length)
    if (col.isExam) {
      examTotal += val
    } else {
      caTotal += val
    }
  })

  return {
    caTotal,
    examTotal,
    total: caTotal + examTotal,
  }
}
