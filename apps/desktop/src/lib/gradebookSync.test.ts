import { describe, expect, it } from 'vitest'
import type { StudentMarkRow } from '@/data/mockSchoolCore'
import type { AssessmentComponentSchema } from '@/lib/gradingEngine'
import {
  applyAssignmentScoreToMarks,
  resolveDefaultComponentId,
  scalePercentToComponent,
} from './gradebookSync'

const SCHEMA: AssessmentComponentSchema[] = [
  { id: 'test1', label: 'Test 1', maxMarks: 15 },
  { id: 'assignment', label: 'Assignment', maxMarks: 15 },
  { id: 'exam', label: 'Final Exam', maxMarks: 70, isExam: true },
]

describe('gradebookSync', () => {
  it('scales percentage scores into component weights and resolves defaults', () => {
    expect(scalePercentToComponent(94, 15)).toBe(14)
    expect(scalePercentToComponent(80, 70)).toBe(56)
    expect(resolveDefaultComponentId(SCHEMA, 'homework')).toBe('assignment')
    expect(resolveDefaultComponentId(SCHEMA, 'exam')).toBe('exam')
  })

  it('updates an existing unlocked mark row while preserving sibling component scores', () => {
    const initial: StudentMarkRow[] = [
      {
        studentId: '2150',
        studentName: 'Mitchell C. Shay',
        classLevel: 'Grade 11',
        subject: 'Chemistry',
        test1: 13,
        assignment: 10,
        caScore: 23,
        examScore: 64,
        absent: false,
        moderated: false,
        lockStatus: 'draft',
        remark: '',
      },
    ]

    const res = applyAssignmentScoreToMarks(
      initial,
      {
        studentId: '2150',
        studentName: 'Mitchell C. Shay',
        classLevel: 'Grade 11',
        subject: 'Chemistry',
        componentId: 'assignment',
        scorePercent: 94,
      },
      SCHEMA
    )

    expect(res.status).toBe('updated')
    expect(res.scaledScore).toBe(14)
    expect(res.nextMarks[0]?.scores?.test1).toBe(13)
    expect(res.nextMarks[0]?.scores?.assignment).toBe(14)
    expect(res.nextMarks[0]?.scores?.exam).toBe(64)
  })

  it('skips locked rows and creates new rows for unrecorded subjects', () => {
    const lockedRow: StudentMarkRow = {
      studentId: '2150',
      studentName: 'Mitchell C. Shay',
      classLevel: 'Grade 11',
      subject: 'Physics',
      test1: 14,
      assignment: 14,
      caScore: 28,
      examScore: 66,
      absent: false,
      moderated: true,
      lockStatus: 'locked',
      remark: 'Locked',
    }

    const lockedRes = applyAssignmentScoreToMarks(
      [lockedRow],
      {
        studentId: '2150',
        studentName: 'Mitchell C. Shay',
        classLevel: 'Grade 11',
        subject: 'Physics',
        componentId: 'assignment',
        scorePercent: 50,
      },
      SCHEMA
    )
    expect(lockedRes.status).toBe('locked')
    expect(lockedRes.nextMarks[0]?.assignment).toBe(14)

    const createdRes = applyAssignmentScoreToMarks(
      [lockedRow],
      {
        studentId: '2151',
        studentName: 'Daniel T. Brooks',
        classLevel: 'Grade 11',
        subject: 'Biology',
        componentId: 'assignment',
        scorePercent: 80,
      },
      SCHEMA
    )
    expect(createdRes.status).toBe('created')
    expect(createdRes.scaledScore).toBe(12)
    expect(createdRes.nextMarks).toHaveLength(2)
    expect(createdRes.nextMarks[0]?.subject).toBe('Biology')
    expect(createdRes.nextMarks[0]?.scores?.assignment).toBe(12)
  })
})
