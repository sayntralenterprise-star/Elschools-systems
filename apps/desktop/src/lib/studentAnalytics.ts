import type { GradingPlugin } from '@/lib/gradingEngine'
import type { EnrollmentRecord } from '@/lib/studentLifecycle'

export type AcademicStanding =
  | 'Honors / Distinction'
  | 'Good Standing'
  | 'Satisfactory'
  | 'Academic Watch'
  | 'Probation'
  | 'Graduated'

export type PromotionOutcome = string

export interface SubjectScoreEntry {
  code: string
  subject: string
  teacher: string
  score: number
  grade: string
  classAverage: number
}

export interface AcademicTermRecord {
  id: string
  studentId: string
  academicYear: number
  period: string
  classLevel: string
  stream: string
  department: string
  averageScore: number
  gpa: number
  classRank: number
  classSize: number
  attendanceRate: number
  homeworkCompletionRate: number
  conductPoints: number
  promotionDecision?: PromotionOutcome
  teacherRemark?: string
  subjects: SubjectScoreEntry[]
}

export interface YearlyProgressionSummary {
  academicYear: number
  classLevel: string
  stream: string
  department: string
  periodsCount: number
  averageScore: number
  gpa: number
  attendanceRate: number
  homeworkCompletionRate: number
  bestRank: number | null
  classSize: number | null
  promotionDecision: string
  scoreDeltaFromPrevYear: number | null
}

export interface StudentInsight {
  type: 'strength' | 'trend' | 'risk' | 'info'
  title: string
  detail: string
}

export interface SubjectBenchmark {
  subject: string
  code: string
  teacher: string
  latestScore: number
  previousScore: number | null
  classAverage: number
  deltaFromPrev: number | null
  diffFromClass: number
  grade: string
}

export interface AnalyticsStudentInput {
  id: string
  name: string
  studentNumber: string
  gender: 'Male' | 'Female'
  status: string
  classLevel: string
  stream: string
  department: string
  admissionDate: string
  gpa: string
  feeBalance: number
  guardianName: string
  guardianPhone: string
  email: string
}

export interface StudentDossierAnalytics {
  currentAcademicYear: number
  currentClassLevel: string
  currentStream: string
  currentPeriod: string
  enrollmentState: string
  isEnrolledInActivePeriod: boolean
  academicStanding: AcademicStanding
  yearsAtInstitution: number
  cumulativeAverage: number | null
  latestAverage: number | null
  latestGrade: string
  latestGpa: number | null
  pointsLabel: string
  scoreTrendDelta: number | null
  trendDirection: 'improving' | 'declining' | 'stable' | 'insufficient'
  averageAttendanceRate: number | null
  averageHomeworkRate: number | null
  latestRankLabel: string
  riskLevel: 'Low' | 'Moderate' | 'High'
  strongestSubject: SubjectBenchmark | null
  weakestSubject: SubjectBenchmark | null
  yearlySummaries: YearlyProgressionSummary[]
  chronologicalTerms: AcademicTermRecord[]
  subjectBenchmarks: SubjectBenchmark[]
  insights: StudentInsight[]
}

export function scoreToLetterGrade(score: number): string {
  if (score >= 90) return 'A'
  if (score >= 85) return 'A-'
  if (score >= 80) return 'B+'
  if (score >= 75) return 'B'
  if (score >= 70) return 'B-'
  if (score >= 65) return 'C+'
  if (score >= 60) return 'C'
  if (score >= 50) return 'D'
  return 'F'
}

export function scoreToGpa(score: number): number {
  if (score >= 90) return 4.0
  if (score >= 85) return 3.7
  if (score >= 80) return 3.3
  if (score >= 75) return 3.0
  if (score >= 70) return 2.7
  if (score >= 65) return 2.3
  if (score >= 60) return 2.0
  if (score >= 50) return 1.5
  return 0.0
}

