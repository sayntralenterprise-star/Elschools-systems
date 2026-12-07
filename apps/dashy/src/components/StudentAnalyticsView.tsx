import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Award,
  Banknote,
  CalendarCheck2,
  CheckCircle2,
  GraduationCap,
  Plus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DataTable,
  DataTableEmpty,
  DataTableHead,
  DataTableRow,
  DataTableShell,
  DataTableTh,
} from '@/components/ui/data-table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import {
  CHART_PALETTE,
  PieBreakdownChart,
  WaveAreaChart,
  type WaveAreaSeriesPoint,
} from '@/components/ui/overview-charts'
import { SurfaceCard, SurfaceCardHeader } from '@/components/ui/surface-card'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { ManagedStudent, SubjectCourse } from '@/data/mockSchoolCore'
import {
  computeStudentDossierAnalytics,
  scoreToGpa,
  type AcademicStanding,
  type AcademicTermRecord,
  type PromotionOutcome,
  type SubjectScoreEntry,
} from '@/lib/studentAnalytics'
import type { EnrollmentRecord } from '@/lib/studentLifecycle'
import { cn } from '@/lib/utils'

interface StudentAnalyticsViewProps {
  student: ManagedStudent
  courses: SubjectCourse[]
  academicRecords: AcademicTermRecord[]
  enrollments: EnrollmentRecord[]
  activePeriod: string
  onAddAcademicRecord: (record: AcademicTermRecord) => void
  onOpenEnrollModal: () => void
  onOpenAttendance: () => void
  onOpenFees: () => void
  onNotice: (message: string) => void
}

const STANDING_BADGE: Record<AcademicStanding, string> = {
  'Honors / Distinction': 'bg-[#DCFCE7] text-[#15803D]',
  'Good Standing': 'bg-[#DBEAFE] text-[#1D4ED8]',
  Satisfactory: 'bg-[var(--color-surface-muted)] text-[var(--color-ink)]',
  'Academic Watch': 'bg-[#FEF3C7] text-[#B45309]',
  Probation: 'bg-[#FEE2E2] text-[#B91C1C]',
  Graduated: 'bg-[#EDE9FE] text-[#6D28D9]',
}

const OUTCOME_BADGE: Record<string, string> = {
  Promoted: 'bg-[#DCFCE7] text-[#15803D]',
  Graduated: 'bg-[#EDE9FE] text-[#6D28D9]',
  Continuing: 'bg-[#DBEAFE] text-[#1D4ED8]',
  Repeated: 'bg-[#FEF3C7] text-[#B45309]',
  Transferred: 'bg-[#FEE2E2] text-[#B91C1C]',
}

