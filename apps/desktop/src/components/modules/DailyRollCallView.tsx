import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Clock,
  Lock,
  Phone,
  Search,
  Unlock,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DataTable,
  DataTableEmpty,
  DataTableHead,
  DataTableRow,
  DataTableShell,
  DataTableTh,
} from '@/components/ui/data-table'
import { FormFeedbackBanner, type FormFeedbackState } from '@/components/ui/form-feedback'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { SurfaceCard, SurfaceCardHeader } from '@/components/ui/surface-card'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import {
  buildClassRosterForRollCall,
  summarizeDailyAttendance,
  type DailyRollCallStatus,
  type DailySessionCode,
} from '@/lib/rollCallEngine'
import { cn } from '@/lib/utils'
import { empBridge } from '@/services/empBridge'
import type { AttendanceRecordView } from '@/services/ipc'

interface DailyRollCallViewProps {
  students: ManagedStudent[]
  onNotifyParent: (id: string, studentName: string) => void
  onNotice: (message: string) => void
}

const STATUS_BUTTONS: Array<{
  value: DailyRollCallStatus
  label: string
  activeClass: string
}> = [
  { value: 'present', label: 'Present', activeClass: 'bg-[#15803D] text-white border-[#15803D]' },
  { value: 'late', label: 'Late', activeClass: 'bg-[#B45309] text-white border-[#B45309]' },
  { value: 'absent', label: 'Absent', activeClass: 'bg-[#B91C1C] text-white border-[#B91C1C]' },
  { value: 'excused', label: 'Excused', activeClass: 'bg-[#1D4ED8] text-white border-[#1D4ED8]' },
]

