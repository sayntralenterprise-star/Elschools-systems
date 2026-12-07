import { describe, expect, it } from 'vitest'
import {
  INITIAL_ACADEMIC_RECORDS,
  INITIAL_APPLICANTS,
  INITIAL_ENROLLMENTS,
  INITIAL_STUDENTS,
} from '@/data/mockSchoolCore'
import { GRADING_PLUGINS } from './gradingEngine'
import { computeDashboardMetrics } from './dashboardMetrics'

describe('dashboardMetrics — live KPIs, filtering, trends & priority watchlist', () => {
  const plugin = GRADING_PLUGINS['letter-gpa-4']

  it('computes accurate institution-wide metrics and active period enrollment rate', () => {
    const snap = computeDashboardMetrics({
      students: INITIAL_STUDENTS,
      applicants: INITIAL_APPLICANTS,
      enrollments: INITIAL_ENROLLMENTS,
      academicRecords: INITIAL_ACADEMIC_RECORDS,
      filters: {
        search: '',
        period: '2025 - Term 2',
        classLevel: 'ALL',
        department: 'ALL',
      },
      granularity: 'periods',
      passMark: 50,
      gradingPlugin: plugin,
    })

    expect(snap.scopedStudents).toHaveLength(INITIAL_STUDENTS.length)
    expect(snap.activeStudentsCount).toBe(2) // 2150 & 2151 are Active
    expect(snap.enrolledInPeriodCount).toBe(1) // 2150 enrolled in 2025 - Term 2
    expect(snap.enrollmentRatePct).toBe(50)
    expect(snap.totalFeeBalance).toBe(470) // 350 + 0 + 0 + 120
    expect(snap.averageScore).not.toBeNull()
    expect(snap.pendingApplicantsCount).toBeGreaterThanOrEqual(1)
  })

  it('drills down cleanly when filtering by department, classLevel, or search', () => {
    const sciSnap = computeDashboardMetrics({
      students: INITIAL_STUDENTS,
      applicants: INITIAL_APPLICANTS,
      enrollments: INITIAL_ENROLLMENTS,
      academicRecords: INITIAL_ACADEMIC_RECORDS,
      filters: {
        search: '',
        period: '2025 - Term 2',
        classLevel: 'Grade 11',
        department: 'Science',
      },
      granularity: 'yearly',
      passMark: 50,
      gradingPlugin: plugin,
    })

    expect(sciSnap.scopedStudents.map((s) => s.id)).toEqual(['2150', '2151'])
    expect(sciSnap.academicTrendPoints.map((p) => p.label)).toEqual(['2023', '2024', '2025'])
    expect(sciSnap.scoreDeltaVsPrev).not.toBeNull()
  })

  it('orders high-risk and unenrolled active students ahead of low-risk students in watchlist', () => {
    const snap = computeDashboardMetrics({
      students: INITIAL_STUDENTS,
      applicants: INITIAL_APPLICANTS,
      enrollments: INITIAL_ENROLLMENTS,
      academicRecords: INITIAL_ACADEMIC_RECORDS,
      filters: {
        search: '',
        period: '2025 - Term 2',
        classLevel: 'ALL',
        department: 'ALL',
      },
      granularity: 'periods',
      passMark: 50,
      gradingPlugin: plugin,
    })

    // Ethan (2155) has 74% att (<75 High Risk) & Daniel (2151) is unenrolled active in Term 2 -> both before Mitchell (2150)
    const ids = snap.priorityStudents.map((p) => p.student.id)
    expect(ids.indexOf('2155')).toBeLessThan(ids.indexOf('2150'))
    expect(ids.indexOf('2151')).toBeLessThan(ids.indexOf('2150'))
  })
})