export function StudentAnalyticsView({
  student,
  courses,
  academicRecords,
  enrollments,
  activePeriod,
  onAddAcademicRecord,
  onOpenEnrollModal,
  onOpenAttendance,
  onOpenFees,
  onNotice,
}: StudentAnalyticsViewProps) {
  const { school, terms, gradingPlugin, formatCurrency, enrollmentPeriods } = useSchoolConfig()

  const analytics = useMemo(
    () =>
      computeStudentDossierAnalytics(
        student,
        academicRecords,
        enrollments,
        school.passMark,
        activePeriod,
        gradingPlugin
      ),
    [student, academicRecords, enrollments, school.passMark, activePeriod, gradingPlugin]
  )

  const [chartGranularity, setChartGranularity] = useState<'periods' | 'yearly'>('periods')
  const [selectedTermId, setSelectedTermId] = useState<string>(
    analytics.chronologicalTerms[analytics.chronologicalTerms.length - 1]?.id ?? ''
  )

  useEffect(() => {
    setSelectedTermId(
      analytics.chronologicalTerms[analytics.chronologicalTerms.length - 1]?.id ?? ''
    )
  }, [student.id, analytics.chronologicalTerms.length])

  // Record Term/Year Result Modal State
  const [recordOpen, setRecordOpen] = useState(false)
  const [recYear, setRecYear] = useState<number>(new Date().getFullYear())
  const [recPeriod, setRecPeriod] = useState<string>(
    enrollmentPeriods[0] ?? school.currentSession
  )
  const [recClassLevel, setRecClassLevel] = useState<string>(student.classLevel)
  const [recStream, setRecStream] = useState<string>(student.stream)
  const [recAttendance, setRecAttendance] = useState<number>(95)
  const [recHomework, setRecHomework] = useState<number>(92)
  const [recRank, setRecRank] = useState<number>(5)
  const [recClassSize, setRecClassSize] = useState<number>(40)
  const [recOutcome, setRecOutcome] = useState<PromotionOutcome>(
    school.erpTaxonomy.promotionOutcomes[1] ??
      school.erpTaxonomy.promotionOutcomes[0] ??
      'Continuing'
  )
  const [recRemark, setRecRemark] = useState<string>('')
  const [recSubjects, setRecSubjects] = useState<
    Array<{ code: string; subject: string; teacher: string; score: number; classAverage: number }>
  >([])

  const openRecordModal = () => {
    const activeEnr = enrollments.find(
      (e) =>
        e.studentId === student.id &&
        (e.status === 'Enrolled' || e.status === 'Pending Approval')
    )
    const enrolledCodes = new Set(activeEnr?.enrolledCourses ?? [])
    const matchedCourses =
      enrolledCodes.size > 0
        ? courses.filter((c) => enrolledCodes.has(c.code))
        : courses.filter(
            (c) =>
              c.classes.includes(student.classLevel) || c.department === student.department
          )
    const initialCourses = (matchedCourses.length > 0 ? matchedCourses : courses.slice(0, 3)).map(
      (c) => ({
        code: c.code,
        subject: c.name,
        teacher: c.assignedTeacher,
        score: 82,
        classAverage: 75,
      })
    )

    setRecYear(analytics.currentAcademicYear)
    setRecPeriod(enrollmentPeriods[0] ?? school.currentSession)
    setRecClassLevel(student.classLevel)
    setRecStream(student.stream)
    setRecAttendance(94)
    setRecHomework(92)
    setRecRank(5)
    setRecClassSize(40)
    setRecOutcome(
      school.erpTaxonomy.promotionOutcomes[1] ??
        school.erpTaxonomy.promotionOutcomes[0] ??
        'Continuing'
    )
    setRecRemark('')
    setRecSubjects(
      initialCourses.length > 0
        ? initialCourses
        : [{ code: 'UNIT-101', subject: 'Core Unit 1', teacher: 'Instructor', score: 80, classAverage: 74 }]
    )
    setRecordOpen(true)
  }

  const handleSaveRecord = (e: FormEvent) => {
    e.preventDefault()
    const cleanSubs: SubjectScoreEntry[] = recSubjects
      .filter((s) => s.subject.trim())
      .map((s) => {
        const numeric = Math.min(100, Math.max(0, Number(s.score) || 0))
        return {
          code: s.code.trim() || 'SUB',
          subject: s.subject.trim(),
          teacher: s.teacher.trim() || 'Instructor',
          score: numeric,
          grade: gradingPlugin.evaluate(numeric, false, school.passMark).grade,
          classAverage: Math.min(100, Math.max(0, Number(s.classAverage) || 70)),
        }
      })
    const avgScore =
      cleanSubs.length > 0
        ? Math.round((cleanSubs.reduce((s, r) => s + r.score, 0) / cleanSubs.length) * 10) / 10
        : 0

    const nextRecord: AcademicTermRecord = {
      id: `ACR-${student.id}-${Date.now().toString().slice(-4)}`,
      studentId: student.id,
      academicYear: Number(recYear) || new Date().getFullYear(),
      period: recPeriod,
      classLevel: recClassLevel,
      stream: recStream,
      department: student.department,
      averageScore: avgScore,
      gpa: scoreToGpa(avgScore),
      classRank: Math.max(1, Number(recRank) || 1),
      classSize: Math.max(1, Number(recClassSize) || 1),
      attendanceRate: Math.min(100, Math.max(0, Number(recAttendance) || 0)),
      homeworkCompletionRate: Math.min(100, Math.max(0, Number(recHomework) || 0)),
      conductPoints: 4,
      promotionDecision: recOutcome,
      teacherRemark: recRemark.trim() || undefined,
      subjects: cleanSubs,
    }
    onAddAcademicRecord(nextRecord)
    setSelectedTermId(nextRecord.id)
    setRecordOpen(false)
    onNotice(`Recorded ${nextRecord.period} academic result for ${student.name}.`)
  }

  const chartSeries: WaveAreaSeriesPoint[] =
    chartGranularity === 'yearly'
      ? analytics.yearlySummaries.map((y) => {
          const rankLabel =
            y.bestRank && y.classSize ? `#${y.bestRank} of ${y.classSize}` : 'Unranked'
          return {
            label: String(y.academicYear),
            subLabel: `${y.academicYear} Academic Year · ${y.classLevel}`,
            primary: y.averageScore,
            secondary: y.attendanceRate,
            meta: `${analytics.pointsLabel} ${y.gpa.toFixed(2)} · Rank ${rankLabel}`,
          }
        })
      : analytics.chronologicalTerms.map((t) => {
          const rankLabel =
            t.classRank > 0 && t.classSize > 0 ? `#${t.classRank} of ${t.classSize}` : 'Unranked'
          return {
            label: `${t.academicYear} · ${t.period.replace(/^20\d{2}\s*-\s*/, '')}`,
            subLabel: `${t.period} · ${t.classLevel}`,
            primary: t.averageScore,
            secondary: t.attendanceRate,
            meta: `${analytics.pointsLabel} ${t.gpa.toFixed(2)} · Rank ${rankLabel}`,
          }
        })

  const inspectedTerm =
    analytics.chronologicalTerms.find((t) => t.id === selectedTermId) ??
    analytics.chronologicalTerms[analytics.chronologicalTerms.length - 1] ??
    null

  const latestTerm =
    analytics.chronologicalTerms[analytics.chronologicalTerms.length - 1] ?? null

  const latestGpaDisplay =
    analytics.latestGpa !== null ? analytics.latestGpa.toFixed(2) : student.gpa
  const avgTrendHelper =
    analytics.cumulativeAverage !== null
      ? analytics.trendDirection === 'improving'
        ? `Cumul. ${analytics.cumulativeAverage}% (+${analytics.scoreTrendDelta}%)`
        : analytics.trendDirection === 'declining'
          ? `Cumul. ${analytics.cumulativeAverage}% (${analytics.scoreTrendDelta}%)`
          : `Cumul. ${analytics.cumulativeAverage}%`
      : undefined

  return (
    <div className="space-y-4">
      {/* Compact Academic Standing + Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={cn(
              'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
              STANDING_BADGE[analytics.academicStanding]
            )}
          >
            {analytics.academicStanding}
          </span>
          <span
            className={cn(
              'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
              analytics.riskLevel === 'Low'
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : analytics.riskLevel === 'Moderate'
                  ? 'bg-[#FEF3C7] text-[#B45309]'
                  : 'bg-[#FEE2E2] text-[#B91C1C]'
            )}
          >
            Risk: {analytics.riskLevel}
          </span>
          <span
            className={cn(
              'font-medium',
              analytics.isEnrolledInActivePeriod ? 'text-[#15803D]' : 'text-[#B45309]'
            )}
          >
            · {analytics.enrollmentState}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!analytics.isEnrolledInActivePeriod && student.status === 'Active' && (
            <Button type="button" size="sm" variant="outline" className="h-9" onClick={onOpenEnrollModal}>
              Enroll in {activePeriod}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="primary"
            className="h-9 rounded-[var(--radius-md)] px-4"
            onClick={openRecordModal}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Record Result
          </Button>
        </div>
      </div>

      {/* 4 Longitudinal KPI Cards (Shared KpiCardGrid & KpiCard) */}
      <KpiCardGrid ariaLabel="Student longitudinal summary">
        <KpiCard
          label="Average Score"
          value={analytics.latestAverage !== null ? `${analytics.latestAverage}%` : '—'}
          helper={avgTrendHelper}
          icon={Award}
          tone="emerald"
        />
        <KpiCard
          label="Class Rank"
          value={analytics.latestRankLabel}
          helper={`${analytics.yearsAtInstitution} yr · ${analytics.chronologicalTerms.length} periods`}
          icon={GraduationCap}
          tone="blue"
        />
        <KpiCard
          label="Attendance"
          value={
            analytics.averageAttendanceRate !== null
              ? `${analytics.averageAttendanceRate}%`
              : '—'
          }
          helper={`Homework ${analytics.averageHomeworkRate !== null ? `${analytics.averageHomeworkRate}%` : '—'}`}
          icon={CalendarCheck2}
          tone="violet"
          onClick={onOpenAttendance}
        />
        <KpiCard
          label="Fee Balance"
          value={formatCurrency(student.feeBalance)}
          helper={`${analytics.pointsLabel} ${latestGpaDisplay} · Grade ${analytics.latestGrade}`}
          icon={Banknote}
          tone={student.feeBalance > 0 ? 'amber' : 'emerald'}
          onClick={onOpenFees}
        />
      </KpiCardGrid>

      {/* Performance Trajectory Chart */}
      <SurfaceCard as="section" padding="sm">
        <SurfaceCardHeader
          title="Performance Trajectory"
          subtitle={`Score averages and attendance vs ${school.passMark}% pass mark`}
          className="mb-3"
          action={
            <div
              role="group"
              aria-label="Chart granularity"
              className="inline-flex items-center rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] p-1"
            >
              {(
                [
                  ['periods', 'By Period'],
                  ['yearly', 'Yearly'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setChartGranularity(mode)}
                  className={cn(
                    'h-7 rounded-[6px] px-2.5 text-[11px] font-medium transition-all',
                    chartGranularity === mode
                      ? 'bg-[var(--color-surface)] text-[var(--color-accent)] shadow-xs'
                      : 'text-[var(--color-body)] hover:text-[var(--color-ink)]'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          }
        />

        {chartSeries.length > 0 ? (
          <WaveAreaChart
            series={chartSeries}
            primaryLabel="Score"
            secondaryLabel="Attendance"
            valuePrefix=""
            valueSuffix="%"
            threshold={school.passMark}
            thresholdLabel={`Pass ${school.passMark}%`}
            showLegend
          />
        ) : (
          <div className="flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface-stripe)] py-8 text-center">
            <p className="text-xs font-medium text-[var(--color-body)]">
              No historical academic scores recorded for {student.name} yet.
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={openRecordModal}
            >
              <Plus className="h-3.5 w-3.5" />
              Log First Term / Year Result
            </Button>
          </div>
        )}
      </SurfaceCard>

      {/* Yearly Class Progression Table */}
      <SurfaceCard as="section" padding="sm">
        <SurfaceCardHeader
          title={`Year-by-Year ${terms.cohortSingular} & Promotion History`}
          className="mb-3"
        />
        <DataTableShell>
          <DataTable>
            <DataTableHead>
              <DataTableTh>Year</DataTableTh>
              <DataTableTh>
                {terms.cohortSingular} &amp; {terms.departmentLabel}
              </DataTableTh>
              <DataTableTh>Average</DataTableTh>
              <DataTableTh>{analytics.pointsLabel}</DataTableTh>
              <DataTableTh>Attendance &amp; Rank</DataTableTh>
              <DataTableTh>Outcome</DataTableTh>
            </DataTableHead>
            <tbody>
              {analytics.yearlySummaries.map((yr) => (
                <DataTableRow key={yr.academicYear}>
                  <td className="px-3 py-2.5 font-bold tabular-nums text-[var(--color-ink)]">
                    {yr.academicYear}
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-[var(--color-ink)]">
                      {yr.classLevel} · {yr.stream}
                    </p>
                    <p className="text-[11px] text-[var(--color-muted)]">{yr.department}</p>
                  </td>
                  <td className="px-3 py-2.5 font-semibold tabular-nums text-[var(--color-ink)]">
                    {yr.averageScore}%{' '}
                    {yr.scoreDeltaFromPrevYear !== null && (
                      <span
                        className={cn(
                          'ml-1 text-[10px] font-bold',
                          yr.scoreDeltaFromPrevYear >= 0
                            ? 'text-[#15803D]'
                            : 'text-[var(--color-danger)]'
                        )}
                      >
                        ({yr.scoreDeltaFromPrevYear >= 0 ? '+' : ''}
                        {yr.scoreDeltaFromPrevYear}%)
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums text-[var(--color-body)]">
                    {yr.gpa.toFixed(2)}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">
                    <p className="text-[var(--color-ink)]">{yr.attendanceRate}%</p>
                    <p className="text-[10px] text-[var(--color-muted)]">
                      {yr.bestRank !== null && yr.classSize ? `Rank #${yr.bestRank}/${yr.classSize}` : '—'}
                    </p>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                        OUTCOME_BADGE[yr.promotionDecision] ??
                          'bg-[var(--color-surface-muted)] text-[var(--color-body)]'
                      )}
                    >
                      {yr.promotionDecision}
                    </span>
                  </td>
                </DataTableRow>
              ))}
              {analytics.yearlySummaries.length === 0 && (
                <DataTableEmpty
                  colSpan={6}
                  message={`Currently in ${analytics.currentClassLevel} (${analytics.currentAcademicYear}). Yearly rows will appear as term results are logged.`}
                />
              )}
            </tbody>
          </DataTable>
        </DataTableShell>
      </SurfaceCard>

      {/* Bottom 2-Col: Subject Benchmarks + Smart Student Insights */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <SurfaceCard as="section" padding="sm" className="space-y-3 xl:col-span-7">
          <SurfaceCardHeader
            title={`${terms.unitSingular} Mastery`}
            subtitle="Student score vs class average"
            action={
              analytics.chronologicalTerms.length > 0 ? (
                <select
                  aria-label="Inspect term subject scores"
                  value={inspectedTerm?.id ?? ''}
                  onChange={(e) => setSelectedTermId(e.target.value)}
                  className="h-8 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-medium"
                >
                  {analytics.chronologicalTerms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.period} ({t.classLevel})
                    </option>
                  ))}
                </select>
              ) : undefined
            }
          />

          {inspectedTerm && inspectedTerm.subjects.length > 0 ? (
            <div className="space-y-4">
              <PieBreakdownChart
                ariaLabel={`${terms.unitSingular} mastery pie chart`}
                items={inspectedTerm.subjects.map((sub, idx) => {
                  const diff = Math.round((sub.score - sub.classAverage) * 10) / 10
                  return {
                    id: `${inspectedTerm.id}-${sub.code}`,
                    label: sub.subject,
                    sublabel: `${sub.code} · Class Avg ${sub.classAverage}%`,
                    value: Math.max(1, sub.score),
                    displayValue: `${sub.score}% (${sub.grade})`,
                    deltaLabel: diff >= 0 ? `+${diff}%` : `${diff}%`,
                    deltaPositive: diff >= 0,
                    color: CHART_PALETTE[idx % CHART_PALETTE.length]!,
                  }
                })}
              />

              {(analytics.strongestSubject || analytics.weakestSubject) && (
                <div className="flex flex-wrap gap-2 border-t border-[var(--color-border-subtle)] pt-3 text-[11px]">
                  {analytics.strongestSubject && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-1 font-semibold text-[#15803D]">
                      <Award className="h-3 w-3" />
                      Strongest: {analytics.strongestSubject.subject} (
                      {analytics.strongestSubject.latestScore}%)
                    </span>
                  )}
                  {analytics.weakestSubject &&
                    analytics.weakestSubject.subject !== analytics.strongestSubject?.subject && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-1 font-semibold text-[#B45309]">
                        Focus Area: {analytics.weakestSubject.subject} (
                        {analytics.weakestSubject.latestScore}%)
                      </span>
                    )}
                </div>
              )}
            </div>
          ) : (
            <p className="py-6 text-center text-xs text-[var(--color-muted)]">
              No subject breakdown logged for this student yet.
            </p>
          )}
        </SurfaceCard>

        <SurfaceCard as="section" padding="sm" className="space-y-3 xl:col-span-5">
          <SurfaceCardHeader title="Diagnostic Insights" />
          <div className="space-y-2">
            {analytics.insights.map((ins, i) => (
              <div
                key={`${ins.title}-${i}`}
                className={cn(
                  'rounded-[var(--radius-md)] border px-3 py-2.5 text-xs',
                  ins.type === 'risk'
                    ? 'border-red-200 bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                    : ins.type === 'strength' || ins.type === 'trend'
                      ? 'border-emerald-200 bg-[#DCFCE7]/50 text-[#15803D]'
                      : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] text-[var(--color-body)]'
                )}
              >
                <p className="flex items-center gap-1.5 font-semibold">
                  {ins.type === 'risk' ? (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  )}
                  {ins.title}
                </p>
                <p className="mt-0.5 text-[11px] opacity-90">{ins.detail}</p>
              </div>
            ))}
          </div>

          {latestTerm?.teacherRemark && (
            <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-3 text-xs">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-muted)]">
                Advisor Remark ({latestTerm.period})
              </p>
              <p className="mt-1 italic text-[var(--color-ink)]">
                &ldquo;{latestTerm.teacherRemark}&rdquo;
              </p>
            </div>
          )}
        </SurfaceCard>
      </div>

      {/* Modal: Record New Term / Year Academic Result */}
      <Dialog open={recordOpen} onOpenChange={setRecordOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Record Academic Term / Year Result</DialogTitle>
            <DialogDescription>
              Add longitudinal assessment data for {student.name} ({student.studentNumber}).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveRecord} className="max-h-[75vh] space-y-3 overflow-y-auto pr-1">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Academic Year *
                </label>
                <input
                  type="number"
                  required
                  value={recYear}
                  onChange={(e) => setRecYear(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Period *
                </label>
                <select
                  value={recPeriod}
                  onChange={(e) => setRecPeriod(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 text-xs"
                >
                  {enrollmentPeriods.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  {terms.cohortSingular} *
                </label>
                <select
                  value={recClassLevel}
                  onChange={(e) => setRecClassLevel(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 text-xs"
                >
                  {school.classLevels.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Attendance %
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={recAttendance}
                  onChange={(e) => setRecAttendance(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Homework %
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={recHomework}
                  onChange={(e) => setRecHomework(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Class Rank
                </label>
                <input
                  type="number"
                  min={1}
                  value={recRank}
                  onChange={(e) => setRecRank(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Outcome
                </label>
                <select
                  value={recOutcome}
                  onChange={(e) => setRecOutcome(e.target.value as PromotionOutcome)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2 text-xs"
                >
                  <option value="" disabled>
                    Select outcome
                  </option>
                  {school.erpTaxonomy.promotionOutcomes.map((outcome) => (
                    <option key={outcome} value={outcome}>
                      {outcome}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--color-ink)]">
                  Subject Scores (Live Avg:{' '}
                  {recSubjects.length > 0
                    ? `${(
                        recSubjects.reduce((s, r) => s + (Number(r.score) || 0), 0) /
                        recSubjects.length
                      ).toFixed(1)}%`
                    : '—'}
                  )
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setRecSubjects((prev) => [
                      ...prev,
                      {
                        code: `SUB-${101 + prev.length}`,
                        subject: 'New Subject',
                        teacher: 'Instructor',
                        score: 80,
                        classAverage: 74,
                      },
                    ])
                  }
                >
                  <Plus className="h-3 w-3" />
                  Add Subject
                </Button>
              </div>
              <div className="space-y-1.5">
                {recSubjects.map((sub, idx) => (
                  <div key={idx} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <input
                      value={sub.subject}
                      onChange={(e) =>
                        setRecSubjects((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, subject: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Subject"
                      className="col-span-5 h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={sub.score}
                      onChange={(e) =>
                        setRecSubjects((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, score: Number(e.target.value) } : item
                          )
                        )
                      }
                      placeholder="Score"
                      className="col-span-3 h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={sub.classAverage}
                      onChange={(e) =>
                        setRecSubjects((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, classAverage: Number(e.target.value) } : item
                          )
                        )
                      }
                      placeholder="Class Avg"
                      className="col-span-3 h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                    />
                    <button
                      type="button"
                      aria-label="Remove subject row"
                      onClick={() =>
                        setRecSubjects((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 text-center text-xs font-bold text-[var(--color-danger)]"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                Teacher / Advisor Remark
              </label>
              <input
                value={recRemark}
                onChange={(e) => setRecRemark(e.target.value)}
                placeholder="Performance commentary for this period..."
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setRecordOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Save Result
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
