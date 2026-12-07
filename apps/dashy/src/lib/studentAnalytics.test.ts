import { describe, expect, it } from 'vitest'
import { GRADING_PLUGINS } from './gradingEngine'
import type { EnrollmentRecord } from './studentLifecycle'
import {
  buildStudentDossierReportHtml,
  computeStudentDossierAnalytics,
  type AcademicTermRecord,
  type AnalyticsStudentInput,
} from './studentAnalytics'

const SAMPLE_STUDENT: AnalyticsStudentInput = {
  id: '2150',
  name: 'Mitchell C. Shay',
  studentNumber: 'LM-2025-2150',
  gender: 'Female',
  status: 'Active',
  classLevel: 'Grade 11',
  stream: 'Section A',
  department: 'Science',
  admissionDate: '2023-09-04',
  gpa: '3.84',
  feeBalance: 350,
  guardianName: 'Claire Shay',
  guardianPhone: '555-0100',
  email: 'mitchell@lmstick.edu',
}

const SAMPLE_ENROLLMENTS: EnrollmentRecord[] = [
  {
    id: 'ENR-1',
    studentId: '2150',
    period: '2025 - Term 2',
    classLevel: 'Grade 11',
    stream: 'Section A',
    department: 'Science',
    enrollmentType: 'Day',
    status: 'Enrolled',
    enrolledDate: '2025-04-07',
    policyCadence: 'termly',
  },
]

const MULTI_YEAR_RECORDS: AcademicTermRecord[] = [
  {
    id: 'REC-1',
    studentId: '2150',
    academicYear: 2023,
    period: '2023 - Term 3',
    classLevel: 'Grade 9',
    stream: 'Section A',
    department: 'General',
    averageScore: 80.0,
    gpa: 3.3,
    classRank: 7,
    classSize: 40,
    attendanceRate: 92,
    homeworkCompletionRate: 88,
    conductPoints: 4,
    promotionDecision: 'Promoted',
    subjects: [
      { code: 'PHY-101', subject: 'Physics', teacher: 'Dr. Grant', score: 82, grade: 'B+', classAverage: 74 },
      { code: 'CHM-101', subject: 'Chemistry', teacher: 'Prof. Reid', score: 78, grade: 'B', classAverage: 72 },
    ],
  },
  {
    id: 'REC-2',
    studentId: '2150',
    academicYear: 2024,
    period: '2024 - Term 3',
    classLevel: 'Grade 10',
    stream: 'Section A',
    department: 'Science',
    averageScore: 86.0,
    gpa: 3.7,
    classRank: 4,
    classSize: 42,
    attendanceRate: 95,
    homeworkCompletionRate: 94,
    conductPoints: 6,
    promotionDecision: 'Promoted',
    subjects: [
      { code: 'PHY-201', subject: 'Physics', teacher: 'Dr. Grant', score: 89, grade: 'A-', classAverage: 76 },
      { code: 'CHM-201', subject: 'Chemistry', teacher: 'Prof. Reid', score: 83, grade: 'B+', classAverage: 75 },
    ],
  },
  {
    id: 'REC-3',
    studentId: '2150',
    academicYear: 2025,
    period: '2025 - Term 2',
    classLevel: 'Grade 11',
    stream: 'Section A',
    department: 'Science',
    averageScore: 91.5,
    gpa: 4.0,
    classRank: 2,
    classSize: 41,
    attendanceRate: 97,
    homeworkCompletionRate: 98,
    conductPoints: 8,
    promotionDecision: 'Continuing',
    subjects: [
      { code: 'PHY-301', subject: 'Physics', teacher: 'Dr. Grant', score: 95, grade: 'A', classAverage: 78 },
      { code: 'CHM-302', subject: 'Chemistry', teacher: 'Prof. Reid', score: 88, grade: 'A-', classAverage: 77 },
    ],
  },
]

