import { useEffect, useState, type FormEvent } from 'react'
import {
  Award,
  CalendarPlus,
  CheckCircle2,
  Cloud,
  DatabaseBackup,
  Download,
  FileClock,
  FolderArchive,
  HardDriveDownload,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  UploadCloud,
  UserPlus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import { cn } from '@/lib/utils'
import { empBridge, isTauriRuntime } from '@/services/empBridge'
import {
  describeCapacityStatus,
  formatBytes,
  type AuditEventView,
  type BackupRecordView,
  type CalendarOverview,
  type ChangeJournalStats,
  type CloudStatusView,
  type CloudStorageUsageView,
  type EntitlementSnapshot,
  type PermissionView,
  type RoleView,
  type UpdateStatusView,
  type UserListItem,
} from '@/services/ipc'

export type PlatformTabId = 'licensing' | 'backups' | 'cloud' | 'updates' | 'calendar-audit'

interface PlatformOpsModuleProps {
  initialTab?: PlatformTabId
  activeStudentCount: number
  onCapacityChanged?: () => void
  onNotice: (message: string) => void
}

export function PlatformOpsModule({
  initialTab = 'licensing',
  activeStudentCount,
  onCapacityChanged,
  onNotice,
}: PlatformOpsModuleProps) {
  const { school } = useSchoolConfig()
  const [tab, setTab] = useState<PlatformTabId>(initialTab)
  const [entitlements, setEntitlements] = useState<EntitlementSnapshot | null>(null)
  const [backups, setBackups] = useState<BackupRecordView[]>([])
  const [cloud, setCloud] = useState<CloudStatusView | null>(null)
  const [storage, setStorage] = useState<CloudStorageUsageView | null>(null)
  const [updates, setUpdates] = useState<UpdateStatusView | null>(null)
  const [calendar, setCalendar] = useState<CalendarOverview>({ years: [], terms: [] })
  const [users, setUsers] = useState<UserListItem[]>([])
  const [roles, setRoles] = useState<RoleView[]>([])
  const [permissions, setPermissions] = useState<PermissionView[]>([])
  const [auditEvents, setAuditEvents] = useState<AuditEventView[]>([])
  const [journalStats, setJournalStats] = useState<ChangeJournalStats | null>(null)

  // Licensing forms
  const [apiUrl, setApiUrl] = useState('https://cloud.emp-ug.example')
  const [licenceKey, setLicenceKey] = useState('EMP-UG-DEMO-1000-2025')
  const [offlineReq, setOfflineReq] = useState('')
  const [offlineResp, setOfflineResp] = useState('')
  const [capInput, setCapInput] = useState('1000')

  // Updates & Calendar & User forms
  const [manifestCheck, setManifestCheck] = useState<{ version: string; notes: string; sha256: string } | null>(null)
  const [yearName, setYearName] = useState('')
  const [termName, setTermName] = useState('')
  const [newUsername, setNewUsername] = useState('')
  const [newFullName, setNewFullName] = useState('')
  const [newRoleCode, setNewRoleCode] = useState('teacher_lecturer')
  const [newPassword, setNewPassword] = useState('SchoolPass2025!')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  const loadAll = async () => {
    try {
      const [ent, baks, cld, stg, upd, cal, usr, aud] = await Promise.all([
        empBridge.getLicenceStatus(activeStudentCount),
        empBridge.listBackups(),
        empBridge.getCloudStatus(),
        empBridge.getCloudStorageUsage(),
        empBridge.getUpdateStatus(),
        empBridge.listCalendar(),
        empBridge.listUsersAndRoles(),
        empBridge.listAuditAndJournal(),
      ])
      setEntitlements(ent)
      setCapInput(String(ent.student_capacity_limit || 1000))
      setBackups(baks)
      setCloud(cld)
      setStorage(stg)
      setUpdates(upd)
      setCalendar(cal)
      setUsers(usr.users)
      setRoles(usr.roles)
      setPermissions(usr.permissions)
      setAuditEvents(aud.events)
      setJournalStats(aud.stats)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load platform state.')
    }
  }

  useEffect(() => {
    void loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStudentCount])

  const handleActivateOnline = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    try {
      const cert = await empBridge.activateOnline(apiUrl, licenceKey, school.schoolName)
      await loadAll()
      onCapacityChanged?.()
      onNotice(`Perpetual licence ${cert.licence_id} activated (${cert.updates} updates).`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Activation failed.')
    }
  }

  const handleGenerateOfflineReq = async () => {
    const req = await empBridge.generateOfflineRequest(licenceKey, school.schoolName)
    setOfflineReq(JSON.stringify(req, null, 2))
    onNotice('Generated .emp-req payload for USB offline activation.')
  }

  const handleImportOfflineLic = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    try {
      const res = await empBridge.importOfflineResponse(offlineResp)
      setOfflineResp('')
      await loadAll()
      onCapacityChanged?.()
      onNotice(`Imported signed Ed25519 certificate ${res.licence_id}.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid .emp-lic envelope.')
    }
  }

  const handleFullExport = async () => {
    const res = await empBridge.exportFullInstitutionData({
      school_config: school,
      active_students: activeStudentCount,
    })
    await loadAll()
    onNotice(`Generated ungated FR-102 Open Export (${res.archive_path}).`)
  }

  const capInfo = entitlements ? describeCapacityStatus(entitlements.capacity_status) : null
  const capPct =
    entitlements && entitlements.student_capacity_limit > 0
      ? Math.min(115, Math.round((entitlements.active_student_count / entitlements.student_capacity_limit) * 100))
      : 0

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            Platform Operations, Offline Engine &amp; Licensing
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Perpetual licensing (LIC-001..007), verified SQLite backups &amp; ungated FR-102 export, Cloudflare R2 sync, signed updates, and immutable audit trail.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)]">
          <span className="h-2 w-2 rounded-full bg-[var(--color-success)]" />
          {isTauriRuntime() ? 'Tauri Rust + SQLite Engine Active' : 'Browser Preview Engine (Syncs identically to Tauri)'}
        </span>
      </div>

      {errorMsg && (
        <div className="rounded-[var(--radius-md)] border border-red-200 bg-[var(--color-danger-soft)] px-4 py-2.5 text-xs font-medium text-[var(--color-danger)]">
          {errorMsg}
        </div>
      )}

      {/* 4 Summary Cards in dashy style */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A]">
            <Award className="h-5 w-5" />
          </div>
          <div className="text-right">
            <p className="text-xs font-medium text-[var(--color-muted)]">Perpetual Licence</p>
            <p className="mt-1 text-sm font-bold text-[var(--color-ink)]">
              {entitlements?.licence?.licence_id ?? 'Offline / Trial'}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DBEAFE] text-[#2563EB]">
            <DatabaseBackup className="h-5 w-5" />
          </div>
          <div className="text-right">
            <p className="text-xs font-medium text-[var(--color-muted)]">Verified Backups</p>
            <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">{backups.length}</p>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF3C7] text-[#D97706]">
            <Cloud className="h-5 w-5" />
          </div>
          <div className="text-right">
            <p className="text-xs font-medium text-[var(--color-muted)]">Sync Pending / Conflicts</p>
            <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">
              {cloud?.pending_changes ?? 0} / {cloud?.open_conflicts.length ?? 0}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EEEDFD] text-[#4C4AE6]">
            <FileClock className="h-5 w-5" />
          </div>
          <div className="text-right">
            <p className="text-xs font-medium text-[var(--color-muted)]">Audit Events</p>
            <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">{auditEvents.length}</p>
          </div>
        </div>
      </section>

      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <Tabs value={tab} onValueChange={(v) => setTab(v as PlatformTabId)}>
          <TabsList>
            <TabsTrigger value="licensing">Licensing &amp; Capacity</TabsTrigger>
            <TabsTrigger value="backups">Backups &amp; FR-102 Export</TabsTrigger>
            <TabsTrigger value="cloud">Cloudflare R2 &amp; Sync</TabsTrigger>
            <TabsTrigger value="updates">Lifetime Updates</TabsTrigger>
            <TabsTrigger value="calendar-audit">Calendar, Users &amp; Audit</TabsTrigger>
          </TabsList>

          {/* TAB 1: LICENSING & CAPACITY */}
          <TabsContent value="licensing">
            <div className="space-y-5">
              {entitlements && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                    <p className="font-semibold uppercase tracking-wider text-[var(--color-muted)]">Software Ownership</p>
                    <p className="mt-1.5 text-sm font-bold text-[var(--color-ink)]">
                      {entitlements.licence?.licence_id ?? 'Trial'} · Perpetual
                    </p>
                    <p className="mt-1 text-[var(--color-body)]">
                      Updates: <strong>Lifetime</strong> · Fingerprint: {entitlements.licence?.fingerprint_match.matched_components ?? 4}/4 signals
                    </p>
                  </div>

                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold uppercase tracking-wider text-[var(--color-muted)]">Student Capacity (LIC-005)</p>
                      <span className="font-bold text-[var(--color-accent)]">
                        {entitlements.active_student_count} / {entitlements.student_capacity_limit}
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          entitlements.capacity_status === 'blocked_over_110'
                            ? 'bg-[var(--color-danger)]'
                            : entitlements.capacity_status === 'ok'
                              ? 'bg-[var(--color-success)]'
                              : 'bg-[#D97706]'
                        )}
                        style={{ width: `${Math.min(100, capPct)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[var(--color-body)]">
                      Status: <strong>{capInfo?.label}</strong> (Warn 90%, +10% grace)
                    </p>
                    {!isTauriRuntime() && (
                      <div className="mt-2 flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          value={capInput}
                          onChange={(e) => setCapInput(e.target.value)}
                          className="h-7 w-20 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-[11px]"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => {
                            void empBridge.updateMockStudentCapacityLimit(Number(capInput) || 1000).then(async () => {
                              await loadAll()
                              onCapacityChanged?.()
                              onNotice(`Updated simulated licence capacity band to ${capInput} students.`)
                            })
                          }}
                        >
                          Test Cap Band
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                    <p className="font-semibold uppercase tracking-wider text-[var(--color-muted)]">3 Isolated Pillars</p>
                    <p className="mt-1.5 text-[var(--color-body)]">
                      Cloud Sync: <strong>{entitlements.cloud_active ? entitlements.cloud_package : 'None'}</strong>
                    </p>
                    <p className="mt-0.5 text-[var(--color-body)]">
                      AI Gateway: <strong>{entitlements.ai_active ? `${entitlements.ai_credits_remaining} credits` : 'None'}</strong>
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--color-muted)]">
                      Unlimited staff accounts · Stopping Cloud/AI never locks exports.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <form onSubmit={handleActivateOnline} className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4 text-xs">
                  <h3 className="text-sm font-semibold text-[var(--color-ink)]">Online &amp; Offline Request (.emp-req)</h3>
                  <input
                    type="url"
                    value={apiUrl}
                    onChange={(e) => setApiUrl(e.target.value)}
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 font-mono text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={licenceKey}
                    onChange={(e) => setLicenceKey(e.target.value)}
                    placeholder="EMP-UG-XXXX-XXXX-XXXX"
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 font-mono text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" variant="primary" size="sm">Activate Online</Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => void handleGenerateOfflineReq()}>
                      Generate .emp-req
                    </Button>
                  </div>
                  {offlineReq && (
                    <textarea readOnly rows={5} value={offlineReq} className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-stripe)] p-2 font-mono text-[11px]" />
                  )}
                </form>

                <form onSubmit={handleImportOfflineLic} className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4 text-xs">
                  <h3 className="text-sm font-semibold text-[var(--color-ink)]">Import Signed Certificate (.emp-lic)</h3>
                  <textarea
                    required
                    rows={6}
                    value={offlineResp}
                    onChange={(e) => setOfflineResp(e.target.value)}
                    placeholder='{"certificate": { "licence_id": "EDU-UG-0000128", "student_capacity": 1000 }, "signature": "..."}'
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] p-2.5 font-mono text-[11px]"
                  />
                  <Button type="submit" variant="outline" size="sm">Verify Ed25519 Signature &amp; Import</Button>
                </form>
              </div>
            </div>
          </TabsContent>

          {/* TAB 2: BACKUPS & OPEN EXPORT */}
          <TabsContent value="backups">
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
                    <ShieldCheck className="h-4 w-4 text-[var(--color-accent)]" />
                    SQLite Online Backup API (BAK-001..004)
                  </h3>
                  <p className="text-[var(--color-body)]">
                    Takes a hot, integrity-checked copy without locking school computers, rotated across daily/weekly/monthly/pre-migration tiers.
                  </p>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      void empBridge.createBackupNow('daily').then(async (b) => {
                        await loadAll()
                        onNotice(`Created verified backup ${b.file_path} (${formatBytes(b.size_bytes)}).`)
                      })
                    }}
                  >
                    <HardDriveDownload className="h-3.5 w-3.5" /> Create Verified Backup Now
                  </Button>
                </div>

                <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
                    <FolderArchive className="h-4 w-4 text-[var(--color-success)]" />
                    Full Open-Format Data Export (FR-102 — Always Unlocked)
                  </h3>
                  <p className="text-[var(--color-body)]">
                    Zero licence, capacity, or cloud gate. Exports every student, academic, attendance, finance &amp; audit table cleanly.
                  </p>
                  <Button type="button" variant="outline" size="sm" onClick={() => void handleFullExport()}>
                    <Download className="h-3.5 w-3.5" /> Export Full Institution Data
                  </Button>
                </div>
              </div>

              <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                      <th className="px-4 py-3 font-semibold">Tier</th>
                      <th className="px-4 py-3 font-semibold">Path</th>
                      <th className="px-4 py-3 font-semibold">Size</th>
                      <th className="px-4 py-3 font-semibold">Integrity</th>
                      <th className="px-4 py-3 font-semibold">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {backups.map((b) => (
                      <tr key={b.id} className="border-b border-[var(--color-border-subtle)] last:border-b-0">
                        <td className="px-4 py-3 font-semibold uppercase">{b.tier}</td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[var(--color-muted)]">{b.file_path}</td>
                        <td className="px-4 py-3">{formatBytes(b.size_bytes)}</td>
                        <td className="px-4 py-3 font-semibold text-[#15803D]">{b.integrity_status}</td>
                        <td className="px-4 py-3 text-[var(--color-muted)]">{b.created_at}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          {/* TAB 3: CLOUDFLARE R2 & SYNC */}
          <TabsContent value="cloud">
            <div className="space-y-4">
              {storage && (
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--color-ink)]">
                      Cloudflare R2 Storage Footprint ({storage.package_code} · 30-day recovery grace supported)
                    </span>
                    <span className="font-semibold text-[var(--color-accent)]">
                      Backups {formatBytes(storage.backup_bytes_used)} + Docs {formatBytes(storage.document_bytes_used)} / {formatBytes(storage.quota_bytes)}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
                    <div className="h-full rounded-full bg-[var(--color-accent)]" style={{ width: `${Math.max(2, storage.percent_used)}%` }} />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4 text-xs">
                <div>
                  <p className="font-semibold text-[var(--color-ink)]">
                    Delta Sync Status (Push seq {cloud?.last_push_seq ?? 0} · Pull cursor {cloud?.last_pull_cursor ?? 0})
                  </p>
                  <p className="text-[var(--color-muted)]">
                    Desktop remains primary write authority on Finance &amp; Locked Marks. Last synced: {cloud?.last_synced_at ?? 'Never'}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    void empBridge.syncPushPullPreview().then(async () => {
                      await loadAll()
                      onNotice('Completed encrypted delta push/pull sync cycle.')
                    })
                  }}
                >
                  <UploadCloud className="h-3.5 w-3.5" /> Sync Now ({cloud?.pending_changes ?? 0} pending)
                </Button>
              </div>

              <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                      <th className="px-4 py-3 font-semibold">Conflict Entity</th>
                      <th className="px-4 py-3 font-semibold">Reason</th>
                      <th className="px-4 py-3 text-right font-semibold">Resolution</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!cloud || cloud.open_conflicts.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-6 text-center text-[var(--color-muted)]">
                          <CheckCircle2 className="mr-1.5 inline h-4 w-4 text-[var(--color-success)]" />
                          Zero unresolved sync conflicts.
                        </td>
                      </tr>
                    ) : (
                      cloud.open_conflicts.map((c) => (
                        <tr key={c.id} className="border-b border-[var(--color-border-subtle)] last:border-b-0">
                          <td className="px-4 py-3 font-mono">{c.entity_table} / {c.entity_id} (v{c.server_version})</td>
                          <td className="px-4 py-3 text-[var(--color-body)]">{c.reason}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  void empBridge.resolveSyncConflict(c.id, 'keep_server').then(async () => {
                                    await loadAll()
                                    onNotice(`Resolved conflict ${c.id} using server copy.`)
                                  })
                                }}
                              >
                                Keep Server
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="primary"
                                onClick={() => {
                                  void empBridge.resolveSyncConflict(c.id, 'accept_client').then(async () => {
                                    await loadAll()
                                    onNotice(`Resolved conflict ${c.id} accepting local desktop change.`)
                                  })
                                }}
                              >
                                Accept Local
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          {/* TAB 4: LIFETIME UPDATES */}
          <TabsContent value="updates">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                <div>
                  <p className="text-sm font-bold text-[var(--color-ink)]">
                    EMP Desktop v{updates?.current_version ?? '1.2.0'} (Schema V{updates?.current_schema_version ?? 4})
                  </p>
                  <p className="text-[var(--color-muted)]">
                    Entitlement: <strong>{updates?.updates_entitlement.toUpperCase() ?? 'LIFETIME'}</strong> · Signed Ed25519 manifests &amp; offline USB .emp-upd packages
                  </p>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    void empBridge.checkOnlineUpdates(updates?.preferences.api_base_url, updates?.preferences.channel).then((m) => {
                      setManifestCheck({ version: m.version, notes: m.release_notes_md, sha256: m.sha256 })
                      onNotice(`Verified signed release v${m.version} (${m.channel}).`)
                    })
                  }}
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Check Signed Releases
                </Button>
              </div>

              {manifestCheck && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-accent)] bg-[var(--color-accent-soft)] p-4 text-xs">
                  <div>
                    <p className="font-bold text-[var(--color-accent)]">Release Available: v{manifestCheck.version} (Ed25519 Verified)</p>
                    <p className="mt-0.5 text-[var(--color-body)]">{manifestCheck.notes}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-[var(--color-muted)]">SHA-256: {manifestCheck.sha256}</p>
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      void empBridge.stageAndPrepareBrowserUpdate(manifestCheck.version).then(async () => {
                        await loadAll()
                        onNotice(`Created pre-update SQLite backup & staged v${manifestCheck.version}.`)
                      })
                    }}
                  >
                    Stage &amp; Prepare Safe Install
                  </Button>
                </div>
              )}

              <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                      <th className="px-4 py-3 font-semibold">Transition</th>
                      <th className="px-4 py-3 font-semibold">Mode / Channel</th>
                      <th className="px-4 py-3 font-semibold">Pre-Migration Backup</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(updates?.history ?? []).map((h) => (
                      <tr key={h.id} className="border-b border-[var(--color-border-subtle)] last:border-b-0">
                        <td className="px-4 py-3 font-semibold">v{h.from_version} &rarr; v{h.to_version}</td>
                        <td className="px-4 py-3 text-[var(--color-muted)]">{h.source_mode} · {h.channel}</td>
                        <td className="px-4 py-3 font-mono text-[11px]">{h.pre_backup_path ?? '—'}</td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#15803D]">
                            {h.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          {/* TAB 5: CALENDAR, USERS & AUDIT */}
          <TabsContent value="calendar-audit">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4 text-xs">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
                    <CalendarPlus className="h-4 w-4 text-[var(--color-accent)]" />
                    Academic Calendar (FR-002)
                  </h3>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="New Year (e.g. 2026)"
                      value={yearName}
                      onChange={(e) => setYearName(e.target.value)}
                      className="h-8 flex-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (!yearName.trim()) return
                        void empBridge.createYear(yearName.trim(), `${yearName.trim()}-02-02`, `${yearName.trim()}-12-04`).then(async () => {
                          setYearName('')
                          await loadAll()
                          onNotice('Added academic year.')
                        })
                      }}
                    >
                      Add Year
                    </Button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Term / Sem (e.g. Term 1 2026)"
                      value={termName}
                      onChange={(e) => setTermName(e.target.value)}
                      className="h-8 flex-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const yr = calendar.years[0]
                        if (!yr || !termName.trim()) return
                        void empBridge.createTerm(yr.id, termName.trim(), calendar.terms.length + 1, '2026-02-02', '2026-05-01').then(async () => {
                          setTermName('')
                          await loadAll()
                          onNotice('Added academic term.')
                        })
                      }}
                    >
                      Add Term
                    </Button>
                  </div>
                  <div className="space-y-1.5 pt-1">
                    {calendar.terms.map((t) => (
                      <div key={t.id} className="flex items-center justify-between rounded-[var(--radius-sm)] bg-[var(--color-surface-stripe)] px-3 py-1.5">
                        <span><strong>{t.name}</strong> ({t.start_date})</span>
                        {t.is_active ? (
                          <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold text-[#15803D]">Active</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              void empBridge.setActivePeriod(t.academic_year_id, t.id).then(async () => {
                                await loadAll()
                                onNotice(`Activated ${t.name}.`)
                              })
                            }}
                            className="text-[11px] font-semibold text-[var(--color-accent)] hover:underline"
                          >
                            Set Active
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!newUsername.trim() || !newFullName.trim()) return
                    void empBridge.createUser({
                      username: newUsername.trim(),
                      full_name: newFullName.trim(),
                      role_code: newRoleCode,
                      password: newPassword,
                    }).then(async () => {
                      setNewUsername('')
                      setNewFullName('')
                      await loadAll()
                      onNotice('Created offline Argon2id user account (unlimited staff accounts).')
                    })
                  }}
                  className="space-y-2.5 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4 text-xs"
                >
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
                    <UserPlus className="h-4 w-4 text-[var(--color-accent)]" />
                    Offline Staff Accounts ({users.length} users · {roles.length} roles · {permissions.length} perms)
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Username"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      className="h-8 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Full name"
                      value={newFullName}
                      onChange={(e) => setNewFullName(e.target.value)}
                      className="h-8 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newRoleCode}
                      onChange={(e) => setNewRoleCode(e.target.value)}
                      className="h-8 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2"
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.code}>{r.name}</option>
                      ))}
                    </select>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="h-8 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5"
                    />
                  </div>
                  <Button type="submit" variant="primary" size="sm" className="w-full">
                    <KeyRound className="h-3.5 w-3.5" /> Create User (No Per-Seat Fee)
                  </Button>
                </form>
              </div>

              <div className="space-y-3 lg:col-span-7">
                {journalStats && (
                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-2.5">
                      <p className="text-[10px] text-[var(--color-muted)]">Change Log</p>
                      <p className="font-bold text-[var(--color-ink)]">{journalStats.total_entries}</p>
                    </div>
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-2.5">
                      <p className="text-[10px] text-[var(--color-muted)]">Pending</p>
                      <p className="font-bold text-[var(--color-accent)]">{journalStats.pending_entries}</p>
                    </div>
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-2.5">
                      <p className="text-[10px] text-[var(--color-muted)]">Acked</p>
                      <p className="font-bold text-[#15803D]">{journalStats.acked_entries}</p>
                    </div>
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-2.5">
                      <p className="text-[10px] text-[var(--color-muted)]">Conflicts</p>
                      <p className="font-bold text-[var(--color-danger)]">{journalStats.conflict_entries}</p>
                    </div>
                  </div>
                )}

                <div className="max-h-96 overflow-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                        <th className="px-3 py-2.5 font-semibold">Timestamp</th>
                        <th className="px-3 py-2.5 font-semibold">Actor</th>
                        <th className="px-3 py-2.5 font-semibold">Event</th>
                        <th className="px-3 py-2.5 font-semibold">Entity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditEvents.map((ev) => (
                        <tr key={ev.id} className="border-b border-[var(--color-border-subtle)] last:border-b-0">
                          <td className="px-3 py-2 text-[11px] text-[var(--color-muted)]">{ev.occurred_at}</td>
                          <td className="px-3 py-2 font-medium text-[var(--color-ink)]">@{ev.actor_username}</td>
                          <td className="px-3 py-2">
                            <span className="rounded bg-[var(--color-surface-muted)] px-2 py-0.5 text-[10px] font-semibold">
                              {ev.event_type}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] text-[var(--color-body)]">
                            {ev.entity_type} {ev.entity_id ? `(${ev.entity_id})` : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </section>
    </div>
  )
}
