import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  canAccessAiAgent,
  empApi,
  formatEmpError,
  type AiAgentCode,
  type AiBalanceView,
  type AiQueryResultView,
  type AiUsageEntryView,
  type AuthSession,
  type BootstrapStatus,
  type PreparedAiPreview,
} from "../../services/ipc";

interface AiAssistantViewProps {
  status: BootstrapStatus;
  session: AuthSession;
}

const ALL_AGENTS: Array<{ code: AiAgentCode; label: string }> = [
  { code: "academic", label: "Academic Analytics" },
  { code: "finance", label: "Finance Insights" },
  { code: "admin", label: "Administration & Ops" },
  { code: "communication", label: "Communication & Translation" },
  { code: "teaching", label: "Teaching & Lesson Prep" },
  { code: "reporting", label: "Executive Reporting" },
];

export function AiAssistantView({ status, session }: AiAssistantViewProps) {
  const defaultDomain =
    status.institution?.edition_scope === "institution_suite"
      ? "secondary"
      : (status.institution?.edition_scope ?? "primary");

  const permittedAgents = ALL_AGENTS.filter((a) =>
    canAccessAiAgent(session, a.code),
  );
  const [agentCode, setAgentCode] = useState<AiAgentCode>(
    permittedAgents[0]?.code ?? "communication",
  );
  const [editionDomain, setEditionDomain] = useState<string>(defaultDomain);
  const [prompt, setPrompt] = useState("");

  const [preview, setPreview] = useState<PreparedAiPreview | null>(null);
  const [userConsented, setUserConsented] = useState(false);
  const [childAck, setChildAck] = useState(false);
  const [result, setResult] = useState<AiQueryResultView | null>(null);

  const [balance, setBalance] = useState<AiBalanceView | null>(null);
  const [usage, setUsage] = useState<AiUsageEntryView[]>([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRefreshCredits() {
    setError(null);
    setBusy(true);
    try {
      const [b, u] = await Promise.all([
        empApi.getAiBalance(),
        empApi.listAiUsage(),
      ]);
      setBalance(b);
      setUsage(u.entries);
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handlePreparePreview(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setUserConsented(false);
    setChildAck(false);
    setBusy(true);
    try {
      const nextPreview = await empApi.prepareAiPreview({
        agent_code: agentCode,
        edition_domain: editionDomain,
        prompt,
      });
      setPreview(nextPreview);
    } catch (err) {
      setPreview(null);
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleExecute() {
    if (!preview) return;
    setError(null);
    setBusy(true);
    try {
      const res = await empApi.executeAiQuery({
        agent_code: preview.agent_code,
        edition_domain: preview.edition_domain,
        prompt,
        user_consented: userConsented,
        child_privacy_acknowledged: childAck,
      });
      setResult(res);
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            AI Intelligence Assistant (Optional Add-On)
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Privacy-first 6-step local pipeline: RBAC verified locally, names/phones
            pseudonymised before transit, explicit credit estimate &amp; consent,
            and advisory human-review output (AI-001..006).
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleRefreshCredits()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <Coins className="w-4 h-4 text-teal-700" />
          Check AI Credits ({balance?.credits_remaining ?? "—"})
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handlePreparePreview}
          className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Step 1–3: Local Permission Check, Redaction &amp; Cost Preview
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Modular AI Agent (Filtered by Role RBAC)
              </label>
              <select
                value={agentCode}
                onChange={(e) => setAgentCode(e.target.value as AiAgentCode)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {permittedAgents.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Edition Domain Profile
              </label>
              <select
                value={editionDomain}
                onChange={(e) => setEditionDomain(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="early_childhood">Early Childhood (Strict Child PII)</option>
                <option value="primary">Primary (Competency / PLE)</option>
                <option value="secondary">Secondary (UNEB CBC / UACE)</option>
                <option value="higher_ed">Higher Education (Senate / CGPA)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Question or Drafting Request
            </label>
            <textarea
              required
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Summarise current term performance or draft a polite reminder (names and phone numbers are redacted locally before preview)."
              className="w-full rounded-lg border border-slate-300 p-3 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
          >
            <ShieldCheck className="w-4 h-4" />
            Preview Pseudonymised Data &amp; Estimate Credits
          </button>

          {preview && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3 text-xs">
              <div className="flex items-center justify-between font-semibold text-amber-950">
                <span>Step 4: Explicit Consent &amp; Data Disclosure</span>
                <span className="font-mono">
                  Est. {preview.estimated_credits} credits ·{" "}
                  {preview.redaction_count} PII item(s) masked
                </span>
              </div>
              <p className="text-amber-900">{preview.data_disclosure_summary}</p>
              <div className="p-2.5 rounded bg-white border border-amber-200 font-mono text-[11px] text-slate-700">
                <div>Prompt to Send: {preview.redacted_prompt}</div>
                <div className="mt-1 text-slate-500">
                  Verified Local Metrics:{" "}
                  {JSON.stringify(preview.structured_context_json)}
                </div>
              </div>

              <label className="flex items-center gap-2 text-slate-800 font-medium">
                <input
                  type="checkbox"
                  checked={userConsented}
                  onChange={(e) => setUserConsented(e.target.checked)}
                />
                I confirm sending ONLY the pseudonymised preview above to Cloud AI.
              </label>

              {preview.requires_ec_acknowledgement && (
                <label className="flex items-center gap-2 text-rose-900 font-medium">
                  <input
                    type="checkbox"
                    checked={childAck}
                    onChange={(e) => setChildAck(e.target.checked)}
                  />
                  Early Childhood Guardrail: I confirm no identifying child photos or medical diagnoses are included.
                </label>
              )}

              <button
                type="button"
                disabled={
                  busy ||
                  !userConsented ||
                  (preview.requires_ec_acknowledgement && !childAck)
                }
                onClick={() => void handleExecute()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-semibold"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
                Confirm &amp; Send to Cloud AI
              </button>
            </div>
          )}

          {result && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
              <div className="flex items-center justify-between text-emerald-900 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  AI-Generated Advisory — Human Review Required
                </span>
                <span className="font-mono">
                  {result.model_used} · -{result.credits_charged} credits (
                  {result.credits_remaining} left)
                </span>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 bg-white p-3 rounded border border-emerald-200">
                {result.response_text}
              </pre>
            </div>
          )}
        </form>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
          <h2 className="text-sm font-semibold text-slate-900">
            AI Credit Ledger &amp; Spend Cap
          </h2>
          {balance ? (
            <div className="space-y-1.5 text-slate-700">
              <div>
                Package: <strong>{balance.package_code}</strong> ({balance.status})
              </div>
              <div>
                Credits Remaining: <strong>{balance.credits_remaining}</strong>
              </div>
              <div>
                Monthly Used / Cap:{" "}
                <strong>
                  {balance.monthly_credits_used} /{" "}
                  {balance.monthly_cap ?? "Uncapped"}
                </strong>
              </div>
              <div>
                Enabled Agents: {balance.enabled_agents.join(", ") || "None"}
              </div>
            </div>
          ) : (
            <p className="text-slate-500">
              Click Check AI Credits above to query your live Gateway balance (requires no Cloud storage plan).
            </p>
          )}

          <div className="pt-3 border-t border-slate-200 space-y-2">
            <h3 className="font-semibold text-slate-800">Recent Metadata Ledger</h3>
            {usage.length === 0 ? (
              <p className="text-slate-500">No ledger entries loaded.</p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {usage.slice(0, 12).map((u) => (
                  <div
                    key={u.id}
                    className="p-2 rounded bg-slate-50 border border-slate-200 flex items-center justify-between"
                  >
                    <span>
                      <strong>{u.agent_code}</strong> ({u.entry_type})
                    </span>
                    <span className="font-mono">
                      -{u.credits_charged} · bal {u.balance_after}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
