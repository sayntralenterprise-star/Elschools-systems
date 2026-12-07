import type { Applicant, ManagedStudent } from '@/data/mockSchoolCore'
import { normalizeAdmissionStage } from '@/lib/admissionLetter'
import type { GradingPlugin } from '@/lib/gradingEngine'
import {
  computeStudentDossierAnalytics,
  type AcademicTermRecord,
} from '@/lib/studentAnalytics'
import type { EnrollmentRecord } from '@/lib/studentLifecycle'

export interface DashboardFilterState {
  search: string
  period: string
  classLevel: string
  department: string
}

export interface DashboardTrendPoint {
  label: string
  primaryValue: number
  secondaryValue: number
  count: number
}

export interface PriorityStudentRow {
  student: ManagedStudent
  latestAverage: number | null
  latestGrade: string
  academicStanding: string
  riskLevel: 'Low' | 'Moderate' | 'High'
  isEnrolled: boolean
  reason: string
}

export interface DashboardMetricsSnapshot {
  scopedStudents: ManagedStudent[]
  activeStudentsCount: number
  enrolledInPeriodCount: number
  enrollmentRatePct: number
  averageScore: number | null
  averageGrade: string
  scoreDeltaVsPrev: number | null
  averageAttendancePct: number | null
  honorsCount: number
  atRiskCount: number
  pendingApplicantsCount: number
  admittedApplicantsCount: number
  registeredApplicantsCount: number
  totalFeeBalance: number
  clearedAccountsCount: number
  academicTrendPoints: DashboardTrendPoint[]
  enrollmentTrendPoints: DashboardTrendPoint[]
  priorityStudents: PriorityStudentRow[]
}

function round1(val: number): number {
  return Math.round(val * 10) / 10
}

function extractPeriodSortKey(label: string): { year: number; ord: number; raw: string } {
  const yrMatch = label.match(/\b(20\d{2}|19\d{2})\b/)
  const year = yrMatch ? parseInt(yrMatch[1]!, 10) : 0
  const numMatch = label.match(/(?:Term|Semester|Quarter|Module)\s*(\d+)/i)
  const ord = numMatch ? parseInt(numMatch[1]!, 10) : 99
  return { year, ord, raw: label }
}

function comparePeriodLabels(a: string, b: string): number {
  const ka = extractPeriodSortKey(a)
  const kb = extractPeriodSortKey(b)
  if (ka.year !== kb.year) return ka.year - kb.year
  if (ka.ord !== kb.ord) return ka.ord - kb.ord
  return ka.raw.localeCompare(kb.raw)
}

