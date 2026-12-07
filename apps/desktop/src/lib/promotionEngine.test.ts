import { describe, expect, it } from 'vitest'
import type {
  AcademicTermRecord,
  ManagedStudent,
  StudentMarkRow,
} from '@/data/mockSchoolCore'
import type { AssessmentComponentSchema } from '@/lib/gradingEngine'
import {
  computePromotionAnalytics,
  evaluateLearnerPromotions,
  getDefaultPromotionPolicy,
  type PromotionPolicy,
} from './promotionEngine'

const SCHEMA: AssessmentComponentSchema[] = [
  { id: 'ca', label: 'CA', maxMarks: 30 },
  { id: 'exam', label: 'Exam', maxMarks: 70, isExam: true },
]

const makeStudent = (overrides: Partial<ManagedStudent>): ManagedStudent => ({
  id: 'S-1',
  studentNumber: 'LM-001',
  name: 'Alice Student',
  gender: 'Female',
  dateOfBirth: '2010-01-01',
  department: 'Science',
  classLevel: 'Grade 10',
  stream: 'A',
  status: 'Active',
  guardianName: 'Guardian',
  guardianRelation: 'Mother',
  guardianPhone: '0700000000',
  email: 'alice@school.edu',
  address: 'Kampala',
  bloodGroup: 'O+',
  allergies: 'None',
  emergencyContactName: 'Guardian',
  emergencyContactPhone: '0700000000',
  admissionDate: '2024-01-10',
  gpa: '3.50',
  feeBalance: 0,
  ...overrides,
})

const makeMark = (
  studentId: string,
  subject: string,
  ca: number,
  exam: number
): StudentMarkRow => ({
  studentId,
  studentName: 'Student',
  classLevel: 'Grade 10',
  subject,
  test1: Math.round(ca / 2),
  assignment: Math.floor(ca / 2),
  caScore: ca,
  examScore: exam,
  scores: { ca, exam },
  absent: false,
  moderated: true,
  remark: '',
})

const makeRecord = (studentId: string, attendanceRate: number): AcademicTermRecord => ({
  id: `REC-${studentId}`,
  studentId,
  academicYear: 2025,
  period: 'Term 2',
  classLevel: 'Grade 10',
  stream: 'A',
  department: 'Science',
  averageScore: 70,
  gpa: 3.2,
  classRank: 1,
  classSize: 30,
  attendanceRate,
  homeworkCompletionRate: 90,
  conductPoints: 5,
  subjects: [],
})

describe('promotionEngine', () => {
  const policy: PromotionPolicy = {
    ...getDefaultPromotionPolicy(50),
    probationMinScore: 40,
    minAttendanceRate: 75,
    maxFailedSubjects: 1,
    requireFeesCleared: true,
  }

  it('classifies learners into Eligible, Probation, Not Eligible, and Promoted based on config', () => {
    const students: ManagedStudent[] = [
      makeStudent({ id: '1', name: 'Worthy Learner', classLevel: 'Grade 10', feeBalance: 0 }),
      makeStudent({ id: '2', name: 'Borderline Probation', classLevel: 'Grade 10', feeBalance: 0 }),
      makeStudent({ id: '3', name: 'Low Attendance Probation', classLevel: 'Grade 11', feeBalance: 0 }),
      makeStudent({ id: '4', name: 'Fee Hold Probation', classLevel: 'Grade 11', feeBalance: 150 }),
      makeStudent({ id: '5', name: 'Failing Learner', classLevel: 'Grade 11', feeBalance: 0 }),
      makeStudent({ id: '6', name: 'Already Promoted', classLevel: 'Grade 10', feeBalance: 0 }),
    ]

    const marks: StudentMarkRow[] = [
      makeMark('1', 'Physics', 25, 60), // 85%
      makeMark('1', 'Math', 22, 55), // 77%
      makeMark('2', 'Physics', 15, 30), // 45% (between 40 and 50 -> Probation)
      makeMark('3', 'Physics', 24, 56), // 80% avg, but low attendance 60% -> Probation
      makeMark('4', 'Physics', 25, 55), // 80% avg, but feeBalance 150 -> Probation
      makeMark('5', 'Physics', 10, 20), // 30% (< 40 probationMinScore -> Not Eligible)
    ]

    const records: AcademicTermRecord[] = [
      makeRecord('1', 95),
      makeRecord('2', 88),
      makeRecord('3', 60),
      makeRecord('4', 90),
      makeRecord('5', 80),
    ]

    const evaluations = evaluateLearnerPromotions({
      students,
      marks,
      academicRecords: records,
      schema: SCHEMA,
      classLevels: ['Grade 10', 'Grade 11', 'Grade 12'],
      policy,
      promotedIds: new Set(['6']),
    })

    const byId = Object.fromEntries(evaluations.map((e) => [e.student.id, e]))
    expect(byId['1']?.standing).toBe('Eligible')
    expect(byId['1']?.nextClass).toBe('Grade 11')
    expect(byId['2']?.standing).toBe('Probation')
    expect(byId['3']?.standing).toBe('Probation')
    expect(byId['4']?.standing).toBe('Probation')
    expect(byId['4']?.hasFeeHold).toBe(true)
    expect(byId['5']?.standing).toBe('Not Eligible')
    expect(byId['6']?.standing).toBe('Promoted')

    const analytics = computePromotionAnalytics(evaluations)
    expect(analytics.totalEvaluated).toBe(6)
    expect(analytics.eligibleCount).toBe(1)
    expect(analytics.promotedCount).toBe(1)
    expect(analytics.probationCount).toBe(3)
    expect(analytics.notEligibleCount).toBe(1)
    expect(analytics.byClass).toHaveLength(2)
  })

  it('respects manual probation overrides and excess failed subjects', () => {
    const stu = makeStudent({ id: '10', name: 'Manual Override', feeBalance: 0 })
    const marks = [
      makeMark('10', 'Physics', 25, 60),
      makeMark('10', 'Chemistry', 24, 58),
    ]
    const evals = evaluateLearnerPromotions({
      students: [stu],
      marks,
      academicRecords: [makeRecord('10', 96)],
      schema: SCHEMA,
      classLevels: ['Grade 10', 'Grade 11'],
      policy: { ...policy, requireFeesCleared: false },
      probationIds: new Set(['10']),
    })

    expect(evals[0]?.standing).toBe('Probation')
    expect(evals[0]?.reasons[0]).toContain('academic probation')
  })
})