export function classifyAcademicStanding(
  studentStatus: string,
  avgScore: number | null,
  passMark: number,
  gradingPlugin?: GradingPlugin
): AcademicStanding {
  if (studentStatus === 'Graduated') return 'Graduated'
  if (avgScore === null) return 'Satisfactory'
  if (gradingPlugin) {
    const evalRes = gradingPlugin.evaluate(avgScore, false, passMark)
    const topBand = gradingPlugin.bands[0]
    if (!evalRes.passed) {
      return avgScore >= Math.max(0, passMark - 10) ? 'Academic Watch' : 'Probation'
    }
    if (topBand && Math.round(avgScore) >= topBand.min) {
      return 'Honors / Distinction'
    }
    if (avgScore >= 75) return 'Good Standing'
    return 'Satisfactory'
  }
  if (avgScore >= 85) return 'Honors / Distinction'
  if (avgScore >= 75) return 'Good Standing'
  if (avgScore >= passMark) return 'Satisfactory'
  if (avgScore >= Math.max(0, passMark - 10)) return 'Academic Watch'
  return 'Probation'
}

function round1(val: number): number {
  return Math.round(val * 10) / 10
}

function round2(val: number): number {
  return Math.round(val * 100) / 100
}

function extractPeriodOrder(period: string): number {
  const num = period.match(/(?:Term|Semester|Quarter|Module)\s*(\d+)/i)?.[1]
  return num ? parseInt(num, 10) : 99
}

function extractYearFromString(text: string | undefined): number | null {
  const m = (text ?? '').match(/\b(20\d{2}|19\d{2})\b/)
  return m ? parseInt(m[1]!, 10) : null
}