export function computeDashboardMetrics(input: {
  students: ManagedStudent[]
  applicants: Applicant[]
  enrollments: EnrollmentRecord[]
  academicRecords: AcademicTermRecord[]
  filters: DashboardFilterState
  granularity: 'periods' | 'yearly'
  passMark: number
  gradingPlugin: GradingPlugin
}): DashboardMetricsSnapshot {
  const {
    students,
    applicants,
    enrollments,
    academicRecords,
    filters,
    granularity,
    passMark,
    gradingPlugin,
  } = input

  const q = filters.search.trim().toLowerCase()
  const scopedStudents = students.filter((s) => {
    if (filters.classLevel !== 'ALL' && s.classLevel !== filters.classLevel) return false
    if (filters.department !== 'ALL' && s.department !== filters.department) return false
    if (!q) return true
    return (
      s.name.toLowerCase().includes(q) ||
      s.studentNumber.toLowerCase().includes(q) ||
      s.classLevel.toLowerCase().includes(q) ||
      s.department.toLowerCase().includes(q)
    )
  })

  const scopedIdSet = new Set(scopedStudents.map((s) => s.id))
  const activeScoped = scopedStudents.filter((s) => s.status === 'Active')
  const activeStudentsCount = activeScoped.length

  const enrolledIdsInPeriod = new Set(
    enrollments
      .filter(
        (e) =>
          scopedIdSet.has(e.studentId) &&
          e.period === filters.period &&
          (e.status === 'Enrolled' || e.status === 'Pending Approval')
      )
      .map((e) => e.studentId)
  )
  const enrolledInPeriodCount = enrolledIdsInPeriod.size
  const enrollmentRatePct =
    activeStudentsCount > 0
      ? Math.min(100, Math.round((enrolledInPeriodCount / activeStudentsCount) * 100))
      : 0

  let totalFeeBalance = 0
  let clearedAccountsCount = 0
  let honorsCount = 0
  let atRiskCount = 0
  const scoreSamples: number[] = []
  const attSamples: number[] = []
  const priorityStudents: PriorityStudentRow[] = []

  for (const stu of scopedStudents) {
    totalFeeBalance += Number(stu.feeBalance) || 0
    if ((Number(stu.feeBalance) || 0) <= 0) clearedAccountsCount += 1

    const dossier = computeStudentDossierAnalytics(
      stu,
      academicRecords,
      enrollments,
      passMark,
      filters.period,
      gradingPlugin
    )

    if (dossier.latestAverage !== null) {
      scoreSamples.push(dossier.latestAverage)
    }
    if (dossier.averageAttendanceRate !== null) {
      attSamples.push(dossier.averageAttendanceRate)
    }
    if (dossier.academicStanding === 'Honors / Distinction') {
      honorsCount += 1
    }
    if (dossier.riskLevel === 'High' || dossier.riskLevel === 'Moderate') {
      atRiskCount += 1
    }

    const isEnrolled = dossier.isEnrolledInActivePeriod
    let reason: string = dossier.academicStanding
    if (dossier.riskLevel === 'High') {
      if (dossier.latestAverage !== null && dossier.latestAverage < passMark) {
        reason = `High Risk · Below ${passMark}% pass mark (${dossier.latestAverage}%)`
      } else if (dossier.averageAttendanceRate !== null && dossier.averageAttendanceRate < 75) {
        reason = `High Risk · Low attendance (${dossier.averageAttendanceRate}%)`
      } else {
        reason = `High Risk · ${stu.status}`
      }
    } else if (!isEnrolled && stu.status === 'Active') {
      reason = `Not enrolled in ${filters.period}`
    } else if (dossier.riskLevel === 'Moderate') {
      if (dossier.scoreTrendDelta !== null && dossier.scoreTrendDelta <= -4) {
        reason = `Score trend ${dossier.scoreTrendDelta}%`
      } else if (dossier.averageAttendanceRate !== null && dossier.averageAttendanceRate < 85) {
        reason = `Attendance watch (${dossier.averageAttendanceRate}%)`
      } else if (stu.feeBalance > 500) {
        reason = 'Outstanding fee balance'
      } else {
        reason = 'Needs review'
      }
    } else if (dossier.latestAverage !== null) {
      reason = `${dossier.academicStanding} · ${dossier.latestAverage}%`
    }

    priorityStudents.push({
      student: stu,
      latestAverage: dossier.latestAverage,
      latestGrade: dossier.latestGrade,
      academicStanding: dossier.academicStanding,
      riskLevel: dossier.riskLevel,
      isEnrolled,
      reason,
    })
  }

  const getPriorityWeight = (row: PriorityStudentRow): number => {
    if (row.riskLevel === 'High') return 0
    if (!row.isEnrolled && row.student.status === 'Active') return 1
    if (row.riskLevel === 'Moderate') return 2
    return 3
  }

  priorityStudents.sort((a, b) => {
    const wa = getPriorityWeight(a)
    const wb = getPriorityWeight(b)
    if (wa !== wb) return wa - wb
    return a.student.name.localeCompare(b.student.name)
  })

  const averageScore =
    scoreSamples.length > 0
      ? round1(scoreSamples.reduce((acc, v) => acc + v, 0) / scoreSamples.length)
      : null
  const averageGrade =
    averageScore !== null ? gradingPlugin.evaluate(averageScore, false, passMark).grade : '—'
  const averageAttendancePct =
    attSamples.length > 0
      ? round1(attSamples.reduce((acc, v) => acc + v, 0) / attSamples.length)
      : null

  // Build Academic + Attendance trend points over time
  const scopedRecords = academicRecords.filter((r) => scopedIdSet.has(r.studentId))
  const bucketMap = new Map<string, AcademicTermRecord[]>()
  for (const rec of scopedRecords) {
    const key = granularity === 'yearly' ? String(rec.academicYear) : rec.period
    const arr = bucketMap.get(key) ?? []
    arr.push(rec)
    bucketMap.set(key, arr)
  }

  const sortedBucketKeys = Array.from(bucketMap.keys()).sort((a, b) =>
    granularity === 'yearly' ? Number(a) - Number(b) : comparePeriodLabels(a, b)
  )

  const academicTrendPoints: DashboardTrendPoint[] = sortedBucketKeys.map((key) => {
    const rows = bucketMap.get(key)!
    const avgS = round1(rows.reduce((s, r) => s + r.averageScore, 0) / rows.length)
    const avgA = round1(rows.reduce((s, r) => s + r.attendanceRate, 0) / rows.length)
    return {
      label: key,
      primaryValue: avgS,
      secondaryValue: avgA,
      count: rows.length,
    }
  })

  const scoreDeltaVsPrev =
    academicTrendPoints.length >= 2
      ? round1(
          academicTrendPoints[academicTrendPoints.length - 1]!.primaryValue -
            academicTrendPoints[academicTrendPoints.length - 2]!.primaryValue
        )
      : null

  // Build Enrollment & Fee Clearance trend points across observed periods
  const periodSet = new Set<string>()
  for (const e of enrollments) {
    if (scopedIdSet.has(e.studentId) && e.period) periodSet.add(e.period)
  }
  if (filters.period) periodSet.add(filters.period)

  const sortedEnrollPeriods = Array.from(periodSet).sort(comparePeriodLabels)
  const clearancePct =
    scopedStudents.length > 0
      ? Math.round((clearedAccountsCount / scopedStudents.length) * 100)
      : 0

  const enrollmentTrendPoints: DashboardTrendPoint[] = sortedEnrollPeriods.map((per) => {
    const cnt = new Set(
      enrollments
        .filter(
          (e) =>
            scopedIdSet.has(e.studentId) &&
            e.period === per &&
            (e.status === 'Enrolled' ||
              e.status === 'Completed' ||
              e.status === 'Pending Approval')
        )
        .map((e) => e.studentId)
    ).size
    const pct =
      scopedStudents.length > 0
        ? Math.min(100, Math.round((cnt / scopedStudents.length) * 100))
        : 0
    return {
      label: per,
      primaryValue: pct,
      secondaryValue: clearancePct,
      count: cnt,
    }
  })

  const pendingApplicantsCount = applicants.filter(
    (a) => normalizeAdmissionStage(a.status) === 'Pending'
  ).length
  const admittedApplicantsCount = applicants.filter(
    (a) => normalizeAdmissionStage(a.status) === 'Admitted'
  ).length
  const registeredApplicantsCount = applicants.filter(
    (a) => normalizeAdmissionStage(a.status) === 'Registered'
  ).length

  return {
    scopedStudents,
    activeStudentsCount,
    enrolledInPeriodCount,
    enrollmentRatePct,
    averageScore,
    averageGrade,
    scoreDeltaVsPrev,
    averageAttendancePct,
    honorsCount,
    atRiskCount,
    pendingApplicantsCount,
    admittedApplicantsCount,
    registeredApplicantsCount,
    totalFeeBalance,
    clearedAccountsCount,
    academicTrendPoints,
    enrollmentTrendPoints,
    priorityStudents,
  }
}