describe('studentAnalytics', () => {
  it('computes yearly class progression, YoY deltas, upward trend, and subject benchmarks', () => {
    const res = computeStudentDossierAnalytics(
      SAMPLE_STUDENT,
      MULTI_YEAR_RECORDS,
      SAMPLE_ENROLLMENTS,
      50,
      '2025 - Term 2'
    )

    expect(res.yearsAtInstitution).toBe(3)
    expect(res.yearlySummaries).toHaveLength(3)
    expect(res.yearlySummaries[0]!.classLevel).toBe('Grade 9')
    expect(res.yearlySummaries[0]!.scoreDeltaFromPrevYear).toBeNull()
    expect(res.yearlySummaries[1]!.scoreDeltaFromPrevYear).toBe(6.0)
    expect(res.yearlySummaries[2]!.scoreDeltaFromPrevYear).toBe(5.5)

    expect(res.trendDirection).toBe('improving')
    expect(res.scoreTrendDelta).toBe(11.5)
    expect(res.academicStanding).toBe('Honors / Distinction')
    expect(res.riskLevel).toBe('Low')
    expect(res.isEnrolledInActivePeriod).toBe(true)
    expect(res.latestRankLabel).toBe('#2 of 41')

    expect(res.strongestSubject?.subject).toBe('Physics')
    expect(res.strongestSubject?.diffFromClass).toBe(17)
    expect(res.weakestSubject?.subject).toBe('Chemistry')
  })

  it('flags declining performance, below-pass marks, or low attendance as High/Moderate risk', () => {
    const decliningRecords: AcademicTermRecord[] = [
      { ...MULTI_YEAR_RECORDS[0]!, averageScore: 78, attendanceRate: 88 },
      { ...MULTI_YEAR_RECORDS[1]!, averageScore: 46, attendanceRate: 70, promotionDecision: 'Repeated' },
    ]
    const res = computeStudentDossierAnalytics(
      SAMPLE_STUDENT,
      decliningRecords,
      [],
      50,
      '2025 - Term 2'
    )

    expect(res.trendDirection).toBe('declining')
    expect(res.academicStanding).toBe('Academic Watch')
    expect(res.riskLevel).toBe('High')
    expect(res.isEnrolledInActivePeriod).toBe(false)
    expect(res.insights.some((i) => i.type === 'risk')).toBe(true)
  })

  it('handles newly registered students with no historical records gracefully', () => {
    const res = computeStudentDossierAnalytics(
      { ...SAMPLE_STUDENT, id: '9999', admissionDate: '2025-04-01' },
      MULTI_YEAR_RECORDS,
      [],
      50,
      '2025 - Term 2'
    )

    expect(res.chronologicalTerms).toHaveLength(0)
    expect(res.yearlySummaries).toHaveLength(0)
    expect(res.cumulativeAverage).toBeNull()
    expect(res.latestAverage).toBeNull()
    expect(res.trendDirection).toBe('insufficient')
    expect(res.riskLevel).toBe('Moderate') // Active but not enrolled in activePeriod
  })

  it('recognizes Graduated status and escapes HTML inside dossier export', () => {
    const gradRes = computeStudentDossierAnalytics(
      { ...SAMPLE_STUDENT, status: 'Graduated' },
      MULTI_YEAR_RECORDS,
      [],
      50,
      '2025 - Term 2'
    )
    expect(gradRes.academicStanding).toBe('Graduated')

    const html = buildStudentDossierReportHtml(
      { ...SAMPLE_STUDENT, name: '<script>alert(1)</script> Shay' },
      gradRes,
      SAMPLE_ENROLLMENTS,
      'LMSTICK & Academy',
      'Knowledge "First"'
    )
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).toContain('LMSTICK &amp; Academy')
  })

  it('evaluates student standing and subject grades using pluggable grading plugins (e.g. UNEB)', () => {
    const unebPlugin = GRADING_PLUGINS['uneb-division']
    const res = computeStudentDossierAnalytics(
      SAMPLE_STUDENT,
      MULTI_YEAR_RECORDS,
      SAMPLE_ENROLLMENTS,
      40,
      '2025 - Term 2',
      unebPlugin
    )

    expect(res.pointsLabel).toBe('Agg.')
    expect(res.latestGrade).toBe('D1')
    expect(res.academicStanding).toBe('Honors / Distinction')
    expect(res.strongestSubject?.grade).toBe('D1')
  })
})
