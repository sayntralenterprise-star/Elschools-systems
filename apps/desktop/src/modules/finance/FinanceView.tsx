import { useEffect, useState, type FormEvent } from "react";
import { Ban, Banknote, Receipt } from "lucide-react";
import {
  empApi,
  formatEmpError,
  formatMoney,
  hasPermission,
  type AuthSession,
  type ExpenseView,
  type FinanceSummaryView,
  type InvoiceView,
  type ReconciliationRowView,
  type StudentView,
} from "../../services/ipc";

interface FinanceViewProps {
  session: AuthSession;
}

export function FinanceView({ session }: FinanceViewProps) {
  const [summary, setSummary] = useState<FinanceSummaryView | null>(null);
  const [invoices, setInvoices] = useState<InvoiceView[]>([]);
  const [expenses, setExpenses] = useState<ExpenseView[]>([]);
  const [students, setStudents] = useState<StudentView[]>([]);

  const [invStudentId, setInvStudentId] = useState("");
  const [invDesc, setInvDesc] = useState("Term 1 Tuition");
  const [invAmount, setInvAmount] = useState("850000");

  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("mobile_money");
  const [payRef, setPayRef] = useState("");

  const [voidInvId, setVoidInvId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");

  const [expPayee, setExpPayee] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [reconCsv, setReconCsv] = useState(
    "tx_id,amount_minor,tx_date\nMTN-UG-001,850000,2026-11-28\n",
  );
  const [reconRows, setReconRows] = useState<ReconciliationRowView[]>([]);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canWrite = hasPermission(session, "finance.write");
  const canVoid = hasPermission(session, "finance.void");

  async function refresh() {
    try {
      const [sum, inv, exp, st] = await Promise.all([
        empApi.getFinanceSummary(),
        empApi.listInvoices(),
        empApi.listExpenses(),
        empApi.listStudents().catch(() => [] as StudentView[]),
      ]);
      setSummary(sum);
      setInvoices(inv);
      setExpenses(exp);
      setStudents(st);
      if (!invStudentId && st[0]) setInvStudentId(st[0].id);
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateInvoice(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const inv = await empApi.createInvoice({
        student_id: invStudentId,
        guardian_id: null,
        due_date: null,
        lines: [
          {
            fee_structure_id: null,
            description: invDesc,
            quantity: 1,
            unit_amount_minor: Math.round(Number(invAmount)),
          },
        ],
      });
      setMessage(`Issued ${inv.invoice_no}.`);
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handlePayment(e: FormEvent) {
    e.preventDefault();
    if (!payInvoiceId) return;
    setError(null);
    try {
      const rec = await empApi.recordPayment({
        invoice_id: payInvoiceId,
        amount_minor: Math.round(Number(payAmount)),
        payment_method: payMethod,
        external_reference: payRef.trim() || null,
      });
      setPayInvoiceId(null);
      setPayAmount("");
      setPayRef("");
      setMessage(
        `Receipt ${rec.receipt_no} issued for ${formatMoney(rec.amount_minor, rec.currency_code)}.`,
      );
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleVoid(e: FormEvent) {
    e.preventDefault();
    if (!voidInvId) return;
    setError(null);
    try {
      await empApi.voidFinancialRecord("invoice", voidInvId, voidReason);
      setVoidInvId(null);
      setVoidReason("");
      setMessage("Invoice voided with audited reason (FR-085).");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
          <Banknote className="w-5 h-5 text-teal-600" />
          <span>Fees, Immutable Ledger & Reconciliation (FR-080..085)</span>
        </h1>
        <p className="text-sm text-slate-600">
          Integer-UGX invoicing, cash/bank/Mobile Money receipts, void-with-reason
          audit trail, expenses, and statement reconciliation.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {message}
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Total Billed</div>
            <div className="text-lg font-semibold">
              {formatMoney(summary.total_billed_minor, summary.currency_code)}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Total Collected</div>
            <div className="text-lg font-semibold text-emerald-700">
              {formatMoney(summary.total_collected_minor, summary.currency_code)}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Arrears</div>
            <div className="text-lg font-semibold text-rose-700">
              {formatMoney(
                summary.total_outstanding_minor,
                summary.currency_code,
              )}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Expenses</div>
            <div className="text-lg font-semibold">
              {formatMoney(summary.total_expenses_minor, summary.currency_code)}
            </div>
          </div>
        </div>
      )}

      {canWrite && (
        <form
          onSubmit={handleCreateInvoice}
          className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-4 gap-2.5"
        >
          <select
            required
            value={invStudentId}
            onChange={(e) => setInvStudentId(e.target.value)}
            className="rounded border border-slate-300 px-3 py-1.5 text-sm bg-white"
          >
            {students.length === 0 && (
              <option value="">Admit a student first</option>
            )}
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.first_name} {s.last_name} ({s.admission_no})
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={invDesc}
            onChange={(e) => setInvDesc(e.target.value)}
            className="rounded border border-slate-300 px-3 py-1.5 text-sm"
          />
          <input
            type="number"
            min={1}
            required
            value={invAmount}
            onChange={(e) => setInvAmount(e.target.value)}
            className="rounded border border-slate-300 px-3 py-1.5 text-sm"
          />
          <button
            type="submit"
            disabled={!invStudentId}
            className="px-4 py-1.5 rounded bg-teal-700 text-white text-sm font-medium disabled:opacity-50"
          >
            Issue Fee Invoice
          </button>
        </form>
      )}

      {payInvoiceId && (
        <form
          onSubmit={handlePayment}
          className="bg-teal-50 rounded-xl border border-teal-200 p-4 flex flex-wrap items-center gap-2.5 text-sm"
        >
          <Receipt className="w-4 h-4 text-teal-700" />
          <input
            type="number"
            min={1}
            required
            placeholder="Amount (UGX)"
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
            className="rounded border border-teal-300 bg-white px-2.5 py-1.5 w-36"
          />
          <select
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value)}
            className="rounded border border-teal-300 bg-white px-2.5 py-1.5"
          >
            <option value="mobile_money">Mobile Money</option>
            <option value="cash">Cash</option>
            <option value="bank_transfer">Bank Transfer</option>
          </select>
          <input
            type="text"
            placeholder="MoMo / Bank Tx Reference"
            value={payRef}
            onChange={(e) => setPayRef(e.target.value)}
            className="flex-1 rounded border border-teal-300 bg-white px-2.5 py-1.5"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded bg-teal-700 text-white text-xs font-medium"
          >
            Post & Issue Receipt
          </button>
          <button
            type="button"
            onClick={() => setPayInvoiceId(null)}
            className="px-3 py-1.5 rounded border border-teal-300 text-xs"
          >
            Cancel
          </button>
        </form>
      )}

      {voidInvId && (
        <form
          onSubmit={handleVoid}
          className="bg-rose-50 rounded-xl border border-rose-200 p-4 flex flex-wrap items-center gap-2.5 text-sm"
        >
          <Ban className="w-4 h-4 text-rose-700" />
          <input
            type="text"
            required
            placeholder="Mandatory void reason (FR-085)"
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            className="flex-1 rounded border border-rose-300 bg-white px-2.5 py-1.5"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded bg-rose-700 text-white text-xs font-medium"
          >
            Confirm Void
          </button>
          <button
            type="button"
            onClick={() => setVoidInvId(null)}
            className="px-3 py-1.5 rounded border border-rose-300 text-xs"
          >
            Cancel
          </button>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Invoice</th>
              <th className="px-4 py-2.5">Student</th>
              <th className="px-4 py-2.5">Total</th>
              <th className="px-4 py-2.5">Balance</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {invoices.map((i) => (
              <tr key={i.id}>
                <td className="px-4 py-2.5 font-mono text-xs">{i.invoice_no}</td>
                <td className="px-4 py-2.5 font-medium">{i.student_name}</td>
                <td className="px-4 py-2.5 text-xs">
                  {formatMoney(i.total_minor, i.currency_code)}
                </td>
                <td className="px-4 py-2.5 text-xs font-medium">
                  {formatMoney(i.balance_minor, i.currency_code)}
                </td>
                <td className="px-4 py-2.5 text-xs uppercase">{i.status}</td>
                <td className="px-4 py-2.5 text-right space-x-2">
                  {canWrite && i.status !== "voided" && i.balance_minor > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPayInvoiceId(i.id);
                        setPayAmount(String(i.balance_minor));
                      }}
                      className="text-xs text-teal-700 font-medium hover:underline"
                    >
                      Record Payment
                    </button>
                  )}
                  {canVoid && i.status === "issued" && i.paid_minor === 0 && (
                    <button
                      type="button"
                      onClick={() => setVoidInvId(i.id)}
                      className="text-xs text-rose-700 font-medium hover:underline"
                    >
                      Void
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <h2 className="text-sm font-semibold">
            Mobile Money / Bank Reconciliation (FR-084)
          </h2>
          <textarea
            rows={4}
            value={reconCsv}
            onChange={(e) => setReconCsv(e.target.value)}
            className="w-full rounded border border-slate-300 p-2 text-xs font-mono"
          />
          {canWrite && (
            <button
              type="button"
              onClick={async () => {
                setReconRows(
                  await empApi.reconcileCsv(
                    "mobile_money",
                    "MTN MoMo",
                    reconCsv,
                  ),
                );
              }}
              className="px-3 py-1.5 rounded bg-slate-800 text-white text-xs font-medium"
            >
              Match Statement CSV
            </button>
          )}
          <div className="text-xs space-y-1">
            {reconRows.map((r) => (
              <div key={r.id}>
                <code>{r.external_tx_id}</code> ({r.tx_amount_minor}) →{" "}
                <strong
                  className={
                    r.match_status === "matched"
                      ? "text-emerald-700"
                      : "text-amber-700"
                  }
                >
                  {r.match_status}
                </strong>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <h2 className="text-sm font-semibold">
            Expenses & Petty Cash (FR-083)
          </h2>
          {canWrite && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await empApi.recordExpense({
                  category: "Utilities",
                  payee: expPayee,
                  description: "School operational expense",
                  amount_minor: Math.round(Number(expAmount)),
                  payment_method: "petty_cash",
                  expense_date: new Date().toISOString().slice(0, 10),
                  is_petty_cash: true,
                });
                setExpPayee("");
                setExpAmount("");
                await refresh();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                required
                placeholder="Payee"
                value={expPayee}
                onChange={(e) => setExpPayee(e.target.value)}
                className="flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                min={1}
                required
                placeholder="Amount"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                className="w-28 rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-teal-700 text-white text-xs font-medium"
              >
                Record
              </button>
            </form>
          )}
          <div className="text-xs space-y-1">
            {expenses.slice(0, 6).map((x) => (
              <div key={x.id} className="flex justify-between">
                <span>
                  {x.payee} ({x.expense_date})
                </span>
                <span className="font-medium">
                  {formatMoney(x.amount_minor, x.currency_code)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
