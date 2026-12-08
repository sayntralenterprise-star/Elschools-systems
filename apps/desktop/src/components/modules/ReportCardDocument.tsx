import { SchoolBrandMark, StudentAvatar } from '@/components/Avatars'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type {
  ManagedStudent,
  StudentMarkRow,
  SubjectCourse,
} from '@/data/mockSchoolCore'
import { computeRowTotal, resolveComponentScore } from '@/lib/gradingEngine'
import type { PromotionStanding } from '@/lib/promotionEngine'
import type { EnrollmentRecord } from '@/lib/studentLifecycle'
import { cn } from '@/lib/utils'

export interface ReportSubjectLine {
  code: string
  subjectName: string
  teacher: string
  isEnrolled: boolean
  markRow?: StudentMarkRow
}

export function resolveLearnerReportLines(
  learnerId: string,
  marks: StudentMarkRow[],
  courses: SubjectCourse[],
  enrollments: EnrollmentRecord[],
  currentSession: string
): {
  activeEnrollment: EnrollmentRecord | undefined
  lines: ReportSubjectLine[]
} {
  const studentEnrollments = enrollments.filter((e) => e.studentId === learnerId)
  const activeEnrollment =
    studentEnrollments.find(
      (e) => e.period === currentSession && (e.status === 'Enrolled' || e.status === 'Pending Approval')
    ) ??
    studentEnrollments.find((e) => e.status === 'Enrolled') ??
    studentEnrollments[0]

  const learnerMarks = marks.filter((m) => m.studentId === learnerId)
  const usedMarkSubjects = new Set<string>()
  const lines: ReportSubjectLine[] = []

  const enrolledCodes = activeEnrollment?.enrolledCourses ?? []
  for (const code of enrolledCodes) {
    const course = courses.find((c) => c.code.toLowerCase() === code.toLowerCase())
    const matchMark = learnerMarks.find(
      (m) =>
        m.subject.toLowerCase() === (course?.name ?? '').toLowerCase() ||
        m.subject.toLowerCase() === code.toLowerCase()
    )
    if (matchMark) {
      usedMarkSubjects.add(matchMark.subject.toLowerCase())
    }
    lines.push({
      code: course?.code ?? code,
      subjectName: course?.name ?? matchMark?.subject ?? code,
      teacher: course?.assignedTeacher ?? 'Assigned Teacher',
      isEnrolled: true,
      markRow: matchMark,
    })
  }

  for (const row of learnerMarks) {
    if (usedMarkSubjects.has(row.subject.toLowerCase())) continue
    const course = courses.find((c) => c.name.toLowerCase() === row.subject.toLowerCase())
    lines.push({
      code: course?.code ?? 'UNIT',
      subjectName: row.subject,
      teacher: course?.assignedTeacher ?? 'Assigned Teacher',
      isEnrolled: false,
      markRow: row,
    })
  }

  return { activeEnrollment, lines }
}

export type ReportCardTemplate = 'classic' | 'modern' | 'crest'

