export type { EnrollmentRecord, EnrollmentStatus } from '@/lib/studentLifecycle'
export type {
  AcademicTermRecord,
  PromotionOutcome,
  SubjectScoreEntry,
} from '@/lib/studentAnalytics'
export type {
  StudentActivityCategory,
  StudentActivityEvent,
} from '@/lib/erpTaxonomy'
import type { StudentActivityEvent } from '@/lib/erpTaxonomy'
import type { AcademicTermRecord } from '@/lib/studentAnalytics'
import type { EnrollmentRecord } from '@/lib/studentLifecycle'

export interface StudentBehaviourItem {
  id: string
  studentId: string
  date: string
  category: string
  note: string
  recordedBy: string
  points: string
}

export type ApplicantStatus = string

export interface Applicant {
  id: string
  name: string
  gender: 'Male' | 'Female'
  dateOfBirth: string
  applyingFor: string
  guardianName: string
  guardianPhone: string
  email: string
  appliedDate: string
  status: ApplicantStatus
  documents: {
    birthCertificate: boolean
    previousTranscript: boolean
    immunizationRecord: boolean
    passportPhoto: boolean
  }
  transferFrom?: string
  studentNumber?: string
  studentId?: string
  admissionLetterRef?: string
  decisionDate?: string
  decisionNote?: string
  notes?: string
  customFields?: Record<string, string>
}

export const DEFAULT_STUDENT_STATUSES = [
  'Active',
  'Graduated',
  'Transferred',
  'Suspended',
  'Withdrawn',
] as const

export type StudentStatus = string

export interface ManagedStudent {
  id: string
  studentNumber: string
  admissionLetterRef?: string
  name: string
  gender: 'Male' | 'Female'
  dateOfBirth: string
  department: string
  classLevel: string
  stream: string
  status: StudentStatus
  guardianName: string
  guardianRelation: string
  guardianPhone: string
  email: string
  address: string
  bloodGroup: string
  allergies: string
  emergencyContactName: string
  emergencyContactPhone: string
  admissionDate: string
  gpa: string
  feeBalance: number
  photoUrl?: string
  customFields?: Record<string, string>
}

export interface AcademicClass {
  id: string
  name: string
  stream: string
  department: string
  classTeacher: string
  studentCount: number
  capacity: number
}

export interface SubjectCourse {
  code: string
  name: string
  department: string
  credits: number
  assignedTeacher: string
  classes: string[]
  requirement?: 'Core' | 'Elective'
}

export interface AcademicCalendarEvent {
  id: string
  title: string
  date: string
  term: string
  type: 'Term' | 'Exam' | 'Holiday' | 'Event'
}

export interface ExamScheduleItem {
  id: string
  title: string
  term: string
  classLevel: string
  subject: string
  date: string
  maxMarks: number
  status: 'Scheduled' | 'Grading' | 'Published'
}

export interface StudentMarkRow {
  studentId: string
  studentName: string
  classLevel: string
  subject: string
  test1: number // out of 15
  assignment: number // out of 15
  caScore: number // test1 + assignment (out of 30)
  examScore: number // out of 70
  scores?: Record<string, number>
  absent: boolean
  moderated: boolean
  lockStatus?: 'draft' | 'submitted' | 'moderated' | 'locked'
  amendmentReason?: string
  remark: string
}

export interface FeeStructureItem {
  id: string
  classLevel: string
  term: string
  tuition: number
  labAndLibrary: number
  transport: number
  total: number
  plan: string
}

export interface StudentInvoice {
  id: string
  studentId: string
  studentName: string
  classLevel: string
  term: string
  totalBilled: number
  discount: number
  amountPaid: number
  dueDate: string
  status: 'Paid' | 'Partial' | 'Overdue' | 'Voided'
  voidReason?: string
}

export interface PaymentRecord {
  id: string
  receiptNo: string
  studentName: string
  amount: number
  method: 'Cash' | 'Bank Transfer' | 'Mobile Money'
  reference: string
  date: string
  reconciled: boolean
  voided?: boolean
  voidReason?: string
}

export interface StaffMember {
  id: string
  employeeNo: string
  name: string
  role: string
  staffCategory?: 'teaching' | 'non_teaching'
  department: string
  email: string
  phone: string
  status: 'Active' | 'On Leave' | 'Onboarding'
  weeklyPeriods: number
  maxPeriods: number
  baseSalary: number
  allowances: number
  performanceRating: string
  photoUrl?: string
  signatureUrl?: string
}

export interface LeaveRequest {
  id: string
  staffName: string
  department: string
  type: 'Sick Leave' | 'Annual Leave' | 'Study Leave'
  dates: string
  status: 'Pending' | 'Approved' | 'Declined'
}

export interface CommunicationMessage {
  id: string
  recipientGroup: string
  channel: 'SMS' | 'Email' | 'WhatsApp'
  category: 'Fee Reminder' | 'Attendance Alert' | 'Academic Update' | 'Circular'
  subject: string
  preview: string
  sentAt: string
  deliveredCount: number
}

export interface ParentInquiry {
  id: string
  parentName: string
  studentName: string
  channel: 'WhatsApp' | 'Email' | 'Portal'
  subject: string
  messages: { sender: 'Parent' | 'School'; text: string; time: string }[]
  status: 'Open' | 'Resolved'
}

export interface PermissionRequestItem {
  id: string
  studentName: string
  studentId: string
  type: 'Late Arrival' | 'Early Departure' | 'Absence Permission'
  date: string
  reason: string
  parentNotified: boolean
  status: 'Pending' | 'Approved' | 'Declined'
}

export type Weekday = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday'

export interface TimetableSlot {
  id: string
  day: Weekday
  period: string
  classLevel: string
  subject: string
  teacher: string
  room: string
  kind: 'Lesson' | 'Exam'
}

export interface StudentMedicalRecord {
  id: string
  studentId: string
  studentName: string
  classLevel: string
  bloodGroup: string
  allergies: string
  conditions: string
  immunizationStatus: 'Up to Date' | 'Booster Due'
  emergencyContact: string
  lastCheckup: string
}

export interface MedicationVisitLog {
  id: string
  studentName: string
  studentId: string
  dateTime: string
  symptomOrReason: string
  medication: string
  dosage: string
  administeredBy: string
  outcome: 'Returned to Class' | 'Resting in Sickbay' | 'Sent Home'
  parentNotified: boolean
}

export interface HomeworkAssignment {
  id: string
  title: string
  subject: string
  classLevel: string
  teacher: string
  dueDate: string
  submittedCount: number
  totalStudents: number
  status: 'Open' | 'Grading' | 'Closed'
}

