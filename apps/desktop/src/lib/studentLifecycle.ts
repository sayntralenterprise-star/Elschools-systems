/**
 * Configurable ERP / Moodle-style Student Lifecycle Engine:
 *   Admission -> Registration (Configurable Student ID Policy) -> Institutional Period Enrollment
 * Pure logic with zero React imports so it can run deterministically in UI and Vitest.
 */

import { getMasterEnrollmentPeriods, type ErpTaxonomyConfig } from '@/lib/erpTaxonomy'

export type IdSequenceReset = 'never' | 'yearly' | 'per_cohort'

export interface StudentIdPolicy {
  pattern: string
  sequencePadding: number
  sequenceStart: number
  resetCycle: IdSequenceReset
  uppercase: boolean
}

export const STUDENT_ID_TOKENS = [
  { token: '{SCHOOL}', label: 'School Code', example: 'LM' },
  { token: '{YYYY}', label: '4-Digit Year', example: '2025' },
  { token: '{YY}', label: '2-Digit Year', example: '25' },
  { token: '{LEVEL}', label: 'Class / Level Code', example: 'G11' },
  { token: '{DEPT}', label: 'Dept / Faculty Code', example: 'SCI' },
  { token: '{GENDER}', label: 'Gender (M/F)', example: 'F' },
  { token: '{PERIOD}', label: 'Active Period Code', example: 'T2' },
  { token: '{SEQ}', label: 'Auto Sequence', example: '0001' },
] as const

export const STUDENT_ID_PRESETS: Array<{ label: string; pattern: string }> = [
  { label: 'School + Year + Class + Seq', pattern: '{SCHOOL}-{YYYY}-{LEVEL}-{SEQ}' },
  { label: 'University / Faculty', pattern: '{YY}/{DEPT}/{SEQ}' },
  { label: 'Compact Institution', pattern: '{SCHOOL}-{YY}-{SEQ}' },
  { label: 'Intake + Gender', pattern: '{SCHOOL}-{YYYY}-{GENDER}-{SEQ}' },
]

export type EnrollmentCadence =
  | 'termly'
  | 'semesterly'
  | 'quarterly'
  | 'annual'
  | 'modular'
  | 'custom'

export type EnrollmentMode = 'manual' | 'auto_on_registration' | 'self_service_approval'
export type FeeClearanceRule = 'none' | 'partial_or_cleared' | 'full_clearance'
export const DEFAULT_ENROLLMENT_STATUSES = [
  'Enrolled',
  'Pending Approval',
  'Deferred',
  'Completed',
  'Withdrawn',
] as const

export type EnrollmentStatus = string

export interface EnrollmentPolicy {
  cadence: EnrollmentCadence
  customPeriods: string[]
  mode: EnrollmentMode
  requireActiveStatus: boolean
  feeClearanceRule: FeeClearanceRule
  maxFeeBalanceAllowed: number
  allowMultipleActivePeriods: boolean
  allowManualOverride: boolean
  autoRolloverOnNewTerm?: boolean
  enrollmentTypes: string[]
}

export interface EnrollmentRecord {
  id: string
  studentId: string
  academicYear?: string
  period: string
  classLevel: string
  stream: string
  department: string
  enrollmentType: string
  enrolledCourses?: string[]
  status: EnrollmentStatus
  enrolledDate: string
  policyCadence: EnrollmentCadence
  overrideUsed?: boolean
  overrideReason?: string
  notes?: string
}

export interface CreateEnrollmentInput {
  studentId: string
  academicYear?: string
  period: string
  classLevel: string
  stream: string
  department: string
  enrollmentType: string
  enrolledCourses?: string[]
  notes?: string
  overrideReason?: string
}

export interface StudentIdContext {
  schoolShortCode: string
  admissionDate?: string
  classLevel?: string
  department?: string
  gender?: 'Male' | 'Female'
  period?: string
}

export interface ExistingStudentSequenceItem {
  studentNumber: string
  admissionDate?: string
  classLevel?: string
}

