import { useState, type FormEvent } from 'react'
import { Ban, CheckCircle2, CreditCard, FileSpreadsheet, Plus, Printer, Receipt } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  FEE_STRUCTURES,
  INITIAL_INVOICES,
  INITIAL_PAYMENTS,
  type PaymentRecord,
  type StudentInvoice,
} from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'
import { empBridge } from '@/services/empBridge'

interface ExpenseItem {
  id: string
  category: string
  description: string
  vendor: string
  amount: number
  date: string
  approvedBy: string
}

const INITIAL_EXPENSES: ExpenseItem[] = [
  {
    id: 'EXP-101',
    category: 'Laboratory',
    description: 'Science Lab Reagents & Glassware',
    vendor: 'BioChem Supplies Ltd',
    amount: 2400,
    date: '2025-04-06',
    approvedBy: 'Stevne Zone',
  },
  {
    id: 'EXP-102',
    category: 'Utilities',
    description: 'Campus Electricity & Fiber Internet',
    vendor: 'Metro Power & Grid',
    amount: 1850,
    date: '2025-04-08',
    approvedBy: 'Stevne Zone',
  },
  {
    id: 'EXP-103',
    category: 'Transport',
    description: 'School Bus Route B Servicing',
    vendor: 'Springfield Auto Care',
    amount: 920,
    date: '2025-04-11',
    approvedBy: 'Stevne Zone',
  },
]

