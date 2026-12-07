import { describe, expect, it } from 'vitest'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import {
  applyStagedStudentChanges,
  revertRowChanges,
  stageFieldEditForRows,
  summarizeStagedChanges,
  validateStagedStudentEdits,
} from './bulkEditEngine'

const SAMPLE_STUDENTS: ManagedStudent[] = [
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
    address: '418 Oakridge Avenue',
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
    address: '92 Maple Street',
    bloodGroup: 'A+',
    allergies: 'Peanuts',
    emergencyContactName: 'Mark Brooks',
    emergencyContactPhone: '+1 (555) 812-3342',
    admissionDate: '2023-09-04',
    gpa: '3.62',
    feeBalance: 0,
  },
]

const ALLOWED = {
  classLevels: ['Grade 10', 'Grade 11', 'Grade 12'],
  streams: ['Section A', 'Section B'],
  departments: ['Science', 'Arts', 'Commerce'],
  statuses: ['Active', 'Graduated', 'Transferred', 'Suspended'],
}

describe('bulkEditEngine', () => {
  it('stages diffs across selected rows, counts changes accurately, and cleans up no-op reverts', () => {
    let staged = stageFieldEditForRows(
      SAMPLE_STUDENTS,
      {},
      ['2150', '2151'],
      'stream',
      'Section B'
    )
    staged = stageFieldEditForRows(SAMPLE_STUDENTS, staged, ['2150'], 'department', 'Arts')

    const sum = summarizeStagedChanges(SAMPLE_STUDENTS, staged)
    expect(sum.affectedRowCount).toBe(2)
    expect(sum.totalFieldChanges).toBe(3)
    expect(sum.perRowChangeCount).toEqual({ '2150': 2, '2151': 1 })

    // Reverting 2151 back to Section A removes row 2151 from staged completely
    staged = stageFieldEditForRows(SAMPLE_STUDENTS, staged, ['2151'], 'stream', 'Section A')
    const sumAfterRevert = summarizeStagedChanges(SAMPLE_STUDENTS, staged)
    expect(sumAfterRevert.affectedRowCount).toBe(1)
    expect(sumAfterRevert.totalFieldChanges).toBe(2)

    staged = revertRowChanges(staged, '2150')
    expect(summarizeStagedChanges(SAMPLE_STUDENTS, staged).totalFieldChanges).toBe(0)
  })

  it('produces pinpointed errors with WHERE and HOW TO FIX guidance', () => {
    let staged = stageFieldEditForRows(SAMPLE_STUDENTS, {}, ['2150'], 'email', 'bad-email')
    staged = stageFieldEditForRows(SAMPLE_STUDENTS, staged, ['2151'], 'guardianPhone', '123')
    staged = stageFieldEditForRows(SAMPLE_STUDENTS, staged, ['2150'], 'classLevel', 'Unknown')

    const errs = validateStagedStudentEdits(SAMPLE_STUDENTS, staged, ALLOWED)
    expect(errs).toHaveLength(3)

    const emailErr = errs.find((e) => e.field === 'email')!
    expect(emailErr.rowId).toBe('2150')
    expect(emailErr.rowLabel).toContain('Mitchell C. Shay')
    expect(emailErr.problem).toContain('Invalid email')
    expect(emailErr.howToFix).toContain('@')

    // Duplicate email across rows triggers collision error
    const dupStaged = stageFieldEditForRows(
      SAMPLE_STUDENTS,
      {},
      ['2150'],
      'email',
      'daniel.brooks@lmstick.edu'
    )
    const dupErrs = validateStagedStudentEdits(SAMPLE_STUDENTS, dupStaged, ALLOWED)
    expect(dupErrs).toHaveLength(1)
    expect(dupErrs[0]!.problem).toContain('already assigned')
  })

  it('applies staged edits cleanly and outputs from->to audit diffs', () => {
    let staged = stageFieldEditForRows(
      SAMPLE_STUDENTS,
      {},
      ['2150', '2151'],
      'classLevel',
      'Grade 12'
    )
    staged = stageFieldEditForRows(SAMPLE_STUDENTS, staged, ['2150'], 'stream', 'Section B')

    const { updated, diffs } = applyStagedStudentChanges(SAMPLE_STUDENTS, staged)
    expect(updated.find((s) => s.id === '2150')?.classLevel).toBe('Grade 12')
    expect(updated.find((s) => s.id === '2150')?.stream).toBe('Section B')
    expect(updated.find((s) => s.id === '2151')?.classLevel).toBe('Grade 12')
    expect(diffs).toHaveLength(2)
    expect(diffs[0]!.changes[0]).toEqual({
      field: 'classLevel',
      label: 'Class / Level',
      from: 'Grade 11',
      to: 'Grade 12',
    })
  })
})
