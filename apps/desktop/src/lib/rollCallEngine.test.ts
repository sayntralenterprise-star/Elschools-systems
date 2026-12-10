import { describe, expect, it } from 'vitest'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import type { AttendanceRecordView } from '@/services/ipc'
import {
  buildClassRosterForRollCall,
  computeStudentAttendanceRate,
  summarizeDailyAttendance,
} from './rollCallEngine'

const STUDENTS: ManagedStudent[] = [
  {
    id: 's1',
    studentNumber: 'LM-2026-001',
    name: 'Amina Namukasa',
    gender: 'Female',
    dateOfBirth: '2011-03-14',
    department: 'Science',
    classLevel: 'Senior 1',
    stream: 'A',
    status: 'Active',
    guardianName: 'Sarah Namukasa',
    guardianRelation: 'Mother',
    guardianPhone: '+256 772 111222',
    email: 'amina@school.edu',
    address: 'Kampala',
    bloodGroup: 'O+',
    allergies: 'None',
    emergencyContactName: 'Sarah Namukasa',
    emergencyContactPhone: '+256 772 111222',
    admissionDate: '2026-02-02',
    gpa: '4.0',
    feeBalance: 0,
  },
  {
    id: 's2',
    studentNumber: 'LM-2026-002',
    name: 'Brian Kato',
    gender: 'Male',
    dateOfBirth: '2010-08-21',
    department: 'Science',
    classLevel: 'Senior 1',
    stream: 'A',
    status: 'Active',
    guardianName: 'Peter Kato',
    guardianRelation: 'Father',
    guardianPhone: '+256 772 333444',
    email: 'brian@school.edu',
    address: 'Kampala',
    bloodGroup: 'A+',
    allergies: 'None',
    emergencyContactName: 'Peter Kato',
    emergencyContactPhone: '+256 772 333444',
    admissionDate: '2026-02-02',
    gpa: '3.5',
    feeBalance: 0,
  },
  {
    id: 's3',
    studentNumber: 'LM-2026-003',
    name: 'Grace Atim',
    gender: 'Female',
    dateOfBirth: '2009-05-10',
    department: 'Arts',
    classLevel: 'Senior 2',
    stream: 'B',
    status: 'Active',
    guardianName: 'John Atim',
    guardianRelation: 'Father',
    guardianPhone: '+256 772 555666',
    email: 'grace@school.edu',
    address: 'Entebbe',
    bloodGroup: 'B+',
    allergies: 'None',
    emergencyContactName: 'John Atim',
    emergencyContactPhone: '+256 772 555666',
    admissionDate: '2026-02-02',
    gpa: '3.8',
    feeBalance: 0,
  },
]

describe('rollCallEngine', () => {
  it('builds class roster and applies existing session records', () => {
    const records: AttendanceRecordView[] = [
      {
        id: 'att-1',
        student_id: 's2',
        student_name: 'Brian Kato',
        admission_no: 'LM-2026-002',
        attendance_date: '2026-03-10',
        session_code: 'morning',
        status: 'absent',
        absence_reason: 'Sick leave',
      },
    ]
    const roster = buildClassRosterForRollCall(STUDENTS, 'Senior 1', 'A', records)
    expect(roster).toHaveLength(2)
    expect(roster[0]?.status).toBe('present')
    expect(roster[0]?.isMarked).toBe(false)
    expect(roster[1]?.status).toBe('absent')
    expect(roster[1]?.reason).toBe('Sick leave')
    expect(roster[1]?.isMarked).toBe(true)
  })

  it('summarizes today board, unmarked classes, and absentees', () => {
    const records: AttendanceRecordView[] = [
      {
        id: 'att-1',
        student_id: 's1',
        student_name: 'Amina Namukasa',
        admission_no: 'LM-2026-001',
        attendance_date: '2026-03-10',
        session_code: 'morning',
        status: 'present',
        absence_reason: null,
      },
      {
        id: 'att-2',
        student_id: 's2',
        student_name: 'Brian Kato',
        admission_no: 'LM-2026-002',
        attendance_date: '2026-03-10',
        session_code: 'morning',
        status: 'absent',
        absence_reason: 'Fever',
      },
    ]
    const board = summarizeDailyAttendance(STUDENTS, records, ['Senior 1', 'Senior 2'], 'morning')
    expect(board.totalActive).toBe(3)
    expect(board.present).toBe(1)
    expect(board.absent).toBe(1)
    expect(board.unmarked).toBe(1)
    expect(board.unmarkedClasses).toEqual(['Senior 2'])
    expect(board.absentees).toHaveLength(1)
    expect(board.absentees[0]?.guardianPhone).toBe('+256 772 333444')
  })

  it('computes student attendance rate percentage', () => {
    const records: AttendanceRecordView[] = [
      { id: '1', student_id: 's1', student_name: 'Amina', admission_no: 'LM-2026-001', attendance_date: '2026-03-01', session_code: 'morning', status: 'present', absence_reason: null },
      { id: '2', student_id: 's1', student_name: 'Amina', admission_no: 'LM-2026-001', attendance_date: '2026-03-02', session_code: 'morning', status: 'late', absence_reason: null },
      { id: '3', student_id: 's1', student_name: 'Amina', admission_no: 'LM-2026-001', attendance_date: '2026-03-03', session_code: 'morning', status: 'absent', absence_reason: 'Sick' },
      { id: '4', student_id: 's1', student_name: 'Amina', admission_no: 'LM-2026-001', attendance_date: '2026-03-04', session_code: 'morning', status: 'excused', absence_reason: 'Clinic' },
    ]
    expect(computeStudentAttendanceRate('s1', records)).toBe(75)
    expect(computeStudentAttendanceRate('s2', records)).toBeNull()
  })
})
