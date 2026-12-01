import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { mobileApi, type BoundDeviceRecord } from "../services/mobileApi";
import {
  EncryptedMobileOfflineStore,
  roleCapabilities,
  type MobileStaffRole,
} from "../services/offlineStore";

const mobileStore = new EncryptedMobileOfflineStore();

export function App() {
  const [, setTick] = useState(0);
  const bump = () => setTick((t) => t + 1);

  const [apiBaseUrl, setApiBaseUrl] = useState("http://127.0.0.1:8000");
  const [institutionId, setInstitutionId] = useState("");
  const [role, setRole] = useState<MobileStaffRole>("teacher_lecturer");
  const [userIdentifier, setUserIdentifier] = useState("teacher.okello");
  const [deviceLabel, setDeviceLabel] = useState("Tecno Spark Field Phone");
  const [pinInput, setPinInput] = useState("");

  const [tab, setTab] = useState<"work" | "devices" | "ai">("work");
  const [studentName, setStudentName] = useState("");
  const [draftScore, setDraftScore] = useState("78");
  const [careNote, setCareNote] = useState("Ate lunch and napped 40m");

  const [devices, setDevices] = useState<BoundDeviceRecord[]>([]);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiConsent, setAiConsent] = useState(false);
  const [aiReply, setAiReply] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const session = mobileStore.getSession();
  const caps = session ? roleCapabilities(session.role) : null;

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await mobileApi.registerDevice(mobileStore, {
        apiBaseUrl,
        institutionId,
        role,
        userIdentifier,
        deviceLabel,
      });
      if (pinInput.trim().length >= 4) {
        mobileStore.setupPin(pinInput);
        setPinInput("");
      }
      setNotice("Device bound under institution Cloud bundle (zero per-user fee).");
      bump();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Device registration failed.");
    }
  }

  function handleQueueAttendance(e: FormEvent) {
    e.preventDefault();
    setError(null);
    mobileStore.enqueueMutation({
      entity_table: "student_attendance",
      operation: "INSERT",
      payload_json: {
        student_name: studentName.trim(),
        status: "present",
        date: new Date().toISOString().slice(0, 10),
      },
    });
    setStudentName("");
    setNotice("Attendance queued offline cleanly.");
    bump();
  }

  function handleQueueDraftMark() {
    setError(null);
    mobileStore.enqueueMutation({
      entity_table: "assessment_results",
      operation: "INSERT",
      payload_json: {
        raw_score_x100: Math.round(Number(draftScore) * 100),
        lock_status: "draft",
      },
    });
    setNotice("Draft mark queued for Desktop moderation & locking.");
    bump();
  }

  function handleQueueCareLog() {
    setError(null);
    mobileStore.enqueueMutation({
      entity_table: "ec_daily_care_logs",
      operation: "INSERT",
      payload_json: { mood: "Happy", note: careNote },
    });
    setNotice("Early Childhood daily care log queued offline.");
    bump();
  }

  async function handleSyncNow() {
    setError(null);
    setNotice(null);
    try {
      const res = await mobileApi.syncNow(mobileStore);
      setNotice(`Synced: pushed ${res.pushed} item(s), pulled ${res.pulled} update(s).`);
      bump();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sync failed.");
      bump();
    }
  }

  async function handleLoadDevices() {
    setError(null);
    try {
      const res = await mobileApi.listDevices(mobileStore);
      setDevices(res.devices);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed listing devices.");
    }
  }

  async function handleRevokeDevice(id: string) {
    setError(null);
    try {
      await mobileApi.revokeDevice(mobileStore, id, "Lost/stolen device remote wipe");
      setNotice("Device revoked; next request will wipe its local cache.");
      await handleLoadDevices();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revoke failed.");
    }
  }

  async function handleAskAi(e: FormEvent) {
    e.preventDefault();
    if (!aiConsent || !session) return;
    setError(null);
    try {
      const res = await mobileApi.queryAi(mobileStore, {
        agent_code: session.role === "owner_director" ? "reporting" : "teaching",
        edition_domain: session.role === "caregiver" ? "early_childhood" : "secondary",
        prompt: aiPrompt,
      });
      setAiReply(res.response_text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI query failed.");
      bump();
    }
  }

  if (session && !mobileStore.isUnlocked()) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#F6F8FB] text-slate-900">
        <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200/90 border-t-2 border-t-[#0077BB] shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#0077BB] font-semibold text-sm">
            <Lock className="w-4 h-4" /> Encrypted Store Locked (MOB-005)
          </div>
          <input
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Enter Device PIN"
            className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-sm focus:bg-white focus:border-[#0077BB]"
          />
          <button
            type="button"
            onClick={() => {
              if (!mobileStore.unlock(pinInput)) {
                setError("Incorrect PIN.");
              } else {
                setError(null);
              }
              setPinInput("");
              bump();
            }}
            className="w-full py-2 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white font-semibold text-sm transition-colors"
          >
            Unlock EMP Mobile
          </button>
          {error && <p className="text-xs text-[#CC3311]">{error}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8FB] py-6 px-3">
      <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200/90 border-t-2 border-t-[#0077BB] shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <header className="bg-white border-b border-slate-200 px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-slate-900">
                EMP Mobile Companion
              </h1>
              <p className="text-[11px] text-slate-500">
                Teacher, Caregiver &amp; Admin Only (Phase 8)
              </p>
            </div>
          </div>
          {session && (
            <button
              type="button"
              onClick={() => {
                mobileStore.lock();
                bump();
              }}
              className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-[11px]"
            >
              Lock
            </button>
          )}
        </header>

        <div className="p-4 space-y-4 text-xs">
          {error && (
            <div role="alert" className="p-2.5 rounded-lg bg-[#CC3311]/10 border border-[#CC3311]/25 text-[#CC3311] flex gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="p-2.5 rounded-lg bg-[#009988]/10 border border-[#009988]/25 text-[#009988] flex gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {!session ? (
            <form onSubmit={handleRegister} className="space-y-3">
              <div className="p-2.5 rounded bg-slate-50 border border-slate-200 text-slate-600">
                Requires Cloud Professional or Enterprise. Desktop remains system of record.
              </div>
              <input
                type="url"
                required
                value={apiBaseUrl}
                onChange={(e) => setApiBaseUrl(e.target.value)}
                placeholder="Cloud API URL"
                className="w-full rounded border border-slate-300 px-3 py-2 font-mono"
              />
              <input
                type="text"
                required
                value={institutionId}
                onChange={(e) => setInstitutionId(e.target.value)}
                placeholder="Institution UUID"
                className="w-full rounded border border-slate-300 px-3 py-2 font-mono"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as MobileStaffRole)}
                className="w-full rounded border border-slate-300 px-3 py-2"
              >
                <option value="teacher_lecturer">Teacher / Lecturer</option>
                <option value="caregiver">Early Childhood Caregiver</option>
                <option value="admin_registrar">Admin / Registrar</option>
                <option value="owner_director">Owner / Director</option>
                <option value="bursar">Bursar (Read-Only Finance)</option>
              </select>
              <input
                type="text"
                required
                value={userIdentifier}
                onChange={(e) => setUserIdentifier(e.target.value)}
                placeholder="Staff username"
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
              <input
                type="text"
                required
                value={deviceLabel}
                onChange={(e) => setDeviceLabel(e.target.value)}
                placeholder="Device label"
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Optional 4+ digit Lock PIN"
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white font-semibold transition-colors"
              >
                Bind Mobile Device
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Compact 3-Card Mobile KPI Strip */}
              <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Role
                  </div>
                  <div className="text-xs font-bold text-slate-900 truncate mt-0.5 capitalize">
                    {session.role.replace("_", " ")}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Queue Pending
                  </div>
                  <div className="text-sm font-bold text-[#0077BB] tabular-nums mt-0.5">
                    {mobileStore.getPendingQueue().length}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Sync Health
                  </div>
                  <div
                    className={`text-xs font-bold mt-0.5 ${
                      session.syncPausedReason ? "text-[#EE7733]" : "text-[#009988]"
                    }`}
                  >
                    {session.syncPausedReason ? "Paused" : "Ready"}
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900">
                    {session.userIdentifier}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Cursor {session.lastPullCursor}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1 text-[11px]">
                    <input
                      type="checkbox"
                      checked={session.lowDataMode}
                      onChange={(e) => {
                        mobileStore.setLowDataMode(e.target.checked);
                        bump();
                      }}
                    />
                    Low Data
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleSyncNow()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white font-semibold"
                  >
                    <RefreshCw className="w-3 h-3" /> Sync
                  </button>
                </div>
              </div>

              {session.syncPausedReason && (
                <div className="p-2.5 rounded-lg bg-[#EE7733]/10 border border-[#EE7733]/30 text-slate-900 flex gap-2">
                  <WifiOff className="w-4 h-4 shrink-0 text-[#EE7733]" />
                  <span>{session.syncPausedReason}</span>
                </div>
              )}

              <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
                <button
                  type="button"
                  onClick={() => setTab("work")}
                  className={`px-3 py-1 rounded-lg font-semibold ${
                    tab === "work" ? "bg-[#0077BB] text-white" : "bg-slate-100 text-slate-700"
                  }`}
                >
                  Classroom
                </button>
                {caps?.canManageDevices && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab("devices");
                      void handleLoadDevices();
                    }}
                    className={`px-3 py-1 rounded-lg font-semibold ${
                      tab === "devices" ? "bg-[#0077BB] text-white" : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    Devices
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTab("ai")}
                  className={`px-3 py-1 rounded-lg font-semibold ${
                    tab === "ai" ? "bg-[#0077BB] text-white" : "bg-slate-100 text-slate-700"
                  }`}
                >
                  AI Helper
                </button>
              </div>

              {tab === "work" && caps && (
                <div className="space-y-3">
                  {caps.canMarkAttendance && (
                    <form onSubmit={handleQueueAttendance} className="space-y-2 p-3 border border-slate-200 rounded-lg">
                      <div className="font-semibold flex items-center gap-1">
                        <ClipboardCheck className="w-3.5 h-3.5 text-[#0077BB]" /> Mark Attendance Offline
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          required
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          placeholder="Student name"
                          className="flex-1 min-w-0 rounded border border-slate-300 px-2 py-1.5"
                        />
                        <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white font-semibold shrink-0">
                          Queue
                        </button>
                      </div>
                    </form>
                  )}

                  {caps.canEnterDraftMarks && (
                    <div className="p-3 border border-slate-200 rounded-lg space-y-2">
                      <div className="font-semibold">
                        Draft Marks (Sent to Desktop for Locking)
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={draftScore}
                          onChange={(e) => setDraftScore(e.target.value)}
                          className="w-24 rounded border border-slate-300 px-2 py-1.5"
                        />
                        <button
                          type="button"
                          onClick={handleQueueDraftMark}
                          className="px-3 py-1.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white font-semibold"
                        >
                          Queue Draft Score
                        </button>
                      </div>
                    </div>
                  )}

                  {caps.canLogEarlyChildhood && (
                    <div className="p-3 border border-slate-200 rounded-lg space-y-2">
                      <div className="font-semibold">Early Childhood Care Log</div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={careNote}
                          onChange={(e) => setCareNote(e.target.value)}
                          className="flex-1 rounded border border-slate-300 px-2 py-1.5"
                        />
                        <button
                          type="button"
                          onClick={handleQueueCareLog}
                          className="px-3 py-1.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white font-semibold"
                        >
                          Queue Log
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200 text-slate-600">
                    Finance &amp; licence tables are read-only on mobile. Synced roster cache:{" "}
                    <strong>{mobileStore.getReplica().students.length}</strong> students.
                  </div>
                </div>
              )}

              {tab === "devices" && caps?.canManageDevices && (
                <div className="space-y-2">
                  {devices.map((d) => (
                    <div key={d.id} className="p-2.5 border border-slate-200 rounded-lg flex items-center justify-between">
                      <div>
                        <div className="font-semibold">{d.user_identifier} ({d.role})</div>
                        <div className="text-[11px] text-slate-500">
                          {d.device_label ?? d.platform} · <strong className="uppercase">{d.status}</strong>
                        </div>
                      </div>
                      {d.status === "active" && (
                        <button
                          type="button"
                          onClick={() => void handleRevokeDevice(d.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#CC3311] text-white font-semibold"
                        >
                          <ShieldAlert className="w-3 h-3" /> Wipe
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {tab === "ai" && (
                <form onSubmit={handleAskAi} className="space-y-3">
                  <div className="flex items-center gap-1 font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-[#0077BB]" /> Advisory AI Assistant
                  </div>
                  <textarea
                    required
                    rows={3}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Ask for revision ideas or summary..."
                    className="w-full rounded border border-slate-300 p-2"
                  />
                  <label className="flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={aiConsent}
                      onChange={(e) => setAiConsent(e.target.checked)}
                    />
                    I confirm pseudonymised transit (AI-Generated Advisory only).
                  </label>
                  <button
                    type="submit"
                    disabled={!aiConsent}
                    className="w-full py-2 rounded-lg bg-[#0077BB] hover:bg-[#005F96] disabled:opacity-50 text-white font-semibold"
                  >
                    Send to Cloud AI Gateway
                  </button>
                  {aiReply && (
                    <pre className="p-2.5 rounded-lg bg-[#009988]/10 border border-[#009988]/25 whitespace-pre-wrap font-sans">
                      {aiReply}
                    </pre>
                  )}
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
