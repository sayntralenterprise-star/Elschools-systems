import type { SidebarItemId } from '@/data/mockAttendance'

export type TermPhase = 'beginning' | 'middle' | 'end'

export interface TermPhaseSummary {
  phase: TermPhase
  phaseLabel: string
  currentWeek: number
  totalWeeks: number
  progressPct: number
}

export function computeTermPhase(
  startDateIso: string,
  endDateIso: string,
  referenceDateIso = new Date().toISOString().slice(0, 10)
): TermPhaseSummary {
  const startMs = Date.parse(startDateIso)
  const endMs = Date.parse(endDateIso)
  const refMs = Date.parse(referenceDateIso)

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return {
      phase: 'beginning',
      phaseLabel: 'Beginning of Term',
      currentWeek: 1,
      totalWeeks: 13,
      progressPct: 8,
    }
  }

  const msPerWeek = 7 * 24 * 60 * 60 * 1000
  const totalWeeks = Math.max(4, Math.ceil((endMs - startMs) / msPerWeek))
  const elapsedWeeks = Math.floor((refMs - startMs) / msPerWeek) + 1
  const currentWeek = Math.min(totalWeeks, Math.max(1, elapsedWeeks))
  const progressPct = Math.min(100, Math.max(5, Math.round((currentWeek / totalWeeks) * 100)))

  if (currentWeek <= 2) {
    return {
      phase: 'beginning',
      phaseLabel: 'Beginning of Term',
      currentWeek,
      totalWeeks,
      progressPct,
    }
  }
  if (currentWeek >= totalWeeks - 1) {
    return {
      phase: 'end',
      phaseLabel: 'End of Term',
      currentWeek,
      totalWeeks,
      progressPct,
    }
  }
  return {
    phase: 'middle',
    phaseLabel: 'Mid-Term',
    currentWeek,
    totalWeeks,
    progressPct,
  }
}

export interface TermChecklistItem {
  id: string
  phase: TermPhase
  title: string
  detail: string
  outputSummary: string
  status: 'done' | 'pending' | 'attention'
  targetNav: SidebarItemId
  actionLabel: string
}

export interface TermChecklistContext {
  activeStudentsCount: number
  enrolledInPeriodCount: number
  subjectCount: number
  timetableCount: number
  invoiceCount: number
  staffCount: number
  lockedAssessmentsCount: number
  totalAssessmentsCount: number
  reportCardsCount: number
  payrollRunsCount: number
}

