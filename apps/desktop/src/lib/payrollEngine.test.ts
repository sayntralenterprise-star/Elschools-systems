import { describe, expect, it } from 'vitest'
import {
  calculatePayrollLine,
  computeUgandaMonthlyPaye,
  DEFAULT_UGANDA_PAYROLL_RULES,
  summarizePayrollRun,
} from './payrollEngine'

describe('payrollEngine', () => {
  it('computes Uganda monthly PAYE brackets accurately', () => {
    expect(computeUgandaMonthlyPaye(200_000)).toBe(0)
    expect(computeUgandaMonthlyPaye(300_000)).toBe(6_500)
    expect(computeUgandaMonthlyPaye(400_000)).toBe(23_000)
    expect(computeUgandaMonthlyPaye(1_000_000)).toBe(202_000)
  })

  it('calculates net pay with NSSF, PAYE, LST, and unpaid absence deduction', () => {
    const line = calculatePayrollLine(
      {
        staffId: 'stf-1',
        employeeNo: 'LM-TCH-001',
        staffName: 'Sarah Namukasa',
        role: 'Senior Teacher',
        department: 'Science',
        baseSalary: 1_100_000,
        allowances: 200_000,
        unpaidAbsenceDays: 2,
        bonus: 0,
        loanDeduction: 50_000,
        otherDeductions: 0,
      },
      DEFAULT_UGANDA_PAYROLL_RULES
    )

    expect(line.grossPay).toBe(1_300_000)
    expect(line.absenceDeduction).toBe(100_000)
    expect(line.nssfEmployee).toBe(60_000) // 5% of 1,200,000
    expect(line.nssfEmployer).toBe(120_000) // 10% of 1,200,000
    expect(line.paye).toBe(262_000) // 25,000 + 30% of (1,200,000 - 410,000)
    expect(line.netPay).toBe(1_300_000 - line.totalDeductions)
  })

  it('summarizes payroll run totals', () => {
    const lineA = calculatePayrollLine({
      staffId: 's1',
      employeeNo: 'E1',
      staffName: 'A',
      role: 'Teacher',
      department: 'Arts',
      baseSalary: 800_000,
      allowances: 100_000,
      unpaidAbsenceDays: 0,
      bonus: 0,
      loanDeduction: 0,
      otherDeductions: 0,
    })
    const totals = summarizePayrollRun([lineA])
    expect(totals.staffCount).toBe(1)
    expect(totals.totalGross).toBe(900_000)
    expect(totals.totalNet).toBe(lineA.netPay)
  })
})
