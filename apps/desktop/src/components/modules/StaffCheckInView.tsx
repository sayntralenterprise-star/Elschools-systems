import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  Pencil,
  Search,
  ShieldCheck,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FormFeedbackBanner, type FormFeedbackState } from '@/components/ui/form-feedback'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { SurfaceCard, SurfaceCardHeader } from '@/components/ui/surface-card'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { StaffMember } from '@/data/mockSchoolCore'
import {
  buildMonthlyStaffSummary,
  computeWorkedHours,
  DEFAULT_STAFF_ATTENDANCE_POLICY,
  evaluateCheckInStatus,
  type StaffAttendancePolicy,
} from '@/lib/staffAttendanceEngine'
import { cn } from '@/lib/utils'
import { empBridge } from '@/services/empBridge'
import type { StaffAttendanceRecordView } from '@/services/ipc'

interface StaffCheckInViewProps {
  staff: StaffMember[]
  policy?: StaffAttendancePolicy
  onNotice: (message: string) => void
}

function currentHHMM(): string {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

const STATUS_BADGE: Record<string, string> = {
  present: 'bg-[#DCFCE7] text-[#15803D]',
  late: 'bg-[#FEF3C7] text-[#B45309]',
  absent: 'bg-[#FEE2E2] text-[#B91C1C]',
  leave: 'bg-[#DBEAFE] text-[#1D4ED8]',
}

export function StaffCheckInView({
  staff,
  policy: policyOverride,
  onNotice,
}: StaffCheckInViewProps) {
  const { school } = useSchoolConfig()
  const policy = policyOverride ?? school.staffAttendancePolicy ?? DEFAULT_STAFF_ATTENDANCE_POLICY
  const todayIso = new Date().toISOString().slice(0, 10)
  const [selectedDate, setSelectedDate] = useState(todayIso)
  const [selectedMonth, setSelectedMonth] = useState(todayIso.slice(0, 7))
  const [viewMode, setViewMode] = useState<'station' | 'monthly'>('station')
  const [searchQuery, setSearchQuery] = useState('')
  const [dateRecords, setDateRecords] = useState<StaffAttendanceRecordView[]>([])
  const [monthRecords, setMonthRecords] = useState<StaffAttendanceRecordView[]>([])
  const [feedback, setFeedback] = useState<FormFeedbackState | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [closingDay, setClosingDay] = useState(false)

  // Correction modal state
  const [correctTarget, setCorrectTarget] = useState<StaffMember | null>(null)
  const [corrStatus, setCorrStatus] = useState<'present' | 'late' | 'absent' | 'leave'>('present')
  const [corrIn, setCorrIn] = useState('08:00')
  const [corrOut, setCorrOut] = useState('')
  const [corrReason, setCorrReason] = useState('')

  const loadAttendance = useCallback(async () => {
    const [dayRows, monRows] = await Promise.all([
      empBridge.listStaffAttendance(selectedDate).catch(() => []),
      empBridge.listStaffAttendance(selectedMonth).catch(() => []),
    ])
    setDateRecords(dayRows)
    setMonthRecords(monRows)
  }, [selectedDate, selectedMonth])

  useEffect(() => {
    void loadAttendance()
  }, [loadAttendance])

  const recordByStaffId = useMemo(
    () => new Map(dateRecords.map((r) => [r.staff_id, r])),
    [dateRecords]
  )

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return staff
    return staff.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.employeeNo.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q)
    )
  }, [staff, searchQuery])

  const kpis = useMemo(() => {
    let checkedIn = 0
    let late = 0
    let checkedOut = 0
    let absentOrLeave = 0
    for (const s of staff) {
      const rec = recordByStaffId.get(s.id)
      if (!rec) continue
      if (rec.status === 'present') checkedIn += 1
      else if (rec.status === 'late') {
        checkedIn += 1
        late += 1
      } else {
        absentOrLeave += 1
      }
      if (rec.check_out_at) checkedOut += 1
    }
    return {
      total: staff.length,
      checkedIn,
      late,
      checkedOut,
      pending: Math.max(0, staff.length - checkedIn - absentOrLeave),
    }
  }, [staff, recordByStaffId])

  const handleCheckIn = async (member: StaffMember) => {
    setBusyId(member.id)
    setFeedback(null)
    try {
      const nowTime = currentHHMM()
      const evalRes = evaluateCheckInStatus(nowTime, policy)
      await empBridge.staffCheckIn({
        staff_id: member.id,
        staff_name: member.name,
        staff_no: member.employeeNo,
        attendance_date: selectedDate,
        check_in_at: nowTime,
        status: evalRes.status,
        notes:
          evalRes.status === 'late'
            ? `Checked in ${evalRes.minutesLate} min after ${policy.workStartTime}`
            : `On-time check-in at ${nowTime}`,
      })
      await loadAttendance()
      const label =
        evalRes.status === 'late'
          ? `Late (${evalRes.minutesLate}m after ${policy.workStartTime})`
          : 'Present'
      setFeedback({
        type: 'success',
        title: `${member.name} checked in at ${nowTime} (${label}).`,
      })
      onNotice(`${member.name} checked in at ${nowTime} — ${label}.`)
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Check-in failed:',
        details: [err instanceof Error ? err.message : 'Please try again.'],
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleCheckOut = async (member: StaffMember) => {
    setBusyId(member.id)
    setFeedback(null)
    try {
      const nowTime = currentHHMM()
      await empBridge.staffCheckOut({
        staff_id: member.id,
        attendance_date: selectedDate,
        check_out_at: nowTime,
        notes: null,
      })
      await loadAttendance()
      setFeedback({
        type: 'success',
        title: `${member.name} checked out at ${nowTime}.`,
      })
      onNotice(`${member.name} checked out at ${nowTime}.`)
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Check-out failed:',
        details: [err instanceof Error ? err.message : 'Check in first before checking out.'],
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleCloseDay = async () => {
    setClosingDay(true)
    setFeedback(null)
    try {
      const onLeaveIds = staff.filter((s) => s.status === 'On Leave').map((s) => s.id)
      const count = await empBridge.staffCloseDay(selectedDate, onLeaveIds, staff)
      await loadAttendance()
      setFeedback({
        type: 'success',
        title: `Closed staff attendance for ${selectedDate}. Auto-marked ${count} unrecorded staff member(s) as Absent / On Leave.`,
      })
      onNotice(`Closed staff attendance for ${selectedDate} (${count} unmarked records finalized).`)
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Could not close attendance day:',
        details: [err instanceof Error ? err.message : 'Please try again.'],
      })
    } finally {
      setClosingDay(false)
    }
  }

  const openCorrection = (member: StaffMember) => {
    const rec = recordByStaffId.get(member.id)
    setCorrectTarget(member)
    setCorrStatus(rec?.status ?? (member.status === 'On Leave' ? 'leave' : 'present'))
    setCorrIn(rec?.check_in_at ?? policy.workStartTime)
    setCorrOut(rec?.check_out_at ?? '')
    setCorrReason('')
  }

  const handleSaveCorrection = async () => {
    if (!correctTarget) return
    if (!corrReason.trim()) {
      setFeedback({
        type: 'error',
        title: 'Correction reason required:',
        details: ['Supervisor edits must include an audit reason.'],
      })
      return
    }
    try {
      await empBridge.staffCorrectAttendance({
        staff_id: correctTarget.id,
        staff_name: correctTarget.name,
        staff_no: correctTarget.employeeNo,
        attendance_date: selectedDate,
        status: corrStatus,
        check_in_at: corrStatus === 'absent' || corrStatus === 'leave' ? null : corrIn || null,
        check_out_at: corrStatus === 'absent' || corrStatus === 'leave' ? null : corrOut || null,
        reason: corrReason.trim(),
      })
      setCorrectTarget(null)
      await loadAttendance()
      setFeedback({
        type: 'success',
        title: `Updated attendance for ${correctTarget.name} on ${selectedDate} (audited).`,
      })
      onNotice(`Corrected ${correctTarget.name}'s attendance for ${selectedDate}.`)
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Correction failed:',
        details: [err instanceof Error ? err.message : 'Please try again.'],
      })
    }
  }

  return (
    <div className="space-y-4">
      <KpiCardGrid ariaLabel="Staff attendance summary">
        <KpiCard label="Total Staff" value={kpis.total} icon={Users} tone="blue" />
        <KpiCard
          label="Checked In"
          value={kpis.checkedIn}
          helper={`${kpis.late} late · policy ${policy.workStartTime} (+${policy.graceMinutes}m)`}
          icon={UserCheck}
          tone="emerald"
        />
        <KpiCard label="Checked Out" value={kpis.checkedOut} icon={Clock} tone="violet" />
        <KpiCard
          label="Not Checked In"
          value={kpis.pending}
          helper={kpis.pending > 0 ? 'Pending check-in or day close' : 'All accounted for'}
          icon={UserX}
          tone="amber"
        />
      </KpiCardGrid>

      <SurfaceCard className="space-y-4 p-4 sm:p-5">
        <SurfaceCardHeader
          title="Staff Check-In Station & Roll Call"
          subtitle={`Work hours ${policy.workStartTime}–${policy.workEndTime} (${policy.graceMinutes} min grace). Feeds monthly payroll.`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode('station')}
                  className={cn(
                    'rounded-[6px] px-2.5 py-1 font-medium',
                    viewMode === 'station'
                      ? 'bg-[var(--color-surface)] text-[var(--color-accent)] shadow-xs'
                      : 'text-[var(--color-body)]'
                  )}
                >
                  Daily Check-In
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('monthly')}
                  className={cn(
                    'rounded-[6px] px-2.5 py-1 font-medium',
                    viewMode === 'monthly'
                      ? 'bg-[var(--color-surface)] text-[var(--color-accent)] shadow-xs'
                      : 'text-[var(--color-body)]'
                  )}
                >
                  Monthly Sheet
                </button>
              </div>
              {viewMode === 'station' && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={closingDay || staff.length === 0}
                  onClick={() => void handleCloseDay()}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {closingDay ? 'Closing...' : 'Close Day'}
                </Button>
              )}
            </div>
          }
        />

        <FormFeedbackBanner feedback={feedback} />

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'station' ? (
            <input
              type="date"
              aria-label="Staff attendance date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value)
                setSelectedMonth(e.target.value.slice(0, 7))
              }}
              className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
            />
          ) : (
            <input
              type="month"
              aria-label="Staff attendance month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
            />
          )}
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search staff by ID, name, or department..."
              className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] pl-8 pr-3 text-xs"
            />
          </div>
        </div>

        {viewMode === 'station' ? (
          <DataTableShell>
            <DataTable>
              <DataTableHead>
                <DataTableTh>Staff Member</DataTableTh>
                <DataTableTh>Check In / Out</DataTableTh>
                <DataTableTh>Status</DataTableTh>
                <DataTableTh align="right">Actions</DataTableTh>
              </DataTableHead>
              <tbody>
                {filteredStaff.map((member) => {
                  const rec = recordByStaffId.get(member.id)
                  const hrs = computeWorkedHours(rec?.check_in_at, rec?.check_out_at)
                  return (
                    <DataTableRow key={member.id}>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-[var(--color-ink)]">{member.name}</p>
                        <p className="text-[11px] text-[var(--color-muted)]">
                          <span className="font-mono">{member.employeeNo}</span> · {member.department}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-xs tabular-nums">
                        {rec?.check_in_at ? (
                          <div>
                            <p className="font-medium text-[var(--color-ink)]">
                              In: {rec.check_in_at}
                              {rec.check_out_at ? ` · Out: ${rec.check_out_at}` : ''}
                            </p>
                            {hrs !== null && (
                              <p className="text-[10px] text-[var(--color-muted)]">{hrs} hrs worked</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[var(--color-muted)]">Not checked in</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        {rec ? (
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize',
                              STATUS_BADGE[rec.status] ?? 'bg-[var(--color-surface-muted)] text-[var(--color-ink)]'
                            )}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {rec.status}
                          </span>
                        ) : (
                          <span className="rounded-full bg-[var(--color-surface-muted)] px-2.5 py-0.5 text-[11px] text-[var(--color-muted)]">
                            {member.status === 'On Leave' ? 'On Leave' : 'Pending'}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {!rec?.check_in_at && (
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              className="h-7 px-2.5 text-[11px]"
                              disabled={busyId === member.id}
                              onClick={() => void handleCheckIn(member)}
                            >
                              <LogIn className="h-3 w-3" />
                              Check In
                            </Button>
                          )}
                          {rec?.check_in_at && !rec.check_out_at && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 px-2.5 text-[11px]"
                              disabled={busyId === member.id}
                              onClick={() => void handleCheckOut(member)}
                            >
                              <LogOut className="h-3 w-3" />
                              Check Out
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-[11px]"
                            onClick={() => openCorrection(member)}
                            title="Supervisor correction"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </Button>
                        </div>
                      </td>
                    </DataTableRow>
                  )
                })}
                {filteredStaff.length === 0 && (
                  <DataTableEmpty
                    colSpan={4}
                    icon={Users}
                    message="No staff members found."
                    description="Add staff in Staff & HR to start daily check-ins."
                  />
                )}
              </tbody>
            </DataTable>
          </DataTableShell>
        ) : (
          <DataTableShell>
            <DataTable>
              <DataTableHead>
                <DataTableTh>Staff Member</DataTableTh>
                <DataTableTh>Present / Late</DataTableTh>
                <DataTableTh>Leave</DataTableTh>
                <DataTableTh>Absent (Unpaid)</DataTableTh>
                <DataTableTh align="right">Hours Worked</DataTableTh>
              </DataTableHead>
              <tbody>
                {filteredStaff.map((member) => {
                  const sum = buildMonthlyStaffSummary(member.id, monthRecords, selectedMonth)
                  return (
                    <DataTableRow key={member.id}>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-[var(--color-ink)]">{member.name}</p>
                        <p className="font-mono text-[10px] text-[var(--color-muted)]">
                          {member.employeeNo}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-xs">
                        {sum.presentDays} present · {sum.lateDays} late
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-xs">{sum.leaveDays} days</td>
                      <td className="px-3 py-2.5 tabular-nums text-xs font-semibold text-[#B91C1C]">
                        {sum.unpaidAbsenceDays} days
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-xs font-semibold">
                        {sum.totalHoursWorked} hrs
                      </td>
                    </DataTableRow>
                  )
                })}
              </tbody>
            </DataTable>
          </DataTableShell>
        )}
      </SurfaceCard>

      <Dialog open={Boolean(correctTarget)} onOpenChange={(open) => !open && setCorrectTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Correct Staff Attendance</DialogTitle>
            <DialogDescription>
              {correctTarget?.name} ({selectedDate}). Supervisor edits are logged to the audit trail.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-medium">Status</label>
              <select
                value={corrStatus}
                onChange={(e) =>
                  setCorrStatus(e.target.value as 'present' | 'late' | 'absent' | 'leave')
                }
                className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2"
              >
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="absent">Absent</option>
                <option value="leave">On Leave</option>
              </select>
            </div>
            {(corrStatus === 'present' || corrStatus === 'late') && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-medium">Check In</label>
                  <input
                    type="time"
                    value={corrIn}
                    onChange={(e) => setCorrIn(e.target.value)}
                    className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">Check Out</label>
                  <input
                    type="time"
                    value={corrOut}
                    onChange={(e) => setCorrOut(e.target.value)}
                    className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2"
                  />
                </div>
              </div>
            )}
            <div>
              <label className="mb-1 block font-medium">Audit Reason *</label>
              <input
                value={corrReason}
                onChange={(e) => setCorrReason(e.target.value)}
                placeholder="e.g. Forgot to clock out at gate"
                className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setCorrectTarget(null)}>
                Cancel
              </Button>
              <Button type="button" size="sm" variant="primary" onClick={() => void handleSaveCorrection()}>
                Save Correction
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