export interface HomeworkSubmission {
  id: string
  assignmentId: string
  assignmentTitle: string
  studentName: string
  studentId: string
  submittedAt: string
  status: 'Submitted' | 'Late' | 'Missing' | 'Graded'
  score: string
}

export const INITIAL_APPLICANTS: Applicant[] = [
  {
    id: 'APP-101',
    name: 'Amara K. Okello',
    gender: 'Female',
    dateOfBirth: '2009-05-14',
    applyingFor: 'Grade 11 - Science',
    guardianName: 'David Okello',
    guardianPhone: '+1 (555) 310-4421',
    email: 'david.okello@example.com',
    appliedDate: '2025-04-02',
    status: 'Pending',
    documents: {
      birthCertificate: true,
      previousTranscript: true,
      immunizationRecord: true,
      passportPhoto: true,
    },
  },
  {
    id: 'APP-102',
    name: 'Lucas M. Vance',
    gender: 'Male',
    dateOfBirth: '2010-08-21',
    applyingFor: 'Grade 10 - Arts',
    guardianName: 'Elena Vance',
    guardianPhone: '+1 (555) 482-9910',
    email: 'elena.vance@example.com',
    appliedDate: '2025-04-05',
    status: 'Pending',
    documents: {
      birthCertificate: true,
      previousTranscript: false,
      immunizationRecord: true,
      passportPhoto: true,
    },
    transferFrom: 'Oakwood High School',
    notes: 'Transferring from Oakwood High School',
  },
  {
    id: 'APP-103',
    name: 'Sophia R. Chen',
    gender: 'Female',
    dateOfBirth: '2009-11-03',
    applyingFor: 'Grade 11 - Commerce',
    guardianName: 'Michael Chen',
    guardianPhone: '+1 (555) 619-2034',
    email: 'm.chen@example.com',
    appliedDate: '2025-03-28',
    status: 'Admitted',
    admissionLetterRef: 'LM-ADM-2025-103',
    decisionDate: '2025-03-30',
    documents: {
      birthCertificate: true,
      previousTranscript: true,
      immunizationRecord: true,
      passportPhoto: true,
    },
  },
]

export const INITIAL_STUDENTS: ManagedStudent[] = [
  {
    id: '2150',
    studentNumber: 'LM-2025-2150',
    name: 'Mitchell C. Shay',
    gender: 'Female',
    dateOfBirth: '2008-09-12',
    department: 'Science',
    classLevel: 'Grade 11',
    stream: 'Section A',
    status: 'Active',
    guardianName: 'Claire M. Shay',
    guardianRelation: 'Mother',
    guardianPhone: '+1 (555) 234-8901',
    email: 'mitchell.shay@lmstick.edu',
    address: '418 Oakridge Avenue, Springfield',
    bloodGroup: 'O+',
    allergies: 'None',
    emergencyContactName: 'Robert Shay',
    emergencyContactPhone: '+1 (555) 234-8999',
    admissionDate: '2023-09-04',
    gpa: '3.84',
    feeBalance: 350,
  },
  {
    id: '2151',
    studentNumber: 'LM-2025-2151',
    name: 'Daniel T. Brooks',
    gender: 'Male',
    dateOfBirth: '2009-01-25',
    department: 'Science',
    classLevel: 'Grade 11',
    stream: 'Section A',
    status: 'Active',
    guardianName: 'Sarah Brooks',
    guardianRelation: 'Mother',
    guardianPhone: '+1 (555) 812-3341',
    email: 'daniel.brooks@lmstick.edu',
    address: '92 Maple Street, Springfield',
    bloodGroup: 'A+',
    allergies: 'Peanuts',
    emergencyContactName: 'Mark Brooks',
    emergencyContactPhone: '+1 (555) 812-3342',
    admissionDate: '2023-09-04',
    gpa: '3.62',
    feeBalance: 0,
  },
  {
    id: '2148',
    studentNumber: 'LM-2024-2148',
    name: 'Nadia L. Hassan',
    gender: 'Female',
    dateOfBirth: '2007-04-18',
    department: 'Commerce',
    classLevel: 'Grade 12',
    stream: 'Section B',
    status: 'Graduated',
    guardianName: 'Tariq Hassan',
    guardianRelation: 'Father',
    guardianPhone: '+1 (555) 904-1180',
    email: 'nadia.hassan@lmstick.edu',
    address: '15 Cedar Lane, Springfield',
    bloodGroup: 'B+',
    allergies: 'None',
    emergencyContactName: 'Amina Hassan',
    emergencyContactPhone: '+1 (555) 904-1181',
    admissionDate: '2021-09-01',
    gpa: '3.92',
    feeBalance: 0,
  },
  {
    id: '2155',
    studentNumber: 'LM-2025-2155',
    name: 'Ethan J. Rivera',
    gender: 'Male',
    dateOfBirth: '2010-03-09',
    department: 'Arts',
    classLevel: 'Grade 10',
    stream: 'Section C',
    status: 'Transferred',
    guardianName: 'Carlos Rivera',
    guardianRelation: 'Father',
    guardianPhone: '+1 (555) 774-5520',
    email: 'ethan.rivera@lmstick.edu',
    address: '701 Pinecrest Blvd, Springfield',
    bloodGroup: 'AB+',
    allergies: 'Dust',
    emergencyContactName: 'Elena Rivera',
    emergencyContactPhone: '+1 (555) 774-5521',
    admissionDate: '2024-01-15',
    gpa: '3.15',
    feeBalance: 120,
  },
]

export const INITIAL_CLASSES: AcademicClass[] = [
  { id: 'CLS-1', name: 'Grade 10', stream: 'Section A', department: 'Science', classTeacher: 'Ms. Hannah Patel', studentCount: 38, capacity: 45 },
  { id: 'CLS-2', name: 'Grade 11', stream: 'Section A', department: 'Science', classTeacher: 'Dr. Alan Grant', studentCount: 41, capacity: 45 },
  { id: 'CLS-3', name: 'Grade 11', stream: 'Section B', department: 'Commerce', classTeacher: 'Mr. David Park', studentCount: 36, capacity: 40 },
  { id: 'CLS-4', name: 'Grade 12', stream: 'Section A', department: 'Science', classTeacher: 'Prof. Marie Reid', studentCount: 34, capacity: 40 },
]