export interface EligibilityStudentInput {
  id: string
  status: string
  feeBalance: number
}

export interface EnrollmentEligibilityResult {
  eligible: boolean
  blockers: string[]
  warnings: string[]
  canOverride: boolean
}

export function getDefaultPoliciesForInstitution(institutionType: string): {
  studentIdPolicy: StudentIdPolicy
  enrollmentPolicy: EnrollmentPolicy
} {
  const baseId: StudentIdPolicy = {
    pattern: '{SCHOOL}-{YYYY}-{LEVEL}-{SEQ}',
    sequencePadding: 4,
    sequenceStart: 1,
    resetCycle: 'yearly',
    uppercase: true,
  }

  const baseEnrollment: EnrollmentPolicy = {
    cadence: 'termly',
    customPeriods: [],
    mode: 'manual',
    requireActiveStatus: true,
    feeClearanceRule: 'none',
    maxFeeBalanceAllowed: 500,
    allowMultipleActivePeriods: false,
    allowManualOverride: true,
    autoRolloverOnNewTerm: true,
    enrollmentTypes: ['Day', 'Boarding'],
  }

  switch (institutionType) {
    case 'university-college':
      return {
        studentIdPolicy: {
          ...baseId,
          pattern: '{YY}/{DEPT}/{SEQ}',
          sequencePadding: 4,
        },
        enrollmentPolicy: {
          ...baseEnrollment,
          cadence: 'semesterly',
          enrollmentTypes: ['Full-Time', 'Part-Time', 'Evening', 'Online'],
        },
      }

    case 'tvet-vocational':
      return {
        studentIdPolicy: {
          ...baseId,
          pattern: '{SCHOOL}/{YYYY}/{DEPT}/{SEQ}',
        },
        enrollmentPolicy: {
          ...baseEnrollment,
          cadence: 'modular',
          customPeriods: ['2025 - Module 1', '2025 - Module 2', '2025 - Module 3'],
          enrollmentTypes: ['Full-Time', 'Modular', 'Apprenticeship'],
        },
      }

    case 'early-childhood':
      return {
        studentIdPolicy: baseId,
        enrollmentPolicy: {
          ...baseEnrollment,
          cadence: 'termly',
          enrollmentTypes: ['Full Day', 'Half Day'],
        },
      }

    default:
      return {
        studentIdPolicy: baseId,
        enrollmentPolicy: baseEnrollment,
      }
  }
}

export function extractShortCode(
  raw: string | undefined,
  maxLen: number,
  fallback: string
): string {
  const cleaned = (raw ?? '').trim()
  if (!cleaned) return fallback

  const tokens = cleaned
    .split(/[\s\-_/·]+/)
    .map((t) => t.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean)

  if (tokens.length === 0) return fallback

  // Handle "Grade 11" -> "G11", "Senior 1" -> "S1", "Primary 4" -> "P4", "Form 2" -> "F2"
  if (tokens.length >= 2 && /^\d+$/.test(tokens[1]!)) {
    const compact = `${tokens[0]![0] ?? ''}${tokens[1]}`
    return compact.slice(0, maxLen).toUpperCase()
  }

  // Multi-word without pure trailing number -> initials (e.g. "Computer Science" -> "CS", "Baby Class" -> "BC")
  if (tokens.length >= 2) {
    const initials = tokens
      .map((t) => {
        const digits = t.match(/\d+/)?.[0]
        return digits ? `${t[0] ?? ''}${digits}` : t[0] ?? ''
      })
      .join('')
    if (initials.length > 0) {
      return initials.slice(0, maxLen).toUpperCase()
    }
  }

  return tokens[0]!.slice(0, maxLen).toUpperCase() || fallback
}