export function buildTermChecklists(ctx: TermChecklistContext): TermChecklistItem[] {
  return [
    // Beginning of Term
    {
      id: 'beg-enrol',
      phase: 'beginning',
      title: 'Confirm term enrolments & rollover returning learners',
      detail: `${ctx.enrolledInPeriodCount} of ${ctx.activeStudentsCount} active learners enrolled for this term.`,
      outputSummary: 'Active class & subject rosters',
      status:
        ctx.activeStudentsCount > 0 && ctx.enrolledInPeriodCount >= ctx.activeStudentsCount
          ? 'done'
          : 'pending',
      targetNav: 'students',
      actionLabel: 'Open Students',
    },
    {
      id: 'beg-subjects',
      phase: 'beginning',
      title: 'Assign subjects & teachers for each class',
      detail: `${ctx.subjectCount} subjects configured; ${ctx.timetableCount} timetable slots scheduled.`,
      outputSummary: 'Subject allocations & live timetable',
      status: ctx.subjectCount > 0 && ctx.timetableCount > 0 ? 'done' : 'pending',
      targetNav: 'timetable',
      actionLabel: 'Open Timetable',
    },
    {
      id: 'beg-invoices',
      phase: 'beginning',
      title: 'Issue term fee invoices & carry forward balances',
      detail: `${ctx.invoiceCount} fee invoice(s) issued for the active period.`,
      outputSummary: 'Opening fee balances & parent statements',
      status: ctx.invoiceCount > 0 ? 'done' : 'attention',
      targetNav: 'fees-collection',
      actionLabel: 'Open Fees',
    },
    {
      id: 'beg-rollcall',
      phase: 'beginning',
      title: 'Open student reporting roll call & staff check-in station',
      detail: `Track who has reported for the term across ${ctx.activeStudentsCount} learners and ${ctx.staffCount} staff.`,
      outputSummary: 'Reporting vs expected attendance board',
      status: ctx.activeStudentsCount > 0 ? 'done' : 'pending',
      targetNav: 'attendance',
      actionLabel: 'Open Roll Call',
    },

    // Middle of Term
    {
      id: 'mid-ca',
      phase: 'middle',
      title: 'Record Beginning/Mid-Term (BOT/MOT) continuous assessment marks',
      detail: `${ctx.totalAssessmentsCount} assessment(s) logged (${ctx.lockedAssessmentsCount} locked).`,
      outputSummary: 'Marks submission progress per teacher',
      status: ctx.totalAssessmentsCount > 0 ? 'done' : 'pending',
      targetNav: 'exam',
      actionLabel: 'Open Exams',
    },
    {
      id: 'mid-attendance',
      phase: 'middle',
      title: 'Monitor daily attendance & absentee guardian follow-up',
      detail: 'Daily morning/afternoon roll call and staff check-ins.',
      outputSummary: 'Daily availability & absentee alerts',
      status: 'pending',
      targetNav: 'attendance',
      actionLabel: 'Today Board',
    },
    {
      id: 'mid-payroll',
      phase: 'middle',
      title: 'Run monthly staff payroll & disburse salaries',
      detail: `${ctx.payrollRunsCount} payroll run(s) recorded.`,
      outputSummary: 'Approved payslips & Finance expense entry',
      status: ctx.payrollRunsCount > 0 ? 'done' : 'pending',
      targetNav: 'staff-hr',
      actionLabel: 'Open Payroll',
    },
    {
      id: 'mid-fees',
      phase: 'middle',
      title: 'Track mid-term fee collections & send defaulter reminders',
      detail: 'Reconcile cash, bank, and mobile money receipts.',
      outputSummary: 'Collection rate & updated balances',
      status: ctx.invoiceCount > 0 ? 'done' : 'pending',
      targetNav: 'fees-collection',
      actionLabel: 'Fee Collection',
    },

    // End of Term
    {
      id: 'end-lock',
      phase: 'end',
      title: 'Finalise EOT marks & lock assessments before report generation',
      detail: `${ctx.lockedAssessmentsCount} of ${ctx.totalAssessmentsCount} assessment(s) locked.`,
      outputSummary: 'Tamper-locked term marks & rankings',
      status:
        ctx.totalAssessmentsCount > 0 && ctx.lockedAssessmentsCount === ctx.totalAssessmentsCount
          ? 'done'
          : 'attention',
      targetNav: 'exam',
      actionLabel: 'Lock Marks',
    },
    {
      id: 'end-reports',
      phase: 'end',
      title: 'Generate, stamp & export official student report cards (PDF/PNG)',
      detail: `${ctx.reportCardsCount} report card(s) issued with QR verification.`,
      outputSummary: 'Signed & stamped report cards',
      status: ctx.reportCardsCount > 0 ? 'done' : 'pending',
      targetNav: 'reports',
      actionLabel: 'Report Cards',
    },
    {
      id: 'end-promote',
      phase: 'end',
      title: 'Review promotion / repeat decisions & prepare next term rollover',
      detail: 'Promote eligible learners (Term 3 year-end) or roll over subject allocations.',
      outputSummary: 'Promotion list & next-term readiness',
      status: 'pending',
      targetNav: 'exam',
      actionLabel: 'Promotions',
    },
    {
      id: 'end-backup',
      phase: 'end',
      title: 'Close term & create verified offline backup',
      detail: 'Lock term records and archive encrypted school backup.',
      outputSummary: 'Verified backup & audit closure',
      status: 'pending',
      targetNav: 'platform-ops',
      actionLabel: 'Backup & Restore',
    },
  ]
}