export function computeStudentDossierAnalytics(
  student: AnalyticsStudentInput,
  allRecords: AcademicTermRecord[],
  enrollments: EnrollmentRecord[],
  passMark: number,
  activePeriod: string,
  gradingPlugin?: GradingPlugin
): StudentDossierAnalytics {
  const chronologicalTerms = allRecords
    .filter((r) => r.studentId === student.id)
    .slice()
    .sort((a, b) => {
      if (a.academicYear !== b.academicYear) return a.academicYear - b.academicYear
      const ordA = extractPeriodOrder(a.period)
      const ordB = extractPeriodOrder(b.period)
      if (ordA !== ordB) return ordA - ordB
      return a.period.localeCompare(b.period)
    })

  // Group by academic year
  const byYear = new Map<number, AcademicTermRecord[]>()
  for (const rec of chronologicalTerms) {
    const list = byYear.get(rec.academicYear) ?? []
    list.push(rec)
    byYear.set(rec.academicYear, list)
  }

  const sortedYears = Array.from(byYear.keys()).sort((a, b) => a - b)
  const yearlySummaries: YearlyProgressionSummary[] = []
  for (let i = 0; i < sortedYears.length; i += 1) {
    const yr = sortedYears[i]!
    const rows = byYear.get(yr)!
    const latestInYear = rows[rows.length - 1]!
    const avgScore = round1(rows.reduce((s, r) => s + r.averageScore, 0) / rows.length)
    const avgGpa = round2(rows.reduce((s, r) => s + r.gpa, 0) / rows.length)
    const avgAtt = round1(rows.reduce((s, r) => s + r.attendanceRate, 0) / rows.length)
    const avgHw = round1(rows.reduce((s, r) => s + r.homeworkCompletionRate, 0) / rows.length)
    const rankedRows = rows.filter((r) => r.classRank > 0)
    const bestRow =
      rankedRows.length > 0
        ? rankedRows.reduce((best, cur) => (cur.classRank < best.classRank ? cur : best))
        : null
    const prevYearAvg = i > 0 ? yearlySummaries[i - 1]!.averageScore : null

    yearlySummaries.push({
      academicYear: yr,
      classLevel: latestInYear.classLevel,
      stream: latestInYear.stream,
      department: latestInYear.department,
      periodsCount: rows.length,
      averageScore: avgScore,
      gpa: avgGpa,
      attendanceRate: avgAtt,
      homeworkCompletionRate: avgHw,
      bestRank: bestRow ? bestRow.classRank : null,
      classSize: bestRow ? bestRow.classSize : null,
      promotionDecision:
        latestInYear.promotionDecision ?? (i === sortedYears.length - 1 ? 'Continuing' : 'Promoted'),
      scoreDeltaFromPrevYear: prevYearAvg !== null ? round1(avgScore - prevYearAvg) : null,
    })
  }

  const latestTerm =
    chronologicalTerms.length > 0 ? chronologicalTerms[chronologicalTerms.length - 1]! : null
  const firstTerm = chronologicalTerms.length > 0 ? chronologicalTerms[0]! : null
  const prevTerm =
    chronologicalTerms.length >= 2 ? chronologicalTerms[chronologicalTerms.length - 2]! : null

  const studentEnrollments = enrollments.filter((e) => e.studentId === student.id)
  const activePeriodRecord = studentEnrollments.find(
    (e) =>
      e.period === activePeriod &&
      (e.status === 'Enrolled' || e.status === 'Pending Approval')
  )
  const anyActiveEnrollment = studentEnrollments.find(
    (e) => e.status === 'Enrolled' || e.status === 'Pending Approval'
  )

  const isEnrolledInActivePeriod = Boolean(activePeriodRecord)
  const enrollmentState = activePeriodRecord
    ? `${activePeriodRecord.status} (${activePeriod})`
    : anyActiveEnrollment
      ? `${anyActiveEnrollment.status} (${anyActiveEnrollment.period})`
      : student.status === 'Active'
        ? `Not Enrolled (${activePeriod})`
        : student.status

  const parsedAdmissionYear = extractYearFromString(student.admissionDate)
  const activeYear = extractYearFromString(activePeriod) ?? new Date().getFullYear()
  const currentAcademicYear = latestTerm?.academicYear ?? activeYear

  const yearsAtInstitution =
    sortedYears.length > 0
      ? sortedYears.length
      : parsedAdmissionYear
        ? Math.max(1, currentAcademicYear - parsedAdmissionYear + 1)
        : 1

  const cumulativeAverage =
    chronologicalTerms.length > 0
      ? round1(
          chronologicalTerms.reduce((s, r) => s + r.averageScore, 0) /
            chronologicalTerms.length
        )
      : null
  const latestAverage = latestTerm ? round1(latestTerm.averageScore) : null
  const parsedFallbackGpa = parseFloat(student.gpa)
  const latestGpa = latestTerm
    ? round2(latestTerm.gpa)
    : Number.isFinite(parsedFallbackGpa)
      ? parsedFallbackGpa
      : null

  const scoreTrendDelta =
    chronologicalTerms.length >= 2 && latestTerm && firstTerm
      ? round1(latestTerm.averageScore - firstTerm.averageScore)
      : null

  const trendDirection: StudentDossierAnalytics['trendDirection'] =
    scoreTrendDelta === null
      ? 'insufficient'
      : scoreTrendDelta >= 2
        ? 'improving'
        : scoreTrendDelta <= -2
          ? 'declining'
          : 'stable'

  const averageAttendanceRate =
    chronologicalTerms.length > 0
      ? round1(
          chronologicalTerms.reduce((s, r) => s + r.attendanceRate, 0) /
            chronologicalTerms.length
        )
      : null
  const averageHomeworkRate =
    chronologicalTerms.length > 0
      ? round1(
          chronologicalTerms.reduce((s, r) => s + r.homeworkCompletionRate, 0) /
            chronologicalTerms.length
        )
      : null

  const latestRankLabel =
    latestTerm && latestTerm.classRank > 0 && latestTerm.classSize > 0
      ? `#${latestTerm.classRank} of ${latestTerm.classSize}`
      : 'Unranked'

  const academicStanding = classifyAcademicStanding(
    student.status,
    latestAverage ?? cumulativeAverage,
    passMark,
    gradingPlugin
  )

  const pointsLabel = gradingPlugin?.pointsLabel ?? 'GPA'
  const effectiveAvg = latestAverage ?? cumulativeAverage
  const latestGrade =
    effectiveAvg !== null
      ? gradingPlugin
        ? gradingPlugin.evaluate(effectiveAvg, false, passMark).grade
        : scoreToLetterGrade(effectiveAvg)
      : '—'

  const subjectBenchmarks: SubjectBenchmark[] = latestTerm
    ? latestTerm.subjects
        .map((sub) => {
          const prevMatch = prevTerm?.subjects.find(
            (p) =>
              p.code === sub.code ||
              p.subject.toLowerCase() === sub.subject.toLowerCase()
          )
          const evaluatedGrade = gradingPlugin
            ? gradingPlugin.evaluate(sub.score, false, passMark).grade
            : sub.grade || scoreToLetterGrade(sub.score)
          return {
            subject: sub.subject,
            code: sub.code,
            teacher: sub.teacher,
            latestScore: round1(sub.score),
            previousScore: prevMatch ? round1(prevMatch.score) : null,
            classAverage: round1(sub.classAverage),
            deltaFromPrev: prevMatch ? round1(sub.score - prevMatch.score) : null,
            diffFromClass: round1(sub.score - sub.classAverage),
            grade: evaluatedGrade,
          }
        })
        .sort((a, b) => b.latestScore - a.latestScore)
    : []

  const strongestSubject = subjectBenchmarks[0] ?? null
  const weakestSubject =
    subjectBenchmarks.length > 0
      ? subjectBenchmarks[subjectBenchmarks.length - 1]!
      : null

  let riskLevel: StudentDossierAnalytics['riskLevel'] = 'Low'
  if (
    student.status === 'Suspended' ||
    (latestAverage !== null && latestAverage < passMark) ||
    (averageAttendanceRate !== null && averageAttendanceRate < 75)
  ) {
    riskLevel = 'High'
  } else if (
    (scoreTrendDelta !== null && scoreTrendDelta <= -4) ||
    (averageAttendanceRate !== null && averageAttendanceRate < 85) ||
    student.feeBalance > 500 ||
    (!isEnrolledInActivePeriod && student.status === 'Active')
  ) {
    riskLevel = 'Moderate'
  }

  const insights: StudentInsight[] = []
  if (chronologicalTerms.length === 0) {
    insights.push({
      type: 'info',
      title: 'Awaiting First Academic Result',
      detail: `${student.name} has no logged term or yearly exam records yet. Record results to unlock longitudinal performance trends.`,
    })
  } else {
    if (strongestSubject) {
      insights.push({
        type: 'strength',
        title: `Top Subject: ${strongestSubject.subject} (${strongestSubject.latestScore}%)`,
        detail: `${strongestSubject.diffFromClass >= 0 ? `+${strongestSubject.diffFromClass}% above` : `${strongestSubject.diffFromClass}% vs`} class average (${strongestSubject.classAverage}%).`,
      })
    }
    if (trendDirection === 'improving' && scoreTrendDelta !== null) {
      insights.push({
        type: 'trend',
        title: `Upward Trajectory (+${scoreTrendDelta}% over ${chronologicalTerms.length} periods)`,
        detail: `Average rose from ${firstTerm!.averageScore}% (${firstTerm!.academicYear}) to ${latestTerm!.averageScore}% (${latestTerm!.academicYear}).`,
      })
    } else if (trendDirection === 'declining' && scoreTrendDelta !== null) {
      insights.push({
        type: 'risk',
        title: `Downward Performance Shift (${scoreTrendDelta}%)`,
        detail: `Average dropped from ${firstTerm!.averageScore}% (${firstTerm!.academicYear}) to ${latestTerm!.averageScore}% (${latestTerm!.academicYear})${weakestSubject ? ` — focus intervention on ${weakestSubject.subject} (${weakestSubject.latestScore}%)` : ''}.`,
      })
    } else if (trendDirection === 'stable') {
      insights.push({
        type: 'info',
        title: 'Consistent Multi-Period Performance',
        detail: `Holding steady around ${cumulativeAverage}% cumulative average across ${yearsAtInstitution} academic year(s).`,
      })
    }
  }

  if (averageAttendanceRate !== null && averageAttendanceRate < 85) {
    insights.push({
      type: 'risk',
      title: `Attendance Watch (${averageAttendanceRate}%)`,
      detail: 'Average attendance is below the 85% institutional benchmark — schedule guardian check-in.',
    })
  }
  if (!isEnrolledInActivePeriod && student.status === 'Active') {
    insights.push({
      type: 'risk',
      title: `Not Enrolled for ${activePeriod}`,
      detail: 'Student holds Active registration status but has not been enrolled into the current period.',
    })
  }
  if (student.feeBalance > 500) {
    insights.push({
      type: 'info',
      title: 'Outstanding Fee Balance',
      detail: `Carries a fee balance that may trigger enrollment clearance rules depending on institutional policy.`,
    })
  }

  return {
    currentAcademicYear,
    currentClassLevel: student.classLevel,
    currentStream: student.stream,
    currentPeriod: latestTerm?.period ?? activePeriod,
    enrollmentState,
    isEnrolledInActivePeriod,
    academicStanding,
    yearsAtInstitution,
    cumulativeAverage,
    latestAverage,
    latestGrade,
    latestGpa,
    pointsLabel,
    scoreTrendDelta,
    trendDirection,
    averageAttendanceRate,
    averageHomeworkRate,
    latestRankLabel,
    riskLevel,
    strongestSubject,
    weakestSubject,
    yearlySummaries,
    chronologicalTerms,
    subjectBenchmarks,
    insights,
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function buildStudentDossierReportHtml(
  student: AnalyticsStudentInput,
  analytics: StudentDossierAnalytics,
  enrollments: EnrollmentRecord[],
  schoolName: string,
  schoolMotto: string
): string {
  const yearRowsHtml =
    analytics.yearlySummaries.length > 0
      ? analytics.yearlySummaries
          .map(
            (y) => `<tr>
              <td>${y.academicYear}</td>
              <td>${escapeHtml(y.classLevel)} · ${escapeHtml(y.stream)}</td>
              <td>${escapeHtml(y.department)}</td>
              <td>${y.averageScore}%</td>
              <td>${y.gpa.toFixed(2)}</td>
              <td>${y.attendanceRate}%</td>
              <td>${y.bestRank !== null && y.classSize ? `#${y.bestRank}/${y.classSize}` : '—'}</td>
              <td>${escapeHtml(y.promotionDecision)}</td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="8">No historical yearly records recorded yet.</td></tr>'

  const subjectRowsHtml =
    analytics.subjectBenchmarks.length > 0
      ? analytics.subjectBenchmarks
          .map(
            (s) => `<tr>
              <td>${escapeHtml(s.code)}</td>
              <td>${escapeHtml(s.subject)}</td>
              <td>${escapeHtml(s.teacher)}</td>
              <td>${s.latestScore}% (${escapeHtml(s.grade)})</td>
              <td>${s.classAverage}%</td>
              <td>${s.diffFromClass >= 0 ? `+${s.diffFromClass}%` : `${s.diffFromClass}%`}</td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="6">No subject assessments recorded yet.</td></tr>'

  const studentEnrollments = enrollments.filter((e) => e.studentId === student.id)
  const enrollmentRowsHtml =
    studentEnrollments.length > 0
      ? studentEnrollments
          .map(
            (e) => `<tr>
              <td>${escapeHtml(e.period)}</td>
              <td>${escapeHtml(e.classLevel)} · ${escapeHtml(e.stream)}</td>
              <td>${escapeHtml(e.enrollmentType)}</td>
              <td>${escapeHtml(e.status)}</td>
              <td>${escapeHtml(e.enrolledDate)}</td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="5">No period enrollment records.</td></tr>'

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Student 360 Dossier - ${escapeHtml(student.name)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #1f2937; margin: 36px; line-height: 1.45; }
    .header { border-bottom: 2px solid #4c4ae6; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; }
    h1 { font-size: 20px; margin: 0; color: #111827; }
    h2 { font-size: 14px; margin: 20px 0 8px; color: #4c4ae6; text-transform: uppercase; letter-spacing: 0.04em; }
    .muted { color: #6b7280; font-size: 12px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 12px; background: #f9fafb; }
    .card-label { font-size: 11px; color: #6b7280; }
    .card-val { font-size: 16px; font-weight: bold; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 14px; }
    th, td { border: 1px solid #e5e7eb; padding: 7px 9px; text-align: left; }
    th { background: #f3f4f6; font-weight: 600; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${escapeHtml(schoolName)} — Student 360° Academic Dossier</h1>
      <div class="muted">${escapeHtml(schoolMotto)}</div>
    </div>
    <div style="text-align:right; font-size:12px;">
      <strong>${escapeHtml(student.name)}</strong><br/>
      ID: ${escapeHtml(student.studentNumber)}<br/>
      Status: ${escapeHtml(student.status)}
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div class="card-label">Current Class &amp; Year</div>
      <div class="card-val">${escapeHtml(analytics.currentClassLevel)} (${analytics.currentAcademicYear})</div>
    </div>
    <div class="card">
      <div class="card-label">Academic Standing</div>
      <div class="card-val">${escapeHtml(analytics.academicStanding)}</div>
    </div>
    <div class="card">
      <div class="card-label">Cumulative / Latest Avg</div>
      <div class="card-val">${analytics.cumulativeAverage !== null ? `${analytics.cumulativeAverage}%` : '—'} / ${analytics.latestAverage !== null ? `${analytics.latestAverage}%` : '—'}</div>
    </div>
    <div class="card">
      <div class="card-label">Risk &amp; Attendance</div>
      <div class="card-val">${escapeHtml(analytics.riskLevel)} · ${analytics.averageAttendanceRate !== null ? `${analytics.averageAttendanceRate}%` : '—'}</div>
    </div>
  </div>

  <h2>Yearly Class &amp; Performance Progression</h2>
  <table>
    <thead>
      <tr><th>Year</th><th>Class &amp; Stream</th><th>Department</th><th>Avg Score</th><th>GPA</th><th>Attendance</th><th>Best Rank</th><th>Outcome</th></tr>
    </thead>
    <tbody>${yearRowsHtml}</tbody>
  </table>

  <h2>Latest Subject Benchmarks (${escapeHtml(analytics.currentPeriod)})</h2>
  <table>
    <thead>
      <tr><th>Code</th><th>Subject</th><th>Instructor</th><th>Score (Grade)</th><th>Class Avg</th><th>Diff</th></tr>
    </thead>
    <tbody>${subjectRowsHtml}</tbody>
  </table>

  <h2>Period Enrollment History</h2>
  <table>
    <thead>
      <tr><th>Period</th><th>Class</th><th>Mode</th><th>Status</th><th>Date</th></tr>
    </thead>
    <tbody>${enrollmentRowsHtml}</tbody>
  </table>
</body>
</html>`
}

export function printDossierHtml(html: string): void {
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument ?? iframe.contentWindow?.document
  if (!doc) {
    document.body.removeChild(iframe)
    return
  }
  doc.open()
  doc.write(html)
  doc.close()

  iframe.onload = () => {
    iframe.contentWindow?.focus()
    iframe.contentWindow?.print()
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe)
    }, 1000)
  }
}

export function downloadDossierHtml(html: string, filename: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
