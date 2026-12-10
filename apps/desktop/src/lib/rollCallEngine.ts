import type { ManagedStudent } from '@/data/mockSchoolCore'
import type { AttendanceRecordView } from '@/services/ipc'

export type DailyRollCallStatus = 'present' | 'absent' | 'late' | 'excused'
export type DailySessionCode = 'morning' | 'afternoon'

export interface RollCallRosterEntry {
  studentId: string
  studentNumber: string
  name: string
  classLevel: string
  stream: string
  guardianName: string
  guardianPhone: string
  status: DailyRollCallStatus
  reason: string
  isMarked: boolean
}

export interface ClassAttendanceSummaryRow {
  classLevel: string
  total: number
  present: number
  absent: number
  late: number
  excused: number
  unmarked: number
  isMarked: boolean
}

export interface AbsenteeFollowUpItem {
  studentId: string
  studentNumber: string
  name: string
  classLevel: string
  stream: string
  guardianName: string
  guardianPhone: string
  reason: string
}

export interface TodayAttendanceBoard {
  totalActive: number
  present: number
  absent: number
  late: number
  excused: number
  unmarked: number
  classBreakdown: ClassAttendanceSummaryRow[]
  unmarkedClasses: string[]
  absentees: AbsenteeFollowUpItem[]
}

export function normalizeRollCallStatus(raw: string | undefined): DailyRollCallStatus {
  const s = (raw ?? '').toLowerCase()
  if (s === 'absent') return 'absent'
  if (s === 'late') return 'late'
  if (s === 'excused') return 'excused'
  return 'present'
}

export function buildClassRosterForRollCall(
  students: ManagedStudent[],
  classLevel: string,
  stream: string,
  sessionRecords: AttendanceRecordView[]
): RollCallRosterEntry[] {
  const recordByStudent = new Map(sessionRecords.map((r) => [r.student_id, r]))
  return students
    .filter((s) => {
      if (s.status !== 'Active') return false
      if (classLevel !== 'ALL' && s.classLevel !== classLevel) return false
      if (stream !== 'ALL' && s.stream !== stream) return false
      return true
    })
    .map((s) => {
      const rec = recordByStudent.get(s.id)
      return {
        studentId: s.id,
        studentNumber: s.studentNumber,
        name: s.name,
        classLevel: s.classLevel,
        stream: s.stream,
        guardianName: s.guardianName,
        guardianPhone: s.guardianPhone,
        status: rec ? normalizeRollCallStatus(rec.status) : 'present',
        reason: rec?.absence_reason ?? '',
        isMarked: Boolean(rec),
      }
    })
}

export function summarizeDailyAttendance(
  students: ManagedStudent[],
  recordsForDate: AttendanceRecordView[],
  classLevels: string[],
  sessionCode: DailySessionCode = 'morning'
): TodayAttendanceBoard {
  const activeStudents = students.filter((s) => s.status === 'Active')
  const sessionRecords = recordsForDate.filter((r) => r.session_code === sessionCode)
  const recByStudent = new Map(sessionRecords.map((r) => [r.student_id, r]))

  let present = 0
  let absent = 0
  let late = 0
  let excused = 0
  let unmarked = 0
  const absentees: AbsenteeFollowUpItem[] = []

  const classMap = new Map<string, ClassAttendanceSummaryRow>()
  for (const lvl of classLevels) {
    classMap.set(lvl, {
      classLevel: lvl,
      total: 0,
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      unmarked: 0,
      isMarked: false,
    })
  }

  for (const stu of activeStudents) {
    if (!classMap.has(stu.classLevel)) {
      classMap.set(stu.classLevel, {
        classLevel: stu.classLevel,
        total: 0,
        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
        unmarked: 0,
        isMarked: false,
      })
    }
    const row = classMap.get(stu.classLevel)!
    row.total += 1

    const rec = recByStudent.get(stu.id)
    if (!rec) {
      unmarked += 1
      row.unmarked += 1
      continue
    }

    const st = normalizeRollCallStatus(rec.status)
    if (st === 'present') {
      present += 1
      row.present += 1
    } else if (st === 'late') {
      late += 1
      row.late += 1
    } else if (st === 'excused') {
      excused += 1
      row.excused += 1
    } else {
      absent += 1
      row.absent += 1
      absentees.push({
        studentId: stu.id,
        studentNumber: stu.studentNumber,
        name: stu.name,
        classLevel: stu.classLevel,
        stream: stu.stream,
        guardianName: stu.guardianName,
        guardianPhone: stu.guardianPhone,
        reason: rec.absence_reason ?? 'Unexplained absence',
      })
    }
  }

  const classBreakdown = Array.from(classMap.values())
    .filter((r) => r.total > 0)
    .map((r) => ({ ...r, isMarked: r.total > 0 && r.unmarked === 0 }))

  const unmarkedClasses = classBreakdown
    .filter((r) => r.unmarked > 0)
    .map((r) => r.classLevel)

  return {
    totalActive: activeStudents.length,
    present,
    absent,
    late,
    excused,
    unmarked,
    classBreakdown,
    unmarkedClasses,
    absentees,
  }
}

export function computeStudentAttendanceRate(
  studentId: string,
  records: AttendanceRecordView[]
): number | null {
  const mine = records.filter((r) => r.student_id === studentId)
  if (mine.length === 0) return null
  const attended = mine.filter((r) => {
    const st = normalizeRollCallStatus(r.status)
    return st === 'present' || st === 'late' || st === 'excused'
  }).length
  return Math.round((attended / mine.length) * 100)
}
