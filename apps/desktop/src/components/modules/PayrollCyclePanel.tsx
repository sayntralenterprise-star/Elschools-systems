import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Banknote,
  Calculator,
  CheckCircle2,
  FileText,
  Lock,
  Pencil,
  ShieldCheck,
  Wallet,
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
import { FormFeedbackBanner, type FormFeedbackState } from '@/components/ui/form-feedback'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import {
  SlideOver,
  SlideOverContent,
  SlideOverDescription,
  SlideOverHeader,
  SlideOverTitle,
} from '@/components/ui/slide-over'
import { SurfaceCard, SurfaceCardHeader } from '@/components/ui/surface-card'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { StaffMember } from '@/data/mockSchoolCore'
import { exportDocument } from '@/lib/exportEngine'
import {
  calculatePayrollLine,
  DEFAULT_UGANDA_PAYROLL_RULES,
  summarizePayrollRun,
  type CalculatedPayrollLine,
  type PayrollRulesConfig,
} from '@/lib/payrollEngine'
import { buildMonthlyStaffSummary } from '@/lib/staffAttendanceEngine'
import { cn } from '@/lib/utils'
import { empBridge } from '@/services/empBridge'
import type { PayrollLineView, PayrollRunView } from '@/services/ipc'

interface PayrollCyclePanelProps {
  staff: StaffMember[]
  rules?: PayrollRulesConfig
  onEditCompensation: (member: StaffMember) => void
  onNotice: (message: string) => void
}

const RUN_STATUS_STYLE: Record<string, string> = {
  draft: 'bg-[#FEF3C7] text-[#B45309]',
  approved: 'bg-[#DBEAFE] text-[#1D4ED8]',
  paid: 'bg-[#DCFCE7] text-[#15803D]',
  closed: 'bg-[#EDE9FE] text-[#6D28D9]',
}

