export interface PayrollRulesConfig {
  enablePaye: boolean
  enableNssf: boolean
  enableLst: boolean
  nssfEmployeePct: number
  nssfEmployerPct: number
  workingDaysPerMonth: number
  payDayOfMonth: number
  requireDirectorApproval: boolean
}

export const DEFAULT_UGANDA_PAYROLL_RULES: PayrollRulesConfig = {
  enablePaye: true,
  enableNssf: true,
  enableLst: true,
  nssfEmployeePct: 5,
  nssfEmployerPct: 10,
  workingDaysPerMonth: 22,
  payDayOfMonth: 28,
  requireDirectorApproval: true,
}

export type PayrollRunStatus = 'draft' | 'approved' | 'paid' | 'closed'

export interface PayrollStaffInput {
  staffId: string
  employeeNo: string
  staffName: string
  role: string
  department: string
  baseSalary: number
  allowances: number
  unpaidAbsenceDays: number
  bonus: number
  loanDeduction: number
  otherDeductions: number
  adjustmentReason?: string
}

export interface CalculatedPayrollLine extends PayrollStaffInput {
  grossPay: number
  absenceDeduction: number
  nssfEmployee: number
  nssfEmployer: number
  paye: number
  lst: number
  totalDeductions: number
  netPay: number
}

/**
 * Computes monthly Uganda URA resident PAYE tax on chargeable monthly income.
 */
export function computeUgandaMonthlyPaye(grossPay: number): number {
  const g = Math.max(0, grossPay)
  if (g <= 235_000) return 0
  if (g <= 335_000) return Math.round((g - 235_000) * 0.1)
  if (g <= 410_000) return Math.round(10_000 + (g - 335_000) * 0.2)
  const baseTax = 25_000 + (g - 410_000) * 0.3
  const surcharge = g > 10_000_000 ? (g - 10_000_000) * 0.1 : 0
  return Math.round(baseTax + surcharge)
}

/**
 * Estimates monthly pro-rated Local Service Tax (annual Uganda bracket / 12).
 */
export function computeMonthlyLst(grossPay: number): number {
  const g = Math.max(0, grossPay)
  if (g < 100_000) return 0
  if (g < 200_000) return 417
  if (g < 300_000) return 833
  if (g < 400_000) return 1_667
  if (g < 500_000) return 2_500
  if (g < 700_000) return 3_750
  if (g < 1_000_000) return 5_833
  return 8_333
}

export function calculatePayrollLine(
  input: PayrollStaffInput,
  rules: PayrollRulesConfig = DEFAULT_UGANDA_PAYROLL_RULES
): CalculatedPayrollLine {
  const workingDays = Math.max(1, rules.workingDaysPerMonth || 22)
  const grossPay = Math.max(0, Math.round(input.baseSalary + input.allowances + input.bonus))
  const absenceDeduction =
    input.unpaidAbsenceDays > 0
      ? Math.round((Math.max(0, input.baseSalary) / workingDays) * input.unpaidAbsenceDays)
      : 0

  const taxableGross = Math.max(0, grossPay - absenceDeduction)
  const nssfEmployee = rules.enableNssf
    ? Math.round((taxableGross * Math.max(0, rules.nssfEmployeePct)) / 100)
    : 0
  const nssfEmployer = rules.enableNssf
    ? Math.round((taxableGross * Math.max(0, rules.nssfEmployerPct)) / 100)
    : 0
  const paye = rules.enablePaye ? computeUgandaMonthlyPaye(taxableGross) : 0
  const lst = rules.enableLst ? computeMonthlyLst(taxableGross) : 0

  const totalDeductions =
    absenceDeduction +
    nssfEmployee +
    paye +
    lst +
    Math.max(0, Math.round(input.loanDeduction)) +
    Math.max(0, Math.round(input.otherDeductions))

  const netPay = Math.max(0, grossPay - totalDeductions)

  return {
    ...input,
    grossPay,
    absenceDeduction,
    nssfEmployee,
    nssfEmployer,
    paye,
    lst,
    totalDeductions,
    netPay,
  }
}

export interface PayrollRunTotals {
  staffCount: number
  totalGross: number
  totalPaye: number
  totalNssfEmployee: number
  totalNssfEmployer: number
  totalLst: number
  totalOtherDeductions: number
  totalNet: number
}

export function summarizePayrollRun(lines: CalculatedPayrollLine[]): PayrollRunTotals {
  return lines.reduce<PayrollRunTotals>(
    (acc, line) => ({
      staffCount: acc.staffCount + 1,
      totalGross: acc.totalGross + line.grossPay,
      totalPaye: acc.totalPaye + line.paye,
      totalNssfEmployee: acc.totalNssfEmployee + line.nssfEmployee,
      totalNssfEmployer: acc.totalNssfEmployer + line.nssfEmployer,
      totalLst: acc.totalLst + line.lst,
      totalOtherDeductions:
        acc.totalOtherDeductions + line.absenceDeduction + line.loanDeduction + line.otherDeductions,
      totalNet: acc.totalNet + line.netPay,
    }),
    {
      staffCount: 0,
      totalGross: 0,
      totalPaye: 0,
      totalNssfEmployee: 0,
      totalNssfEmployer: 0,
      totalLst: 0,
      totalOtherDeductions: 0,
      totalNet: 0,
    }
  )
}