export const INITIAL_SUBJECTS: SubjectCourse[] = [
  { code: 'PHY-301', name: 'Physics', department: 'Science', credits: 4, assignedTeacher: 'Dr. Alan Grant', classes: ['Grade 11', 'Grade 12'], requirement: 'Core' },
  { code: 'CHM-302', name: 'Chemistry', department: 'Science', credits: 4, assignedTeacher: 'Prof. Marie Reid', classes: ['Grade 11', 'Grade 12'], requirement: 'Core' },
  { code: 'BIO-304', name: 'Biology', department: 'Science', credits: 4, assignedTeacher: 'Ms. Hannah Patel', classes: ['Grade 10', 'Grade 11'], requirement: 'Core' },
  { code: 'MTH-305', name: 'Calculus & Statistics', department: 'Science', credits: 4, assignedTeacher: 'Mr. David Park', classes: ['Grade 11', 'Grade 12'], requirement: 'Core' },
  { code: 'ACC-201', name: 'Financial Accounting', department: 'Commerce', credits: 3, assignedTeacher: 'Mrs. Rachel Stone', classes: ['Grade 10', 'Grade 11'], requirement: 'Elective' },
]

export const ACADEMIC_CALENDAR_EVENTS: AcademicCalendarEvent[] = [
  { id: 'EV-1', title: 'Term 2 Opening Assembly', date: '2025-04-07', term: 'Term 2 (2025)', type: 'Term' },
  { id: 'EV-2', title: 'Mid-Term Continuous Assessment', date: '2025-05-12', term: 'Term 2 (2025)', type: 'Exam' },
  { id: 'EV-3', title: 'Founders Day Holiday', date: '2025-05-23', term: 'Term 2 (2025)', type: 'Holiday' },
  { id: 'EV-4', title: 'End of Term 2 Examinations', date: '2025-06-30', term: 'Term 2 (2025)', type: 'Exam' },
]

export const INITIAL_EXAMS: ExamScheduleItem[] = [
  { id: 'EX-1', title: 'Term 2 Mid-Term', term: 'Term 2 2025', classLevel: 'Grade 11', subject: 'Physics', date: '2025-05-12', maxMarks: 100, status: 'Grading' },
  { id: 'EX-2', title: 'Term 2 Mid-Term', term: 'Term 2 2025', classLevel: 'Grade 11', subject: 'Chemistry', date: '2025-05-14', maxMarks: 100, status: 'Published' },
  { id: 'EX-3', title: 'Term 2 Final', term: 'Term 2 2025', classLevel: 'Grade 11', subject: 'Calculus & Statistics', date: '2025-06-30', maxMarks: 100, status: 'Scheduled' },
]

export const INITIAL_MARKS: StudentMarkRow[] = [
  { studentId: '2150', studentName: 'Mitchell C. Shay', classLevel: 'Grade 11 - Science', subject: 'Physics', test1: 14, assignment: 14, caScore: 28, examScore: 66, absent: false, moderated: true, remark: 'Excellent lab work' },
  { studentId: '2150', studentName: 'Mitchell C. Shay', classLevel: 'Grade 11 - Science', subject: 'Chemistry', test1: 13, assignment: 14, caScore: 27, examScore: 64, absent: false, moderated: true, remark: 'Consistent performance' },
  { studentId: '2150', studentName: 'Mitchell C. Shay', classLevel: 'Grade 11 - Science', subject: 'Calculus & Statistics', test1: 13, assignment: 13, caScore: 26, examScore: 62, absent: false, moderated: false, remark: 'Strong problem solving' },
  { studentId: '2151', studentName: 'Daniel T. Brooks', classLevel: 'Grade 11 - Science', subject: 'Physics', test1: 12, assignment: 13, caScore: 25, examScore: 59, absent: false, moderated: true, remark: 'Good effort' },
  { studentId: '2151', studentName: 'Daniel T. Brooks', classLevel: 'Grade 11 - Science', subject: 'Chemistry', test1: 12, assignment: 12, caScore: 24, examScore: 58, absent: false, moderated: false, remark: 'Needs review on organic' },
  { studentId: '2151', studentName: 'Daniel T. Brooks', classLevel: 'Grade 11 - Science', subject: 'Calculus & Statistics', test1: 11, assignment: 12, caScore: 23, examScore: 55, absent: false, moderated: false, remark: 'Steady progress' },
]

export const GRADING_SCALE = [
  { grade: 'A', range: '90 - 100', gpa: '4.0', remark: 'Distinction' },
  { grade: 'A-', range: '85 - 89', gpa: '3.7', remark: 'Excellent' },
  { grade: 'B+', range: '80 - 84', gpa: '3.3', remark: 'Very Good' },
  { grade: 'B', range: '75 - 79', gpa: '3.0', remark: 'Good' },
  { grade: 'C', range: '65 - 74', gpa: '2.3', remark: 'Satisfactory' },
  { grade: 'F', range: '0 - 64', gpa: '0.0', remark: 'Fail / Retake' },
] as const

export const FEE_STRUCTURES: FeeStructureItem[] = [
  { id: 'FS-1', classLevel: 'Grade 10', term: 'Term 2 2025', tuition: 1100, labAndLibrary: 150, transport: 200, total: 1450, plan: '3 Installments' },
  { id: 'FS-2', classLevel: 'Grade 11', term: 'Term 2 2025', tuition: 1250, labAndLibrary: 200, transport: 200, total: 1650, plan: '2 Installments' },
  { id: 'FS-3', classLevel: 'Grade 12', term: 'Term 2 2025', tuition: 1350, labAndLibrary: 250, transport: 200, total: 1800, plan: 'Full / 2 Installments' },
]

export const INITIAL_INVOICES: StudentInvoice[] = [
  { id: 'INV-2025-001', studentId: '2150', studentName: 'Mitchell C. Shay', classLevel: 'Grade 11', term: 'Term 2 2025', totalBilled: 1650, discount: 150, amountPaid: 1150, dueDate: '2025-05-01', status: 'Partial' },
  { id: 'INV-2025-002', studentId: '2151', studentName: 'Daniel T. Brooks', classLevel: 'Grade 11', term: 'Term 2 2025', totalBilled: 1650, discount: 0, amountPaid: 1650, dueDate: '2025-05-01', status: 'Paid' },
  { id: 'INV-2025-003', studentId: '2155', studentName: 'Ethan J. Rivera', classLevel: 'Grade 10', term: 'Term 2 2025', totalBilled: 1450, discount: 0, amountPaid: 1330, dueDate: '2025-04-15', status: 'Overdue' },
]

export const INITIAL_PAYMENTS: PaymentRecord[] = [
  { id: 'PAY-1', receiptNo: 'RCP-9041', studentName: 'Mitchell C. Shay', amount: 1150, method: 'Bank Transfer', reference: 'BNK-884210', date: '2025-04-08', reconciled: true },
  { id: 'PAY-2', receiptNo: 'RCP-9042', studentName: 'Daniel T. Brooks', amount: 1650, method: 'Mobile Money', reference: 'MM-774129', date: '2025-04-09', reconciled: true },
  { id: 'PAY-3', receiptNo: 'RCP-9043', studentName: 'Ethan J. Rivera', amount: 1330, method: 'Cash', reference: 'CSH-1029', date: '2025-04-10', reconciled: false },
]