export function PayrollCyclePanel({
  staff,
  rules: rulesOverride,
  onEditCompensation,
  onNotice,
}: PayrollCyclePanelProps) {
  const { school, formatCurrency } = useSchoolConfig()
  const rules = rulesOverride ?? school.payrollRules ?? DEFAULT_UGANDA_PAYROLL_RULES
  const [periodMonth, setPeriodMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [runs, setRuns] = useState<PayrollRunView[]>([])
  const [lines, setLines] = useState<PayrollLineView[]>([])
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<FormFeedbackState | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<'Bank Transfer' | 'Mobile Money' | 'Cash'>('Bank Transfer')

  // Adjust line modal state
  const [adjustTarget, setAdjustTarget] = useState<PayrollLineView | null>(null)
  const [adjBonus, setAdjBonus] = useState(0)
  const [adjLoan, setAdjLoan] = useState(0)
  const [adjOther, setAdjOther] = useState(0)
  const [adjReason, setAdjReason] = useState('')

  // Payslip preview slide-over
  const [payslipLine, setPayslipLine] = useState<PayrollLineView | null>(null)

  const currentRun = useMemo(
    () => runs.find((r) => r.period_month === periodMonth) ?? null,
    [runs, periodMonth]
  )

  const loadRunsAndLines = useCallback(async () => {
    const allRuns = await empBridge.payrollListRuns().catch(() => [])
    setRuns(allRuns)
    const match = allRuns.find((r) => r.period_month === periodMonth)
    if (match) {
      const runLines = await empBridge.payrollListLines(match.id).catch(() => [])
      setLines(runLines)
    } else {
      setLines([])
    }
  }, [periodMonth])

  useEffect(() => {
    void loadRunsAndLines()
  }, [loadRunsAndLines])

  const handleCalculateDraft = async () => {
    if (staff.length === 0) {
      setFeedback({
        type: 'error',
        title: 'No staff available for payroll:',
        details: ['Add active staff members in Staff & Workload before running payroll.'],
      })
      return
    }
    setBusy(true)
    setFeedback(null)
    try {
      const monthAtt = await empBridge.listStaffAttendance(periodMonth).catch(() => [])
      const existingByStaff = new Map(lines.map((l) => [l.staff_id, l]))

      const computedLines: CalculatedPayrollLine[] = staff.map((m) => {
        const attSum = buildMonthlyStaffSummary(m.id, monthAtt, periodMonth)
        const prev = existingByStaff.get(m.id)
        return calculatePayrollLine(
          {
            staffId: m.id,
            employeeNo: m.employeeNo,
            staffName: m.name,
            role: m.role,
            department: m.department,
            baseSalary: m.baseSalary,
            allowances: m.allowances,
            unpaidAbsenceDays: attSum.unpaidAbsenceDays,
            bonus: prev?.bonus_minor ?? 0,
            loanDeduction: prev?.loan_deduction_minor ?? 0,
            otherDeductions: prev?.other_deductions_minor ?? 0,
            adjustmentReason: prev?.adjustment_reason ?? undefined,
          },
          rules
        )
      })

      await empBridge.payrollSaveDraftRun(
        periodMonth,
        computedLines.map((c) => ({
          staff_id: c.staffId,
          staff_no: c.employeeNo,
          staff_name: c.staffName,
          role_title: c.role,
          department: c.department,
          base_salary_minor: c.baseSalary,
          allowances_minor: c.allowances,
          bonus_minor: c.bonus,
          unpaid_absence_days: c.unpaidAbsenceDays,
          absence_deduction_minor: c.absenceDeduction,
          paye_minor: c.paye,
          nssf_employee_minor: c.nssfEmployee,
          nssf_employer_minor: c.nssfEmployer,
          lst_minor: c.lst,
          loan_deduction_minor: c.loanDeduction,
          other_deductions_minor: c.otherDeductions,
          gross_pay_minor: c.grossPay,
          net_pay_minor: c.netPay,
          adjustment_reason: c.adjustmentReason ?? null,
        }))
      )

      await loadRunsAndLines()
      setFeedback({
        type: 'success',
        title: `Calculated draft payroll for ${periodMonth} (${computedLines.length} staff). Attendance absences and statutory deductions applied.`,
      })
      onNotice(`Payroll draft calculated for ${periodMonth} (${computedLines.length} staff).`)
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Could not calculate payroll:',
        details: [err instanceof Error ? err.message : 'Please try again.'],
      })
    } finally {
      setBusy(false)
    }
  }

  const handleSaveAdjustment = async () => {
    if (!adjustTarget || !currentRun || currentRun.status !== 'draft') return
    if (!adjReason.trim()) {
      setFeedback({
        type: 'error',
        title: 'Adjustment reason required:',
        details: ['Enter why bonus, loan, or deductions were modified.'],
      })
      return
    }
    setBusy(true)
    try {
      const updated = lines.map((l) => {
        if (l.id !== adjustTarget.id) return l
        const calc = calculatePayrollLine(
          {
            staffId: l.staff_id,
            employeeNo: l.staff_no,
            staffName: l.staff_name,
            role: l.role_title,
            department: l.department,
            baseSalary: l.base_salary_minor,
            allowances: l.allowances_minor,
            unpaidAbsenceDays: l.unpaid_absence_days,
            bonus: Math.max(0, Number(adjBonus) || 0),
            loanDeduction: Math.max(0, Number(adjLoan) || 0),
            otherDeductions: Math.max(0, Number(adjOther) || 0),
            adjustmentReason: adjReason.trim(),
          },
          rules
        )
        return {
          ...l,
          bonus_minor: calc.bonus,
          loan_deduction_minor: calc.loanDeduction,
          other_deductions_minor: calc.otherDeductions,
          paye_minor: calc.paye,
          nssf_employee_minor: calc.nssfEmployee,
          nssf_employer_minor: calc.nssfEmployer,
          lst_minor: calc.lst,
          gross_pay_minor: calc.grossPay,
          net_pay_minor: calc.netPay,
          adjustment_reason: adjReason.trim(),
        }
      })

      await empBridge.payrollSaveDraftRun(
        periodMonth,
        updated.map(({ id: _id, payroll_run_id: _rid, ...rest }) => rest)
      )
      setAdjustTarget(null)
      await loadRunsAndLines()
      setFeedback({
        type: 'success',
        title: `Updated payroll adjustment for ${adjustTarget.staff_name}.`,
      })
    } finally {
      setBusy(false)
    }
  }

  const handleApproveRun = async () => {
    if (!currentRun) return
    setBusy(true)
    setFeedback(null)
    try {
      await empBridge.payrollApproveRun(currentRun.id)
      await loadRunsAndLines()
      setFeedback({
        type: 'success',
        title: `Payroll run for ${periodMonth} approved and locked. Ready for disbursement.`,
      })
      onNotice(`Approved payroll for ${periodMonth}.`)
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Approval failed:',
        details: [err instanceof Error ? err.message : 'Please try again.'],
      })
    } finally {
      setBusy(false)
    }
  }

  const handleMarkPaid = async () => {
    if (!currentRun) return
    setBusy(true)
    setFeedback(null)
    try {
      await empBridge.payrollMarkPaid(currentRun.id, paymentMethod)
      await loadRunsAndLines()
      setFeedback({
        type: 'success',
        title: `Marked ${periodMonth} payroll as Paid via ${paymentMethod} and posted expense to Finance.`,
      })
      onNotice(`Paid ${periodMonth} payroll (${paymentMethod}) — posted to Finance expenses.`)
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Disbursement failed:',
        details: [err instanceof Error ? err.message : 'Please try again.'],
      })
    } finally {
      setBusy(false)
    }
  }

  const handleClosePeriod = async () => {
    if (!currentRun) return
    setBusy(true)
    setFeedback(null)
    try {
      await empBridge.payrollCloseRun(currentRun.id)
      await loadRunsAndLines()
      setFeedback({
        type: 'success',
        title: `Payroll period ${periodMonth} is now Closed & archived.`,
      })
      onNotice(`Closed payroll period ${periodMonth}.`)
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Close period failed:',
        details: [err instanceof Error ? err.message : 'Please try again.'],
      })
    } finally {
      setBusy(false)
    }
  }

  const totals = useMemo(() => {
    const mapped: CalculatedPayrollLine[] = lines.map((l) => ({
      staffId: l.staff_id,
      employeeNo: l.staff_no,
      staffName: l.staff_name,
      role: l.role_title,
      department: l.department,
      baseSalary: l.base_salary_minor,
      allowances: l.allowances_minor,
      unpaidAbsenceDays: l.unpaid_absence_days,
      bonus: l.bonus_minor,
      loanDeduction: l.loan_deduction_minor,
      otherDeductions: l.other_deductions_minor,
      grossPay: l.gross_pay_minor,
      absenceDeduction: l.absence_deduction_minor,
      nssfEmployee: l.nssf_employee_minor,
      nssfEmployer: l.nssf_employer_minor,
      paye: l.paye_minor,
      lst: l.lst_minor,
      totalDeductions: Math.max(0, l.gross_pay_minor - l.net_pay_minor),
      netPay: l.net_pay_minor,
    }))
    return summarizePayrollRun(mapped)
  }, [lines])

  const exportPayslip = (line: PayrollLineView, format: 'pdf' | 'docx') => {
    const verifyCode = `PAY-${periodMonth}-${line.staff_no}`
    exportDocument(
      {
        filenameBase: `payslip-${line.staff_no}-${periodMonth}`,
        title: `${school.schoolName} — Official Staff Payslip`,
        subtitle: `Pay Period: ${periodMonth} · Verification: ${verifyCode}`,
        sheetName: 'Payslip',
        sections: [
          {
            heading: `${line.staff_name} (${line.staff_no})`,
            meta: [
              { label: 'Role', value: line.role_title },
              { label: 'Department', value: line.department },
              { label: 'Status', value: (currentRun?.status ?? 'draft').toUpperCase() },
            ],
            headers: ['Component', 'Amount'],
            rows: [
              ['Base Salary', formatCurrency(line.base_salary_minor)],
              ['Allowances', formatCurrency(line.allowances_minor)],
              ['Bonus / Overtime', formatCurrency(line.bonus_minor)],
              ['Gross Pay', formatCurrency(line.gross_pay_minor)],
              ['Absence Deduction', `-${formatCurrency(line.absence_deduction_minor)}`],
              ['PAYE (URA)', `-${formatCurrency(line.paye_minor)}`],
              ['NSSF Employee (5%)', `-${formatCurrency(line.nssf_employee_minor)}`],
              ['Local Service Tax', `-${formatCurrency(line.lst_minor)}`],
              ['Loan / Advance', `-${formatCurrency(line.loan_deduction_minor)}`],
              ['Other Deductions', `-${formatCurrency(line.other_deductions_minor)}`],
              ['NET PAY', formatCurrency(line.net_pay_minor)],
              ['Employer NSSF Contribution (10%)', formatCurrency(line.nssf_employer_minor)],
            ],
          },
        ],
      },
      format
    )
    onNotice(`Exported payslip for ${line.staff_name} (${periodMonth}) as ${format.toUpperCase()}.`)
  }

  return (
    <div className="space-y-4">
      <KpiCardGrid ariaLabel="Payroll cycle totals">
        <KpiCard
          label="Gross Payroll"
          value={formatCurrency(totals.totalGross)}
          helper={`${totals.staffCount} staff in ${periodMonth}`}
          icon={Banknote}
          tone="blue"
        />
        <KpiCard
          label="Net Payable"
          value={formatCurrency(totals.totalNet)}
          helper={currentRun ? `Status: ${currentRun.status.toUpperCase()}` : 'Not calculated yet'}
          icon={Wallet}
          tone="emerald"
        />
        <KpiCard
          label="Statutory (PAYE + LST)"
          value={formatCurrency(totals.totalPaye + totals.totalLst)}
          helper={`PAYE ${formatCurrency(totals.totalPaye)} · LST ${formatCurrency(totals.totalLst)}`}
          icon={ShieldCheck}
          tone="amber"
        />
        <KpiCard
          label="NSSF Total (15%)"
          value={formatCurrency(totals.totalNssfEmployee + totals.totalNssfEmployer)}
          helper={`5% Emp ${formatCurrency(totals.totalNssfEmployee)} · 10% School ${formatCurrency(totals.totalNssfEmployer)}`}
          icon={FileText}
          tone="violet"
        />
      </KpiCardGrid>

      <SurfaceCard className="space-y-4 p-4 sm:p-5">
        <SurfaceCardHeader
          title="Monthly Payroll Cycle"
          subtitle="Open period -> Calculate from Staff Attendance -> Review/Adjust -> Approve -> Pay (posts Finance Expense) -> Payslips & Close."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                aria-label="Payroll month"
                value={periodMonth}
                onChange={(e) => setPeriodMonth(e.target.value)}
                className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
              />
              {(!currentRun || currentRun.status === 'draft') && (
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  disabled={busy}
                  onClick={() => void handleCalculateDraft()}
                >
                  <Calculator className="h-3.5 w-3.5" />
                  {currentRun ? 'Recalculate Draft' : 'Calculate Draft Run'}
                </Button>
              )}
              {currentRun?.status === 'draft' && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void handleApproveRun()}
                >
                  <Lock className="h-3.5 w-3.5" />
                  Approve &amp; Lock
                </Button>
              )}
              {currentRun?.status === 'approved' && (
                <>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as 'Bank Transfer' | 'Mobile Money' | 'Cash')
                    }
                    className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                  >
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Mobile Money">Mobile Money</option>
                    <option value="Cash">Cash</option>
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={busy}
                    onClick={() => void handleMarkPaid()}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Paid &amp; Post Expense
                  </Button>
                </>
              )}
              {currentRun?.status === 'paid' && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void handleClosePeriod()}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Close Period
                </Button>
              )}
            </div>
          }
        />

        {currentRun && (
          <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-3 py-2 text-xs">
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase',
                RUN_STATUS_STYLE[currentRun.status] ?? ''
              )}
            >
              {currentRun.status}
            </span>
            <span className="text-[var(--color-body)]">
              Period <strong>{currentRun.period_month}</strong> · {currentRun.line_count} staff
              {currentRun.approved_at ? ` · Approved ${currentRun.approved_at.slice(0, 10)}` : ''}
              {currentRun.paid_at ? ` · Paid (${currentRun.payment_method})` : ''}
              {currentRun.closed_at ? ` · Closed` : ''}
            </span>
          </div>
        )}

        <FormFeedbackBanner feedback={feedback} />

        <DataTableShell>
          <DataTable>
            <DataTableHead>
              <DataTableTh>Staff Member</DataTableTh>
              <DataTableTh>Gross Pay</DataTableTh>
              <DataTableTh>PAYE / NSSF / LST</DataTableTh>
              <DataTableTh>Other Ded.</DataTableTh>
              <DataTableTh align="right">Net Pay</DataTableTh>
              <DataTableTh align="right">Actions</DataTableTh>
            </DataTableHead>
            <tbody>
              {lines.map((l) => {
                const statutory = l.paye_minor + l.nssf_employee_minor + l.lst_minor
                const other = l.absence_deduction_minor + l.loan_deduction_minor + l.other_deductions_minor
                const staffRec = staff.find((s) => s.id === l.staff_id)
                return (
                  <DataTableRow key={l.id}>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-[var(--color-ink)]">{l.staff_name}</p>
                      <p className="text-[11px] text-[var(--color-muted)]">
                        {l.staff_no} · {l.role_title}
                        {l.unpaid_absence_days > 0 ? ` · ${l.unpaid_absence_days}d absent` : ''}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-xs">
                      {formatCurrency(l.gross_pay_minor)}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-xs text-[var(--color-body)]">
                      {formatCurrency(statutory)}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-xs text-[var(--color-body)]">
                      {formatCurrency(other)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-xs font-bold text-[var(--color-accent)]">
                      {formatCurrency(l.net_pay_minor)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1">
                        {currentRun?.status === 'draft' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-[11px]"
                            onClick={() => {
                              setAdjustTarget(l)
                              setAdjBonus(l.bonus_minor)
                              setAdjLoan(l.loan_deduction_minor)
                              setAdjOther(l.other_deductions_minor)
                              setAdjReason(l.adjustment_reason ?? '')
                            }}
                          >
                            <Pencil className="h-3 w-3" />
                            Adjust
                          </Button>
                        )}
                        {staffRec && currentRun?.status === 'draft' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-[11px]"
                            onClick={() => onEditCompensation(staffRec)}
                          >
                            Base Pay
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => setPayslipLine(l)}
                        >
                          <FileText className="h-3 w-3" />
                          Payslip
                        </Button>
                      </div>
                    </td>
                  </DataTableRow>
                )
              })}
              {lines.length === 0 && (
                <DataTableEmpty
                  colSpan={6}
                  icon={Calculator}
                  message={`No payroll run calculated for ${periodMonth} yet.`}
                  description='Click "Calculate Draft Run" above to compute pay, attendance deductions, PAYE, NSSF, and LST.'
                />
              )}
            </tbody>
          </DataTable>
        </DataTableShell>
      </SurfaceCard>

      {/* Adjust Line Modal */}
      <Dialog open={Boolean(adjustTarget)} onOpenChange={(open) => !open && setAdjustTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust Payroll Line</DialogTitle>
            <DialogDescription>
              {adjustTarget?.staff_name} ({periodMonth}). Statutory deductions recalculate automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-medium">Bonus / Overtime</label>
              <input
                type="number"
                min={0}
                value={adjBonus}
                onChange={(e) => setAdjBonus(Number(e.target.value))}
                className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Loan / Salary Advance Recovery</label>
              <input
                type="number"
                min={0}
                value={adjLoan}
                onChange={(e) => setAdjLoan(Number(e.target.value))}
                className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Other Deductions</label>
              <input
                type="number"
                min={0}
                value={adjOther}
                onChange={(e) => setAdjOther(Number(e.target.value))}
                className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Adjustment Reason *</label>
              <input
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                placeholder="e.g. Exam marking allowance + SACCO loan"
                className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setAdjustTarget(null)}>
                Cancel
              </Button>
              <Button type="button" size="sm" variant="primary" onClick={() => void handleSaveAdjustment()}>
                Save Adjustment
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Payslip Slide-Over */}
      <SlideOver open={Boolean(payslipLine)} onOpenChange={(open) => !open && setPayslipLine(null)}>
        <SlideOverContent size="md">
          <SlideOverHeader>
            <SlideOverTitle>Staff Payslip — {payslipLine?.staff_name}</SlideOverTitle>
            <SlideOverDescription>
              {school.schoolName} · Period {periodMonth} · ID {payslipLine?.staff_no}
            </SlideOverDescription>
          </SlideOverHeader>
          {payslipLine && (
            <div className="space-y-4 text-xs">
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-stripe)] p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-[var(--color-muted)]">Base Salary</span>
                  <span className="font-semibold">{formatCurrency(payslipLine.base_salary_minor)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-muted)]">Allowances</span>
                  <span className="font-semibold">{formatCurrency(payslipLine.allowances_minor)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-muted)]">Bonus / Overtime</span>
                  <span className="font-semibold">{formatCurrency(payslipLine.bonus_minor)}</span>
                </div>
                <div className="flex justify-between border-t border-[var(--color-border)] pt-2 font-bold">
                  <span>Gross Pay</span>
                  <span>{formatCurrency(payslipLine.gross_pay_minor)}</span>
                </div>
                <div className="flex justify-between text-[#B91C1C]">
                  <span>PAYE (URA)</span>
                  <span>-{formatCurrency(payslipLine.paye_minor)}</span>
                </div>
                <div className="flex justify-between text-[#B91C1C]">
                  <span>NSSF Employee (5%)</span>
                  <span>-{formatCurrency(payslipLine.nssf_employee_minor)}</span>
                </div>
                <div className="flex justify-between text-[#B91C1C]">
                  <span>Local Service Tax</span>
                  <span>-{formatCurrency(payslipLine.lst_minor)}</span>
                </div>
                <div className="flex justify-between text-[#B91C1C]">
                  <span>Absence / Loan / Other</span>
                  <span>
                    -
                    {formatCurrency(
                      payslipLine.absence_deduction_minor +
                        payslipLine.loan_deduction_minor +
                        payslipLine.other_deductions_minor
                    )}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[var(--color-border)] pt-2 text-sm font-bold text-[var(--color-accent)]">
                  <span>NET PAY</span>
                  <span>{formatCurrency(payslipLine.net_pay_minor)}</span>
                </div>
              </div>

              {school.stampUrl && (
                <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-3">
                  <span className="text-[11px] text-[var(--color-muted)]">
                    Official School Stamp &amp; Verification: PAY-{periodMonth}-{payslipLine.staff_no}
                  </span>
                  <img
                    src={school.stampUrl}
                    alt="Official stamp"
                    className="h-12 w-12 object-contain"
                  />
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => exportPayslip(payslipLine, 'docx')}
                >
                  Export Word
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => exportPayslip(payslipLine, 'pdf')}
                >
                  Export PDF
                </Button>
              </div>
            </div>
          )}
        </SlideOverContent>
      </SlideOver>
    </div>
  )
}