export function DailyRollCallView({
  students,
  onNotifyParent,
  onNotice,
}: DailyRollCallViewProps) {
  const { school, terms } = useSchoolConfig()
  const todayIso = new Date().toISOString().slice(0, 10)

  const [selectedDate, setSelectedDate] = useState(todayIso)
  const [sessionCode, setSessionCode] = useState<DailySessionCode>('morning')
  const [classFilter, setClassFilter] = useState<string>(school.classLevels[0] ?? 'ALL')
  const [streamFilter, setStreamFilter] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [records, setRecords] = useState<AttendanceRecordView[]>([])
  const [draftStatuses, setDraftStatuses] = useState<Record<string, DailyRollCallStatus>>({})
  const [draftReasons, setDraftReasons] = useState<Record<string, string>>({})
  const [lockedKeys, setLockedKeys] = useState<Record<string, boolean>>({})
  const [amendReason, setAmendReason] = useState('')
  const [amendingUnlock, setAmendingUnlock] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<FormFeedbackState | null>(null)

  const lockKey = `${selectedDate}::${sessionCode}::${classFilter}::${streamFilter}`

  const loadDateRecords = useCallback(async () => {
    const rows = await empBridge.listAttendanceByDate(selectedDate).catch(() => [])
    setRecords(rows)
  }, [selectedDate])

  useEffect(() => {
    void loadDateRecords()
  }, [loadDateRecords])

  const sessionRecords = useMemo(
    () => records.filter((r) => r.session_code === sessionCode),
    [records, sessionCode]
  )

  const roster = useMemo(
    () => buildClassRosterForRollCall(students, classFilter, streamFilter, sessionRecords),
    [students, classFilter, streamFilter, sessionRecords]
  )

  useEffect(() => {
    const nextStatuses: Record<string, DailyRollCallStatus> = {}
    const nextReasons: Record<string, string> = {}
    let allMarked = roster.length > 0
    for (const item of roster) {
      nextStatuses[item.studentId] = item.status
      nextReasons[item.studentId] = item.reason
      if (!item.isMarked) allMarked = false
    }
    setDraftStatuses(nextStatuses)
    setDraftReasons(nextReasons)
    if (allMarked) {
      setLockedKeys((prev) => ({ ...prev, [lockKey]: true }))
    }
    setAmendingUnlock(false)
    setAmendReason('')
  }, [roster, lockKey])

  const board = useMemo(
    () => summarizeDailyAttendance(students, records, school.classLevels, sessionCode),
    [students, records, school.classLevels, sessionCode]
  )

  const isLocked = Boolean(lockedKeys[lockKey]) && !amendingUnlock

  const visibleRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return roster
    return roster.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.studentNumber.toLowerCase().includes(q) ||
        r.classLevel.toLowerCase().includes(q)
    )
  }, [roster, searchQuery])

  const handleMarkAllPresent = () => {
    if (isLocked) return
    const next: Record<string, DailyRollCallStatus> = { ...draftStatuses }
    for (const item of visibleRoster) {
      next[item.studentId] = 'present'
    }
    setDraftStatuses(next)
    setFeedback({
      type: 'success',
      title: `Marked ${visibleRoster.length} visible ${terms.learnerPlural.toLowerCase()} as Present. Click "Submit Register" to save.`,
    })
  }

  const handleSubmitRegister = async () => {
    if (roster.length === 0) return
    if (amendingUnlock && !amendReason.trim()) {
      setFeedback({
        type: 'error',
        title: 'Audit reason required to amend a submitted register:',
        details: ['Enter why this submitted roll call is being updated.'],
      })
      return
    }
    setSaving(true)
    setFeedback(null)
    try {
      const marks = roster.map((item) => {
        const st = draftStatuses[item.studentId] ?? 'present'
        const rawReason = (draftReasons[item.studentId] ?? '').trim()
        const combinedReason = amendingUnlock
          ? `[Amended: ${amendReason.trim()}] ${rawReason}`.trim()
          : rawReason || (st === 'absent' ? 'Marked absent during roll call' : '')
        return {
          student_id: item.studentId,
          status: st,
          absence_reason: combinedReason || null,
        }
      })
      await empBridge.markAttendanceBatch({
        attendance_date: selectedDate,
        session_code: sessionCode,
        class_id: classFilter === 'ALL' ? null : classFilter,
        marks,
      })
      setLockedKeys((prev) => ({ ...prev, [lockKey]: true }))
      setAmendingUnlock(false)
      setAmendReason('')
      await loadDateRecords()
      const presentCount = marks.filter((m) => m.status === 'present').length
      const absentCount = marks.filter((m) => m.status === 'absent').length
      setFeedback({
        type: 'success',
        title: `Roll call saved & locked for ${selectedDate} (${sessionCode}) — ${presentCount} present, ${absentCount} absent.`,
      })
      onNotice(
        `Daily roll call saved for ${classFilter === 'ALL' ? 'all classes' : classFilter} (${selectedDate} · ${sessionCode}).`
      )
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Could not save roll call:',
        details: [err instanceof Error ? err.message : 'Please try again.'],
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <KpiCardGrid ariaLabel="Today roll call summary">
        <KpiCard
          label="Active Roster"
          value={board.totalActive}
          helper={`${board.unmarked} unmarked (${sessionCode})`}
          icon={Users}
          tone="blue"
        />
        <KpiCard
          label="Present Today"
          value={board.present}
          helper={
            board.totalActive > 0
              ? `${Math.round(((board.present + board.late) / board.totalActive) * 100)}% in school`
              : 'No active learners'
          }
          icon={UserCheck}
          tone="emerald"
        />
        <KpiCard
          label="Late Arrivals"
          value={board.late}
          helper={`${board.excused} excused`}
          icon={Clock}
          tone="amber"
        />
        <KpiCard
          label="Absent Today"
          value={board.absent}
          helper={`${board.absentees.length} need guardian follow-up`}
          icon={UserX}
          tone="rose"
        />
      </KpiCardGrid>

      {board.unmarkedClasses.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[#FCD34D] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
            <span>
              <strong>{board.unmarkedClasses.length}</strong>{' '}
              {board.unmarkedClasses.length === 1 ? 'class has' : 'classes have'} not completed{' '}
              {sessionCode} roll call for {selectedDate}:
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {board.unmarkedClasses.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setClassFilter(cls)}
                className="rounded-full border border-[#F59E0B] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E] hover:bg-[#FEF3C7]"
              >
                Mark {cls}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Main Daily Register */}
        <SurfaceCard className="space-y-4 p-4 xl:col-span-8">
          <SurfaceCardHeader
            title="Daily Roll Call Register"
            subtitle="Select class and session, mark exceptions, and submit to lock today's attendance."
            action={
              <div className="flex flex-wrap items-center gap-2">
                {!isLocked && (
                  <Button type="button" size="sm" variant="outline" onClick={handleMarkAllPresent}>
                    <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Mark All Present
                  </Button>
                )}
                {isLocked ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setAmendingUnlock(true)}
                  >
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                    Amend Register
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={saving || roster.length === 0}
                    onClick={() => void handleSubmitRegister()}
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    {saving ? 'Saving...' : 'Submit & Lock Register'}
                  </Button>
                )}
              </div>
            }
          />

          <FormFeedbackBanner feedback={feedback} />

          {amendingUnlock && (
            <div className="rounded-[var(--radius-md)] border border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] p-3 text-xs">
              <label className="mb-1 block font-semibold text-[var(--color-ink)]">
                Amendment Reason (logged to Audit Trail) *
              </label>
              <input
                value={amendReason}
                onChange={(e) => setAmendReason(e.target.value)}
                placeholder="e.g. Student arrived with parent note at 09:15"
                className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="date"
              aria-label="Roll call date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
            />
            <select
              aria-label="Roll call session"
              value={sessionCode}
              onChange={(e) => setSessionCode(e.target.value as DailySessionCode)}
              className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
            >
              <option value="morning">Morning Session (AM)</option>
              <option value="afternoon">Afternoon Session (PM)</option>
            </select>
            <select
              aria-label="Roll call class"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
            >
              <option value="ALL">All {terms.cohortPlural}</option>
              {school.classLevels.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
            <select
              aria-label="Roll call stream"
              value={streamFilter}
              onChange={(e) => setStreamFilter(e.target.value)}
              className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
            >
              <option value="ALL">All Streams</option>
              {school.erpTaxonomy.streams.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${terms.learnerPlural.toLowerCase()} by name or ID...`}
              className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] pl-8 pr-3 text-xs"
            />
          </div>

          <DataTableShell>
            <DataTable>
              <DataTableHead>
                <DataTableTh>{terms.learnerSingular}</DataTableTh>
                <DataTableTh>{terms.cohortSingular}</DataTableTh>
                <DataTableTh>Status</DataTableTh>
                <DataTableTh className="hidden md:table-cell">Note / Arrival</DataTableTh>
              </DataTableHead>
              <tbody>
                {visibleRoster.map((item) => {
                  const currentStatus = draftStatuses[item.studentId] ?? 'present'
                  return (
                    <DataTableRow key={item.studentId}>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-[var(--color-ink)]">{item.name}</p>
                        <p className="font-mono text-[10px] text-[var(--color-muted)]">
                          {item.studentNumber}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[var(--color-body)]">
                        {item.classLevel} · {item.stream}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {STATUS_BUTTONS.map((btn) => {
                            const active = currentStatus === btn.value
                            return (
                              <button
                                key={btn.value}
                                type="button"
                                disabled={isLocked}
                                onClick={() =>
                                  setDraftStatuses((prev) => ({
                                    ...prev,
                                    [item.studentId]: btn.value,
                                  }))
                                }
                                className={cn(
                                  'rounded-[var(--radius-sm)] border px-2 py-0.5 text-[11px] font-medium transition-colors',
                                  active
                                    ? btn.activeClass
                                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:bg-[var(--color-surface-muted)]',
                                  isLocked && 'cursor-not-allowed opacity-75'
                                )}
                              >
                                {btn.label}
                              </button>
                            )
                          })}
                        </div>
                      </td>
                      <td className="hidden px-3 py-2.5 md:table-cell">
                        <input
                          disabled={isLocked}
                          value={draftReasons[item.studentId] ?? ''}
                          onChange={(e) =>
                            setDraftReasons((prev) => ({
                              ...prev,
                              [item.studentId]: e.target.value,
                            }))
                          }
                          placeholder={
                            currentStatus === 'late'
                              ? 'Arrival time (e.g. 08:25)'
                              : currentStatus === 'absent' || currentStatus === 'excused'
                                ? 'Reason...'
                                : 'Optional note'
                          }
                          className="h-7 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-[11px] disabled:bg-[var(--color-surface-stripe)]"
                        />
                      </td>
                    </DataTableRow>
                  )
                })}
                {visibleRoster.length === 0 && (
                  <DataTableEmpty
                    colSpan={4}
                    icon={Users}
                    message={`No active ${terms.learnerPlural.toLowerCase()} in this selection.`}
                    description={`Register ${terms.learnerPlural.toLowerCase()} or choose another ${terms.cohortSingular.toLowerCase()}.`}
                  />
                )}
              </tbody>
            </DataTable>
          </DataTableShell>
        </SurfaceCard>

        {/* Right Column: Class Status Board & Absentee Follow-up */}
        <div className="space-y-4 xl:col-span-4">
          <SurfaceCard className="space-y-3 p-4">
            <SurfaceCardHeader
              title="Today's Availability by Class"
              subtitle={`${selectedDate} · ${sessionCode === 'morning' ? 'Morning' : 'Afternoon'}`}
            />
            <div className="space-y-2">
              {board.classBreakdown.map((row) => (
                <button
                  key={row.classLevel}
                  type="button"
                  onClick={() => setClassFilter(row.classLevel)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-[var(--radius-md)] border px-3 py-2 text-left text-xs transition-colors',
                    classFilter === row.classLevel
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
                      : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] hover:bg-[var(--color-surface-muted)]'
                  )}
                >
                  <div>
                    <p className="font-semibold text-[var(--color-ink)]">{row.classLevel}</p>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      {row.present} present · {row.late} late · {row.absent} absent
                    </p>
                  </div>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                      row.isMarked
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#FEF3C7] text-[#B45309]'
                    )}
                  >
                    {row.isMarked ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" /> Done
                      </>
                    ) : (
                      `${row.unmarked} unmarked`
                    )}
                  </span>
                </button>
              ))}
              {board.classBreakdown.length === 0 && (
                <p className="text-xs text-[var(--color-muted)]">
                  No active {terms.learnerPlural.toLowerCase()} enrolled yet.
                </p>
              )}
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-3 p-4">
            <SurfaceCardHeader
              title="Absentee Guardian Follow-Up"
              subtitle={`${board.absentees.length} absent ${terms.learnerPlural.toLowerCase()} today`}
            />
            <div className="space-y-2">
              {board.absentees.map((abs) => (
                <div
                  key={abs.studentId}
                  className="space-y-1.5 rounded-[var(--radius-md)] border border-[#FECACA] bg-[#FEF2F2]/60 p-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[var(--color-ink)]">{abs.name}</p>
                      <p className="text-[11px] text-[var(--color-muted)]">
                        {abs.classLevel} · {abs.stream} · {abs.reason}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="inline-flex items-center gap-1 text-[11px] text-[var(--color-body)]">
                      <Phone className="h-3 w-3 text-[var(--color-muted)]" />
                      {abs.guardianName} ({abs.guardianPhone || 'No phone'})
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => onNotifyParent(abs.studentId, abs.name)}
                    >
                      <BellRing className="h-3 w-3" />
                      Notify
                    </Button>
                  </div>
                </div>
              ))}
              {board.absentees.length === 0 && (
                <p className="text-xs text-[var(--color-muted)]">
                  No absences recorded for {selectedDate} ({sessionCode}).
                </p>
              )}
            </div>
          </SurfaceCard>
        </div>
      </div>
    </div>
  )
}
