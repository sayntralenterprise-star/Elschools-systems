import type {
  AcademicTermRecord,
  ManagedStudent,
  StudentMarkRow,
} from '@/data/mockSchoolCore'
import { getNextProgressionLevel } from '@/lib/erpTaxonomy'
import { computeRowTotal, type AssessmentComponentSchema } from '@/lib/gradingEngine'

export interface PromotionPolicy {
  minAverageScore: number
  probationMinScore: number
  minAttendanceRate: number
  maxFailedSubjects: number
  requireFeesCleared: boolean
}

export type PromotionStanding = 'Promoted' | 'Eligible' | 'Probation' | 'Not Eligible'

export interface LearnerPromotionEvaluation {
  student: ManagedStudent
  averageScore: number
  attendanceRate: number
  failedSubjectsCount: number
  hasFeeHold: boolean
  standing: PromotionStanding
  nextClass: string
  reasons: string[]
}

export interface ClassPromotionBreakdown {
  classLevel: string
  total: number
  eligible: number
  promoted: number
  probation: number
  notEligible: number
  averageScore: number
}

export interface PromotionAnalytics {
  totalEvaluated: number
  eligibleCount: number
  promotedCount: number
  probationCount: number
  notEligibleCount: number
  eligibleRate: number
  promotedRate: number
  probationRate: number
  notEligibleRate: number
  byClass: ClassPromotionBreakdown[]
}

export function getDefaultPromotionPolicy(passMark = 50): PromotionPolicy {
  const safePass = Math.min(95, Math.max(20, Math.round(passMark)))
  return {
    minAverageScore: safePass,
    probationMinScore: Math.max(0, safePass - 10),
    minAttendanceRate: 75,
    maxFailedSubjects: 1,
    requireFeesCleared: false,
  }
}

export function normalizePromotionPolicy(
  raw: Partial<PromotionPolicy> | undefined,
  passMark = 50
): PromotionPolicy {
  const defaults = getDefaultPromotionPolicy(passMark)
  const minAverageScore =
    typeof raw?.minAverageScore === 'number' && Number.isFinite(raw.minAverageScore)
      ? Math.min(100, Math.max(0, Math.round(raw.minAverageScore)))
      : defaults.minAverageScore
  const rawProbation =
    typeof raw?.probationMinScore === 'number' && Number.isFinite(raw.probationMinScore)
      ? Math.min(100, Math.max(0, Math.round(raw.probationMinScore)))
      : Math.max(0, minAverageScore - 10)
  const probationMinScore = Math.min(minAverageScore, rawProbation)
  const minAttendanceRate =
    typeof raw?.minAttendanceRate === 'number' && Number.isFinite(raw.minAttendanceRate)
      ? Math.min(100, Math.max(0, Math.round(raw.minAttendanceRate)))
      : defaults.minAttendanceRate
  const maxFailedSubjects =
    typeof raw?.maxFailedSubjects === 'number' && Number.isFinite(raw.maxFailedSubjects)
      ? Math.min(12, Math.max(0, Math.round(raw.maxFailedSubjects)))
      : defaults.maxFailedSubjects
  const requireFeesCleared = Boolean(raw?.requireFeesCleared)

  return {
    minAverageScore,
    probationMinScore,
    minAttendanceRate,
    maxFailedSubjects,
    requireFeesCleared,
  }
}

export interface EvaluatePromotionsInput {
  students: ManagedStudent[]
  marks: StudentMarkRow[]
  academicRecords: AcademicTermRecord[]
  schema: AssessmentComponentSchema[]
  classLevels: string[]
  policy: PromotionPolicy
  promotedIds?: ReadonlySet<string>
  probationIds?: ReadonlySet<string>
}