export function computeVerificationHash(seed: string): string {
  let h1 = 0x811c9dc5
  for (let i = 0; i < seed.length; i += 1) {
    h1 ^= seed.charCodeAt(i)
    h1 = Math.imul(h1, 0x01000193)
  }
  return (h1 >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(0, 7)
}

export function VerificationQrSvg({ value, size = 64 }: { value: string; size?: number }) {
  const grid = 21
  let seed = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    seed ^= value.charCodeAt(i)
    seed = Math.imul(seed, 16777619)
  }
  const isFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= grid - 7) || (r >= grid - 7 && c < 7)

  const cells: Array<{ r: number; c: number }> = []
  for (let r = 0; r < grid; r += 1) {
    for (let c = 0; c < grid; c += 1) {
      if (isFinder(r, c)) {
        const lr = r >= grid - 7 ? r - (grid - 7) : r
        const lc = c >= grid - 7 ? c - (grid - 7) : c
        const on =
          lr === 0 ||
          lr === 6 ||
          lc === 0 ||
          lc === 6 ||
          (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4)
        if (on) cells.push({ r, c })
      } else {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        if (((seed >>> 16) & 1) === 1) cells.push({ r, c })
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${grid} ${grid}`}
      role="img"
      aria-label={`Verification QR code ${value}`}
      className="rounded border border-slate-200 bg-white p-1"
    >
      {cells.map((cell, idx) => (
        <rect key={idx} x={cell.c} y={cell.r} width={1} height={1} fill="#0F172A" />
      ))}
    </svg>
  )
}

export function exportReportCardAsPng(params: {
  schoolName: string
  motto: string
  session: string
  learnerName: string
  learnerId: string
  classLevel: string
  averagePct: number
  grade: string
  verificationCode: string
  lines: Array<{ subjectName: string; total: number | string; grade: string; remark: string }>
}): void {
  const width = 820
  const height = 280 + Math.max(4, params.lines.length) * 34 + 120
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, width, height)

  ctx.fillStyle = '#0F223A'
  ctx.fillRect(0, 0, width, 108)
  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 24px sans-serif'
  ctx.fillText(params.schoolName, 32, 46)
  ctx.fillStyle = '#CBD5E1'
  ctx.font = '13px sans-serif'
  ctx.fillText(`${params.motto} · ${params.session}`, 32, 72)
  ctx.fillStyle = '#93C5FD'
  ctx.font = 'bold 12px monospace'
  ctx.fillText(`VERIFY: ${params.verificationCode}`, width - 250, 54)

  ctx.fillStyle = '#0F172A'
  ctx.font = 'bold 18px sans-serif'
  ctx.fillText(`${params.learnerName} (${params.learnerId})`, 32, 148)
  ctx.fillStyle = '#475569'
  ctx.font = '14px sans-serif'
  ctx.fillText(
    `${params.classLevel} · Overall Average: ${params.averagePct}% (${params.grade})`,
    32,
    174
  )

  let y = 220
  ctx.fillStyle = '#F1F5F9'
  ctx.fillRect(32, y - 22, width - 64, 30)
  ctx.fillStyle = '#334155'
  ctx.font = 'bold 12px sans-serif'
  ctx.fillText('SUBJECT / UNIT', 44, y - 2)
  ctx.fillText('SCORE', 440, y - 2)
  ctx.fillText('GRADE', 530, y - 2)
  ctx.fillText('REMARK', 620, y - 2)
  y += 28

  ctx.font = '13px sans-serif'
  for (const row of params.lines) {
    ctx.fillStyle = '#0F172A'
    ctx.fillText(row.subjectName.slice(0, 42), 44, y)
    ctx.fillText(String(row.total), 440, y)
    ctx.fillText(row.grade, 530, y)
    ctx.fillStyle = '#475569'
    ctx.fillText(row.remark.slice(0, 22), 620, y)
    ctx.strokeStyle = '#E2E8F0'
    ctx.beginPath()
    ctx.moveTo(32, y + 10)
    ctx.lineTo(width - 32, y + 10)
    ctx.stroke()
    y += 34
  }

  ctx.fillStyle = '#64748B'
  ctx.font = '11px monospace'
  ctx.fillText(
    `Official Digital Transcript · Verification Token: ${params.verificationCode}`,
    32,
    height - 32
  )

  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = `report-card-${params.learnerId}.png`
  a.click()
}

interface ReportCardDocumentProps {
  template?: ReportCardTemplate
  teacherSignatureUrl?: string
  headSignatureUrl?: string
  learner: {
    id: string
    name: string
    classLevel: string
    stream?: string
    department?: string
    studentNumber?: string
    guardianName?: string
    guardianPhone?: string
  }
  studentRecord?: ManagedStudent
  marks: StudentMarkRow[]
  courses: SubjectCourse[]
  enrollments: EnrollmentRecord[]
  attendanceRate?: number
  promotionStanding: PromotionStanding
  teacherRemark: string
  headRemark: string
  onChangeTeacherRemark: (val: string) => void
  onChangeHeadRemark: (val: string) => void
}

export function ReportCardDocument({
  template = 'classic',
  teacherSignatureUrl,
  headSignatureUrl,
  learner,
  studentRecord,
  marks,
  courses,
  enrollments,
  attendanceRate = 92,
  promotionStanding,
  teacherRemark,
  headRemark,
  onChangeTeacherRemark,
  onChangeHeadRemark,
}: ReportCardDocumentProps) {
  const { school, terms, gradingPlugin } = useSchoolConfig()
  const schema = school.assessmentSchema
  const passMark = school.passMark

  const { activeEnrollment, lines } = resolveLearnerReportLines(
    learner.id,
    marks,
    courses,
    enrollments,
    school.currentSession
  )

  const gradedLines = lines.filter((l) => l.markRow && !l.markRow.absent)
  const avgTotal =
    gradedLines.length > 0
      ? Math.round(
          gradedLines.reduce(
            (sum, l) => sum + computeRowTotal(l.markRow!.scores, l.markRow!, schema, false).total,
            0
          ) / gradedLines.length
        )
      : 0

  const overallEval = gradingPlugin.evaluate(avgTotal, gradedLines.length === 0, passMark)
  const avgPoints =
    gradedLines.length > 0
      ? (
          gradedLines.reduce((sum, l) => {
            const t = computeRowTotal(l.markRow!.scores, l.markRow!, schema, false).total
            return sum + Number(gradingPlugin.evaluate(t, false, passMark).points || 0)
          }, 0) / gradedLines.length
        ).toFixed(2)
      : String(overallEval.points)

  const reportRef = `RPT-${school.shortCode}-${new Date().getFullYear()}-${learner.id}`
  const verificationToken = `VER-${school.shortCode}-${computeVerificationHash(`${reportRef}:${learner.name}:${avgTotal}:${school.currentSession}`)}`

  return (
    <article
      className={cn(
        'overflow-hidden rounded-[var(--radius-md)] bg-[var(--color-surface)] shadow-xs',
        template === 'crest'
          ? 'border-4 border-double border-[#1E3A8A]/60'
          : 'border border-[var(--color-border)]'
      )}
    >
      {/* 1. Official School Letterhead (Adapts to Template) */}
      <header
        className={cn(
          'flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center',
          template === 'classic' && 'border-b-2 border-[#132944] bg-[#0F223A] text-white',
          template === 'modern' && 'border-b border-white/20 bg-gradient-to-r from-[#1E3A8A] to-[#0284C7] text-white',
          template === 'crest' && 'border-b-2 border-[#1E3A8A]/30 bg-[#F8FAFC] text-[#0F172A]'
        )}
      >
        <div className="flex items-center gap-3.5">
          <SchoolBrandMark
            shortCode={school.shortCode}
            logoUrl={school.logoUrl}
            schoolName={school.schoolName}
            className={cn('h-12 w-12', template !== 'crest' && 'ring-2 ring-white/20')}
          />
          <div>
            <h2 className="text-base font-bold tracking-tight">{school.schoolName}</h2>
            <p className={cn('text-[11px]', template === 'crest' ? 'text-slate-600' : 'text-slate-200')}>
              {school.motto ? `“${school.motto}” · ` : ''}
              {school.currentSession} · Cadence: {school.enrollmentPolicy.cadence.toUpperCase()}
            </p>
          </div>
        </div>

        <div className="text-left sm:text-right">
          <span
            className={cn(
              'inline-block rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider',
              template === 'crest'
                ? 'border border-[#1E3A8A]/30 bg-[#EEF2FF] text-[#1E3A8A]'
                : 'border border-white/25 bg-white/10 text-white'
            )}
          >
            {template === 'crest'
              ? 'Official Academic Certificate'
              : template === 'modern'
                ? 'Executive Performance Transcript'
                : 'Official Academic Report Card'}
          </span>
          <p className={cn('mt-1 font-mono text-[11px]', template === 'crest' ? 'text-slate-500' : 'text-slate-200')}>
            Ref: {reportRef}
          </p>
        </div>
      </header>

      {/* 2. Specific Student Identity (with Photo), Enrollment & Standing Grid */}
      <div className="flex flex-wrap items-center gap-4 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-5 py-3.5 text-xs">
        <StudentAvatar
          className="h-14 w-14 shrink-0 border border-[var(--color-border)] shadow-xs"
          photoUrl={studentRecord?.photoUrl}
          name={learner.name}
        />
        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            {terms.learnerSingular}
          </p>
          <p className="mt-0.5 font-bold text-[var(--color-ink)]">{learner.name}</p>
          <p className="font-mono text-[11px] text-[var(--color-accent)]">
            {studentRecord?.studentNumber ?? `ID: ${learner.id}`}
          </p>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            {terms.cohortSingular} &amp; {terms.departmentLabel}
          </p>
          <p className="mt-0.5 font-semibold text-[var(--color-ink)]">
            {studentRecord?.classLevel ?? learner.classLevel}
            {(studentRecord?.stream ?? learner.stream)
              ? ` · ${studentRecord?.stream ?? learner.stream}`
              : ''}
          </p>
          <p className="text-[11px] text-[var(--color-muted)]">
            {studentRecord?.department ?? learner.department ?? 'General'}
          </p>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            {terms.guardianLabel} &amp; Enrollment
          </p>
          <p className="mt-0.5 font-semibold text-[var(--color-ink)]">
            {studentRecord?.guardianName ?? learner.guardianName ?? 'On File'}
          </p>
          <p className="text-[11px] text-[var(--color-muted)]">
            {activeEnrollment
              ? `${activeEnrollment.status} (${activeEnrollment.enrollmentType})`
              : 'Not Enrolled This Session'}
          </p>
        </div>

        <div className="sm:text-right">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            Overall Standing
          </p>
          <div className="mt-0.5 flex items-center gap-2 sm:justify-end">
            <span className="text-sm font-bold tabular-nums text-[var(--color-ink)]">
              {gradedLines.length > 0 ? `${avgTotal}%` : '—'}
            </span>
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-[10px] font-bold',
                (promotionStanding === 'Eligible' || promotionStanding === 'Promoted') &&
                  'bg-[#DCFCE7] text-[#15803D]',
                promotionStanding === 'Probation' && 'bg-[#FEF3C7] text-[#B45309]',
                promotionStanding === 'Not Eligible' && 'bg-[#FEE2E2] text-[#B91C1C]'
              )}
            >
              {promotionStanding === 'Eligible' ? 'Worthy / Promoted' : promotionStanding}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
            Attendance: {attendanceRate}% · {lines.length} {terms.unitPlural.toLowerCase()}
          </p>
        </div>
        </div>
      </div>

      {/* 3. Enrolled Course Units / Subjects Taken Strip */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-2.5 text-[11px]">
        <span className="font-semibold text-[var(--color-muted)]">
          Enrolled {terms.unitPlural} ({lines.length}):
        </span>
        {lines.map((line) => (
          <span
            key={`${line.code}-${line.subjectName}`}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium',
              line.markRow
                ? 'border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] text-[var(--color-ink)]'
                : 'border-amber-200 bg-[#FEF3C7]/70 text-[#B45309]'
            )}
          >
            <span className="font-mono text-[10px] text-[var(--color-accent)]">{line.code}</span>
            <span>{line.subjectName}</span>
            {!line.markRow && <span className="text-[9px]">(Pending)</span>}
          </span>
        ))}
        {lines.length === 0 && (
          <span className="text-[var(--color-muted)]">
            No enrolled {terms.unitPlural.toLowerCase()} linked for this session yet.
          </span>
        )}
      </div>

      {/* 4. Formal Subjects Grading Table */}
      <div className="px-5 py-4">
        <table className="w-full border-collapse border border-[var(--color-border)] text-left text-xs">
          <thead>
            <tr className="bg-[#132944] text-white">
              <th className="border border-[#1F3B5E] px-2.5 py-2 font-semibold">Code</th>
              <th className="border border-[#1F3B5E] px-2.5 py-2 font-semibold">
                {terms.unitSingular} Taken
              </th>
              {schema.map((col) => (
                <th key={col.id} className="border border-[#1F3B5E] px-2 py-2 text-center font-semibold">
                  {col.label} <span className="font-normal opacity-80">/{col.maxMarks}</span>
                </th>
              ))}
              <th className="border border-[#1F3B5E] px-2.5 py-2 text-center font-semibold">Total</th>
              <th className="border border-[#1F3B5E] px-2.5 py-2 text-center font-semibold">Grade</th>
              <th className="border border-[#1F3B5E] px-2.5 py-2 text-center font-semibold">
                {gradingPlugin.pointsLabel}
              </th>
              <th className="border border-[#1F3B5E] px-2.5 py-2 font-semibold">Remark</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, idx) => {
              const row = line.markRow
              if (!row) {
                return (
                  <tr
                    key={`${line.code}-${line.subjectName}`}
                    className={idx % 2 === 1 ? 'bg-[var(--color-surface-stripe)]' : ''}
                  >
                    <td className="border border-[var(--color-border-subtle)] px-2.5 py-2 font-mono text-[11px] font-semibold text-[var(--color-accent)]">
                      {line.code}
                    </td>
                    <td className="border border-[var(--color-border-subtle)] px-2.5 py-2">
                      <p className="font-semibold text-[var(--color-ink)]">{line.subjectName}</p>
                      <p className="text-[10px] text-[var(--color-muted)]">{line.teacher}</p>
                    </td>
                    {schema.map((col) => (
                      <td
                        key={col.id}
                        className="border border-[var(--color-border-subtle)] px-2 py-2 text-center text-[var(--color-muted)]"
                      >
                        —
                      </td>
                    ))}
                    <td className="border border-[var(--color-border-subtle)] px-2.5 py-2 text-center text-[var(--color-muted)]">
                      —
                    </td>
                    <td className="border border-[var(--color-border-subtle)] px-2.5 py-2 text-center text-[var(--color-muted)]">
                      —
                    </td>
                    <td className="border border-[var(--color-border-subtle)] px-2.5 py-2 text-center text-[var(--color-muted)]">
                      —
                    </td>
                    <td className="border border-[var(--color-border-subtle)] px-2.5 py-2 text-[11px] italic text-[#B45309]">
                      Enrolled — awaiting marks
                    </td>
                  </tr>
                )
              }

              const { total } = computeRowTotal(row.scores, row, schema, row.absent)
              const evalRes = gradingPlugin.evaluate(total, row.absent, passMark)
              return (
                <tr
                  key={`${line.code}-${line.subjectName}`}
                  className={idx % 2 === 1 ? 'bg-[var(--color-surface-stripe)]' : ''}
                >
                  <td className="border border-[var(--color-border-subtle)] px-2.5 py-2 font-mono text-[11px] font-semibold text-[var(--color-accent)]">
                    {line.code}
                  </td>
                  <td className="border border-[var(--color-border-subtle)] px-2.5 py-2">
                    <p className="font-semibold text-[var(--color-ink)]">{line.subjectName}</p>
                    <p className="text-[10px] text-[var(--color-muted)]">{line.teacher}</p>
                  </td>
                  {schema.map((col, cIdx) => {
                    const val =
                      row.absent && col.isExam
                        ? 'ABS'
                        : resolveComponentScore(row.scores, row, col, cIdx, schema.length)
                    return (
                      <td
                        key={col.id}
                        className="border border-[var(--color-border-subtle)] px-2 py-2 text-center tabular-nums text-[var(--color-body)]"
                      >
                        {val}
                      </td>
                    )
                  })}
                  <td className="border border-[var(--color-border-subtle)] px-2.5 py-2 text-center font-bold tabular-nums text-[var(--color-ink)]">
                    {row.absent ? 'ABS' : `${total}%`}
                  </td>
                  <td
                    className={cn(
                      'border border-[var(--color-border-subtle)] px-2.5 py-2 text-center font-bold',
                      evalRes.passed ? 'text-[var(--color-accent)]' : 'text-[var(--color-danger)]'
                    )}
                  >
                    {evalRes.grade}
                  </td>
                  <td className="border border-[var(--color-border-subtle)] px-2.5 py-2 text-center tabular-nums text-[var(--color-body)]">
                    {evalRes.points}
                  </td>
                  <td className="border border-[var(--color-border-subtle)] px-2.5 py-2 text-[var(--color-body)]">
                    {row.remark?.trim() ? `${row.remark} (${evalRes.remark})` : evalRes.remark}
                  </td>
                </tr>
              )
            })}
            {lines.length === 0 && (
              <tr>
                <td
                  colSpan={schema.length + 6}
                  className="border border-[var(--color-border-subtle)] px-3 py-6 text-center text-[var(--color-muted)]"
                >
                  No subjects or marks recorded for {learner.name} in {school.currentSession}.
                </td>
              </tr>
            )}
          </tbody>
          {lines.length > 0 && (
            <tfoot>
              <tr className="bg-[var(--color-surface-muted)] font-bold text-[var(--color-ink)]">
                <td colSpan={schema.length + 2} className="border border-[var(--color-border-subtle)] px-2.5 py-2 text-right">
                  Overall Summary ({gradedLines.length}/{lines.length} graded):
                </td>
                <td className="border border-[var(--color-border-subtle)] px-2.5 py-2 text-center tabular-nums">
                  {gradedLines.length > 0 ? `${avgTotal}%` : '—'}
                </td>
                <td className="border border-[var(--color-border-subtle)] px-2.5 py-2 text-center text-[var(--color-accent)]">
                  {gradedLines.length > 0 ? overallEval.grade : '—'}
                </td>
                <td className="border border-[var(--color-border-subtle)] px-2.5 py-2 text-center tabular-nums">
                  {avgPoints}
                </td>
                <td className="border border-[var(--color-border-subtle)] px-2.5 py-2 text-[#15803D]">
                  Pass Mark ≥ {passMark}% · {promotionStanding}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* 5. Editable Official Remarks & Sign-Off */}
      <div className="grid grid-cols-1 gap-3 border-t border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-5 py-4 text-xs md:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            Class {terms.instructorSingular}&apos;s Remark
          </label>
          <input
            type="text"
            value={teacherRemark}
            onChange={(e) => onChangeTeacherRemark(e.target.value)}
            placeholder="Enter class teacher remark..."
            className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-ink)]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            Head {terms.instructorSingular} / Principal&apos;s Remark
          </label>
          <input
            type="text"
            value={headRemark}
            onChange={(e) => onChangeHeadRemark(e.target.value)}
            placeholder="Enter principal / head remark..."
            className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-ink)]"
          />
        </div>
      </div>

      {/* Grading Scale Key + Official Sign-off Footer */}
      <footer className="space-y-3 border-t border-[var(--color-border-subtle)] px-5 py-3 text-[11px] text-[var(--color-muted)]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-[var(--color-ink)]">Grading Scale Key:</span>
          {gradingPlugin.bands.map((b) => (
            <span key={b.grade}>
              <strong className="text-[var(--color-ink)]">{b.grade}</strong> ({b.min}–{b.max}% ·{' '}
              {b.remark})
            </span>
          ))}
        </div>

        <div className="grid grid-cols-1 items-end gap-4 border-t border-dashed border-[var(--color-border)] pt-3 text-center text-[11px] sm:grid-cols-4">
          <div className="flex flex-col items-center">
            {teacherSignatureUrl ? (
              <img
                src={teacherSignatureUrl}
                alt="Class teacher signature"
                className="mb-1 h-10 max-w-[130px] object-contain"
              />
            ) : (
              <p className="font-semibold text-[var(--color-ink)]">__________________________</p>
            )}
            <p className="mt-1">Class {terms.instructorSingular} Signature</p>
          </div>
          <div className="flex flex-col items-center">
            <div className="flex items-center justify-center gap-2">
              {headSignatureUrl ? (
                <img
                  src={headSignatureUrl}
                  alt="Principal signature"
                  className="h-10 max-w-[110px] object-contain"
                />
              ) : null}
              {school.stampUrl ? (
                <img
                  src={school.stampUrl}
                  alt={`${school.schoolName} official stamp`}
                  className="h-12 w-12 rounded-full object-contain"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-dashed border-[#1E3A8A]/45 text-[8px] font-bold uppercase text-[#1E3A8A]/70">
                  SEAL
                </div>
              )}
            </div>
            <p className="mt-1 font-semibold text-[var(--color-ink)]">{school.adminName}</p>
            <p className="text-[10px]">Official Stamp &amp; Principal Signature</p>
          </div>
          <div className="flex flex-col items-center">
            <p className="font-semibold text-[var(--color-ink)]">
              {new Date().toISOString().slice(0, 10)}
            </p>
            <p className="mt-1">Date Issued</p>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-2">
            <VerificationQrSvg value={verificationToken} size={56} />
            <p className="font-mono text-[9px] font-bold text-[var(--color-ink)]">
              {verificationToken}
            </p>
            <p className="text-[9px] text-[var(--color-muted)]">Anti-Fraud QR Verification</p>
          </div>
        </div>
      </footer>
    </article>
  )
}