export function FeesModule({ onNotice }: { onNotice: (message: string) => void }) {
  const { school, formatCurrency, toDisplayAmount, fromDisplayAmount } = useSchoolConfig()
  const [invoices, setInvoices] = useState<StudentInvoice[]>(INITIAL_INVOICES)
  const [payments, setPayments] = useState<PaymentRecord[]>(INITIAL_PAYMENTS)
  const [expenses, setExpenses] = useState<ExpenseItem[]>(INITIAL_EXPENSES)

  const [payModalInvoice, setPayModalInvoice] = useState<StudentInvoice | null>(null)
  const [payAmount, setPayAmount] = useState('350')
  const [payMethod, setPayMethod] = useState<string>(school.paymentMethods[0] ?? 'Mobile Money')
  const [payRef, setPayRef] = useState('')

  const [expenseOpen, setExpenseOpen] = useState(false)
  const [expCategory, setExpCategory] = useState('Utilities')
  const [expDescription, setExpDescription] = useState('')
  const [expVendor, setExpVendor] = useState('')
  const [expAmount, setExpAmount] = useState('')

  // Immutable Ledger Void-with-Reason (FR-085) & MoMo CSV Matcher (FR-084)
  const [voidTarget, setVoidTarget] = useState<{ kind: 'invoice' | 'payment'; id: string; label: string } | null>(null)
  const [voidReason, setVoidReason] = useState('')
  const [statementCsv, setStatementCsv] = useState('tx_id,amount,date\nMM-774129,1650,2025-04-09\nBNK-884210,1150,2025-04-08\nMTN-UNMATCHED-09,500,2025-04-15')
  const [reconResults, setReconResults] = useState<Array<{ txId: string; amount: string; date: string; status: 'Matched' | 'Unmatched'; receiptNo?: string }>>([])

  const activeInvoices = invoices.filter((i) => i.status !== 'Voided')
  const totalBilled = activeInvoices.reduce((s, i) => s + (i.totalBilled - i.discount), 0)
  const totalCollected = activeInvoices.reduce((s, i) => s + i.amountPaid, 0)
  const totalArrears = Math.max(0, totalBilled - totalCollected)
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0)

  const handleConfirmVoid = (e: FormEvent) => {
    e.preventDefault()
    if (!voidTarget || !voidReason.trim()) return
    const reason = voidReason.trim()
    if (voidTarget.kind === 'invoice') {
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === voidTarget.id ? { ...inv, status: 'Voided', voidReason: reason } : inv))
      )
    } else {
      setPayments((prev) =>
        prev.map((p) => (p.id === voidTarget.id ? { ...p, voided: true, voidReason: reason } : p))
      )
    }
    void empBridge.logAuditEvent('void', voidTarget.kind, voidTarget.id, { reason })
    onNotice(`Voided ${voidTarget.label} with audited reason (FR-085 immutable ledger).`)
    setVoidTarget(null)
    setVoidReason('')
  }

  const handleMatchCsv = () => {
    const lines = statementCsv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.toLowerCase().startsWith('tx_id'))
    const parsed = lines.map((line) => {
      const parts = line.split(',').map((s) => s.trim())
      const txId = parts[0] ?? ''
      const amount = parts[1] ?? '0'
      const date = parts[2] ?? ''
      const match = payments.find(
        (p) => !p.voided && p.reference.toLowerCase() === txId.toLowerCase()
      )
      return {
        txId,
        amount,
        date,
        status: match ? ('Matched' as const) : ('Unmatched' as const),
        receiptNo: match?.receiptNo,
      }
    })
    if (parsed.some((r) => r.status === 'Matched')) {
      const matchedIds = new Set(parsed.filter((r) => r.status === 'Matched').map((r) => r.txId.toLowerCase()))
      setPayments((prev) =>
        prev.map((p) => (matchedIds.has(p.reference.toLowerCase()) ? { ...p, reconciled: true } : p))
      )
    }
    setReconResults(parsed)
    onNotice(`Reconciled ${parsed.filter((r) => r.status === 'Matched').length}/${parsed.length} Mobile Money / Bank transactions.`)
  }

  const handleRecordPayment = (e: FormEvent) => {
    e.preventDefault()
    if (!payModalInvoice) return
    const displayAmt = Math.max(1, Number(payAmount) || 0)
    const baseAmt = fromDisplayAmount(displayAmt)
    const receiptNo = `RCP-${9041 + payments.length}`

    setPayments((prev) => [
      {
        id: `PAY-${prev.length + 1}`,
        receiptNo,
        studentName: payModalInvoice.studentName,
        amount: baseAmt,
        method: payMethod as PaymentRecord['method'],
        reference: payRef.trim() || `${payMethod.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-5)}`,
        date: '2025-04-15',
        reconciled: payMethod !== 'Cash',
      },
      ...prev,
    ])

    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id !== payModalInvoice.id) return inv
        const nextPaid = inv.amountPaid + baseAmt
        const netDue = inv.totalBilled - inv.discount
        return {
          ...inv,
          amountPaid: nextPaid,
          status: nextPaid >= netDue - 0.5 ? 'Paid' : 'Partial',
        }
      })
    )

    onNotice(`Recorded ${formatCurrency(baseAmt)} via ${payMethod} (${receiptNo}).`)
    setPayModalInvoice(null)
    setPayRef('')
  }

  const handleAddExpense = (e: FormEvent) => {
    e.preventDefault()
    const displayAmt = Number(expAmount)
    if (!expDescription.trim() || !displayAmt || displayAmt <= 0) return
    const baseAmt = fromDisplayAmount(displayAmt)
    const nextId = `EXP-${101 + expenses.length}`
    setExpenses((prev) => [
      {
        id: nextId,
        category: expCategory,
        description: expDescription.trim(),
        vendor: expVendor.trim() || 'Campus Supplier',
        amount: baseAmt,
        date: '2025-04-15',
        approvedBy: school.adminName,
      },
      ...prev,
    ])
    setExpDescription('')
    setExpVendor('')
    setExpAmount('')
    setExpenseOpen(false)
    onNotice(`Logged expense ${nextId} (${formatCurrency(baseAmt)}).`)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            Fees & Financial Management
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Fee structures, student invoices, Cash / Bank / Mobile Money payments, school expenses, and reconciliation.
          </p>
        </div>

        <div className="no-print flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print Statement
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={() => setExpenseOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Log Expense
          </Button>
        </div>
      </div>

      {/* Finance KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <p className="text-xs text-[var(--color-muted)]">Net Billed (After Bursaries)</p>
          <p className="mt-1 text-xl font-bold text-[var(--color-ink)]">{formatCurrency(totalBilled)}</p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <p className="text-xs text-[var(--color-muted)]">Total Collected</p>
          <p className="mt-1 text-xl font-bold text-[#15803D]">{formatCurrency(totalCollected)}</p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <p className="text-xs text-[var(--color-muted)]">Outstanding Arrears</p>
          <p className="mt-1 text-xl font-bold text-[var(--color-danger)]">{formatCurrency(totalArrears)}</p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <p className="text-xs text-[var(--color-muted)]">School Expenses</p>
          <p className="mt-1 text-xl font-bold text-[var(--color-accent)]">{formatCurrency(totalExpenses)}</p>
        </div>
      </div>

      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <Tabs defaultValue="invoices">
          <TabsList>
            <TabsTrigger value="invoices">Invoices & Arrears</TabsTrigger>
            <TabsTrigger value="payments">Payments & Reconciliation</TabsTrigger>
            <TabsTrigger value="expenses">School Expenses</TabsTrigger>
            <TabsTrigger value="structures">Fee Structures & Plans</TabsTrigger>
          </TabsList>

          <TabsContent value="invoices">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Invoice</th>
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">Billed</th>
                    <th className="px-4 py-3 font-semibold">Scholarship / Disc.</th>
                    <th className="px-4 py-3 font-semibold">Paid</th>
                    <th className="px-4 py-3 font-semibold">Balance</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => {
                    const balance = Math.max(0, inv.totalBilled - inv.discount - inv.amountPaid)
                    return (
                      <tr
                        key={inv.id}
                        className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                      >
                        <td className="px-4 py-3 font-medium text-[var(--color-accent)]">{inv.id}</td>
                        <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                          {inv.studentName}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-body)]">{formatCurrency(inv.totalBilled)}</td>
                        <td className="px-4 py-3 text-[var(--color-muted)]">-{formatCurrency(inv.discount)}</td>
                        <td className="px-4 py-3 text-[#15803D]">{formatCurrency(inv.amountPaid)}</td>
                        <td className="px-4 py-3 font-bold text-[var(--color-ink)]">{formatCurrency(balance)}</td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                              inv.status === 'Paid' && 'bg-[#DCFCE7] text-[#15803D]',
                              inv.status === 'Partial' && 'bg-[#FEF3C7] text-[#B45309]',
                              inv.status === 'Overdue' && 'bg-[#FEE2E2] text-[#B91C1C]',
                              inv.status === 'Voided' && 'bg-[var(--color-surface-muted)] text-[var(--color-muted)] line-through'
                            )}
                          >
                            {inv.status}
                          </span>
                          {inv.voidReason && (
                            <p className="mt-0.5 text-[10px] text-[var(--color-muted)]">Reason: {inv.voidReason}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {inv.status !== 'Voided' && balance > 0 && (
                              <Button
                                type="button"
                                size="sm"
                                variant="primary"
                                className="h-8 px-3 text-xs"
                                onClick={() => {
                                  setPayModalInvoice(inv)
                                  setPayMethod(school.paymentMethods[0] ?? 'Mobile Money')
                                  setPayAmount(String(toDisplayAmount(balance)))
                                }}
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Record Payment
                              </Button>
                            )}
                            {inv.status !== 'Voided' && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 px-2.5 text-xs text-[var(--color-danger)]"
                                onClick={() =>
                                  setVoidTarget({ kind: 'invoice', id: inv.id, label: `Invoice ${inv.id}` })
                                }
                              >
                                <Ban className="h-3 w-3" />
                                Void
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="payments">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Receipt No</th>
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">Method</th>
                    <th className="px-4 py-3 font-semibold">Reference</th>
                    <th className="px-4 py-3 font-semibold">Amount</th>
                    <th className="px-4 py-3 text-right font-semibold">Reconciliation</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((pay) => (
                    <tr
                      key={pay.id}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-medium text-[var(--color-accent)]">
                        <span className="inline-flex items-center gap-1.5">
                          <Receipt className="h-3.5 w-3.5" />
                          {pay.receiptNo}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                        {pay.studentName}
                      </td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{pay.method}</td>
                      <td className="px-4 py-3 text-[var(--color-muted)]">{pay.reference}</td>
                      <td className="px-4 py-3 font-bold text-[var(--color-ink)]">{formatCurrency(pay.amount)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={pay.voided}
                            onClick={() =>
                              setPayments((prev) =>
                                prev.map((p) =>
                                  p.id === pay.id ? { ...p, reconciled: !p.reconciled } : p
                                )
                              )
                            }
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                              pay.voided
                                ? 'bg-[var(--color-surface-muted)] text-[var(--color-muted)] line-through'
                                : pay.reconciled
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : 'bg-[#FEF3C7] text-[#B45309]'
                            )}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {pay.voided ? 'Voided' : pay.reconciled ? 'Reconciled' : 'Unreconciled'}
                          </button>
                          {!pay.voided && (
                            <button
                              type="button"
                              onClick={() =>
                                setVoidTarget({ kind: 'payment', id: pay.id, label: `Receipt ${pay.receiptNo}` })
                              }
                              className="text-[11px] font-semibold text-[var(--color-danger)] hover:underline"
                            >
                              Void
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-6">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-ink)]">
                  <FileSpreadsheet className="h-4 w-4 text-[var(--color-accent)]" />
                  MTN MoMo / Airtel Money / Bank CSV Reconciliation (FR-084)
                </h3>
                <textarea
                  rows={4}
                  value={statementCsv}
                  onChange={(e) => setStatementCsv(e.target.value)}
                  className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 font-mono text-[11px]"
                />
                <Button type="button" size="sm" variant="primary" onClick={handleMatchCsv}>
                  Match Statement CSV
                </Button>
              </div>
              <div className="space-y-2 text-xs lg:col-span-6">
                <p className="font-semibold text-[var(--color-ink)]">Reconciliation Output</p>
                {reconResults.length === 0 ? (
                  <p className="text-[var(--color-muted)]">Paste MoMo/Bank statement CSV lines and click Match Statement CSV.</p>
                ) : (
                  <div className="space-y-1.5">
                    {reconResults.map((row) => (
                      <div key={row.txId} className="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-2">
                        <span className="font-mono font-medium">{row.txId} ({formatCurrency(Number(row.amount) || 0)})</span>
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                            row.status === 'Matched' ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEF3C7] text-[#B45309]'
                          )}
                        >
                          {row.status}{row.receiptNo ? ` · ${row.receiptNo}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="expenses">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Expense ID</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Description</th>
                    <th className="px-4 py-3 font-semibold">Vendor</th>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((exp) => (
                    <tr
                      key={exp.id}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-medium text-[var(--color-accent)]">{exp.id}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[var(--color-surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-body)]">
                          {exp.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                        {exp.description}
                      </td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{exp.vendor}</td>
                      <td className="px-4 py-3 text-[var(--color-muted)]">{exp.date}</td>
                      <td className="px-4 py-3 text-right font-bold text-[var(--color-ink)]">
                        {formatCurrency(exp.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="structures">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {FEE_STRUCTURES.map((fs) => (
                <div
                  key={fs.id}
                  className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--color-ink)]">{fs.classLevel}</span>
                    <span className="text-[11px] text-[var(--color-accent)]">{fs.term}</span>
                  </div>
                  <div className="mt-3 space-y-1 text-[var(--color-body)]">
                    <p>Tuition: {formatCurrency(fs.tuition)}</p>
                    <p>Lab & Library: {formatCurrency(fs.labAndLibrary)}</p>
                    <p>Transport: {formatCurrency(fs.transport)}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[var(--color-border-subtle)] pt-2">
                    <span className="font-bold text-[var(--color-ink)]">Total: {formatCurrency(fs.total)}</span>
                    <span className="text-[11px] text-[var(--color-muted)]">{fs.plan}</span>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </section>

      <Dialog open={Boolean(payModalInvoice)} onOpenChange={(o) => !o && setPayModalInvoice(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Fee Payment</DialogTitle>
            <DialogDescription>
              {payModalInvoice?.studentName} ({payModalInvoice?.id})
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRecordPayment} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Payment Method</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              >
                {school.paymentMethods.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Amount ({school.currencyCode})</label>
              <input
                type="number"
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Transaction Reference</label>
              <input
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Optional receipt or mobile money ref"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setPayModalInvoice(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                <CreditCard className="h-3.5 w-3.5" />
                Save & Issue Receipt
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(voidTarget)} onOpenChange={(o) => !o && setVoidTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Void Financial Record (Immutable Ledger FR-085)</DialogTitle>
            <DialogDescription>
              {voidTarget?.label} cannot be deleted silently. Enter an audited reason to record an official void event.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmVoid} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Mandatory Void Reason *</label>
              <input
                type="text"
                required
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="e.g. Duplicate MoMo entry corrected on receipt RCP-9045"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setVoidTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Confirm Audited Void
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={expenseOpen} onOpenChange={setExpenseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log School Expense</DialogTitle>
            <DialogDescription>Record an approved operational expenditure.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddExpense} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Category</label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option>Utilities</option>
                  <option>Laboratory</option>
                  <option>Transport</option>
                  <option>Maintenance</option>
                  <option>Supplies</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Amount ({school.currencyCode})</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="450"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Description</label>
              <input
                required
                value={expDescription}
                onChange={(e) => setExpDescription(e.target.value)}
                placeholder="e.g. Library printer toner & paper"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Vendor</label>
              <input
                value={expVendor}
                onChange={(e) => setExpVendor(e.target.value)}
                placeholder="Supplier name"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setExpenseOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Save Expense
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
