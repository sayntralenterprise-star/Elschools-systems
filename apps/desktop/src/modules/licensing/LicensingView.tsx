import { useEffect, useState, type FormEvent } from "react";
import {
  Award,
  CheckCircle2,
  Cloud,
  Copy,
  KeyRound,
  ShieldAlert,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  describeCapacityStatus,
  empApi,
  formatEmpError,
  hasPermission,
  type AuthSession,
  type BootstrapStatus,
  type EntitlementSnapshot,
} from "../../services/ipc";

interface LicensingViewProps {
  status: BootstrapStatus;
  session: AuthSession;
}

export function LicensingView({ status, session }: LicensingViewProps) {
  const [snapshot, setSnapshot] = useState<EntitlementSnapshot | null>(null);
  const [apiBaseUrl, setApiBaseUrl] = useState("http://127.0.0.1:8000");
  const [licenceKey, setLicenceKey] = useState("");
  const [institutionName, setInstitutionName] = useState(
    status.institution?.name ?? "",
  );
  const [offlineReqJson, setOfflineReqJson] = useState<string>("");
  const [offlineRespJson, setOfflineRespJson] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canManage = hasPermission(session, "institution.manage");

  async function refresh() {
    try {
      setSnapshot(await empApi.getLicenceStatus());
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleOnlineActivate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await empApi.activateOnline(
        apiBaseUrl,
        licenceKey,
        institutionName,
      );
      setMessage(
        `Online activation succeeded for ${res.licence_id} (${res.edition}). Verified Ed25519 signature locally.`,
      );
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateOfflineReq() {
    setError(null);
    setMessage(null);
    try {
      const req = await empApi.generateOfflineRequest(
        licenceKey,
        institutionName,
      );
      setOfflineReqJson(JSON.stringify(req, null, 2));
      setMessage(
        "Generated offline .emp-req payload. Upload or paste it in the Customer Licensing Portal on any internet-connected device.",
      );
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleImportOfflineResp(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await empApi.importOfflineResponse(offlineRespJson);
      setMessage(
        `Offline activation verified and stored (${res.licence_id}, ${res.student_capacity} student cap, lifetime updates).`,
      );
      setOfflineRespJson("");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setBusy(false);
    }
  }

  async function copyOfflineRequest() {
    if (!offlineReqJson) return;
    await navigator.clipboard.writeText(offlineReqJson);
    setMessage("Copied .emp-req JSON to clipboard.");
  }

  const capInfo = snapshot
    ? describeCapacityStatus(snapshot.capacity_status)
    : null;
  const pct =
    snapshot && snapshot.student_capacity_limit > 0
      ? Math.min(
          120,
          Math.round(
            (snapshot.active_student_count / snapshot.student_capacity_limit) *
              100,
          ),
        )
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Institution Licensing & Entitlements (LIC-001..007)
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Perpetual institution software ownership with lifetime updates. Cloud
          and AI entitlements are strictly separate and optional.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800"
        >
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {message}
        </div>
      )}

      {snapshot && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                1. Perpetual Software Licence
              </span>
              <Award className="w-4 h-4 text-teal-600" />
            </div>
            {snapshot.licence_valid && snapshot.licence ? (
              <>
                <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{snapshot.licence.licence_id} · Active (Perpetual)</span>
                </div>
                <p className="text-xs text-slate-600">
                  Edition: <strong>{snapshot.licence.edition}</strong> ·
                  Updates: <strong>{snapshot.licence.updates}</strong>
                </p>
                <p className="text-xs text-slate-500">
                  Fingerprint:{" "}
                  {snapshot.licence.fingerprint_match.matched_components}/
                  {snapshot.licence.fingerprint_match.total_components} signals{" "}
                  {snapshot.fingerprint_matched ? "(OK)" : "(Transfer Recommended)"}
                </p>
              </>
            ) : (
              <div className="flex items-center gap-2 text-amber-700 font-medium text-sm">
                <ShieldAlert className="w-4 h-4" />
                <span>Not yet activated on this machine</span>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                2. Student Capacity Band (LIC-005)
              </span>
              <KeyRound className="w-4 h-4 text-teal-600" />
            </div>
            <div className="text-lg font-semibold text-slate-900">
              {snapshot.active_student_count} /{" "}
              {snapshot.student_capacity_limit || "—"} students
            </div>
            {snapshot.student_capacity_limit > 0 && (
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full ${
                    snapshot.capacity_status === "blocked_over_110"
                      ? "bg-rose-600"
                      : snapshot.capacity_status === "ok"
                        ? "bg-emerald-600"
                        : "bg-amber-500"
                  }`}
                  style={{ width: `${Math.min(100, pct)}%` }}
                />
              </div>
            )}
            <p className="text-xs text-slate-600">
              {capInfo?.label} · Warn at 90%, +10% grace buffer.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                3. Optional Add-Ons (Independent)
              </span>
              <Cloud className="w-4 h-4 text-teal-600" />
            </div>
            <div className="text-xs space-y-1.5 text-slate-700">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Cloud className="w-3.5 h-3.5 text-slate-400" /> Cloud
                  Services
                </span>
                <span className="font-medium">
                  {snapshot.cloud_active
                    ? `${snapshot.cloud_package} (Active)`
                    : "Not Subscribed"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-slate-400" /> AI Layer
                </span>
                <span className="font-medium">
                  {snapshot.ai_active
                    ? `${snapshot.ai_credits_remaining} credits`
                    : "Not Subscribed"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 pt-1">
                Stopping Cloud or AI never locks your local software or exports.
              </p>
            </div>
          </div>
        </div>
      )}

      {canManage && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleOnlineActivate}
            className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold text-slate-900">
              Online Activation (LIC-001)
            </h2>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Cloud Licensing API Base URL
              </span>
              <input
                type="url"
                required
                value={apiBaseUrl}
                onChange={(e) => setApiBaseUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Institution Name
              </span>
              <input
                type="text"
                required
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Licence Key
              </span>
              <input
                type="text"
                required
                placeholder="EMP-UG-XXXX-XXXX-XXXX"
                value={licenceKey}
                onChange={(e) => setLicenceKey(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-medium"
              >
                Activate Online
              </button>
              <button
                type="button"
                onClick={handleGenerateOfflineReq}
                className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium"
              >
                Generate Offline Request (.emp-req)
              </button>
            </div>
            {offlineReqJson && (
              <div className="space-y-1.5 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">
                    Offline Request Payload (.emp-req)
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyOfflineRequest()}
                    className="inline-flex items-center gap-1 text-xs text-teal-700 hover:underline"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={6}
                  value={offlineReqJson}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2 text-xs font-mono"
                />
              </div>
            )}
          </form>

          <form
            onSubmit={handleImportOfflineResp}
            className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Upload className="w-4 h-4 text-teal-600" />
              <span>Import Signed Offline Certificate (.emp-lic, LIC-002)</span>
            </h2>
            <p className="text-xs text-slate-600">
              Paste the signed JSON contents of your <code>.emp-lic</code>{" "}
              response file from the Customer Licensing Portal. Rust verifies
              the Ed25519 signature against the embedded public key offline.
            </p>
            <textarea
              required
              rows={9}
              placeholder='{"certificate": { ... }, "signature": "..."}'
              value={offlineRespJson}
              onChange={(e) => setOfflineRespJson(e.target.value)}
              className="w-full rounded-lg border border-slate-300 p-3 text-xs font-mono"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-sm font-medium"
            >
              Verify & Import .emp-lic Certificate
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
