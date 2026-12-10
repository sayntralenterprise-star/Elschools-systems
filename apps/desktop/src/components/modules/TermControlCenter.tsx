import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  Clock,
  Receipt,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormFeedbackBanner, type FormFeedbackState } from '@/components/ui/form-feedback'
import { SurfaceCard, SurfaceCardHeader } from '@/components/ui/surface-card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { SidebarItemId } from '@/data/mockAttendance'
import type { ManagedStudent, SubjectCourse } from '@/data/mockSchoolCore'
import {
  buildTermChecklists,
  computeTermPhase,
  type TermPhase,
} from '@/lib/termLifecycle'
import { cn } from '@/lib/utils'
import { empBridge } from '@/services/empBridge'

interface TermControlCenterProps {
  students: ManagedStudent[]
  courses: SubjectCourse[]
  onNavigate?: (navId: SidebarItemId) => void
  onNotice: (message: string) => void
}

export function TermControlCenter({
  students,
  courses,
  onNavigate,
  onNotice,
}: TermControlCenterProps) {
  const { school, terms } = useSchoolConfig()
  const [termStart, setTermStart] = useState('2026-02-02')
  const [termEnd, setTermEnd] = useState('2026-05-01')
  const [phaseTab, setPhaseTab] = useState<TermPhase>('beginning')
  const [busyBulkInvoice, setBusyBulkInvoice] = useState(false)
  const [feedback, setFeedback] = useState<FormFeedbackState | null>(null)
  const [metrics, setMetrics] = useState({
    invoiceCount: 0,
    staffCount: 0,
    lockedAssessmentsCount: 0,
    totalAssessmentsCount: 0,
    reportCardsCount: 0,
    payrollRunsCount: 0,
  })

  useEffect(() => {
    let active = true
    Promise.all([
      empBridge.getBootstrapStatus().catch(() => null),
      empBridge.listInvoices().catch(() => []),
      empBridge.listStaff().catch(() => []),
      empBridge.listAssessments().catch(() => []),
      empBridge.listReportCards().catch(() => []),
      empBridge.payrollListRuns().catch(() => []),
    ]).then(([boot, invoices, staff, assessments, reports, runs]) => {
      if (!active) return
      if (boot?.active_term?.start_date) setTermStart(boot.active_term.start_date)
      if (boot?.active_term?.end_date) setTermEnd(boot.active_term.end_date)
      setMetrics({
        invoiceCount: invoices.length,
        staffCount: staff.length,
        lockedAssessmentsCount: reports.length > 0 ? assessments.length : 0,
        totalAssessmentsCount: assessments.length,
        reportCardsCount: reports.length,
        payrollRunsCount: runs.length,
      })
    })
    return () => {
      active = false
    }
  }, [])

  const phaseSummary = useMemo(
    () => computeTermPhase(termStart, termEnd),
    [termStart, termEnd]
  )

  useEffect(() => {
    setPhaseTab(phaseSummary.phase)
  }, [phaseSummary.phase])

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Active'),
    [students]
  )

  const checklists = useMemo(
    () =>
      buildTermChecklists({
        activeStudentsCount: activeStudents.length,
        enrolledInPeriodCount: activeStudents.length,
        subjectCount: courses.length,
        timetableCount: Math.max(0, courses.length),
        invoiceCount: metrics.invoiceCount,
        staffCount: metrics.staffCount,
        lockedAssessmentsCount: metrics.lockedAssessmentsCount,
        totalAssessmentsCount: metrics.totalAssessmentsCount,
        reportCardsCount: metrics.reportCardsCount,
        payrollRunsCount: metrics.payrollRunsCount,
      }),
    [activeStudents.length, courses.length, metrics]
  )

  const handleBulkGenerateTermInvoices = async () => {
    if (activeStudents.length === 0) {
      setFeedback({
        type: 'error',
        title: `No active ${terms.learnerPlural.toLowerCase()} to invoice:`,
        details: [`Register ${terms.learnerPlural.toLowerCase()} first before issuing term fee invoices.`],
      })
      return
    }
    setBusyBulkInvoice(true)
    setFeedback(null)
    try {
      const [structures, existingInvoices] = await Promise.all([
        empBridge.listFeeStructures().catch(() => []),
        empBridge.listInvoices().catch(() => []),
      ])
      const alreadyInvoiced = new Set(existingInvoices.map((inv) => inv.student_id))
      const defaultAmount = structures[0]?.amount_minor ?? 450_000
      let issued = 0

      for (const stu of activeStudents) {
        if (alreadyInvoiced.has(stu.id)) continue
        await empBridge.createInvoice({
          student_id: stu.id,
          guardian_id: null,
          due_date: termStart,
          lines: [
            {
              fee_structure_id: structures[0]?.id ?? null,
              description: `${school.currentSession} Tuition & Term Fees (${stu.classLevel})`,
              quantity: 1,
              unit_amount_minor: defaultAmount,
            },
          ],
        })
        issued += 1
      }

      const refreshed = await empBridge.listInvoices().catch(() => [])
      setMetrics((prev) => ({ ...prev, invoiceCount: refreshed.length }))
      setFeedback({
        type: 'success',
        title:
          issued > 0
            ? `Generated ${issued} new term fee invoice(s) for ${school.currentSession}.`
            : `All ${activeStudents.length} active ${terms.learnerPlural.toLowerCase()} already have invoices for ${school.currentSession}.`,
      })
      onNotice(`Term fee invoicing complete (${issued} new invoice(s) issued).`)
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Bulk invoicing failed:',
        details: [err instanceof Error ? err.message : 'Please try again.'],
      })
    } finally {
      setBusyBulkInvoice(false)
    }
  }

  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-4 p-4 sm:p-5">
        <SurfaceCardHeader
          title="Term Lifecycle Control Center"
          subtitle={`${school.currentSession} · ${termStart} to ${termEnd} · Clear guide for Beginning, Middle, and End of Term`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[var(--color-accent-soft)] px-3 py-1 text-xs font-bold text-[var(--color-accent)]">
                Week {phaseSummary.currentWeek} of {phaseSummary.totalWeeks} · {phaseSummary.phaseLabel}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busyBulkInvoice}
                onClick={() => void handleBulkGenerateTermInvoices()}
              >
                <Receipt className="h-3.5 w-3.5" />
                {busyBulkInvoice ? 'Issuing Invoices...' : 'Issue Term Invoices (All Active)'}
              </Button>
            </div>
          }
        />

        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
          <div
            className="h-full rounded-full bg-[var(--color-accent)] transition-all"
            style={{ width: `${phaseSummary.progressPct}%` }}
          />
        </div>

        <FormFeedbackBanner feedback={feedback} />

        <Tabs value={phaseTab} onValueChange={(v) => setPhaseTab(v as TermPhase)}>
          <TabsList className="border-b-0 pb-0" aria-label="Term lifecycle phases">
            <TabsTrigger value="beginning">1. Beginning of Term (Weeks 1–2)</TabsTrigger>
            <TabsTrigger value="middle">2. Middle of Term</TabsTrigger>
            <TabsTrigger value="end">3. End of Term &amp; Closure</TabsTrigger>
          </TabsList>

          {(['beginning', 'middle', 'end'] as const).map((phase) => {
            const items = checklists.filter((i) => i.phase === phase)
            return (
              <TabsContent key={phase} value={phase} className="mt-4 space-y-2.5">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-start gap-3">
                      {item.status === 'done' ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                      ) : item.status === 'attention' ? (
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                      ) : (
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-muted)]" />
                      )}
                      <div className="space-y-0.5 text-xs">
                        <p className="font-semibold text-[var(--color-ink)]">{item.title}</p>
                        <p className="text-[var(--color-body)]">{item.detail}</p>
                        <p className="text-[11px] text-[var(--color-muted)]">
                          Output: <strong>{item.outputSummary}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase',
                          item.status === 'done'
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : item.status === 'attention'
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : 'bg-[var(--color-surface-muted)] text-[var(--color-muted)]'
                        )}
                      >
                        {item.status === 'done'
                          ? 'Done'
                          : item.status === 'attention'
                            ? 'Action Needed'
                            : 'Pending'}
                      </span>
                      {onNavigate && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2.5 text-[11px]"
                          onClick={() => onNavigate(item.targetNav)}
                        >
                          {item.actionLabel}
                          <ArrowRight className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </TabsContent>
            )
          })}
        </Tabs>
      </SurfaceCard>
    </div>
  )
}

export function TermPhaseBanner({
  onOpenTermCenter,
}: {
  onOpenTermCenter: () => void
}) {
  const { school } = useSchoolConfig()
  const phase = computeTermPhase('2026-02-02', '2026-05-01')

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-accent)]/25 bg-[var(--color-accent-soft)] px-4 py-2.5 text-xs">
      <div className="flex items-center gap-2.5">
        <CalendarRange className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
        <span>
          <strong className="text-[var(--color-ink)]">{school.currentSession}</strong> ·{' '}
          <span className="font-semibold text-[var(--color-accent)]">
            Week {phase.currentWeek} of {phase.totalWeeks} ({phase.phaseLabel})
          </span>{' '}
          — Track beginning, mid-term, and end-of-term actions.
        </span>
      </div>
      <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" onClick={onOpenTermCenter}>
        Open Term Lifecycle
      </Button>
    </div>
  )
}
