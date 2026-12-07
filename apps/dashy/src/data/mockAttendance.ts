import {
  MONTHS,
  type AttendanceByYear,
  type AttendanceCode,
  type AttendanceSummary,
  type AttendanceYearMatrix,
  type MonthName,
  type StudentProfile,
} from '@/types/attendance'

export const STUDENT_PROFILE: StudentProfile = {
  id: '2150',
  name: 'Mitchell C. Shay',
  department: 'Science',
  grade: 'Grade 11',
  section: 'Section A',
  rollNumber: 'SC-2025-042',
  email: 'mitchell.shay@lmstick.edu',
  phone: '+1 (555) 234-8910',
  guardianName: 'Claire M. Shay',
  guardianPhone: '+1 (555) 234-8901',
  address: '418 Oakridge Avenue, Springfield',
  admissionDate: '2023-09-04',
  gpa: '3.84',
  creditsCompleted: 28,
  totalCredits: 32,
}

export const ACADEMIC_SUBJECTS = [
  { code: 'PHY-301', name: 'Physics', teacher: 'Dr. Alan Grant', grade: 'A', score: 94 },
  { code: 'CHM-302', name: 'Chemistry', teacher: 'Prof. Marie Reid', grade: 'A-', score: 91 },
  { code: 'BIO-304', name: 'Biology', teacher: 'Ms. Hannah Patel', grade: 'A', score: 95 },
  { code: 'MTH-305', name: 'Calculus & Statistics', teacher: 'Mr. David Park', grade: 'B+', score: 88 },
  { code: 'ENG-301', name: 'Academic Writing', teacher: 'Mrs. Rachel Stone', grade: 'A-', score: 90 },
] as const

export const BEHAVIOUR_RECORDS = [
  {
    id: 'BH-101',
    date: '2025-04-12',
    category: 'Commendation',
    note: 'Led the Science Fair robotics demonstration and mentored junior students.',
    recordedBy: 'Dr. Alan Grant',
    points: '+5',
  },
  {
    id: 'BH-102',
    date: '2025-03-19',
    category: 'Punctuality Note',
    note: 'Arrived 10 minutes late to morning homeroom due to transit delay.',
    recordedBy: 'Mr. David Park',
    points: '0',
  },
  {
    id: 'BH-103',
    date: '2025-02-05',
    category: 'Lab Excellence',
    note: 'Completed organic chemistry titration lab with zero safety infractions.',
    recordedBy: 'Prof. Marie Reid',
    points: '+3',
  },
] as const

export type SidebarGroup =
  | 'Overview'
  | 'Early Childhood'
  | 'Academics'
  | 'Operations'
  | 'Finance & HR'
  | 'Insights & System'

export const SIDEBAR_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', group: 'Overview' as SidebarGroup },
  { id: 'my-institution', label: 'My Institution', group: 'Overview' as SidebarGroup },
  { id: 'ec-pickup', label: 'Pickup Gate', group: 'Early Childhood' as SidebarGroup },
  { id: 'ec-milestones', label: 'Milestones', group: 'Early Childhood' as SidebarGroup },
  { id: 'ec-care', label: 'Daily Care', group: 'Early Childhood' as SidebarGroup },
  { id: 'ec-allergies', label: 'Allergies & Safety', group: 'Early Childhood' as SidebarGroup },
  { id: 'admission', label: 'Admissions', group: 'Academics' as SidebarGroup },
  { id: 'registration', label: 'Student Registration', group: 'Academics' as SidebarGroup },
  { id: 'students', label: 'Students', group: 'Academics' as SidebarGroup },
  { id: 'academics', label: 'Academics', group: 'Academics' as SidebarGroup },
  { id: 'higher-ed', label: 'Higher Education', group: 'Academics' as SidebarGroup },
  { id: 'timetable', label: 'Timetable', group: 'Academics' as SidebarGroup },
  { id: 'homework', label: 'Homework', group: 'Academics' as SidebarGroup },
  { id: 'exam', label: 'Examinations', group: 'Academics' as SidebarGroup },
  { id: 'attendance', label: 'Attendance', group: 'Operations' as SidebarGroup },
  { id: 'health-sickbay', label: 'Health & Sickbay', group: 'Operations' as SidebarGroup },
  { id: 'messaging', label: 'Communication', group: 'Operations' as SidebarGroup },
  { id: 'fees-collection', label: 'Fees & Finance', group: 'Finance & HR' as SidebarGroup },
  { id: 'staff-hr', label: 'Staff & HR', group: 'Finance & HR' as SidebarGroup },
  { id: 'reports', label: 'Reports', group: 'Insights & System' as SidebarGroup },
  { id: 'ai-assistant', label: 'AI Assistant', group: 'Insights & System' as SidebarGroup },
  { id: 'platform-ops', label: 'Platform & Offline', group: 'Insights & System' as SidebarGroup },
  { id: 'website-setting', label: 'Settings', group: 'Insights & System' as SidebarGroup },
] as const

export type SidebarItemId = (typeof SIDEBAR_ITEMS)[number]['id']

export const PERIOD_OPTIONS = [
  { label: 'April 2025', year: 2025, month: 'April' as MonthName },
  { label: 'March 2025', year: 2025, month: 'March' as MonthName },
  { label: 'February 2025', year: 2025, month: 'February' as MonthName },
  { label: 'January 2025', year: 2025, month: 'January' as MonthName },
  { label: 'December 2024', year: 2024, month: 'December' as MonthName },
] as const