export function extractPeriodCode(period: string | undefined): string {
  const raw = (period ?? '').trim()
  if (!raw) return 'P1'

  const termMatch = raw.match(/Term\s*(\d+)/i)
  if (termMatch) return `T${termMatch[1]}`

  const semMatch = raw.match(/Semester\s*(\d+)/i)
  if (semMatch) return `S${semMatch[1]}`

  const qtrMatch = raw.match(/Quarter\s*(\d+)/i)
  if (qtrMatch) return `Q${qtrMatch[1]}`

  const modMatch = raw.match(/Module\s*(\d+)/i)
  if (modMatch) return `M${modMatch[1]}`

  if (/Annual|Academic Year/i.test(raw)) return 'AN'

  return extractShortCode(raw, 3, 'P1')
}

function resolveAdmissionYear(admissionDate: string | undefined): string {
  const match = (admissionDate ?? '').match(/\b(20\d{2}|19\d{2})\b/)
  return match ? match[1]! : String(new Date().getFullYear())
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function generateStudentId(
  policy: StudentIdPolicy,
  ctx: StudentIdContext,
  existingStudents: ExistingStudentSequenceItem[]
): string {
  const yyyy = resolveAdmissionYear(ctx.admissionDate)
  const yy = yyyy.slice(-2)
  const schoolCode = extractShortCode(ctx.schoolShortCode, 6, 'SCH')
  const levelCode = extractShortCode(ctx.classLevel, 4, 'GEN')
  const deptCode = extractShortCode(ctx.department, 4, 'GEN')
  const genderCode = ctx.gender === 'Male' ? 'M' : ctx.gender === 'Female' ? 'F' : 'X'
  const periodCode = extractPeriodCode(ctx.period)

  const padding = Math.min(8, Math.max(2, Math.round(policy.sequencePadding || 4)))
  const startNum = Math.max(1, Math.round(policy.sequenceStart || 1))
  const template = (policy.pattern || '{SCHOOL}-{YYYY}-{LEVEL}-{SEQ}').trim() || '{SCHOOL}-{YYYY}-{SEQ}'

  const applyTokens = (seqFormatted: string): string => {
    const replaced = template
      .replace(/\{SCHOOL\}/gi, schoolCode)
      .replace(/\{YYYY\}/gi, yyyy)
      .replace(/\{YY\}/gi, yy)
      .replace(/\{LEVEL\}/gi, levelCode)
      .replace(/\{DEPT\}/gi, deptCode)
      .replace(/\{GENDER\}/gi, genderCode)
      .replace(/\{PERIOD\}/gi, periodCode)
      .replace(/\{SEQ\}/gi, seqFormatted)

    return policy.uppercase ? replaced.toUpperCase() : replaced
  }

  const normalizedExisting = new Set(
    existingStudents.map((s) => s.studentNumber.trim().toUpperCase()).filter(Boolean)
  )

  const hasSeqToken = /\{SEQ\}/i.test(template)
  if (!hasSeqToken) {
    const baseOnly = applyTokens('')
    if (!normalizedExisting.has(baseOnly.toUpperCase())) {
      return baseOnly
    }
    let suffix = startNum
    while (normalizedExisting.has(`${baseOnly}-${suffix}`.toUpperCase())) {
      suffix += 1
    }
    return `${baseOnly}-${suffix}`
  }

  // Scope existing students based on resetCycle
  const matchingScope = existingStudents.filter((s) => {
    if (policy.resetCycle === 'never') return true
    const studentYear =
      resolveAdmissionYear(s.admissionDate) === yyyy ||
      s.studentNumber.includes(yyyy) ||
      s.studentNumber.includes(`/${yy}/`) ||
      s.studentNumber.startsWith(`${yy}/`)
    if (!studentYear) return false
    if (policy.resetCycle === 'yearly') return true
    return (
      extractShortCode(s.classLevel, 4, 'GEN') === levelCode
    )
  })

  // Also detect max existing numeric sequence that shares the same resolved prefix/suffix structure
  const sentinel = '__SEQ_MARKER__'
  const withMarker = applyTokens(sentinel)
  const markerParts = withMarker.split(sentinel)
  const prefix = markerParts[0] ?? ''
  const suffix = markerParts.slice(1).join('')
  const seqRegex = new RegExp(
    `^${escapeRegExp(prefix)}(\\d+)${escapeRegExp(suffix)}$`,
    'i'
  )

  let maxObservedSeq = startNum - 1
  for (const s of matchingScope) {
    const m = s.studentNumber.trim().match(seqRegex)
    if (m && m[1]) {
      const parsed = parseInt(m[1], 10)
      if (!Number.isNaN(parsed) && parsed > maxObservedSeq) {
        maxObservedSeq = parsed
      }
    }
  }

  let candidateSeq = Math.max(startNum, matchingScope.length + startNum, maxObservedSeq + 1)
  let candidate = applyTokens(String(candidateSeq).padStart(padding, '0'))
  while (normalizedExisting.has(candidate.toUpperCase())) {
    candidateSeq += 1
    candidate = applyTokens(String(candidateSeq).padStart(padding, '0'))
  }

  return candidate
}

export function previewStudentId(
  policy: StudentIdPolicy,
  schoolShortCode: string,
  sample?: Partial<StudentIdContext>
): string {
  return generateStudentId(
    policy,
    {
      schoolShortCode,
      admissionDate: sample?.admissionDate ?? `${new Date().getFullYear()}-02-10`,
      classLevel: sample?.classLevel ?? 'Grade 11',
      department: sample?.department ?? 'Science',
      gender: sample?.gender ?? 'Female',
      period: sample?.period ?? '2025 - Term 2',
    },
    []
  )
}

function isPeriodCompatibleWithCadence(period: string, cadence: EnrollmentCadence): boolean {
  if (cadence === 'termly') return /term/i.test(period)
  if (cadence === 'semesterly') return /semester/i.test(period)
  if (cadence === 'quarterly') return /quarter/i.test(period)
  if (cadence === 'annual') return /annual|academic year/i.test(period)
  if (cadence === 'modular') return /module/i.test(period)
  return true
}

export function getEnrollmentPeriods(
  policy: EnrollmentPolicy,
  sessionType?: string,
  currentSession?: string,
  taxonomy?: ErpTaxonomyConfig
): string[] {
  let base: string[]
  switch (policy.cadence) {
    case 'semesterly':
      base = ['2025 - Semester 1', '2025 - Semester 2']
      break
    case 'quarterly':
      base = ['2025 - Quarter 1', '2025 - Quarter 2', '2025 - Quarter 3', '2025 - Quarter 4']
      break
    case 'annual':
      base = ['2025 Academic Year', '2026 Academic Year']
      break
    case 'modular':
      base =
        policy.customPeriods.length > 0
          ? [...policy.customPeriods]
          : ['2025 - Module 1', '2025 - Module 2', '2025 - Module 3']
      break
    case 'custom':
      base =
        policy.customPeriods.length > 0
          ? [...policy.customPeriods]
          : [
              currentSession && currentSession.trim()
                ? currentSession.trim()
                : sessionType === '2 Semesters'
                  ? '2025 - Semester 1'
                  : '2025 - Custom Period 1',
            ]
      break
    case 'termly':
    default:
      base = ['2025 - Term 1', '2025 - Term 2', '2025 - Term 3']
      break
  }

  const seen = new Set<string>()
  const merged: string[] = []
  const pushUnique = (val: string) => {
    const clean = val.trim()
    if (!clean || seen.has(clean)) return
    seen.add(clean)
    merged.push(clean)
  }

  if (taxonomy && taxonomy.academicPeriods.length > 0 && policy.cadence !== 'custom') {
    const masterPeriods = getMasterEnrollmentPeriods(taxonomy)
    const compatibleMaster = masterPeriods.filter((p) =>
      isPeriodCompatibleWithCadence(p, policy.cadence)
    )
    for (const p of compatibleMaster.length > 0 ? compatibleMaster : masterPeriods) {
      pushUnique(p)
    }
  }

  if (merged.length === 0 || !taxonomy) {
    for (const item of base) pushUnique(item)
  } else if (!merged.some((p) => isPeriodCompatibleWithCadence(p, policy.cadence))) {
    for (const item of base) pushUnique(item)
  }

  for (const extra of policy.customPeriods) pushUnique(extra)
  if (currentSession && isPeriodCompatibleWithCadence(currentSession, policy.cadence)) {
    pushUnique(currentSession)
  }

  return merged
}

export function evaluateEnrollmentEligibility(
  student: EligibilityStudentInput,
  targetPeriod: string,
  existingEnrollments: EnrollmentRecord[],
  policy: EnrollmentPolicy
): EnrollmentEligibilityResult {
  const blockers: string[] = []
  const warnings: string[] = []

  const studentRecords = existingEnrollments.filter((e) => e.studentId === student.id)
  const samePeriodActive = studentRecords.find(
    (e) =>
      e.period === targetPeriod &&
      (e.status === 'Enrolled' || e.status === 'Pending Approval')
  )

  const alreadyInTarget = Boolean(samePeriodActive)
  if (samePeriodActive) {
    blockers.push(
      `Student is already ${samePeriodActive.status.toLowerCase()} in ${targetPeriod}.`
    )
  }

  if (!policy.allowMultipleActivePeriods) {
    const otherActive = studentRecords.find(
      (e) => e.period !== targetPeriod && e.status === 'Enrolled'
    )
    if (otherActive) {
      blockers.push(
        `Already actively enrolled in ${otherActive.period}. Complete/withdraw prior enrollment or allow multi-period enrollment in policy.`
      )
    }
  }

  if (policy.requireActiveStatus && student.status !== 'Active') {
    blockers.push(
      `Registration status is "${student.status}" — policy requires Active registration status.`
    )
  }

  if (policy.feeClearanceRule === 'full_clearance' && student.feeBalance > 0) {
    blockers.push(
      `Full fee clearance required before enrolling (outstanding balance: ${student.feeBalance}).`
    )
  } else if (
    policy.feeClearanceRule === 'partial_or_cleared' &&
    student.feeBalance > policy.maxFeeBalanceAllowed
  ) {
    blockers.push(
      `Outstanding fee balance (${student.feeBalance}) exceeds allowed threshold (${policy.maxFeeBalanceAllowed}).`
    )
  } else if (policy.feeClearanceRule === 'none' && student.feeBalance > 0) {
    warnings.push(
      `Carries unpaid balance of ${student.feeBalance} (permitted under current enrollment policy).`
    )
  }

  if (policy.mode === 'self_service_approval') {
    warnings.push('Enrollment requests enter Pending Approval status until confirmed by Registrar.')
  }

  const eligible = blockers.length === 0
  return {
    eligible,
    blockers,
    warnings,
    canOverride: !eligible && policy.allowManualOverride && !alreadyInTarget,
  }
}

export interface RolloverStudentInput {
  id: string
  status: string
  classLevel: string
  stream: string
  department: string
  feeBalance: number
}

export interface RolloverCourseInput {
  code: string
  department: string
  classes: string[]
  requirement?: 'Core' | 'Elective'
}

export interface TermRolloverResult {
  updatedEnrollments: EnrollmentRecord[]
  enrolledCount: number
  skippedUnavailable: number
  alreadyEnrolledCount: number
}

/**
 * Automatically rolls active/available learners forward into a target term/period,
 * carrying forward consistent Core subjects (Primary/EC) or Core + prior Electives (Secondary/HE).
 */
export function rolloverEnrollmentsToPeriod(params: {
  students: RolloverStudentInput[]
  courses: RolloverCourseInput[]
  existingEnrollments: EnrollmentRecord[]
  targetPeriod: string
  policy: EnrollmentPolicy
  consistentSubjects: boolean
  enrolledDate?: string
}): TermRolloverResult {
  const {
    students,
    courses,
    existingEnrollments,
    targetPeriod,
    policy,
    consistentSubjects,
    enrolledDate = new Date().toISOString().slice(0, 10),
  } = params

  let nextEnrollments = [...existingEnrollments]
  let enrolledCount = 0
  let skippedUnavailable = 0
  let alreadyEnrolledCount = 0

  for (const student of students) {
    if (student.status !== 'Active') {
      skippedUnavailable += 1
      continue
    }

    const studentRecords = nextEnrollments.filter((e) => e.studentId === student.id)
    const alreadyInTarget = studentRecords.some(
      (e) =>
        e.period === targetPeriod &&
        (e.status === 'Enrolled' || e.status === 'Pending Approval')
    )
    if (alreadyInTarget) {
      alreadyEnrolledCount += 1
      continue
    }

    const latestPrior = studentRecords.find((e) => e.status === 'Enrolled') ?? studentRecords[0]
    const priorCourses = latestPrior?.enrolledCourses ?? []

    const classCoreCodes = courses
      .filter(
        (c) =>
          (c.requirement ?? 'Core') === 'Core' &&
          (c.classes.length === 0 ||
            c.classes.includes(student.classLevel) ||
            c.department.toLowerCase() === student.department.toLowerCase())
      )
      .map((c) => c.code)

    const resolvedCourses = consistentSubjects
      ? Array.from(new Set([...classCoreCodes, ...priorCourses]))
      : Array.from(
          new Set([
            ...classCoreCodes,
            ...priorCourses.filter((code) => {
              const found = courses.find((c) => c.code === code)
              return !found || found.requirement === 'Elective' || classCoreCodes.includes(code)
            }),
          ])
        )

    if (!policy.allowMultipleActivePeriods) {
      nextEnrollments = nextEnrollments.map((e) =>
        e.studentId === student.id && e.status === 'Enrolled'
          ? { ...e, status: 'Completed' }
          : e
      )
    }

    const newRecord: EnrollmentRecord = {
      id: `ENR-${Date.now().toString().slice(-4)}-${student.id}-${enrolledCount + 1}`,
      studentId: student.id,
      period: targetPeriod,
      classLevel: student.classLevel,
      stream: student.stream,
      department: student.department,
      enrollmentType:
        latestPrior?.enrollmentType || policy.enrollmentTypes[0] || 'Day',
      enrolledCourses: resolvedCourses,
      status:
        policy.mode === 'self_service_approval' ? 'Pending Approval' : 'Enrolled',
      enrolledDate,
      policyCadence: policy.cadence,
      notes: 'Auto-enrolled on term rollover',
    }

    nextEnrollments = [newRecord, ...nextEnrollments]
    enrolledCount += 1
  }

  return {
    updatedEnrollments: nextEnrollments,
    enrolledCount,
    skippedUnavailable,
    alreadyEnrolledCount,
  }
}

export type StaffIdCategory = 'teaching' | 'non_teaching'

export function generateStaffId(
  category: StaffIdCategory,
  schoolShortCode: string,
  existingEmployeeNos: string[],
  year = new Date().getFullYear()
): string {
  const short = (schoolShortCode || 'EMP').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'EMP'
  const prefix = category === 'teaching' ? 'TCH' : 'NTS'
  const existingSet = new Set(existingEmployeeNos.map((n) => n.trim().toUpperCase()))

  let seq = 1
  while (true) {
    const candidate = `${short}-${prefix}-${year}-${String(seq).padStart(3, '0')}`
    if (!existingSet.has(candidate)) {
      return candidate
    }
    seq += 1
  }
}

export function generateNextApplicantId(
  existingIds: string[],
  year = new Date().getFullYear()
): string {
  const prefix = `APP-${year}-`
  let maxSeq = 0
  for (const raw of existingIds) {
    const id = raw.trim().toUpperCase()
    if (id.startsWith(prefix)) {
      const n = Number(id.slice(prefix.length))
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n
    } else {
      const m = /^APP-(\d+)$/.exec(id)
      if (m) {
        const n = Number(m[1])
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`
}
