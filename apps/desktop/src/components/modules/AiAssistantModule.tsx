import { useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Coins, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'
import { empBridge } from '@/services/empBridge'
import type { AiAgentCode, AiBalanceView, AiQueryResultView, AiUsageEntryView, PreparedAiPreview } from '@/services/ipc'

interface AiAssistantModuleProps {
  students: ManagedStudent[]
  onNotice: (message: string) => void
}

const AGENTS: Array<{ code: AiAgentCode; label: string; desc: string }> = [
  { code: 'academic', label: 'Academic Analytics', desc: 'Class performance, pass-rate anomalies & moderation checks' },
  { code: 'finance', label: 'Finance Insights', desc: 'Fee collection velocity, arrears cohorts & MoMo reconciliation' },
  { code: 'admin', label: 'Administration & Ops', desc: 'Attendance patterns, enrolment capacity & staff load' },
  { code: 'communication', label: 'Communication & Translation', desc: 'Polite circulars & guardian notices (EN / Luganda / Swahili)' },
  { code: 'teaching', label: 'Teaching & Lesson Prep', desc: 'CBC lesson outlines & differentiated class activities' },
  { code: 'reporting', label: 'Executive Reporting', desc: 'Board/PTA summaries anchored on deterministic local figures' },
]

export function AiAssistantModule({ students, onNotice }: AiAssistantModuleProps) {
  const { school } = useSchoolConfig()
  const defaultDomain =
    school.editionScope === 'institution_suite' ? 'secondary' : school.editionScope

  const [agentCode, setAgentCode] = useState<AiAgentCode>('academic')
  const [editionDomain, setEditionDomain] = useState<string>(defaultDomain)
  const [prompt, setPrompt] = useState('')
  const [preview, setPreview] = useState<PreparedAiPreview | null>(null)
  const [userConsented, setUserConsented] = useState(false)
  const [childAck, setChildAck] = useState(false)
  const [result, setResult] = useState<AiQueryResultView | null>(null)
  const [balance, setBalance] = useState<AiBalanceView | null>(null)
  const [usage, setUsage] = useState<AiUsageEntryView[]>([])
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const loadAi = async () => {
    const res = await empBridge.getAiState()
    setBalance(res.balance)
    setUsage(res.usage)
  }

  useEffect(() => {
    void loadAi()
  }, [])

  const handlePrepare = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setResult(null)
    setUserConsented(false)
    setChildAck(false)
    setBusy(true)
    try {
      const nextPreview = await empBridge.prepareAiPreview({
        agent_code: agentCode,
        edition_domain: editionDomain,
        prompt,
        knownStudentNames: students.map((s) => s.name),
      })
      setPreview(nextPreview)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to prepare pseudonymised preview.')
    } finally {
      setBusy(false)
    }
  }

  const handleExecute = async () => {
    if (!preview) return
    setErrorMsg('')
    setBusy(true)
    try {
      const res = await empBridge.executeAiQuery({
        agent_code: preview.agent_code as AiAgentCode,
        edition_domain: preview.edition_domain,
        prompt: preview.redacted_prompt,
        user_consented: userConsented,
        child_privacy_acknowledged: childAck,
      })
      setResult(res)
      await loadAi()
      onNotice(`AI advisory completed (-${res.credits_charged} credits).`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI execution blocked.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            AI Intelligence Assistant (Optional Add-On)
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            6-step privacy-first workflow (AI-001..006): local RBAC check, PII pseudonymisation ([STUDENT_01]), explicit cost consent, and human-review advisory output.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-accent)]">
          <Coins className="h-3.5 w-3.5" />
          {balance?.credits_remaining ?? 0} AI Credits Remaining
        </span>
      </div>

      {errorMsg && (
        <div className="rounded-[var(--radius-md)] border border-red-200 bg-[var(--color-danger-soft)] px-4 py-2.5 text-xs font-medium text-[var(--color-danger)]">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form onSubmit={handlePrepare} className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 lg:col-span-8">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--color-accent)]" />
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">
              Step 1–3: Select Modular Agent, Pseudonymise PII &amp; Estimate Cost
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">Modular AI Agent</label>
              <select
                value={agentCode}
                onChange={(e) => setAgentCode(e.target.value as AiAgentCode)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
              >
                {AGENTS.map((a) => (
                  <option key={a.code} value={a.code}>{a.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">Edition Guardrail Profile</label>
              <select
                value={editionDomain}
                onChange={(e) => setEditionDomain(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
              >
                <option value="early_childhood">Early Childhood (Strict Child PII)</option>
                <option value="primary">Primary (PLE / CBC)</option>
                <option value="secondary">Secondary (UNEB CBC / UACE)</option>
                <option value="higher_ed">Higher Education (Senate / CGPA)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
              Question or Drafting Request (Try typing a student name or phone number to see live masking)
            </label>
            <textarea
              required
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Draft a gentle fee balance reminder for Mitchell C. Shay (+256 772 234 890) or summarise Term 2 marks..."
              className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 text-xs text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
            />
          </div>

          <Button type="submit" variant="primary" size="sm" disabled={busy}>
            <ShieldCheck className="h-3.5 w-3.5" />
            Preview Pseudonymised Payload &amp; Credits
          </Button>

          {preview && (
            <div className="space-y-3 rounded-[var(--radius-md)] border border-amber-200 bg-[#FEF3C7]/45 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[#92400E]">
                <span>Step 4: Explicit Consent &amp; Redaction Audit</span>
                <span>Est. {preview.estimated_credits} credits · {preview.redaction_count} PII item(s) masked</span>
              </div>
              <p className="text-[var(--color-body)]">{preview.data_disclosure_summary}</p>
              <div className="rounded-[var(--radius-sm)] border border-amber-200 bg-[var(--color-surface)] p-3 font-mono text-[11px] text-[var(--color-ink)]">
                <div>Redacted Prompt: {preview.redacted_prompt}</div>
              </div>

              <label className="flex items-center gap-2 font-medium text-[var(--color-ink)]">
                <input
                  type="checkbox"
                  checked={userConsented}
                  onChange={(e) => setUserConsented(e.target.checked)}
                />
                I confirm sending ONLY the pseudonymised text above (no bulk student DB).
              </label>

              {preview.requires_ec_acknowledgement && (
                <label className="flex items-center gap-2 font-medium text-[var(--color-danger)]">
                  <input
                    type="checkbox"
                    checked={childAck}
                    onChange={(e) => setChildAck(e.target.checked)}
                  />
                  Early Childhood Strict Mode: Confirm no child allergies, health notes, or photos are disclosed.
                </label>
              )}

              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={busy || !userConsented || (preview.requires_ec_acknowledgement && !childAck)}
                onClick={() => void handleExecute()}
              >
                <RefreshCw className={cn('h-3.5 w-3.5', busy && 'animate-spin')} />
                Confirm &amp; Generate Advisory
              </Button>
            </div>
          )}

          {result && (
            <div className="space-y-2 rounded-[var(--radius-md)] border border-emerald-200 bg-[#DCFCE7]/50 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[#15803D]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  AI-Generated Advisory — Human Review Required (AI-006)
                </span>
                <span className="font-mono text-[11px]">
                  {result.model_used} · -{result.credits_charged} credits
                </span>
              </div>
              <pre className="whitespace-pre-wrap rounded-[var(--radius-sm)] border border-emerald-200 bg-[var(--color-surface)] p-3 font-sans text-xs text-[var(--color-ink)]">
                {result.response_text}
              </pre>
            </div>
          )}
        </form>

        <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 text-xs lg:col-span-4">
          <h2 className="text-sm font-semibold text-[var(--color-ink)]">AI Credit Ledger &amp; Spend Cap</h2>
          <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5">
            <div className="flex justify-between"><span className="text-[var(--color-muted)]">Plan Tier</span><strong>{balance?.package_code ?? 'ai_standard'}</strong></div>
            <div className="flex justify-between"><span className="text-[var(--color-muted)]">Balance</span><strong className="text-[var(--color-accent)]">{balance?.credits_remaining ?? 0} credits</strong></div>
            <div className="flex justify-between"><span className="text-[var(--color-muted)]">Monthly Usage</span><strong>{balance?.monthly_credits_used ?? 0} / {balance?.monthly_cap ?? 1000}</strong></div>
            <p className="pt-1 text-[11px] text-[var(--color-muted)]">
              Independent add-on pillar. Pausing AI never locks offline school software or exports.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">Metadata Audit Ledger</h3>
            {usage.map((u) => (
              <div key={u.id} className="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] px-3 py-2">
                <span><strong className="capitalize">{u.agent_code}</strong> ({u.entry_type})</span>
                <span className="font-mono text-[11px] text-[var(--color-muted)]">-{u.credits_charged} · bal {u.balance_after}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
