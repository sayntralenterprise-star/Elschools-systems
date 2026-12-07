import { useState, type FormEvent } from 'react'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
  WifiOff,
} from 'lucide-react'
import { mobileApi, type BoundDeviceRecord } from '../services/mobileApi'
import {
  EncryptedMobileOfflineStore,
  roleCapabilities,
  type MobileStaffRole,
} from '../services/offlineStore'

const mobileStore = new EncryptedMobileOfflineStore()

const INPUT_CLASS =
  'h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:border-[var(--color-accent)] focus:bg-[var(--color-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20'

const PRIMARY_PILL_BTN =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--color-cta)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-cta-hover)] disabled:pointer-events-none disabled:opacity-50'

export function App() {
  const [, setTick] = useState(0)
  const bump = () => setTick((t) => t + 1)

  const [apiBaseUrl, setApiBaseUrl] = useState('http://127.0.0.1:8000')
  const [institutionId, setInstitutionId] = useState('')
  const [role, setRole] = useState<MobileStaffRole>('teacher_lecturer')
  const [userIdentifier, setUserIdentifier] = useState('teacher.okello')
  const [deviceLabel, setDeviceLabel] = useState('Tecno Spark Field Phone')
  const [pinInput, setPinInput] = useState('')

  const [tab, setTab] = useState<'work' | 'devices' | 'ai'>('work')
  const [studentName, setStudentName] = useState('')
  const [draftScore, setDraftScore] = useState('78')
  const [careNote, setCareNote] = useState('Ate lunch and napped 40m')

  const [devices, setDevices] = useState<BoundDeviceRecord[]>([])
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiConsent, setAiConsent] = useState(false)
  const [aiReply, setAiReply] = useState<string | null>(null)

  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const session = mobileStore.getSession()
  const caps = session ? roleCapabilities(session.role) : null

  async function handleRegister(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    try {
      await mobileApi.registerDevice(mobileStore, {
        apiBaseUrl,
        institutionId,
        role,
        userIdentifier,
        deviceLabel,
      })
      if (pinInput.trim().length >= 4) {
        mobileStore.setupPin(pinInput)
        setPinInput('')
      }
      setNotice('Device bound under institution Cloud bundle (zero per-user fee).')
      bump()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Device registration failed.')
    }
  }

  function handleQueueAttendance(e: FormEvent) {
    e.preventDefault()
    setError(null)
    mobileStore.enqueueMutation({
      entity_table: 'student_attendance',
      operation: 'INSERT',
      payload_json: {
        student_name: studentName.trim(),
        status: 'present',
        date: new Date().toISOString().slice(0, 10),
      },
    })
    setStudentName('')
    setNotice('Attendance queued offline cleanly.')
    bump()
  }

  function handleQueueDraftMark() {
    setError(null)
    mobileStore.enqueueMutation({
      entity_table: 'assessment_results',
      operation: 'INSERT',
      payload_json: {
        raw_score_x100: Math.round(Number(draftScore) * 100),
        lock_status: 'draft',
      },
    })
    setNotice('Draft mark queued for Desktop moderation & locking.')
    bump()
  }

  function handleQueueCareLog() {
    setError(null)
    mobileStore.enqueueMutation({
      entity_table: 'ec_daily_care_logs',
      operation: 'INSERT',
      payload_json: { mood: 'Happy', note: careNote },
    })
    setNotice('Early Childhood daily care log queued offline.')
    bump()
  }

  async function handleSyncNow() {
    setError(null)
    setNotice(null)
    try {
      const res = await mobileApi.syncNow(mobileStore)
      setNotice(`Synced: pushed ${res.pushed} item(s), pulled ${res.pulled} update(s).`)
      bump()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sync failed.')
      bump()
    }
  }

  async function handleLoadDevices() {
    setError(null)
    try {
      const res = await mobileApi.listDevices(mobileStore)
      setDevices(res.devices)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed listing devices.')
    }
  }

  async function handleRevokeDevice(id: string) {
    setError(null)
    try {
      await mobileApi.revokeDevice(mobileStore, id, 'Lost/stolen device remote wipe')
      setNotice('Device revoked; next request will wipe its local cache.')
      await handleLoadDevices()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Revoke failed.')
    }
  }

  async function handleAskAi(e: FormEvent) {
    e.preventDefault()
    if (!aiConsent || !session) return
    setError(null)
    try {
      const res = await mobileApi.queryAi(mobileStore, {
        agent_code: session.role === 'owner_director' ? 'reporting' : 'teaching',
        edition_domain: session.role === 'caregiver' ? 'early_childhood' : 'secondary',
        prompt: aiPrompt,
      })
      setAiReply(res.response_text)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI query failed.')
      bump()
    }
  }

  if (session && !mobileStore.isUnlocked()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)] p-4 text-[var(--color-ink)]">
        <div className="w-full max-w-sm space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-[var(--color-ink)]">
                Encrypted Store Locked
              </h1>
              <p className="text-[11px] text-[var(--color-muted)]">
                Enter your device PIN to continue (MOB-005)
              </p>
            </div>
          </div>

          <input
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Enter Device PIN"
            className={INPUT_CLASS}
          />
          <button
            type="button"
            onClick={() => {
              if (!mobileStore.unlock(pinInput)) {
                setError('Incorrect PIN.')
              } else {
                setError(null)
              }
              setPinInput('')
              bump()
            }}
            className={`${PRIMARY_PILL_BTN} w-full`}
          >
            Unlock EMP Mobile
          </button>
          {error && (
            <p className="rounded-[var(--radius-md)] border border-red-200 bg-[var(--color-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--color-danger)]">
              {error}
            </p>
          )}
        </div>
      </div>
    )
  }

  const pendingCount = mobileStore.getPendingQueue().length

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] px-3 py-6 text-[var(--color-ink)]">
      <div className="mx-auto max-w-md overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-sm">
        {/* Dashy Sticky Mobile Topbar */}
        <header className="flex h-16 items-center justify-between border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-accent)] text-white">
              <Smartphone className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-[var(--color-ink)]">
                EMP Mobile Companion
              </h1>
              <p className="text-[11px] text-[var(--color-muted)]">
                Home &raquo;{' '}
                <span className="font-medium text-[var(--color-accent)]">
                  {session
                    ? tab === 'work'
                      ? 'Classroom'
                      : tab === 'devices'
                        ? 'Devices'
                        : 'AI Helper'
                    : 'Device Binding'}
                </span>
              </p>
            </div>
          </div>

          {session ? (
            <button
              type="button"
              onClick={() => {
                mobileStore.lock()
                bump()
              }}
              className="inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-[11px] font-medium text-[var(--color-body)] transition-colors hover:bg-[var(--color-surface-muted)]"
            >
              <Lock className="h-3 w-3" /> Lock
            </button>
          ) : (
            <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
              Phase 8
            </span>
          )}
        </header>

        <div className="space-y-4 bg-[var(--color-canvas)]/55 p-4 text-xs">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[var(--radius-md)] border border-red-200 bg-[var(--color-danger-soft)] px-3 py-2.5 font-medium text-[var(--color-danger)]"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="flex items-start gap-2 rounded-[var(--radius-md)] border border-emerald-200 bg-[#DCFCE7] px-3 py-2.5 font-medium text-[#15803D]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {!session ? (
            <form
              onSubmit={handleRegister}
              className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4"
            >
              <div className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-2.5 text-[11px] text-[var(--color-body)]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]" />
                <span>
                  Requires Cloud Professional or Enterprise. Desktop remains the authoritative
                  system of record.
                </span>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                  Cloud API URL
                </label>
                <input
                  type="url"
                  required
                  value={apiBaseUrl}
                  onChange={(e) => setApiBaseUrl(e.target.value)}
                  placeholder="Cloud API URL"
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                  Institution UUID
                </label>
                <input
                  type="text"
                  required
                  value={institutionId}
                  onChange={(e) => setInstitutionId(e.target.value)}
                  placeholder="Institution UUID"
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                  Staff Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as MobileStaffRole)}
                  className={INPUT_CLASS}
                >
                  <option value="teacher_lecturer">Teacher / Lecturer</option>
                  <option value="caregiver">Early Childhood Caregiver</option>
                  <option value="admin_registrar">Admin / Registrar</option>
                  <option value="owner_director">Owner / Director</option>
                  <option value="bursar">Bursar (Read-Only Finance)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                  Staff Username
                </label>
                <input
                  type="text"
                  required
                  value={userIdentifier}
                  onChange={(e) => setUserIdentifier(e.target.value)}
                  placeholder="Staff username"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                  Device Label
                </label>
                <input
                  type="text"
                  required
                  value={deviceLabel}
                  onChange={(e) => setDeviceLabel(e.target.value)}
                  placeholder="Device label"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                  Optional Lock PIN (4+ digits)
                </label>
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Optional 4+ digit Lock PIN"
                  className={INPUT_CLASS}
                />
              </div>

              <button type="submit" className={`${PRIMARY_PILL_BTN} mt-1 w-full`}>
                Bind Mobile Device
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Dashy 3-Card Round-Icon Mobile KPI Strip */}
              <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-3">
                <div className="flex flex-col justify-between gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DBEAFE] text-[#2563EB]">
                    <UserCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-medium text-[var(--color-muted)]">Role</div>
                    <div className="mt-0.5 truncate text-xs font-bold capitalize text-[var(--color-ink)]">
                      {session.role.replace('_', ' ')}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FEF3C7] text-[#D97706]">
                    <Clock className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-medium text-[var(--color-muted)]">
                      Queue Pending
                    </div>
                    <div className="mt-0.5 text-sm font-bold tabular-nums text-[var(--color-ink)]">
                      {pendingCount}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full ${
                      session.syncPausedReason
                        ? 'bg-[#FEE2E2] text-[#DC2626]'
                        : 'bg-[#DCFCE7] text-[#16A34A]'
                    }`}
                  >
                    <Activity className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-medium text-[var(--color-muted)]">
                      Sync Health
                    </div>
                    <div
                      className={`mt-0.5 text-xs font-bold ${
                        session.syncPausedReason ? 'text-[var(--color-danger)]' : 'text-[#16A34A]'
                      }`}
                    >
                      {session.syncPausedReason ? 'Paused' : 'Ready'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Active Session & Sync Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3.5 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-avatar-bg)] text-xs font-bold uppercase text-white">
                    {session.userIdentifier.slice(0, 2)}
                  </span>
                  <div>
                    <div className="font-semibold text-[var(--color-ink)]">
                      {session.userIdentifier}
                    </div>
                    <div className="text-[11px] text-[var(--color-muted)]">
                      Cursor {session.lastPullCursor}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-body)]">
                    <input
                      type="checkbox"
                      checked={session.lowDataMode}
                      onChange={(e) => {
                        mobileStore.setLowDataMode(e.target.checked)
                        bump()
                      }}
                    />
                    Low Data
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleSyncNow()}
                    className={`${PRIMARY_PILL_BTN} px-3 py-1.5`}
                  >
                    <RefreshCw className="h-3 w-3" /> Sync
                  </button>
                </div>
              </div>

              {session.syncPausedReason && (
                <div className="flex items-start gap-2 rounded-[var(--radius-md)] border border-amber-200 bg-[#FEF3C7] px-3 py-2.5 text-[#92400E]">
                  <WifiOff className="h-4 w-4 shrink-0" />
                  <span>{session.syncPausedReason}</span>
                </div>
              )}

              {/* Dashy Tab Strip */}
              <div className="flex flex-wrap gap-1.5 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-1.5">
                <button
                  type="button"
                  onClick={() => setTab('work')}
                  className={`flex-1 rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-semibold transition-colors ${
                    tab === 'work'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'text-[var(--color-body)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  Classroom
                </button>
                {caps?.canManageDevices && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('devices')
                      void handleLoadDevices()
                    }}
                    className={`flex-1 rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-semibold transition-colors ${
                      tab === 'devices'
                        ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                        : 'text-[var(--color-body)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    Devices
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTab('ai')}
                  className={`flex-1 rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-semibold transition-colors ${
                    tab === 'ai'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'text-[var(--color-body)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  AI Helper
                </button>
              </div>

              {tab === 'work' && caps && (
                <div className="space-y-3">
                  {caps.canMarkAttendance && (
                    <form
                      onSubmit={handleQueueAttendance}
                      className="space-y-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4"
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-[var(--color-ink)]">
                        <ClipboardCheck className="h-4 w-4 text-[var(--color-accent)]" /> Mark
                        Attendance Offline
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          required
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          placeholder="Student name"
                          className={`${INPUT_CLASS} flex-1 min-w-0`}
                        />
                        <button type="submit" className={`${PRIMARY_PILL_BTN} shrink-0`}>
                          Queue
                        </button>
                      </div>
                    </form>
                  )}

                  {caps.canEnterDraftMarks && (
                    <div className="space-y-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
                      <div className="font-semibold text-[var(--color-ink)]">
                        Draft Marks (Sent to Desktop for Locking)
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={draftScore}
                          onChange={(e) => setDraftScore(e.target.value)}
                          className={`${INPUT_CLASS} w-24`}
                        />
                        <button
                          type="button"
                          onClick={handleQueueDraftMark}
                          className={PRIMARY_PILL_BTN}
                        >
                          Queue Draft Score
                        </button>
                      </div>
                    </div>
                  )}

                  {caps.canLogEarlyChildhood && (
                    <div className="space-y-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
                      <div className="font-semibold text-[var(--color-ink)]">
                        Early Childhood Care Log
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={careNote}
                          onChange={(e) => setCareNote(e.target.value)}
                          className={`${INPUT_CLASS} flex-1`}
                        />
                        <button
                          type="button"
                          onClick={handleQueueCareLog}
                          className={PRIMARY_PILL_BTN}
                        >
                          Queue Log
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-3.5 py-2.5 text-[11px] text-[var(--color-body)]">
                    Finance &amp; licence tables are read-only on mobile. Synced roster cache:{' '}
                    <strong className="text-[var(--color-ink)]">
                      {mobileStore.getReplica().students.length}
                    </strong>{' '}
                    students.
                  </div>
                </div>
              )}

              {tab === 'devices' && caps?.canManageDevices && (
                <div className="space-y-2.5">
                  {devices.length === 0 ? (
                    <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4 text-center text-[var(--color-muted)]">
                      No bound mobile devices loaded yet.
                    </div>
                  ) : (
                    devices.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3.5"
                      >
                        <div>
                          <div className="font-semibold text-[var(--color-ink)]">
                            {d.user_identifier} ({d.role})
                          </div>
                          <div className="text-[11px] text-[var(--color-muted)]">
                            {d.device_label ?? d.platform} &middot;{' '}
                            <strong className="uppercase text-[var(--color-accent)]">
                              {d.status}
                            </strong>
                          </div>
                        </div>
                        {d.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => void handleRevokeDevice(d.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-[var(--color-danger)] px-3 py-1.5 text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
                          >
                            <ShieldAlert className="h-3 w-3" /> Wipe
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'ai' && (
                <form
                  onSubmit={handleAskAi}
                  className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--color-ink)]">
                    <Sparkles className="h-4 w-4 text-[var(--color-accent)]" /> Advisory AI
                    Assistant
                  </div>
                  <textarea
                    required
                    rows={3}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Ask for revision ideas or summary..."
                    className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-2.5 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:border-[var(--color-accent)] focus:bg-[var(--color-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20"
                  />
                  <label className="flex items-center gap-2 text-[11px] text-[var(--color-body)]">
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
                    className={`${PRIMARY_PILL_BTN} w-full`}
                  >
                    Send to Cloud AI Gateway
                  </button>
                  {aiReply && (
                    <pre className="whitespace-pre-wrap rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-accent-soft)]/50 p-3 font-sans text-xs text-[var(--color-ink)]">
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
  )
}
