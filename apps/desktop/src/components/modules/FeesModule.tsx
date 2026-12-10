import { useEffect, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Trash2,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormFeedbackBanner, type FormFeedbackState } from '@/components/ui/form-feedback'
import { ConfirmDialog, useConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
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
import {
  SlideOver,
  SlideOverContent,
  SlideOverDescription,
  SlideOverHeader,
  SlideOverTitle,
} from '@/components/ui/slide-over'
import { TableRowActions, type RowActionItem } from '@/components/ui/row-actions'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  FEE_STRUCTURES,
  INITIAL_INVOICES,
  INITIAL_PAYMENTS,
  type FeeStructureItem,
  type PaymentRecord,
  type StudentInvoice,
} from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'
import { empBridge, isTauriRuntime } from '@/services/empBridge'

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
  const [invoices, setInvoices] = useState<StudentInvoice[]>(() =>
    isTauriRuntime() ? [] : INITIAL_INVOICES
  )
  const { confirm, confirmDialogProps } = useConfirmDialog()
  const [payments, setPayments] = useState<PaymentRecord[]>(() =>
    isTauriRuntime() ? [] : INITIAL_PAYMENTS
  )
  const [expenses, setExpenses] = useState<ExpenseItem[]>(() =>
    isTauriRuntime() ? [] : INITIAL_EXPENSES
  )
  const [feeStructures, setFeeStructures] = useState<FeeStructureItem[]>(() =>
    isTauriRuntime() ? [] : FEE_STRUCTURES
  )

  useEffect(() => {
    if (!isTauriRuntime()) return
    void Promise.all([
      empBridge.listFeeStructures().catch(() => []),
      empBridge.listInvoices().catch(() => []),
      empBridge.listExpenses().catch(() => []),
    ]).then(([dbFs, dbInv, dbExp]) => {
      if (dbFs.length > 0) {
        setFeeStructures(
          dbFs.map((f) => ({
            id: f.id,
            classLevel: f.item_name,
            term: school.currentSession,
            tuition: f.amount_minor,
            labAndLibrary: 0,
            transport: 0,
            total: f.amount_minor,
            plan: f.is_mandatory ? 'Mandatory' : 'Optional',
          }))
        )
      }
      if (dbInv.length > 0) {
        setInvoices(
          dbInv.map((inv) => ({
            id: inv.id,
            studentId: inv.student_id,
            studentName: inv.student_name,
            classLevel: school.classLevels[0] ?? 'Senior 1',
            term: school.currentSession,
            totalBilled: inv.total_minor,
            discount: 0,
            amountPaid: inv.paid_minor,
            dueDate: inv.due_date ?? inv.issue_date,
            status:
              inv.status === 'voided'
                ? 'Voided'
                : inv.status === 'paid'
                  ? 'Paid'
                  : 'Partial',
          }))
        )
      }
      if (dbExp.length > 0) {
        setExpenses(
          dbExp.map((ex) => ({
            id: ex.id,
            category: ex.category,
            description: ex.description,
            vendor: ex.payee,
            amount: ex.amount_minor,
            date: ex.expense_date,
            approvedBy: school.adminName,
          }))
        )
      }
    })
  }, [school.adminName, school.classLevels, school.currentSession])

  // New Invoice Dialog state
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false)
  const [invStudentName, setInvStudentName] = useState('')
  const [invStudentId, setInvStudentId] = useState('')
  const [invClassLevel, setInvClassLevel] = useState(school.classLevels[0] ?? 'Grade 10')
  const [invBilled, setInvBilled] = useState('1200')
  const [invDiscount, setInvDiscount] = useState('0')
  const [invDueDate, setInvDueDate] = useState('2025-05-15')

  // Record Payment Dialog state
  const [payModalInvoice, setPayModalInvoice] = useState<StudentInvoice | null>(null)
  const [payAmount, setPayAmount] = useState('350')
  const [payMethod, setPayMethod] = useState<string>(school.paymentMethods[0] ?? 'Mobile Money')
  const [payRef, setPayRef] = useState('')

  // Expense Create / Edit Dialog state
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null)
  const [expCategory, setExpCategory] = useState('Utilities')
  const [expDescription, setExpDescription] = useState('')
  const [expVendor, setExpVendor] = useState('')
  const [expAmount, setExpAmount] = useState('')
  const [expDate, setExpDate] = useState('2025-04-15')

  // Fee Structure Create / Edit Dialog state
  const [feeStructOpen, setFeeStructOpen] = useState(false)
  const [feeFormFeedback, setFeeFormFeedback] = useState<FormFeedbackState | null>(null)
  const [editingFeeStructId, setEditingFeeStructId] = useState<string | null>(null)
  const [fsClassLevel, setFsClassLevel] = useState(school.classLevels[0] ?? 'Grade 10')
  const [fsTerm, setFsTerm] = useState(school.currentSession)
  const [fsTuition, setFsTuition] = useState('1500')
  const [fsLab, setFsLab] = useState('250')
  const [fsTransport, setFsTransport] = useState('180')
  const [fsPlan, setFsPlan] = useState('Per Term')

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
    if (!voidTarget) return
    if (!voidReason.trim()) {
      setFeeFormFeedback({
        type: 'error',
        title: 'Mandatory audit reason required:',
        details: ['Please enter a clear reason before voiding this financial record.'],
      })
      return
    }
    setFeeFormFeedback(null)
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
    void empBridge
      .voidFinancialRecord(voidTarget.kind, voidTarget.id, reason)
      .catch((err) => onNotice(err instanceof Error ? err.message : String(err)))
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
    void empBridge
      .reconcileCsv('mobile_money', 'MoMo/Bank', statementCsv)
      .catch((err) => onNotice(err instanceof Error ? err.message : String(err)))
    onNotice(`Reconciled ${parsed.filter((r) => r.status === 'Matched').length}/${parsed.length} Mobile Money / Bank transactions.`)
  }

  const handleCreateInvoice = (e: FormEvent) => {
    e.preventDefault()
    const billedDisplay = Number(invBilled)
    const missing: string[] = []
    if (!invStudentName.trim()) missing.push('Student Full Name is required.')
    if (!billedDisplay || billedDisplay <= 0) missing.push('Billed amount must be greater than 0.')
    if (missing.length > 0) {
      setFeeFormFeedback({
        type: 'error',
        title: 'Please fix the invoice details before submitting:',
        details: missing,
      })
      return
    }
    setFeeFormFeedback(null)
    const totalBilledBase = fromDisplayAmount(billedDisplay)
    const discountBase = fromDisplayAmount(Math.max(0, Number(invDiscount) || 0))
    const nextId = `INV-${1041 + invoices.length}`

    const nextInv: StudentInvoice = {
      id: nextId,
      studentId: invStudentId.trim() || `STU-${invoices.length + 1}`,
      studentName: invStudentName.trim(),
      classLevel: invClassLevel,
      term: school.currentSession,
      totalBilled: totalBilledBase,
      discount: Math.min(totalBilledBase, discountBase),
      amountPaid: 0,
      dueDate: invDueDate || '2025-05-15',
      status: 'Partial',
    }
    setInvoices((prev) => [nextInv, ...prev])
    void empBridge
      .createInvoice({
        student_id: nextInv.studentId,
        guardian_id: null,
        due_date: nextInv.dueDate || null,
        lines: [
          {
            fee_structure_id: null,
            description: `${nextInv.classLevel} (${nextInv.term})`,
            quantity: 1,
            unit_amount_minor: Math.max(1, Math.round(totalBilledBase - nextInv.discount)),
          },
        ],
      })
      .then((created) => {
        setInvoices((prev) =>
          prev.map((inv) => (inv.id === nextId ? { ...inv, id: created.id } : inv))
        )
      })
      .catch((err) => onNotice(err instanceof Error ? err.message : String(err)))
    setInvStudentName('')
    setInvStudentId('')
    setInvBilled('1200')
    setInvDiscount('0')
    setInvoiceModalOpen(false)
    onNotice(`Issued fee invoice ${nextId} for ${nextInv.studentName} (${formatCurrency(totalBilledBase)}).`)
  }

  const handleRecordPayment = (e: FormEvent) => {
    e.preventDefault()
    if (!payModalInvoice) return
    const displayAmt = Math.max(1, Number(payAmount) || 0)
    const baseAmt = fromDisplayAmount(displayAmt)
    const receiptNo = `RCP-${9041 + payments.length}`

    const resolvedRef = payRef.trim() || `${payMethod.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-5)}`
    setPayments((prev) => [
      {
        id: `PAY-${prev.length + 1}`,
        receiptNo,
        studentName: payModalInvoice.studentName,
        amount: baseAmt,
        method: payMethod as PaymentRecord['method'],
        reference: resolvedRef,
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

    void empBridge
      .recordPayment({
        invoice_id: payModalInvoice.id,
        amount_minor: Math.round(baseAmt),
        payment_method: payMethod.toLowerCase().replace(/\s+/g, '_'),
        external_reference: resolvedRef,
      })
      .catch((err) => onNotice(err instanceof Error ? err.message : String(err)))

    onNotice(`Recorded ${formatCurrency(baseAmt)} via ${payMethod} (${receiptNo}).`)
    setPayModalInvoice(null)
    setPayRef('')
  }

  const openCreateExpense = () => {
    setEditingExpenseId(null)
    setExpCategory('Utilities')
    setExpDescription('')
    setExpVendor('')
    setExpAmount('')
    setExpDate(new Date().toISOString().slice(0, 10))
    setExpenseOpen(true)
  }

  const openEditExpense = (exp: ExpenseItem) => {
    setEditingExpenseId(exp.id)
    setExpCategory(exp.category)
    setExpDescription(exp.description)
    setExpVendor(exp.vendor)
    setExpAmount(String(toDisplayAmount(exp.amount)))
    setExpDate(exp.date)
    setExpenseOpen(true)
  }

  const handleSaveExpense = (e: FormEvent) => {
    e.preventDefault()
    const displayAmt = Number(expAmount)
    const missing: string[] = []
    if (!expDescription.trim()) missing.push('Expense description is required.')
    if (!displayAmt || displayAmt <= 0) missing.push('Expense amount must be greater than 0.')
    if (missing.length > 0) {
      setFeeFormFeedback({
        type: 'error',
        title: 'Please fix the expense details before submitting:',
        details: missing,
      })
      return
    }
    setFeeFormFeedback(null)
    const baseAmt = fromDisplayAmount(displayAmt)

    if (editingExpenseId) {
      setExpenses((prev) =>
        prev.map((item) =>
          item.id === editingExpenseId
            ? {
                ...item,
                category: expCategory,
                description: expDescription.trim(),
                vendor: expVendor.trim() || 'Campus Supplier',
                amount: baseAmt,
                date: expDate || item.date,
              }
            : item
        )
      )
      onNotice(`Updated expense ${editingExpenseId} (${formatCurrency(baseAmt)}).`)
    } else {
      const nextId = `EXP-${101 + expenses.length}`
      setExpenses((prev) => [
        {
          id: nextId,
          category: expCategory,
          description: expDescription.trim(),
          vendor: expVendor.trim() || 'Campus Supplier',
          amount: baseAmt,
          date: expDate || '2025-04-15',
          approvedBy: school.adminName,
        },
        ...prev,
      ])
      void empBridge
        .recordExpense({
          category: expCategory,
          payee: expVendor.trim() || 'Campus Supplier',
          description: expDescription.trim(),
          amount_minor: Math.round(baseAmt),
          payment_method: 'cash',
          expense_date: expDate || new Date().toISOString().slice(0, 10),
          is_petty_cash: false,
        })
        .catch((err) => onNotice(err instanceof Error ? err.message : String(err)))
      onNotice(`Logged expense ${nextId} (${formatCurrency(baseAmt)}).`)
    }

    setExpDescription('')
    setExpVendor('')
    setExpAmount('')
    setEditingExpenseId(null)
    setExpenseOpen(false)
  }

  const openCreateFeeStructure = () => {
    setEditingFeeStructId(null)
    setFsClassLevel(school.classLevels[0] ?? 'Grade 10')
    setFsTerm(school.currentSession)
    setFsTuition(String(toDisplayAmount(1500)))
    setFsLab(String(toDisplayAmount(250)))
    setFsTransport(String(toDisplayAmount(180)))
    setFsPlan('Per Term')
    setFeeStructOpen(true)
  }

  const openEditFeeStructure = (fs: FeeStructureItem) => {
    setEditingFeeStructId(fs.id)
    setFsClassLevel(fs.classLevel)
    setFsTerm(fs.term)
    setFsTuition(String(toDisplayAmount(fs.tuition)))
    setFsLab(String(toDisplayAmount(fs.labAndLibrary)))
    setFsTransport(String(toDisplayAmount(fs.transport)))
    setFsPlan(fs.plan)
    setFeeStructOpen(true)
  }

  const handleSaveFeeStructure = (e: FormEvent) => {
    e.preventDefault()
    if (!fsClassLevel.trim()) {
      setFeeFormFeedback({
        type: 'error',
        title: 'Class Level is required:',
        details: ['Enter a class level (e.g. Senior 1) before saving the fee structure.'],
      })
      return
    }
    setFeeFormFeedback(null)
    const tuition = fromDisplayAmount(Math.max(0, Number(fsTuition) || 0))
    const labAndLibrary = fromDisplayAmount(Math.max(0, Number(fsLab) || 0))
    const transport = fromDisplayAmount(Math.max(0, Number(fsTransport) || 0))
    const total = tuition + labAndLibrary + transport

    const payload = {
      classLevel: fsClassLevel.trim(),
      term: fsTerm.trim() || school.currentSession,
      tuition,
      labAndLibrary,
      transport,
      total,
      plan: fsPlan.trim() || 'Per Term',
    }

    if (editingFeeStructId) {
      setFeeStructures((prev) =>
        prev.map((item) => (item.id === editingFeeStructId ? { ...item, ...payload } : item))
      )
      onNotice(`Updated fee structure for ${payload.classLevel}.`)
    } else {
      const nextId = `FS-${Date.now().toString().slice(-4)}-${feeStructures.length + 1}`
      setFeeStructures((prev) => [...prev, { id: nextId, ...payload }])
      void empBridge
        .createFeeStructure({
          edition: school.editionScope,
          item_name: `${payload.classLevel} (${payload.term})`,
          amount_minor: Math.round(total),
          is_mandatory: true,
        })
        .catch((err) => onNotice(err instanceof Error ? err.message : String(err)))
      onNotice(`Created fee structure for ${payload.classLevel} (${formatCurrency(total)}).`)
    }
    setFeeStructOpen(false)
  }

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Fees & Financial Management"
        breadcrumb={{ current: 'Fees & Finance', onHome: onNavigateHome }}
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print Statement
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9"
              onClick={openCreateExpense}
            >
              <Plus className="h-3.5 w-3.5" />
              Log Expense
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="h-9 rounded-[var(--radius-md)] px-4"
              onClick={() => setInvoiceModalOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              New Invoice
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
              <div className="space-y-2 text-xs @3xl:col-span-6">
                <p className="font-semibold text-[var(--color-ink)]">Reconciliation Output</p>
                {reconResults.length === 0 ? (
                  <EmptyState
                    compact
                    bordered
                    icon={FileSpreadsheet}
                    title="No statement lines matched yet"
                    description="Paste MoMo or Bank statement CSV lines and click Match Statement CSV."
                  />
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
                  <DataTableTh align="right">Actions</DataTableTh>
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
                      <td className="px-3 py-3 text-right">
                        <TableRowActions
                          menuLabel={`Actions for expense ${exp.id}`}
                          actions={[
                            {
                              id: 'edit-exp',
                              label: 'Edit Expense',
                              icon: Pencil,
                              tone: 'primary',
                              onClick: () => openEditExpense(exp),
                            },
                            {
                              id: 'delete-exp',
                              label: 'Delete Expense',
                              icon: Trash2,
                              tone: 'danger',
                              inMenu: true,
                              onClick: () => {
                                confirm({
                                  title: 'Delete Expense?',
                                  description: `Remove expense ${exp.id} (${exp.description})?`,
                                  confirmLabel: 'Yes, Delete',
                                  onConfirm: () => {
                                    setExpenses((prev) => prev.filter((item) => item.id !== exp.id))
                                    onNotice(`Deleted expense ${exp.id}.`)
                                  },
                                })
                              },
                            },
                          ]}
                        />
                      </td>
                    </DataTableRow>
                  ))}
                  {expenses.length === 0 && (
                    <DataTableEmpty colSpan={6} message="No school expenses recorded yet." />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="structures" className="mt-4">
          <SurfaceCard as="section" className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--color-muted)]">
                {feeStructures.length} configured fee structure{feeStructures.length === 1 ? '' : 's'}
              </p>
              <Button type="button" size="sm" variant="outline" onClick={openCreateFeeStructure}>
                <Plus className="h-3.5 w-3.5" />
                Add Fee Structure
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {feeStructures.map((fs) => (
                <div
                  key={fs.id}
                  className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-bold text-[var(--color-ink)]">{fs.classLevel}</span>
                      <p className="text-[11px] text-[var(--color-accent)]">{fs.term}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Edit fee structure ${fs.classLevel}`}
                        onClick={() => openEditFeeStructure(fs)}
                        className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-accent)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete fee structure ${fs.classLevel}`}
                        onClick={() => {
                          confirm({
                            title: 'Delete Fee Structure?',
                            description: `Remove the ${fs.classLevel} (${fs.term}) fee plan?`,
                            confirmLabel: 'Yes, Delete',
                            onConfirm: () => {
                              setFeeStructures((prev) => prev.filter((item) => item.id !== fs.id))
                              onNotice(`Deleted fee structure for ${fs.classLevel}.`)
                            },
                          })
                        }}
                        className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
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
              {feeStructures.length === 0 && (
                <EmptyState
                  className="col-span-full"
                  bordered
                  icon={Wallet}
                  title="No fee structures configured yet"
                  description="Create a fee structure to define tuition, boarding, and levy breakdowns."
                  action={
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={openCreateFeeStructure}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Fee Structure
                    </Button>
                  }
                />
              )}
            </div>
          </SurfaceCard>
        </TabsContent>
      </Tabs>

      {/* New Invoice Slide-Over */}
      <SlideOver open={invoiceModalOpen} onOpenChange={setInvoiceModalOpen}>
        <SlideOverContent size="md">
          <SlideOverHeader>
            <SlideOverTitle>Issue Student Fee Invoice</SlideOverTitle>
            <SlideOverDescription>Create a new fee invoice for {school.currentSession}.</SlideOverDescription>
          </SlideOverHeader>
          <form noValidate onSubmit={handleCreateInvoice} className="space-y-3">
            <FormFeedbackBanner feedback={feeFormFeedback} />
            <div>
              <label className="mb-1 block text-xs font-medium">Student Full Name *</label>
              <input
                required
                value={invStudentName}
                onChange={(e) => setInvStudentName(e.target.value)}
                placeholder="e.g. Mitchell C. Shay"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Student ID / Number</label>
                <input
                  value={invStudentId}
                  onChange={(e) => setInvStudentId(e.target.value)}
                  placeholder="Optional (e.g. 2150)"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Class Level</label>
                <select
                  value={invClassLevel}
                  onChange={(e) => setInvClassLevel(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {school.classLevels.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Billed ({school.currencyCode}) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={invBilled}
                  onChange={(e) => setInvBilled(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Discount</label>
                <input
                  type="number"
                  min={0}
                  value={invDiscount}
                  onChange={(e) => setInvDiscount(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Due Date</label>
                <input
                  type="date"
                  value={invDueDate}
                  onChange={(e) => setInvDueDate(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setInvoiceModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Create Invoice
              </Button>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>

      <SlideOver open={Boolean(payModalInvoice)} onOpenChange={(o) => !o && setPayModalInvoice(null)}>
        <SlideOverContent size="md">
          <SlideOverHeader>
            <SlideOverTitle>Record Fee Payment</SlideOverTitle>
            <SlideOverDescription>
              {payModalInvoice?.studentName} ({payModalInvoice?.id})
            </SlideOverDescription>
          </SlideOverHeader>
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
        </SlideOverContent>
      </SlideOver>

      <Dialog open={Boolean(voidTarget)} onOpenChange={(o) => !o && setVoidTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Void Financial Record (Immutable Ledger FR-085)</DialogTitle>
            <DialogDescription>
              {voidTarget?.label} cannot be deleted silently. Enter an audited reason to record an official void event.
            </DialogDescription>
          </DialogHeader>
          <form noValidate onSubmit={handleConfirmVoid} className="space-y-3">
            <FormFeedbackBanner feedback={feeFormFeedback} />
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

      {/* Create / Edit Expense Slide-Over */}
      <SlideOver open={expenseOpen} onOpenChange={setExpenseOpen}>
        <SlideOverContent size="md">
          <SlideOverHeader>
            <SlideOverTitle>{editingExpenseId ? 'Edit School Expense' : 'Log School Expense'}</SlideOverTitle>
            <SlideOverDescription>Record or update an approved operational expenditure.</SlideOverDescription>
          </SlideOverHeader>
          <form noValidate onSubmit={handleSaveExpense} className="space-y-3">
            <FormFeedbackBanner feedback={feeFormFeedback} />
            <div className="grid grid-cols-3 gap-3">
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
              <div>
                <label className="mb-1 block text-xs font-medium">Date</label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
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
                {editingExpenseId ? 'Save Changes' : 'Save Expense'}
              </Button>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>

      {/* Create / Edit Fee Structure Slide-Over */}
      <SlideOver open={feeStructOpen} onOpenChange={setFeeStructOpen}>
        <SlideOverContent size="md">
          <SlideOverHeader>
            <SlideOverTitle>{editingFeeStructId ? 'Edit Fee Structure' : 'Add Fee Structure'}</SlideOverTitle>
            <SlideOverDescription>Configure class fee breakdown ({school.currencyCode}).</SlideOverDescription>
          </SlideOverHeader>
          <form noValidate onSubmit={handleSaveFeeStructure} className="space-y-3">
            <FormFeedbackBanner feedback={feeFormFeedback} />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Class Level *</label>
                <input
                  required
                  value={fsClassLevel}
                  onChange={(e) => setFsClassLevel(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Term / Period</label>
                <input
                  value={fsTerm}
                  onChange={(e) => setFsTerm(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Tuition</label>
                <input
                  type="number"
                  min={0}
                  value={fsTuition}
                  onChange={(e) => setFsTuition(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Lab &amp; Lib</label>
                <input
                  type="number"
                  min={0}
                  value={fsLab}
                  onChange={(e) => setFsLab(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Transport</label>
                <input
                  type="number"
                  min={0}
                  value={fsTransport}
                  onChange={(e) => setFsTransport(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Payment Plan</label>
              <input
                value={fsPlan}
                onChange={(e) => setFsPlan(e.target.value)}
                placeholder="e.g. Per Term / 2 Installments"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setFeeStructOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                {editingFeeStructId ? 'Save Changes' : 'Create Fee Plan'}
              </Button>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>

      <ConfirmDialog {...confirmDialogProps} />
    </div>
  )
}
