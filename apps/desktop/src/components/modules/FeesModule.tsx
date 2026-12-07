import { useState, type FormEvent } from 'react'
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  Plus,
  Printer,
  Receipt,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { ModuleHeader, SurfaceCard } from '@/components/ui/surface-card'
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
import { TableRowActions, type RowActionItem } from '@/components/ui/row-actions'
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

interface FeesModuleProps {
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

export function FeesModule({ onNavigateHome, onNotice }: FeesModuleProps) {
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
    <div className="space-y-4">
      <ModuleHeader
        title="Fees & Financial Management"
        breadcrumb={{ current: 'Fees & Finance', onHome: onNavigateHome }}
        actions={
          <div className="no-print flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print Statement
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="h-9 rounded-[var(--radius-md)] px-4"
              onClick={() => setExpenseOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Log Expense
            </Button>
          </div>
        }
      />

      {/* Finance KPIs */}
      <KpiCardGrid ariaLabel="Finance metrics">
        <KpiCard
          label="Net Billed (After Bursaries)"
          value={formatCurrency(totalBilled)}
          icon={Receipt}
          tone="blue"
        />
        <KpiCard
          label="Total Collected"
          value={formatCurrency(totalCollected)}
          icon={CheckCircle2}
          tone="emerald"
        />
        <KpiCard
          label="Outstanding Arrears"
          value={formatCurrency(totalArrears)}
          icon={AlertCircle}
          tone="rose"
        />
        <KpiCard
          label="School Expenses"
          value={formatCurrency(totalExpenses)}
          icon={Wallet}
          tone="amber"
        />
      </KpiCardGrid>

      <Tabs defaultValue="invoices">
        <TabsList className="border-b-0 pb-0" aria-label="Fees and financial sections">
          <TabsTrigger value="invoices">Invoices &amp; Arrears</TabsTrigger>
          <TabsTrigger value="payments">Payments &amp; Reconciliation</TabsTrigger>
          <TabsTrigger value="expenses">School Expenses</TabsTrigger>
          <TabsTrigger value="structures">Fee Structures &amp; Plans</TabsTrigger>
        </TabsList>

        <TabsContent value="invoices" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Student &amp; Invoice</DataTableTh>
                  <DataTableTh>Billed</DataTableTh>
                  <DataTableTh>Paid</DataTableTh>
                  <DataTableTh>Balance</DataTableTh>
                  <DataTableTh>Status</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {invoices.map((inv) => {
                    const balance = Math.max(0, inv.totalBilled - inv.discount - inv.amountPaid)
                    const invActions: RowActionItem[] = []
                    if (inv.status !== 'Voided' && balance > 0) {
                      invActions.push({
                        id: 'pay',
                        label: 'Record Payment',
                        icon: CreditCard,
                        tone: 'primary',
                        onClick: () => {
                          setPayModalInvoice(inv)
                          setPayMethod(school.paymentMethods[0] ?? 'Mobile Money')
                          setPayAmount(String(toDisplayAmount(balance)))
                        },
                      })
                    }
                    if (inv.status !== 'Voided') {
                      invActions.push({
                        id: 'void',
                        label: 'Void Invoice',
                        icon: Ban,
                        tone: 'danger',
                        inMenu: true,
                        onClick: () =>
                          setVoidTarget({
                            kind: 'invoice',
                            id: inv.id,
                            label: `Invoice ${inv.id}`,
                          }),
                      })
                    }

                    return (
                      <DataTableRow key={inv.id}>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-[var(--color-ink)]">{inv.studentName}</p>
                          <p className="font-mono text-[11px] font-medium text-[var(--color-accent)]">
                            {inv.id}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-[var(--color-body)]">
                          <p className="tabular-nums">{formatCurrency(inv.totalBilled)}</p>
                          {inv.discount > 0 && (
                            <p className="text-[10px] text-[var(--color-muted)]">
                              Disc: -{formatCurrency(inv.discount)}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3 tabular-nums text-[#15803D]">
                          {formatCurrency(inv.amountPaid)}
                        </td>
                        <td className="px-3 py-3 font-bold tabular-nums text-[var(--color-ink)]">
                          {formatCurrency(balance)}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                              inv.status === 'Paid' && 'bg-[#DCFCE7] text-[#15803D]',
                              inv.status === 'Partial' && 'bg-[#FEF3C7] text-[#B45309]',
                              inv.status === 'Overdue' && 'bg-[#FEE2E2] text-[#B91C1C]',
                              inv.status === 'Voided' &&
                                'bg-[var(--color-surface-muted)] text-[var(--color-muted)] line-through'
                            )}
                          >
                            {inv.status}
                          </span>
                          {inv.voidReason && (
                            <p className="mt-0.5 text-[10px] text-[var(--color-muted)]">
                              Reason: {inv.voidReason}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <TableRowActions
                            menuLabel={`Actions for ${inv.id}`}
                            actions={invActions}
                          />
                        </td>
                      </DataTableRow>
                    )
                  })}
                  {invoices.length === 0 && (
                    <DataTableEmpty colSpan={6} message="No student invoices recorded yet." />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="payments" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Student &amp; Receipt</DataTableTh>
                  <DataTableTh>Method &amp; Ref</DataTableTh>
                  <DataTableTh>Amount</DataTableTh>
                  <DataTableTh>Status</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {payments.map((pay) => {
                    const payActions: RowActionItem[] = pay.voided
                      ? []
                      : [
                          {
                            id: 'reconcile',
                            label: pay.reconciled ? 'Mark Unreconciled' : 'Mark Reconciled',
                            icon: CheckCircle2,
                            tone: pay.reconciled ? 'secondary' : 'success',
                            onClick: () => {
                              setPayments((prev) =>
                                prev.map((p) =>
                                  p.id === pay.id ? { ...p, reconciled: !p.reconciled } : p
                                )
                              )
                              onNotice(
                                `Receipt ${pay.receiptNo} marked ${
                                  pay.reconciled ? 'unreconciled' : 'reconciled'
                                }.`
                              )
                            },
                          },
                          {
                            id: 'void',
                            label: 'Void Receipt',
                            icon: Ban,
                            tone: 'danger',
                            inMenu: true,
                            onClick: () =>
                              setVoidTarget({
                                kind: 'payment',
                                id: pay.id,
                                label: `Receipt ${pay.receiptNo}`,
                              }),
                          },
                        ]

                    return (
                      <DataTableRow key={pay.id}>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-[var(--color-ink)]">{pay.studentName}</p>
                          <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[var(--color-accent)]">
                            <Receipt className="h-3 w-3" />
                            {pay.receiptNo}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <p className="text-[var(--color-body)]">{pay.method}</p>
                          <p className="text-[10px] text-[var(--color-muted)]">{pay.reference}</p>
                        </td>
                        <td className="px-3 py-3 font-bold tabular-nums text-[var(--color-ink)]">
                          {formatCurrency(pay.amount)}
                        </td>
                        <td className="px-3 py-3">
                          <span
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
                            {pay.voided
                              ? 'Voided'
                              : pay.reconciled
                                ? 'Reconciled'
                                : 'Unreconciled'}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <TableRowActions
                            menuLabel={`Actions for receipt ${pay.receiptNo}`}
                            actions={payActions}
                          />
                        </td>
                      </DataTableRow>
                    )
                  })}
                  {payments.length === 0 && (
                    <DataTableEmpty colSpan={5} message="No payment receipts logged yet." />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>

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
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="expenses" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Expense ID &amp; Vendor</DataTableTh>
                  <DataTableTh>Category</DataTableTh>
                  <DataTableTh>Description</DataTableTh>
                  <DataTableTh>Date</DataTableTh>
                  <DataTableTh align="right">Amount</DataTableTh>
                </DataTableHead>
                <tbody>
                  {expenses.map((exp) => (
                    <DataTableRow key={exp.id}>
                      <td className="px-3 py-3">
                        <p className="font-mono font-medium text-[var(--color-accent)]">{exp.id}</p>
                        <p className="text-[11px] text-[var(--color-muted)]">{exp.vendor}</p>
                      </td>
                      <td className="px-3 py-3">
                        <span className="rounded-full bg-[var(--color-surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-body)]">
                          {exp.category}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-semibold text-[var(--color-ink)]">
                        {exp.description}
                      </td>
                      <td className="px-3 py-3 text-[var(--color-muted)]">{exp.date}</td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums text-[var(--color-ink)]">
                        {formatCurrency(exp.amount)}
                      </td>
                    </DataTableRow>
                  ))}
                  {expenses.length === 0 && (
                    <DataTableEmpty colSpan={5} message="No school expenses recorded yet." />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="structures" className="mt-4">
          <SurfaceCard as="section">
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
                    <p>Lab &amp; Library: {formatCurrency(fs.labAndLibrary)}</p>
                    <p>Transport: {formatCurrency(fs.transport)}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[var(--color-border-subtle)] pt-2">
                    <span className="font-bold text-[var(--color-ink)]">Total: {formatCurrency(fs.total)}</span>
                    <span className="text-[11px] text-[var(--color-muted)]">{fs.plan}</span>
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>
        </TabsContent>
      </Tabs>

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
