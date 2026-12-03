export type AttendanceCode = 'P' | 'L' | 'A' | 'H'

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

export type MonthName = (typeof MONTHS)[number]

export type AttendanceYearMatrix = Record<MonthName, Record<number, AttendanceCode | null>>

export type AttendanceByYear = Record<number, AttendanceYearMatrix>

export type AttendanceFilter = 'ALL' | 'P' | 'A' | 'L'

export type StudentTab = 'profile' | 'academic' | 'attendance' | 'behaviour'

export interface StudentProfile {
  id: string
  name: string
  department: string
  grade: string
  section: string
  rollNumber: string
  email: string
  phone: string
  guardianName: string
  guardianPhone: string
  address: string
  admissionDate: string
  gpa: string
  creditsCompleted: number
  totalCredits: number
}

export interface AttendanceSummary {
  present: number
  late: number
  absent: number
  holiday: number
}
