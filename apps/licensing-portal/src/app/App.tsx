import { useState, type FormEvent } from "react";
import {
  Award,
  Download,
  Laptop,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import {
  formatUgx,
  portalApi,
  validateOfflineRequestPayload,
  type BillingInvoice,
  type CommercialPackage,
  type PortalOverviewResponse,
  type PortalReleaseManifest,
  type SignedLicenceEnvelope,
  type SubscriptionSummary,
} from "../services/api";

export function App() {
  const [apiBaseUrl, setApiBaseUrl] = useState("http://127.0.0.1:8000");
  const [lookupCode, setLookupCode] = useState("");
  const [overview, setOverview] = useState<PortalOverviewResponse | null>(null);
  const [issuedKeyBanner, setIssuedKeyBanner] = useState<string | null>(null);

  const [reqJson, setReqJson] = useState("");
  const [signedResult, setSignedResult] = useState<SignedLicenceEnvelope | null>(
    null,
  );
  const [releases, setReleases] = useState<PortalReleaseManifest[]>([]);
  const [releaseChannel, setReleaseChannel] = useState<"stable" | "beta">(
    "stable",
  );
  const [packages, setPackages] = useState<CommercialPackage[]>([]);
  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionSummary[]>([]);
  const [selectedPackage, setSelectedPackage] = useState("cloud_starter");
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "annual">("monthly");
  const [paymentChannel, setPaymentChannel] = useState<"mobile_money" | "bank_transfer">("mobile_money");
  const [transferReason, setTransferReason] = useState("Hardware replacement");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const data = await portalApi.lookupInstitution(apiBaseUrl, lookupCode);
      setOverview(data);
      const [pkgRes, invRes, subRes] = await Promise.all([
        portalApi.listPackages(apiBaseUrl),
        portalApi.listInvoices(apiBaseUrl, data.institution.id),
        portalApi.listSubscriptions(apiBaseUrl, data.institution.id),
      ]);
      setPackages(pkgRes.packages);
      setInvoices(invRes.invoices);
      setSubscriptions(subRes.subscriptions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lookup failed.");
    }
  }

  async function handleIssueDemo() {
    setError(null);
    setMessage(null);
    try {
      const created = await portalApi.createDemoInstitution(apiBaseUrl, {
        name: "Greenhill Model Academy",
        edition: "institution_suite",
        student_capacity: 1000,
        max_installations: 1,
      });
      setLookupCode(created.institution.institution_code);
      setIssuedKeyBanner(
        `Issued Licence ${created.licence.licence_id_code} · Key (save once): ${created.plain_licence_key}`,
      );
      const data = await portalApi.lookupInstitution(
        apiBaseUrl,
        created.institution.id,
      );
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to issue demo.");
    }
  }

  async function handleOfflineActivate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const check = validateOfflineRequestPayload(reqJson);
    if (!check.valid) {
      setError(check.error ?? "Invalid .emp-req JSON.");
      return;
    }
    try {
      const envelope = await portalApi.activateOffline(apiBaseUrl, reqJson);
      setSignedResult(envelope);
      setMessage(
        "Signed .emp-lic certificate generated. Download and import it on your school PC.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Offline activation failed.");
    }
  }

  function downloadSignedLic() {
    if (!signedResult) return;
    const blob = new Blob([JSON.stringify(signedResult, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${signedResult.certificate.licence_id}.emp-lic`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleLoadReleases() {
    setError(null);
    setMessage(null);
    try {
      const data = await portalApi.listReleases(apiBaseUrl, releaseChannel);
      setReleases(data.items);
      setMessage(
        data.items.length === 0
          ? `No published ${releaseChannel} releases found yet.`
          : `Loaded ${data.items.length} signed ${releaseChannel} release(s).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load releases.");
    }
  }

  function downloadReleaseManifest(rel: PortalReleaseManifest) {
    const blob = new Blob([JSON.stringify(rel, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `emp-${rel.version}-${rel.channel}.manifest.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCreateInvoice(e: FormEvent) {
    e.preventDefault();
    if (!overview) return;
    setError(null);
    setMessage(null);
    try {
      const inv = await portalApi.createInvoice(apiBaseUrl, {
        institution_id: overview.institution.id,
        package_code: selectedPackage,
        billing_period: billingPeriod,
        payment_channel: paymentChannel,
      });
      setMessage(
        `Issued invoice ${inv.invoice_no} (${formatUgx(inv.total_minor, inv.currency_code)}). Entitlements activate upon verified payment.`,
      );
      const invRes = await portalApi.listInvoices(apiBaseUrl, overview.institution.id);
      setInvoices(invRes.invoices);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invoice creation failed.");
    }
  }

  async function handleTransfer(
    licenceId: string,
    installationId: string,
    transferType: "voluntary_release" | "damaged_pc_recovery",
  ) {
    setError(null);
    setMessage(null);
    try {
      const res = await portalApi.requestTransfer(apiBaseUrl, {
        licence_id: licenceId,
        from_installation_id: installationId,
        transfer_type: transferType,
        reason: transferReason,
      });
      setMessage(`Transfer recorded (${res.status}).`);
      if (overview) {
        setOverview(
          await portalApi.lookupInstitution(
            apiBaseUrl,
            overview.institution.id,
          ),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transfer failed.");
    }
  }

  const totalLicences = overview?.licences.length ?? 0;
  const activeLicences =
    overview?.licences.filter((l) => l.status === "active").length ?? 0;
  const maxSeats =
    overview?.licences.reduce((sum, l) => sum + l.max_installations, 0) ?? 0;
  const usedSeats =
    overview?.licences.reduce(
      (sum, l) =>
        sum + l.installations.filter((i) => i.status === "active").length,
      0,
    ) ?? 0;
  const seatPct = maxSeats > 0 ? Math.min(100, Math.round((usedSeats / maxSeats) * 100)) : 0;
  const paidInvoices = invoices.filter((i) => i.status === "paid").length;
  const openInvoices = invoices.filter((i) => i.status !== "paid").length;

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-slate-900">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#0077BB]/10 text-[#0077BB] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-semibold text-base tracking-tight text-slate-900">
              EMP Customer Licensing Portal
            </h1>
            <p className="text-xs text-slate-500">
              Manage perpetual licences, offline activations (.emp-req /
              .emp-lic), and transfers
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs w-full sm:w-auto">
          <span className="text-slate-500 font-medium">Cloud API:</span>
          <input
            type="url"
            value={apiBaseUrl}
            onChange={(e) => setApiBaseUrl(e.target.value)}
            className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-slate-800 font-mono w-full sm:w-56 focus:bg-white focus:border-[#0077BB]"
          />
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-[#CC3311]/10 border border-[#CC3311]/25 text-sm text-[#CC3311]"
          >
            {error}
          </div>
        )}
        {message && (
          <div className="p-3 rounded-lg bg-[#009988]/10 border border-[#009988]/25 text-sm text-[#009988]">
            {message}
          </div>
        )}
        {issuedKeyBanner && (
          <div className="p-3 rounded-lg bg-[#EE7733]/10 border border-[#EE7733]/30 text-sm font-mono text-slate-900">
            {issuedKeyBanner}
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={handleLookup} className="flex flex-wrap sm:flex-nowrap min-w-0 w-full sm:flex-1 gap-2">
            <input
              type="text"
              required
              placeholder="Institution UUID or Code (e.g. INST-000001)"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              className="flex-1 min-w-[180px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:bg-white focus:border-[#0077BB]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white text-sm font-semibold transition-colors w-full sm:w-auto"
            >
              <Search className="w-4 h-4" /> Lookup
            </button>
          </form>

          <button
            type="button"
            onClick={() => void handleIssueDemo()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-medium text-slate-700"
          >
            <RefreshCw className="w-4 h-4" /> Issue Dev Demo Licence
          </button>
        </div>

        {overview && (
          <div className="space-y-5">
            {/* Level-1 Customer Licensing KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-slate-200/90 border-t-2 border-t-[#0077BB] shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Active Licences
                </div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {activeLicences} / {totalLicences}
                </div>
                <p className="text-xs text-slate-500">
                  {overview.institution.institution_code} · Perpetual
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Machine Seat Utilization
                </div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {usedSeats} / {maxSeats}
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0077BB]"
                    style={{ width: `${seatPct}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500">{seatPct}% seats allocated</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Active Subscriptions
                </div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {subscriptions.filter((s) => s.status === "active").length}
                </div>
                <p className="text-xs text-slate-500">
                  {subscriptions.length} total Cloud/AI plans
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Invoices (Paid / Open)
                </div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {paidInvoices} / {openInvoices}
                </div>
                <p className="text-xs text-slate-500">
                  {invoices.length} billing records
                </p>
              </div>
            </div>

            {overview.licences.map((lic) => (
              <div
                key={lic.id}
                className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-[#0077BB] font-semibold text-sm">
                      <Award className="w-4 h-4" />
                      <span>
                        {overview.institution.name} ({overview.institution.institution_code})
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Licence: <code className="font-mono">{lic.licence_id_code}</code> ·
                      Edition: <strong>{lic.edition}</strong> · Cap:{" "}
                      <strong>{lic.student_capacity}</strong> students · Type:{" "}
                      <strong>{lic.licence_type}</strong> · Updates:{" "}
                      <strong>{lic.updates}</strong>
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold uppercase">
                    {lic.status}
                  </span>
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <Laptop className="w-4 h-4" /> Registered Installations (max{" "}
                      {lic.max_installations})
                    </h2>
                    <input
                      type="text"
                      value={transferReason}
                      onChange={(e) => setTransferReason(e.target.value)}
                      placeholder="Transfer reason"
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs w-full sm:w-60"
                    />
                  </div>
                  {lic.installations.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No computers activated yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {lic.installations.map((inst) => (
                        <div
                          key={inst.id}
                          className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-medium">
                              {inst.machine_label ?? "Unnamed PC"}
                            </span>{" "}
                            <code className="font-mono text-slate-500">
                              ({inst.installation_id})
                            </code>{" "}
                            · {inst.activation_mode} ·{" "}
                            <strong className="uppercase">{inst.status}</strong>
                          </div>
                          {inst.status === "active" && (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleTransfer(
                                    lic.licence_id_code,
                                    inst.installation_id,
                                    "voluntary_release",
                                  )
                                }
                                className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50"
                              >
                                Release PC
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleTransfer(
                                    lic.licence_id_code,
                                    inst.installation_id,
                                    "damaged_pc_recovery",
                                  )
                                }
                                className="px-2.5 py-1 rounded border border-amber-300 text-amber-800 hover:bg-amber-50"
                              >
                                Damaged-PC Recovery
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleOfflineActivate}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">
            Offline Activation Assistant (LIC-002)
          </h2>
          <p className="text-xs text-slate-600">
            Paste the <code>.emp-req</code> JSON generated by your offline
            school desktop computer to download a signed <code>.emp-lic</code>{" "}
            certificate.
          </p>
          <textarea
            required
            rows={7}
            placeholder='{"schema_version":1,"licence_key":"EMP-UG-...","institution_name":"...","installation_id":"...","device_fingerprint_hash":"sha256:..."}'
            value={reqJson}
            onChange={(e) => setReqJson(e.target.value)}
            className="w-full rounded-lg border border-slate-300 p-3 text-xs font-mono"
          />
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium"
            >
              Sign Offline Certificate (.emp-lic)
            </button>
            {signedResult && (
              <button
                type="button"
                onClick={downloadSignedLic}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium"
              >
                <Download className="w-4 h-4" /> Download{" "}
                {signedResult.certificate.licence_id}.emp-lic
              </button>
            )}
          </div>
        </form>

        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Lifetime Desktop Releases &amp; Offline USB Downloads (UPD-005)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                All perpetual licences include lifetime software updates.
                Download verified Cloudflare R2 installers and signed{" "}
                <code className="font-mono">manifest.json</code> files for
                offline school PCs.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={releaseChannel}
                onChange={(e) =>
                  setReleaseChannel(
                    e.target.value === "beta" ? "beta" : "stable",
                  )
                }
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              >
                <option value="stable">Stable</option>
                <option value="beta">Beta</option>
              </select>
              <button
                type="button"
                onClick={() => void handleLoadReleases()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white text-xs font-medium"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Load Releases
              </button>
            </div>
          </div>

          {releases.length > 0 && (
            <div className="divide-y divide-slate-100">
              {releases.map((rel) => (
                <div
                  key={`${rel.version}-${rel.channel}-${rel.platform}`}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-900">
                      EMP Desktop v{rel.version} ({rel.channel} · {rel.platform})
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      SHA-256: {rel.sha256} · Key: {rel.key_id}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={rel.download_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-slate-300 hover:bg-slate-50 font-medium"
                    >
                      <Download className="w-3.5 h-3.5" /> Installer
                    </a>
                    <button
                      type="button"
                      onClick={() => downloadReleaseManifest(rel)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-900 text-white font-medium"
                    >
                      <Download className="w-3.5 h-3.5" /> Signed Manifest
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {overview && (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Cloud &amp; AI Subscriptions &amp; Billing Invoices (BIL-001..006)
            </h2>

            {subscriptions.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {subscriptions.map((sub) => (
                  <div
                    key={sub.category}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    <div className="font-semibold uppercase text-[#0077BB]">
                      {sub.category} · {sub.package_code}
                    </div>
                    <div className="text-slate-600 mt-0.5">
                      Status: <strong>{sub.status}</strong> · Expires:{" "}
                      {sub.expires_at ?? "—"}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={handleCreateInvoice}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-xs"
            >
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">
                  Package (Draft Pricing)
                </label>
                <select
                  value={selectedPackage}
                  onChange={(e) => setSelectedPackage(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  {packages.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name} — {formatUgx(p.monthly_price_minor, p.currency_code)}/mo
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Cycle &amp; Channel
                </label>
                <div className="flex gap-2">
                  <select
                    value={billingPeriod}
                    onChange={(e) =>
                      setBillingPeriod(
                        e.target.value === "annual" ? "annual" : "monthly",
                      )
                    }
                    className="flex-1 rounded-lg border border-slate-300 px-2 py-2"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual</option>
                  </select>
                  <select
                    value={paymentChannel}
                    onChange={(e) =>
                      setPaymentChannel(
                        e.target.value === "bank_transfer"
                          ? "bank_transfer"
                          : "mobile_money",
                      )
                    }
                    className="flex-1 rounded-lg border border-slate-300 px-2 py-2"
                  >
                    <option value="mobile_money">MoMo</option>
                    <option value="bank_transfer">Bank</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white font-semibold"
              >
                Create Invoice
              </button>
            </form>

            {invoices.length > 0 && (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2">Invoice #</th>
                      <th className="px-3 py-2">Package</th>
                      <th className="px-3 py-2">Total</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="px-3 py-2 font-mono">{inv.invoice_no}</td>
                        <td className="px-3 py-2">
                          {inv.package_code} ({inv.billing_period})
                        </td>
                        <td className="px-3 py-2 font-medium">
                          {formatUgx(inv.total_minor, inv.currency_code)}
                        </td>
                        <td className="px-3 py-2 uppercase font-semibold">
                          {inv.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
