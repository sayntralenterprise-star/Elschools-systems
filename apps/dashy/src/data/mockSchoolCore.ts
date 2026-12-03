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
  customFields?: Record<string, string>
}

export type StudentStatus = 'Active' | 'Graduated' | 'Transferred' | 'Suspended' | 'Withdrawn'

export interface ManagedStudent {
  id: string
  studentNumber: string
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
  department: string
  email: string
  phone: string
  status: 'Active' | 'On Leave' | 'Onboarding'
  weeklyPeriods: number
  maxPeriods: number
  baseSalary: number
  allowances: number
  performanceRating: string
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
    status: 'Documents Verified',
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
    status: 'Pending Review',
    documents: {
      birthCertificate: true,
      previousTranscript: false,
      immunizationRecord: true,
      passportPhoto: true,
    },
    transferFrom: 'Oakwood High School',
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
    status: 'Approved',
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
  { code: 'PHY-301', name: 'Physics', department: 'Science', credits: 4, assignedTeacher: 'Dr. Alan Grant', classes: ['Grade 11', 'Grade 12'] },
  { code: 'CHM-302', name: 'Chemistry', department: 'Science', credits: 4, assignedTeacher: 'Prof. Marie Reid', classes: ['Grade 11', 'Grade 12'] },
  { code: 'BIO-304', name: 'Biology', department: 'Science', credits: 4, assignedTeacher: 'Ms. Hannah Patel', classes: ['Grade 10', 'Grade 11'] },
  { code: 'MTH-305', name: 'Calculus & Statistics', department: 'Science', credits: 4, assignedTeacher: 'Mr. David Park', classes: ['Grade 11', 'Grade 12'] },
  { code: 'ACC-201', name: 'Financial Accounting', department: 'Commerce', credits: 3, assignedTeacher: 'Mrs. Rachel Stone', classes: ['Grade 10', 'Grade 11'] },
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
