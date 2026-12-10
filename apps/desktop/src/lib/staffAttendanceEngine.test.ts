import { describe, expect, it } from 'vitest'
import {
  buildMonthlyStaffSummary,
  computeWorkedHours,
  DEFAULT_STAFF_ATTENDANCE_POLICY,
  evaluateCheckInStatus,
  type StaffAttendanceRecord,
} from './staffAttendanceEngine'

describe('staffAttendanceEngine', () => {
  it('evaluates on-time vs late check-in against grace minutes', () => {
    expect(evaluateCheckInStatus('08:10', DEFAULT_STAFF_ATTENDANCE_POLICY)).toEqual({
      status: 'present',
      minutesLate: 0,
    })
    expect(evaluateCheckInStatus('08:25', DEFAULT_STAFF_ATTENDANCE_POLICY)).toEqual({
      status: 'late',
      minutesLate: 25,
    })
  })

  it('computes worked hours between check-in and check-out', () => {
    expect(computeWorkedHours('08:00', '16:30')).toBe(8.5)
    expect(computeWorkedHours('08:00', null)).toBeNull()
  })

  it('builds monthly summary for payroll feed', () => {
    const records: StaffAttendanceRecord[] = [
      {
        id: '1',
        staff_id: 'stf-1',
        attendance_date: '2026-03-02',
        status: 'present',
        check_in_at: '07:55',
        check_out_at: '17:00',
        notes: null,
      },
      {
        id: '2',
        staff_id: 'stf-1',
        attendance_date: '2026-03-03',
        status: 'late',
        check_in_at: '08:30',
        check_out_at: '17:00',
        notes: 'Traffic',
      },
      {
        id: '3',
        staff_id: 'stf-1',
        attendance_date: '2026-03-04',
        status: 'absent',
        check_in_at: null,
        check_out_at: null,
        notes: 'Unexcused',
      },
      {
        id: '4',
        staff_id: 'stf-1',
        attendance_date: '2026-03-05',
        status: 'leave',
        check_in_at: null,
        check_out_at: null,
        notes: 'Approved leave',
      },
    ]
    const summary = buildMonthlyStaffSummary('stf-1', records, '2026-03')
    expect(summary.presentDays).toBe(1)
    expect(summary.lateDays).toBe(1)
    expect(summary.absentDays).toBe(1)
    expect(summary.leaveDays).toBe(1)
    expect(summary.unpaidAbsenceDays).toBe(1)
    expect(summary.totalHoursWorked).toBe(17.58)
  })
})