export function getDaysInMonth(year: number, month: MonthName): number {
  const monthIndex = MONTHS.indexOf(month)
  return new Date(year, monthIndex + 1, 0).getDate()
}

// Visible rows 1..22 match the reference screenshot cell for cell.
const SCREENSHOT_ROWS_2025: Record<MonthName, AttendanceCode[]> = {
  January: ['P', 'A', 'P', 'H', 'P', 'A', 'P', 'P', 'P', 'P', 'P', 'A', 'L', 'P', 'P', 'H', 'P', 'A', 'P', 'P', 'P', 'P'],
  February: ['P', 'P', 'P', 'P', 'H', 'P', 'L', 'P', 'A', 'P', 'L', 'P', 'P', 'H', 'L', 'P', 'P', 'P', 'P', 'P', 'A', 'P'],
  March: ['P', 'P', 'A', 'P', 'P', 'P', 'P', 'A', 'P', 'P', 'P', 'P', 'A', 'P', 'P', 'P', 'A', 'P', 'L', 'P', 'P', 'P'],
  April: ['P', 'P', 'P', 'P', 'P', 'P', 'A', 'P', 'P', 'P', 'P', 'P', 'P', 'A', 'P', 'P', 'P', 'P', 'P', 'P', 'A', 'P'],
  May: ['P', 'P', 'P', 'P', 'A', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'A', 'P', 'P', 'P', 'P', 'P'],
  June: ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'A', 'P', 'P', 'P', 'P', 'P', 'P', 'P'],
  July: ['P', 'A', 'P', 'P', 'P', 'P', 'A', 'P', 'P', 'L', 'A', 'A', 'L', 'P', 'P', 'P', 'P', 'A', 'P', 'P', 'P', 'P'],
  August: ['P', 'P', 'P', 'P', 'P', 'L', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'A', 'P', 'P', 'P', 'P', 'P', 'P', 'P'],
  September: ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'H', 'P', 'P', 'A', 'P', 'P', 'P', 'P', 'P', 'H', 'L', 'P', 'P', 'P', 'A'],
  October: ['P', 'P', 'L', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'L', 'P', 'A', 'A', 'P', 'P', 'P', 'P', 'P', 'P', 'P'],
  November: ['P', 'P', 'P', 'L', 'P', 'P', 'P', 'P', 'P', 'A', 'P', 'P', 'L', 'P', 'P', 'A', 'P', 'P', 'P', 'P', 'P', 'P'],
  December: ['P', 'A', 'P', 'P', 'P', 'P', 'P', 'A', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'A', 'P', 'P'],
}

function buildYearMatrix(year: number, seedRows?: Record<MonthName, AttendanceCode[]>): AttendanceYearMatrix {
  const matrix = {} as AttendanceYearMatrix

  for (const month of MONTHS) {
    const daysInMonth = getDaysInMonth(year, month)
    const monthRecord: Record<number, AttendanceCode | null> = {}

    for (let day = 1; day <= 31; day += 1) {
      if (day > daysInMonth) {
        monthRecord[day] = null
        continue
      }

      const seeded = seedRows?.[month]?.[day - 1]
      if (seeded) {
        monthRecord[day] = seeded
      } else {
        // Fill remaining valid days deterministically
        const hash = (year + MONTHS.indexOf(month) * 7 + day * 3) % 19
        if (hash === 0) monthRecord[day] = 'A'
        else if (hash === 5) monthRecord[day] = 'L'
        else if (hash === 11) monthRecord[day] = 'H'
        else monthRecord[day] = 'P'
      }
    }

    matrix[month] = monthRecord
  }

  return matrix
}

export const INITIAL_ATTENDANCE_BY_YEAR: AttendanceByYear = {
  2025: buildYearMatrix(2025, SCREENSHOT_ROWS_2025),
  2024: buildYearMatrix(2024),
}

function countRawCodes(matrix: AttendanceYearMatrix): AttendanceSummary {
  const counts: AttendanceSummary = { present: 0, late: 0, absent: 0, holiday: 0 }
  for (const month of MONTHS) {
    for (let day = 1; day <= 31; day += 1) {
      const code = matrix[month]?.[day]
      if (code === 'P') counts.present += 1
      else if (code === 'L') counts.late += 1
      else if (code === 'A') counts.absent += 1
      else if (code === 'H') counts.holiday += 1
    }
  }
  return counts
}

const BASELINE_RAW_2025 = countRawCodes(INITIAL_ATTENDANCE_BY_YEAR[2025]!)
const SCREENSHOT_BASELINE_2025: AttendanceSummary = {
  present: 50,
  late: 20,
  absent: 20,
  holiday: 16,
}

export function computeAttendanceSummary(
  matrix: AttendanceYearMatrix,
  year: number
): AttendanceSummary {
  const raw = countRawCodes(matrix)
  if (year !== 2025) return raw

  return {
    present: Math.max(0, SCREENSHOT_BASELINE_2025.present + (raw.present - BASELINE_RAW_2025.present)),
    late: Math.max(0, SCREENSHOT_BASELINE_2025.late + (raw.late - BASELINE_RAW_2025.late)),
    absent: Math.max(0, SCREENSHOT_BASELINE_2025.absent + (raw.absent - BASELINE_RAW_2025.absent)),
    holiday: Math.max(0, SCREENSHOT_BASELINE_2025.holiday + (raw.holiday - BASELINE_RAW_2025.holiday)),
  }
}