export function evaluateLearnerPromotions({
  students,
  marks,
  academicRecords,
  schema,
  classLevels,
  policy,
  promotedIds,
  probationIds,
}: EvaluatePromotionsInput): LearnerPromotionEvaluation[] {
  const activeStudents = students.filter((s) => s.status === 'Active')

  return activeStudents.map((student) => {
    const nextClass = getNextProgressionLevel(student.classLevel, classLevels)
    const studentMarks = marks.filter((m) => m.studentId === student.id)
    const presentMarks = studentMarks.filter((m) => !m.absent)

    const studentHistory = academicRecords.filter((r) => r.studentId === student.id)
    const latestRecord =
      studentHistory.length > 0 ? studentHistory[studentHistory.length - 1] : undefined

    // 1. Average Score: live marks -> latest academic record -> GPA percentage fallback
    let averageScore: number
    if (presentMarks.length > 0) {
      const sum = presentMarks.reduce(
        (acc, row) => acc + computeRowTotal(row.scores, row, schema, row.absent).total,
        0
      )
      averageScore = Math.round(sum / presentMarks.length)
    } else if (latestRecord) {
      averageScore = Math.round(latestRecord.averageScore)
    } else {
      const parsedGpa = Number.parseFloat(student.gpa)
      averageScore =
        Number.isFinite(parsedGpa) && parsedGpa > 0
          ? Math.min(100, Math.round((parsedGpa / 4) * 100))
          : policy.minAverageScore
    }

    // 2. Attendance Rate
    const attendanceRate = latestRecord ? Math.round(latestRecord.attendanceRate) : 92

    // 3. Failed Subjects Count
    let failedSubjectsCount = 0
    if (studentMarks.length > 0) {
      failedSubjectsCount = studentMarks.filter((row) => {
        if (row.absent) return true
        const { total } = computeRowTotal(row.scores, row, schema, row.absent)
        return total < policy.minAverageScore
      }).length
    } else if (latestRecord && latestRecord.subjects.length > 0) {
      failedSubjectsCount = latestRecord.subjects.filter(
        (sub) => sub.score < policy.minAverageScore
      ).length
    }

    // 4. Fee Clearance Hold
    const hasFeeHold = policy.requireFeesCleared && student.feeBalance > 0

    // 5. Rule Failure Reasons
    const ruleFailures: string[] = []
    if (averageScore < policy.minAverageScore) {
      ruleFailures.push(`Average ${averageScore}% < ${policy.minAverageScore}%`)
    }
    if (attendanceRate < policy.minAttendanceRate) {
      ruleFailures.push(`Attendance ${attendanceRate}% < ${policy.minAttendanceRate}%`)
    }
    if (failedSubjectsCount > policy.maxFailedSubjects) {
      ruleFailures.push(
        `${failedSubjectsCount} failed subject${failedSubjectsCount === 1 ? '' : 's'} (max ${policy.maxFailedSubjects})`
      )
    }
    if (hasFeeHold) {
      ruleFailures.push('Fee balance clearance required')
    }

    // 6. Standing Resolution (Promoted / Manual Probation / Config Rules)
    let standing: PromotionStanding
    let reasons: string[]

    if (promotedIds?.has(student.id)) {
      standing = 'Promoted'
      reasons = [`Promoted to ${nextClass}`]
    } else if (probationIds?.has(student.id)) {
      standing = 'Probation'
      reasons =
        ruleFailures.length > 0
          ? ['Placed on academic probation', ...ruleFailures]
          : ['Manually placed on academic probation']
    } else if (ruleFailures.length === 0) {
      standing = 'Eligible'
      reasons = [
        `Meets pass mark (${averageScore}% ≥ ${policy.minAverageScore}%) & attendance (${attendanceRate}%)`,
      ]
    } else if (
      averageScore >= policy.probationMinScore &&
      failedSubjectsCount <= policy.maxFailedSubjects + 2
    ) {
      standing = 'Probation'
      reasons = ruleFailures
    } else {
      standing = 'Not Eligible'
      reasons = ruleFailures
    }

    return {
      student,
      averageScore,
      attendanceRate,
      failedSubjectsCount,
      hasFeeHold,
      standing,
      nextClass,
      reasons,
    }
  })
}

export function computePromotionAnalytics(
  evaluations: LearnerPromotionEvaluation[]
): PromotionAnalytics {
  const totalEvaluated = evaluations.length
  const eligibleCount = evaluations.filter((e) => e.standing === 'Eligible').length
  const promotedCount = evaluations.filter((e) => e.standing === 'Promoted').length
  const probationCount = evaluations.filter((e) => e.standing === 'Probation').length
  const notEligibleCount = evaluations.filter((e) => e.standing === 'Not Eligible').length

  const pct = (count: number) =>
    totalEvaluated > 0 ? Math.round((count / totalEvaluated) * 100) : 0

  const byClassMap = new Map<
    string,
    {
      total: number
      eligible: number
      promoted: number
      probation: number
      notEligible: number
      scoreSum: number
    }
  >()

  for (const ev of evaluations) {
    const cls = ev.student.classLevel
    const bucket = byClassMap.get(cls) ?? {
      total: 0,
      eligible: 0,
      promoted: 0,
      probation: 0,
      notEligible: 0,
      scoreSum: 0,
    }
    bucket.total++
    bucket.scoreSum += ev.averageScore
    if (ev.standing === 'Eligible') bucket.eligible++
    else if (ev.standing === 'Promoted') bucket.promoted++
    else if (ev.standing === 'Probation') bucket.probation++
    else bucket.notEligible++
    byClassMap.set(cls, bucket)
  }

  const byClass: ClassPromotionBreakdown[] = Array.from(byClassMap.entries()).map(
    ([classLevel, b]) => ({
      classLevel,
      total: b.total,
      eligible: b.eligible,
      promoted: b.promoted,
      probation: b.probation,
      notEligible: b.notEligible,
      averageScore: b.total > 0 ? Math.round(b.scoreSum / b.total) : 0,
    })
  )

  return {
    totalEvaluated,
    eligibleCount,
    promotedCount,
    probationCount,
    notEligibleCount,
    eligibleRate: pct(eligibleCount),
    promotedRate: pct(promotedCount),
    probationRate: pct(probationCount),
    notEligibleRate: pct(notEligibleCount),
    byClass,
  }
}