export const INITIAL_STAFF: StaffMember[] = [
  { id: 'STF-1', employeeNo: 'EMP-014', name: 'Dr. Alan Grant', role: 'Senior Physics Teacher', department: 'Science', email: 'alan.grant@lmstick.edu', phone: '+1 (555) 401-2201', status: 'Active', weeklyPeriods: 22, maxPeriods: 26, baseSalary: 4200, allowances: 450, performanceRating: '4.9 / 5.0' },
  { id: 'STF-2', employeeNo: 'EMP-019', name: 'Prof. Marie Reid', role: 'Head of Chemistry', department: 'Science', email: 'marie.reid@lmstick.edu', phone: '+1 (555) 401-2209', status: 'Active', weeklyPeriods: 20, maxPeriods: 24, baseSalary: 4500, allowances: 600, performanceRating: '4.8 / 5.0' },
  { id: 'STF-3', employeeNo: 'EMP-027', name: 'Mr. David Park', role: 'Mathematics Lecturer', department: 'Science', email: 'david.park@lmstick.edu', phone: '+1 (555) 401-2218', status: 'On Leave', weeklyPeriods: 18, maxPeriods: 26, baseSalary: 3800, allowances: 300, performanceRating: '4.6 / 5.0' },
  { id: 'STF-4', employeeNo: 'EMP-033', name: 'Mrs. Rachel Stone', role: 'Commerce & English', department: 'Commerce', email: 'rachel.stone@lmstick.edu', phone: '+1 (555) 401-2231', status: 'Onboarding', weeklyPeriods: 14, maxPeriods: 24, baseSalary: 3500, allowances: 250, performanceRating: 'New Hire' },
]

export const INITIAL_LEAVE_REQUESTS: LeaveRequest[] = [
  { id: 'LV-1', staffName: 'Mr. David Park', department: 'Science', type: 'Sick Leave', dates: '2025-04-14 to 2025-04-16', status: 'Approved' },
  { id: 'LV-2', staffName: 'Prof. Marie Reid', department: 'Science', type: 'Study Leave', dates: '2025-05-05 to 2025-05-07', status: 'Pending' },
]

export const INITIAL_MESSAGES: CommunicationMessage[] = [
  { id: 'MSG-1', recipientGroup: 'Grade 11 Parents', channel: 'WhatsApp', category: 'Fee Reminder', subject: 'Term 2 Balance Reminder', preview: 'Dear Parent, kindly clear remaining Term 2 fee balances before May 1, 2025.', sentAt: '2025-04-14 09:15', deliveredCount: 74 },
  { id: 'MSG-2', recipientGroup: 'Science Section A', channel: 'SMS', category: 'Attendance Alert', subject: 'Morning Roll Call Alert', preview: 'Automated alert sent to parents of absent/late students for April 14.', sentAt: '2025-04-14 08:45', deliveredCount: 4 },
  { id: 'MSG-3', recipientGroup: 'All School Staff & Parents', channel: 'Email', category: 'Circular', subject: 'Term 2 Mid-Term Exam Schedule', preview: 'The Term 2 examination timetable has been published on the parent portal.', sentAt: '2025-04-12 16:00', deliveredCount: 412 },
]

export const INITIAL_INQUIRIES: ParentInquiry[] = [
  {
    id: 'INQ-1',
    parentName: 'Claire M. Shay',
    studentName: 'Mitchell C. Shay',
    channel: 'WhatsApp',
    subject: 'Medical excuse for April 14 absence',
    status: 'Open',
    messages: [
      { sender: 'Parent', text: 'Good morning, Mitchell had a dental appointment on April 14. Sharing her clinic note.', time: '09:10 AM' },
      { sender: 'School', text: 'Thank you Mrs. Shay, we have logged the note for review.', time: '09:24 AM' },
    ],
  },
  {
    id: 'INQ-2',
    parentName: 'Sarah Brooks',
    studentName: 'Daniel T. Brooks',
    channel: 'Email',
    subject: 'Term 2 Payment Receipt Request',
    status: 'Resolved',
    messages: [
      { sender: 'Parent', text: 'Please resend receipt RCP-9042 for our Mobile Money payment.', time: 'Yesterday' },
      { sender: 'School', text: 'Receipt RCP-9042 has been emailed and marked reconciled.', time: 'Yesterday' },
    ],
  },
]

export const INITIAL_PERMISSION_REQUESTS: PermissionRequestItem[] = [
  { id: 'PRM-1', studentName: 'Mitchell C. Shay', studentId: '2150', type: 'Absence Permission', date: '2025-04-14', reason: 'Scheduled dental appointment', parentNotified: true, status: 'Approved' },
  { id: 'PRM-2', studentName: 'Daniel T. Brooks', studentId: '2151', type: 'Late Arrival', date: '2025-04-15', reason: 'School bus route delay (15 mins)', parentNotified: true, status: 'Pending' },
  { id: 'PRM-3', studentName: 'Ethan J. Rivera', studentId: '2155', type: 'Early Departure', date: '2025-04-15', reason: 'Inter-school athletics meet', parentNotified: false, status: 'Pending' },
]

