export interface StaffAttendancePolicy {
  workStartTime: string // HH:MM, e.g. "08:00"
  workEndTime: string // HH:MM, e.g. "17:00"
  graceMinutes: number // e.g. 15
  halfDayHours: number // e.g. 4
}

export const DEFAULT_STAFF_ATTENDANCE_POLICY: StaffAttendancePolicy = {
  workStartTime: '08:00',
  workEndTime: '17:00',
  graceMinutes: 15,
  halfDayHours: 4,
}

export interface StaffAttendanceRecord {
  id: string
  staff_id: string
  staff_name?: string
  staff_no?: string
  attendance_date: string // YYYY-MM-DD
  status: 'present' | 'late' | 'absent' | 'leave'
  check_in_at: string | null // HH:MM or ISO
  check_out_at: string | null // HH:MM or ISO
  notes: string | null
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const match = /(\d{1,2}):(\d{2})/.exec(hhmm.trim())
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null
  }
  return h * 60 + m
}

export function evaluateCheckInStatus(
  checkInTime: string,
  policy: StaffAttendancePolicy = DEFAULT_STAFF_ATTENDANCE_POLICY
): { status: 'present' | 'late'; minutesLate: number } {
  const actualMins = parseTimeToMinutes(checkInTime)
  const startMins = parseTimeToMinutes(policy.workStartTime) ?? 8 * 60
  if (actualMins === null) {
    return { status: 'present', minutesLate: 0 }
  }
  const cutoff = startMins + Math.max(0, policy.graceMinutes)
  if (actualMins > cutoff) {
    return { status: 'late', minutesLate: actualMins - startMins }
  }
  return { status: 'present', minutesLate: 0 }
}

export function computeWorkedHours(
  checkInTime: string | null | undefined,
  checkOutTime: string | null | undefined
): number | null {
  if (!checkInTime || !checkOutTime) return null
  const inMins = parseTimeToMinutes(checkInTime)
  const outMins = parseTimeToMinutes(checkOutTime)
  if (inMins === null || outMins === null || outMins < inMins) return null
  return Math.round(((outMins - inMins) / 60) * 100) / 100
}

export interface MonthlyStaffAttendanceSummary {
  month: string // YYYY-MM
  presentDays: number
  lateDays: number
  absentDays: number
  leaveDays: number
  totalHoursWorked: number
  unpaidAbsenceDays: number
}

export function buildMonthlyStaffSummary(
  staffId: string,
  records: StaffAttendanceRecord[],
  monthYYYYMM: string
): MonthlyStaffAttendanceSummary {
  const mine = records.filter(
    (r) => r.staff_id === staffId && r.attendance_date.startsWith(monthYYYYMM)
  )
  let presentDays = 0
  let lateDays = 0
  let absentDays = 0
  let leaveDays = 0
  let totalHoursWorked = 0

  for (const rec of mine) {
    if (rec.status === 'present') presentDays += 1
    else if (rec.status === 'late') lateDays += 1
    else if (rec.status === 'absent') absentDays += 1
    else if (rec.status === 'leave') leaveDays += 1

    const hrs = computeWorkedHours(rec.check_in_at, rec.check_out_at)
    if (hrs !== null) totalHoursWorked += hrs
  }

  return {
    month: monthYYYYMM,
    presentDays,
    lateDays,
    absentDays,
    leaveDays,
    totalHoursWorked: Math.round(totalHoursWorked * 100) / 100,
    unpaidAbsenceDays: absentDays,
  }
}