export const TIMETABLE_WEEKDAYS: Weekday[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']

export const TIMETABLE_PERIODS = [
  '08:00 - 09:00',
  '09:00 - 10:00',
  '10:30 - 11:30',
  '11:30 - 12:30',
  '14:00 - 15:00',
] as const

export const TIMETABLE_ROOMS = [
  'Room 101',
  'Room 204',
  'Physics Lab',
  'Chem Lab',
  'Main Hall',
] as const

export const INITIAL_TIMETABLE_SLOTS: TimetableSlot[] = [
  { id: 'TT-1', day: 'Monday', period: '08:00 - 09:00', classLevel: 'Grade 11 - Science', subject: 'Physics', teacher: 'Dr. Alan Grant', room: 'Physics Lab', kind: 'Lesson' },
  // Intentional teacher clash on Monday 08:00 - 09:00 to demonstrate clash detection
  { id: 'TT-2', day: 'Monday', period: '08:00 - 09:00', classLevel: 'Grade 12 - Science', subject: 'Applied Physics', teacher: 'Dr. Alan Grant', room: 'Room 204', kind: 'Lesson' },
  { id: 'TT-3', day: 'Monday', period: '09:00 - 10:00', classLevel: 'Grade 11 - Science', subject: 'Chemistry', teacher: 'Prof. Marie Reid', room: 'Chem Lab', kind: 'Lesson' },
  { id: 'TT-4', day: 'Tuesday', period: '08:00 - 09:00', classLevel: 'Grade 11 - Science', subject: 'Calculus & Statistics', teacher: 'Mr. David Park', room: 'Room 101', kind: 'Lesson' },
  { id: 'TT-5', day: 'Tuesday', period: '10:30 - 11:30', classLevel: 'Grade 11 - Commerce', subject: 'Financial Accounting', teacher: 'Mrs. Rachel Stone', room: 'Room 204', kind: 'Lesson' },
  { id: 'TT-6', day: 'Wednesday', period: '10:30 - 11:30', classLevel: 'Grade 11 - Science', subject: 'Physics Mid-Term', teacher: 'Dr. Alan Grant', room: 'Main Hall', kind: 'Exam' },
  { id: 'TT-7', day: 'Thursday', period: '11:30 - 12:30', classLevel: 'Grade 11 - Science', subject: 'Biology', teacher: 'Ms. Hannah Patel', room: 'Room 101', kind: 'Lesson' },
  { id: 'TT-8', day: 'Friday', period: '14:00 - 15:00', classLevel: 'Grade 11 - Science', subject: 'Chemistry Mid-Term', teacher: 'Prof. Marie Reid', room: 'Main Hall', kind: 'Exam' },
]

export const INITIAL_MEDICAL_RECORDS: StudentMedicalRecord[] = [
  {
    id: 'MED-1',
    studentId: '2150',
    studentName: 'Mitchell C. Shay',
    classLevel: 'Grade 11 - Science',
    bloodGroup: 'O+',
    allergies: 'None',
    conditions: 'None',
    immunizationStatus: 'Up to Date',
    emergencyContact: 'Robert Shay (+1 555-234-8999)',
    lastCheckup: '2025-02-10',
  },
  {
    id: 'MED-2',
    studentId: '2151',
    studentName: 'Daniel T. Brooks',
    classLevel: 'Grade 11 - Science',
    bloodGroup: 'A+',
    allergies: 'Peanuts (Severe - EpiPen on file)',
    conditions: 'Mild Asthma',
    immunizationStatus: 'Up to Date',
    emergencyContact: 'Mark Brooks (+1 555-812-3342)',
    lastCheckup: '2025-03-04',
  },
  {
    id: 'MED-3',
    studentId: '2155',
    studentName: 'Ethan J. Rivera',
    classLevel: 'Grade 10 - Arts',
    bloodGroup: 'AB+',
    allergies: 'Dust / Pollen',
    conditions: 'Seasonal Rhinitis',
    immunizationStatus: 'Booster Due',
    emergencyContact: 'Elena Rivera (+1 555-774-5521)',
    lastCheckup: '2025-01-22',
  },
]

export const INITIAL_MEDICATION_LOGS: MedicationVisitLog[] = [
  {
    id: 'SB-101',
    studentName: 'Daniel T. Brooks',
    studentId: '2151',
    dateTime: '2025-04-15 10:20 AM',
    symptomOrReason: 'Mild wheezing after PE',
    medication: 'Salbutamol Inhaler',
    dosage: '2 puffs',
    administeredBy: 'Nurse Grace Kim',
    outcome: 'Returned to Class',
    parentNotified: true,
  },
  {
    id: 'SB-102',
    studentName: 'Mitchell C. Shay',
    studentId: '2150',
    dateTime: '2025-04-14 01:45 PM',
    symptomOrReason: 'Tension headache',
    medication: 'Paracetamol',
    dosage: '500mg oral',
    administeredBy: 'Nurse Grace Kim',
    outcome: 'Resting in Sickbay',
    parentNotified: false,
  },
  {
    id: 'SB-103',
    studentName: 'Ethan J. Rivera',
    studentId: '2155',
    dateTime: '2025-04-12 09:15 AM',
    symptomOrReason: 'Allergic rhinitis flare-up',
    medication: 'Cetirizine',
    dosage: '10mg tablet',
    administeredBy: 'Nurse Grace Kim',
    outcome: 'Returned to Class',
    parentNotified: true,
  },
]

export const INITIAL_HOMEWORK_ASSIGNMENTS: HomeworkAssignment[] = [
  {
    id: 'HW-101',
    title: 'Wave Optics & Interference Lab Worksheet',
    subject: 'Physics',
    classLevel: 'Grade 11 - Science',
    teacher: 'Dr. Alan Grant',
    dueDate: '2025-04-18',
    submittedCount: 36,
    totalStudents: 41,
    status: 'Open',
  },
  {
    id: 'HW-102',
    title: 'Organic Titration Stoichiometry Set',
    subject: 'Chemistry',
    classLevel: 'Grade 11 - Science',
    teacher: 'Prof. Marie Reid',
    dueDate: '2025-04-15',
    submittedCount: 41,
    totalStudents: 41,
    status: 'Grading',
  },
  {
    id: 'HW-103',
    title: 'Derivatives & Optimization Problem Sheet',
    subject: 'Calculus & Statistics',
    classLevel: 'Grade 11 - Science',
    teacher: 'Mr. David Park',
    dueDate: '2025-04-10',
    submittedCount: 39,
    totalStudents: 41,
    status: 'Closed',
  },
]

export const INITIAL_HOMEWORK_SUBMISSIONS: HomeworkSubmission[] = [
  {
    id: 'SUB-1',
    assignmentId: 'HW-101',
    assignmentTitle: 'Wave Optics & Interference Lab Worksheet',
    studentName: 'Mitchell C. Shay',
    studentId: '2150',
    submittedAt: '2025-04-15 04:12 PM',
    status: 'Submitted',
    score: '',
  },
  {
    id: 'SUB-2',
    assignmentId: 'HW-102',
    assignmentTitle: 'Organic Titration Stoichiometry Set',
    studentName: 'Mitchell C. Shay',
    studentId: '2150',
    submittedAt: '2025-04-14 07:30 PM',
    status: 'Graded',
    score: '94',
  },
  {
    id: 'SUB-3',
    assignmentId: 'HW-101',
    assignmentTitle: 'Wave Optics & Interference Lab Worksheet',
    studentName: 'Daniel T. Brooks',
    studentId: '2151',
    submittedAt: '2025-04-16 08:05 AM',
    status: 'Late',
    score: '',
  },
]

export const INITIAL_ENROLLMENTS: EnrollmentRecord[] = [
  {
    id: 'ENR-1001',
    studentId: '2150',
    academicYear: '2025',
    period: '2025 - Term 1',
    classLevel: 'Grade 11',
    stream: 'Section A',
    department: 'Science',
    enrollmentType: 'Day',
    enrolledCourses: ['PHY-301', 'CHM-302', 'BIO-304', 'MTH-305'],
    status: 'Completed',
    enrolledDate: '2025-01-13',
    policyCadence: 'termly',
    notes: 'Promoted cleanly to Term 2',
  },
  {
    id: 'ENR-1002',
    studentId: '2150',
    academicYear: '2025',
    period: '2025 - Term 2',
    classLevel: 'Grade 11',
    stream: 'Section A',
    department: 'Science',
    enrollmentType: 'Day',
    enrolledCourses: ['PHY-301', 'CHM-302', 'BIO-304', 'MTH-305'],
    status: 'Enrolled',
    enrolledDate: '2025-04-07',
    policyCadence: 'termly',
  },
  {
    id: 'ENR-1003',
    studentId: '2151',
    academicYear: '2025',
    period: '2025 - Term 1',
    classLevel: 'Grade 11',
    stream: 'Section A',
    department: 'Science',
    enrollmentType: 'Boarding',
    enrolledCourses: ['PHY-301', 'CHM-302', 'BIO-304', 'MTH-305'],
    status: 'Completed',
    enrolledDate: '2025-01-14',
    policyCadence: 'termly',
    notes: 'Completed Term 1 — awaiting Term 2 enrollment confirmation',
  },
  {
    id: 'ENR-1004',
    studentId: '2148',
    academicYear: '2024',
    period: '2024 - Term 3',
    classLevel: 'Grade 12',
    stream: 'Section B',
    department: 'Commerce',
    enrollmentType: 'Day',
    enrolledCourses: ['ACC-201'],
    status: 'Completed',
    enrolledDate: '2024-09-02',
    policyCadence: 'termly',
    notes: 'Graduated cohort',
  },
]

export const INITIAL_ACADEMIC_RECORDS: AcademicTermRecord[] = [
  // 2150 — Mitchell C. Shay (multi-year upward Honors trajectory: Grade 9 -> 10 -> 11)
  {
    id: 'ACR-2150-2023',
    studentId: '2150',
    academicYear: 2023,
    period: '2023 - Term 3',
    classLevel: 'Grade 9',
    stream: 'Section A',
    department: 'General',
    averageScore: 84.0,
    gpa: 3.45,
    classRank: 7,
    classSize: 42,
    attendanceRate: 93,
    homeworkCompletionRate: 90,
    conductPoints: 5,
    promotionDecision: 'Promoted',
    teacherRemark: 'Strong foundational curiosity in laboratory sciences.',
    subjects: [
      { code: 'SCI-101', subject: 'Integrated Science', teacher: 'Ms. Hannah Patel', score: 87, grade: 'A-', classAverage: 74 },
      { code: 'MTH-101', subject: 'Mathematics', teacher: 'Mr. David Park', score: 82, grade: 'B+', classAverage: 72 },
      { code: 'ENG-101', subject: 'English Language', teacher: 'Mrs. Rachel Stone', score: 83, grade: 'B+', classAverage: 76 },
    ],
  },
  {
    id: 'ACR-2150-2024',
    studentId: '2150',
    academicYear: 2024,
    period: '2024 - Term 3',
    classLevel: 'Grade 10',
    stream: 'Section A',
    department: 'Science',
    averageScore: 88.2,
    gpa: 3.72,
    classRank: 4,
    classSize: 41,
    attendanceRate: 95,
    homeworkCompletionRate: 95,
    conductPoints: 6,
    promotionDecision: 'Promoted',
    teacherRemark: 'Consistently leads lab sessions and peer study groups.',
    subjects: [
      { code: 'PHY-201', subject: 'Physics', teacher: 'Dr. Alan Grant', score: 90, grade: 'A', classAverage: 76 },
      { code: 'CHM-202', subject: 'Chemistry', teacher: 'Prof. Marie Reid', score: 87, grade: 'A-', classAverage: 74 },
      { code: 'BIO-204', subject: 'Biology', teacher: 'Ms. Hannah Patel', score: 91, grade: 'A', classAverage: 78 },
      { code: 'MTH-205', subject: 'Mathematics', teacher: 'Mr. David Park', score: 85, grade: 'A-', classAverage: 75 },
    ],
  },
  {
    id: 'ACR-2150-2025-T1',
    studentId: '2150',
    academicYear: 2025,
    period: '2025 - Term 1',
    classLevel: 'Grade 11',
    stream: 'Section A',
    department: 'Science',
    averageScore: 90.4,
    gpa: 3.80,
    classRank: 3,
    classSize: 41,
    attendanceRate: 96,
    homeworkCompletionRate: 96,
    conductPoints: 8,
    promotionDecision: 'Continuing',
    teacherRemark: 'Honors Roll standing entering upper school.',
    subjects: [
      { code: 'PHY-301', subject: 'Physics', teacher: 'Dr. Alan Grant', score: 92, grade: 'A', classAverage: 78 },
      { code: 'CHM-302', subject: 'Chemistry', teacher: 'Prof. Marie Reid', score: 89, grade: 'A-', classAverage: 76 },
      { code: 'BIO-304', subject: 'Biology', teacher: 'Ms. Hannah Patel', score: 93, grade: 'A', classAverage: 79 },
      { code: 'MTH-305', subject: 'Calculus & Statistics', teacher: 'Mr. David Park', score: 87, grade: 'A-', classAverage: 75 },
      { code: 'ENG-301', subject: 'Academic Writing', teacher: 'Mrs. Rachel Stone', score: 91, grade: 'A', classAverage: 77 },
    ],
  },
  {
    id: 'ACR-2150-2025-T2',
    studentId: '2150',
    academicYear: 2025,
    period: '2025 - Term 2',
    classLevel: 'Grade 11',
    stream: 'Section A',
    department: 'Science',
    averageScore: 91.6,
    gpa: 3.84,
    classRank: 2,
    classSize: 41,
    attendanceRate: 97,
    homeworkCompletionRate: 98,
    conductPoints: 8,
    promotionDecision: 'Continuing',
    teacherRemark: 'Exemplary analytical writing and experimental rigor.',
    subjects: [
      { code: 'PHY-301', subject: 'Physics', teacher: 'Dr. Alan Grant', score: 94, grade: 'A', classAverage: 79 },
      { code: 'CHM-302', subject: 'Chemistry', teacher: 'Prof. Marie Reid', score: 91, grade: 'A', classAverage: 77 },
      { code: 'BIO-304', subject: 'Biology', teacher: 'Ms. Hannah Patel', score: 95, grade: 'A', classAverage: 80 },
      { code: 'MTH-305', subject: 'Calculus & Statistics', teacher: 'Mr. David Park', score: 88, grade: 'A-', classAverage: 76 },
      { code: 'ENG-301', subject: 'Academic Writing', teacher: 'Mrs. Rachel Stone', score: 90, grade: 'A', classAverage: 78 },
    ],
  },

  // 2151 — Daniel T. Brooks (slight downward shift needing Chemistry/Calculus coaching)
  {
    id: 'ACR-2151-2023',
    studentId: '2151',
    academicYear: 2023,
    period: '2023 - Term 3',
    classLevel: 'Grade 9',
    stream: 'Section A',
    department: 'General',
    averageScore: 79.0,
    gpa: 3.20,
    classRank: 12,
    classSize: 42,
    attendanceRate: 91,
    homeworkCompletionRate: 86,
    conductPoints: 3,
    promotionDecision: 'Promoted',
    teacherRemark: 'Solid conceptual grasp; encouraged to pace exam revision earlier.',
    subjects: [
      { code: 'SCI-101', subject: 'Integrated Science', teacher: 'Ms. Hannah Patel', score: 81, grade: 'B+', classAverage: 74 },
      { code: 'MTH-101', subject: 'Mathematics', teacher: 'Mr. David Park', score: 78, grade: 'B', classAverage: 72 },
      { code: 'ENG-101', subject: 'English Language', teacher: 'Mrs. Rachel Stone', score: 78, grade: 'B', classAverage: 76 },
    ],
  },
  {
    id: 'ACR-2151-2024',
    studentId: '2151',
    academicYear: 2024,
    period: '2024 - Term 3',
    classLevel: 'Grade 10',
    stream: 'Section A',
    department: 'Science',
    averageScore: 75.5,
    gpa: 3.05,
    classRank: 16,
    classSize: 41,
    attendanceRate: 87,
    homeworkCompletionRate: 80,
    conductPoints: 2,
    promotionDecision: 'Promoted',
    teacherRemark: 'Good lab participation, but organic chemistry quizzes dipped.',
    subjects: [
      { code: 'PHY-201', subject: 'Physics', teacher: 'Dr. Alan Grant', score: 80, grade: 'B+', classAverage: 76 },
      { code: 'CHM-202', subject: 'Chemistry', teacher: 'Prof. Marie Reid', score: 71, grade: 'B-', classAverage: 74 },
      { code: 'BIO-204', subject: 'Biology', teacher: 'Ms. Hannah Patel', score: 78, grade: 'B', classAverage: 78 },
      { code: 'MTH-205', subject: 'Mathematics', teacher: 'Mr. David Park', score: 73, grade: 'B-', classAverage: 75 },
    ],
  },
  {
    id: 'ACR-2151-2025-T1',
    studentId: '2151',
    academicYear: 2025,
    period: '2025 - Term 1',
    classLevel: 'Grade 11',
    stream: 'Section A',
    department: 'Science',
    averageScore: 71.8,
    gpa: 2.85,
    classRank: 22,
    classSize: 41,
    attendanceRate: 83,
    homeworkCompletionRate: 74,
    conductPoints: 1,
    promotionDecision: 'Continuing',
    teacherRemark: 'Recommend weekly Calculus & Organic Chemistry tutoring clinic.',
    subjects: [
      { code: 'PHY-301', subject: 'Physics', teacher: 'Dr. Alan Grant', score: 78, grade: 'B', classAverage: 78 },
      { code: 'CHM-302', subject: 'Chemistry', teacher: 'Prof. Marie Reid', score: 66, grade: 'C+', classAverage: 76 },
      { code: 'BIO-304', subject: 'Biology', teacher: 'Ms. Hannah Patel', score: 77, grade: 'B', classAverage: 79 },
      { code: 'MTH-305', subject: 'Calculus & Statistics', teacher: 'Mr. David Park', score: 66, grade: 'C+', classAverage: 75 },
    ],
  },

  // 2148 — Nadia L. Hassan (Full 2022 -> 2024 Graduated Commerce Honors arc)
  {
    id: 'ACR-2148-2022',
    studentId: '2148',
    academicYear: 2022,
    period: '2022 - Term 3',
    classLevel: 'Grade 10',
    stream: 'Section B',
    department: 'Commerce',
    averageScore: 87.5,
    gpa: 3.65,
    classRank: 3,
    classSize: 38,
    attendanceRate: 96,
    homeworkCompletionRate: 95,
    conductPoints: 6,
    promotionDecision: 'Promoted',
    teacherRemark: 'Sharp quantitative accuracy in Financial Accounting.',
    subjects: [
      { code: 'ACC-101', subject: 'Principles of Accounting', teacher: 'Mrs. Rachel Stone', score: 91, grade: 'A', classAverage: 74 },
      { code: 'ECN-102', subject: 'Economics', teacher: 'Mr. David Park', score: 86, grade: 'A-', classAverage: 73 },
      { code: 'BUS-103', subject: 'Business Studies', teacher: 'Mrs. Rachel Stone', score: 85, grade: 'A-', classAverage: 75 },
    ],
  },
  {
    id: 'ACR-2148-2023',
    studentId: '2148',
    academicYear: 2023,
    period: '2023 - Term 3',
    classLevel: 'Grade 11',
    stream: 'Section B',
    department: 'Commerce',
    averageScore: 90.8,
    gpa: 3.82,
    classRank: 2,
    classSize: 36,
    attendanceRate: 98,
    homeworkCompletionRate: 97,
    conductPoints: 7,
    promotionDecision: 'Promoted',
    teacherRemark: 'Valedictorian candidate; exemplary leadership.',
    subjects: [
      { code: 'ACC-201', subject: 'Financial Accounting', teacher: 'Mrs. Rachel Stone', score: 94, grade: 'A', classAverage: 76 },
      { code: 'ECN-202', subject: 'Macroeconomics', teacher: 'Mr. David Park', score: 89, grade: 'A-', classAverage: 74 },
      { code: 'MTH-204', subject: 'Business Statistics', teacher: 'Mr. David Park', score: 89, grade: 'A-', classAverage: 73 },
    ],
  },
  {
    id: 'ACR-2148-2024',
    studentId: '2148',
    academicYear: 2024,
    period: '2024 - Term 3',
    classLevel: 'Grade 12',
    stream: 'Section B',
    department: 'Commerce',
    averageScore: 93.4,
    gpa: 3.92,
    classRank: 1,
    classSize: 36,
    attendanceRate: 99,
    homeworkCompletionRate: 100,
    conductPoints: 10,
    promotionDecision: 'Graduated',
    teacherRemark: 'Top of graduating Commerce class with Distinction.',
    subjects: [
      { code: 'ACC-301', subject: 'Corporate Accounting', teacher: 'Mrs. Rachel Stone', score: 96, grade: 'A', classAverage: 77 },
      { code: 'ECN-302', subject: 'Development Economics', teacher: 'Mr. David Park', score: 92, grade: 'A', classAverage: 76 },
      { code: 'MTH-304', subject: 'Quantitative Methods', teacher: 'Mr. David Park', score: 92, grade: 'A', classAverage: 74 },
    ],
  },

  // 2155 — Ethan J. Rivera (Transferred student with attendance flag)
  {
    id: 'ACR-2155-2024',
    studentId: '2155',
    academicYear: 2024,
    period: '2024 - Term 3',
    classLevel: 'Grade 9',
    stream: 'Section C',
    department: 'Arts',
    averageScore: 68.4,
    gpa: 2.55,
    classRank: 27,
    classSize: 39,
    attendanceRate: 80,
    homeworkCompletionRate: 72,
    conductPoints: 1,
    promotionDecision: 'Promoted',
    teacherRemark: 'Strong creativity in Literature; attendance dips late in term.',
    subjects: [
      { code: 'LIT-101', subject: 'Literature in English', teacher: 'Mrs. Rachel Stone', score: 77, grade: 'B', classAverage: 73 },
      { code: 'HIS-102', subject: 'Modern History', teacher: 'Ms. Hannah Patel', score: 68, grade: 'C+', classAverage: 72 },
      { code: 'ART-103', subject: 'Visual Arts', teacher: 'Mrs. Rachel Stone', score: 60, grade: 'C', classAverage: 74 },
    ],
  },
  {
    id: 'ACR-2155-2025-T1',
    studentId: '2155',
    academicYear: 2025,
    period: '2025 - Term 1',
    classLevel: 'Grade 10',
    stream: 'Section C',
    department: 'Arts',
    averageScore: 64.2,
    gpa: 2.25,
    classRank: 31,
    classSize: 38,
    attendanceRate: 74,
    homeworkCompletionRate: 65,
    conductPoints: 0,
    promotionDecision: 'Transferred',
    teacherRemark: 'Issued transfer clearance mid-year due to family relocation.',
    subjects: [
      { code: 'LIT-201', subject: 'World Literature', teacher: 'Mrs. Rachel Stone', score: 74, grade: 'B-', classAverage: 74 },
      { code: 'HIS-202', subject: 'World History', teacher: 'Ms. Hannah Patel', score: 62, grade: 'C', classAverage: 72 },
      { code: 'ART-203', subject: 'Studio Design', teacher: 'Mrs. Rachel Stone', score: 57, grade: 'D', classAverage: 75 },
    ],
  },
]

export const INITIAL_STUDENT_BEHAVIOUR: StudentBehaviourItem[] = [
  {
    id: 'BH-101',
    studentId: '2150',
    date: '2025-04-12',
    category: 'Commendation',
    note: 'Led the Science Fair robotics demonstration and mentored Grade 9 learners.',
    recordedBy: 'Dr. Alan Grant',
    points: '+5',
  },
  {
    id: 'BH-102',
    studentId: '2150',
    date: '2025-02-05',
    category: 'Lab Excellence',
    note: 'Completed organic chemistry titration lab with zero safety infractions.',
    recordedBy: 'Prof. Marie Reid',
    points: '+3',
  },
  {
    id: 'BH-201',
    studentId: '2151',
    date: '2025-03-19',
    category: 'Punctuality Note',
    note: 'Arrived 10 minutes late to morning homeroom due to transit delay.',
    recordedBy: 'Mr. David Park',
    points: '0',
  },
  {
    id: 'BH-202',
    studentId: '2151',
    date: '2025-04-08',
    category: 'Academic Coaching',
    note: 'Attended extra Calculus problem-solving clinic voluntarily.',
    recordedBy: 'Mr. David Park',
    points: '+2',
  },
  {
    id: 'BH-301',
    studentId: '2148',
    date: '2024-11-18',
    category: 'Graduation Honors',
    note: 'Awarded Commerce Department Gold Medal at 2024 Speech Day.',
    recordedBy: 'Mrs. Rachel Stone',
    points: '+10',
  },
  {
    id: 'BH-401',
    studentId: '2155',
    date: '2025-02-20',
    category: 'Attendance Notice',
    note: 'Guardian contacted regarding three consecutive Friday morning absences.',
    recordedBy: 'Ms. Hannah Patel',
    points: '-2',
  },
]

export const INITIAL_ACTIVITY_EVENTS: StudentActivityEvent[] = [
  {
    id: 'ACT-1',
    studentId: '2150',
    timestamp: '2025-04-07 09:15',
    actor: 'Academic Registrar',
    category: 'enrollment',
    action: 'Enrolled for 2025 - Term 2',
    detail: 'Grade 11 · Section A · Day · 4 courses assigned (PHY-301, CHM-302, BIO-304, MTH-305)',
  },
  {
    id: 'ACT-2',
    studentId: '2150',
    timestamp: '2025-04-12 14:20',
    actor: 'Dr. Alan Grant',
    category: 'conduct',
    action: 'Commendation Logged',
    detail: 'Led Science Fair robotics demonstration (+5 pts)',
  },
  {
    id: 'ACT-3',
    studentId: '2150',
    timestamp: '2023-09-04 08:30',
    actor: 'Admissions Office',
    category: 'registration',
    action: 'Permanent Registration Created',
    detail: 'Assigned Student ID LM-2025-2150 · Grade 9 Cohort',
  },
  {
    id: 'ACT-4',
    studentId: '2151',
    timestamp: '2025-04-08 11:00',
    actor: 'Mr. David Park',
    category: 'conduct',
    action: 'Academic Coaching',
    detail: 'Attended extra Calculus clinic (+2 pts)',
  },
  {
    id: 'ACT-5',
    studentId: '2151',
    timestamp: '2025-01-14 09:00',
    actor: 'Academic Registrar',
    category: 'enrollment',
    action: 'Enrolled for 2025 - Term 1',
    detail: 'Grade 11 · Section A · Boarding · 4 courses assigned',
  },
  {
    id: 'ACT-6',
    studentId: '2148',
    timestamp: '2024-12-01 16:00',
    actor: 'Senate / Examination Board',
    category: 'promotion',
    action: 'Graduated with Distinction',
    detail: 'Completed Grade 12 Commerce · Final GPA 3.92',
  },
  {
    id: 'ACT-7',
    studentId: '2155',
    timestamp: '2025-02-24 10:45',
    actor: 'Student Affairs',
    category: 'status',
    action: 'Transfer Clearance Issued',
    detail: 'Status changed to Transferred mid-term',
  },
]
