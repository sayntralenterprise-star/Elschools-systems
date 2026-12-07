import { describe, expect, it } from 'vitest'
import {
  evaluateEnrollmentEligibility,
  generateStudentId,
  getDefaultPoliciesForInstitution,
  getEnrollmentPeriods,
  type EnrollmentPolicy,
  type EnrollmentRecord,
  type StudentIdPolicy,
} from './studentLifecycle'

describe('studentLifecycle — Student ID generator', () => {
  const basePolicy: StudentIdPolicy = {
    pattern: '{SCHOOL}-{YYYY}-{LEVEL}-{SEQ}',
    sequencePadding: 4,
    sequenceStart: 1,
    resetCycle: 'yearly',
    uppercase: true,
  }

  it('substitutes school, year, level, dept, gender, period and seq tokens', () => {
    const id = generateStudentId(
      {
        ...basePolicy,
        pattern: '{SCHOOL}/{YY}/{LEVEL}/{DEPT}/{GENDER}/{PERIOD}/{SEQ}',
        sequencePadding: 3,
      },
      {
        schoolShortCode: 'lm',
        admissionDate: '2025-04-10',
        classLevel: 'Grade 11',
        department: 'Computer Science',
        gender: 'Female',
        period: '2025 - Semester 2',
      },
      []
    )
    expect(id).toBe('LM/25/G11/CS/F/S2/001')
  })

  it('respects sequence resetCycle (yearly vs per_cohort vs never) and avoids collisions', () => {
    const existing = [
      { studentNumber: 'LM-2024-G10-0001', admissionDate: '2024-02-01', classLevel: 'Grade 10' },
      { studentNumber: 'LM-2025-G10-0001', admissionDate: '2025-01-15', classLevel: 'Grade 10' },
      { studentNumber: 'LM-2025-G11-0001', admissionDate: '2025-02-01', classLevel: 'Grade 11' },
    ]

    // yearly counts both 2025 records -> starts at 0003
    const yearlyId = generateStudentId(
      { ...basePolicy, resetCycle: 'yearly' },
      { schoolShortCode: 'LM', admissionDate: '2025-04-01', classLevel: 'Grade 11' },
      existing
    )
    expect(yearlyId).toBe('LM-2025-G11-0003')

    // per_cohort only counts 2025 + Grade 11 -> 0002
    const cohortId = generateStudentId(
      { ...basePolicy, resetCycle: 'per_cohort' },
      { schoolShortCode: 'LM', admissionDate: '2025-04-01', classLevel: 'Grade 11' },
      existing
    )
    expect(cohortId).toBe('LM-2025-G11-0002')

    // never with pattern ignoring level avoids collision with existing sequence
    const neverId = generateStudentId(
      { ...basePolicy, pattern: '{SCHOOL}-{YYYY}-{SEQ}', resetCycle: 'never', sequenceStart: 10 },
      { schoolShortCode: 'LM', admissionDate: '2025-04-01', classLevel: 'Grade 11' },
      [
        { studentNumber: 'LM-2025-0013', admissionDate: '2025-01-01', classLevel: 'Grade 11' },
        { studentNumber: 'LM-2025-0014', admissionDate: '2025-01-01', classLevel: 'Grade 11' },
        { studentNumber: 'LM-2025-0015', admissionDate: '2025-01-01', classLevel: 'Grade 11' },
      ]
    )
    expect(neverId).toBe('LM-2025-0016')
  })
})

describe('studentLifecycle — Enrollment Cadence & Eligibility', () => {
  const defaultPolicy: EnrollmentPolicy = getDefaultPoliciesForInstitution('international-k12').enrollmentPolicy

  it('derives enrollment periods per institutional cadence and custom additions', () => {
    expect(getEnrollmentPeriods({ ...defaultPolicy, cadence: 'termly' })).toEqual([
      '2025 - Term 1',
      '2025 - Term 2',
      '2025 - Term 3',
    ])
    expect(getEnrollmentPeriods({ ...defaultPolicy, cadence: 'semesterly' })).toEqual([
      '2025 - Semester 1',
      '2025 - Semester 2',
    ])
    expect(getEnrollmentPeriods({ ...defaultPolicy, cadence: 'annual' })).toEqual([
      '2025 Academic Year',
      '2026 Academic Year',
    ])
    expect(
      getEnrollmentPeriods({
        ...defaultPolicy,
        cadence: 'custom',
        customPeriods: ['2025 Intake A', '2025 Intake B'],
      })
    ).toEqual(['2025 Intake A', '2025 Intake B'])
  })

  it('enforces eligibility rules and allows manual override except on duplicate active period', () => {
    const activeStudent = { id: '2150', status: 'Active', feeBalance: 350 }
    const existing: EnrollmentRecord[] = [
      {
        id: 'ENR-1',
        studentId: '2150',
        period: '2025 - Term 1',
        classLevel: 'Grade 11',
        stream: 'Section A',
        department: 'Science',
        enrollmentType: 'Day',
        status: 'Enrolled',
        enrolledDate: '2025-01-20',
        policyCadence: 'termly',
      },
    ]

    // Same period already enrolled -> never overridable
    const dup = evaluateEnrollmentEligibility(activeStudent, '2025 - Term 1', existing, defaultPolicy)
    expect(dup.eligible).toBe(false)
    expect(dup.canOverride).toBe(false)

    // Prior period still Enrolled while allowMultipleActivePeriods=false -> blocked but overridable
    const priorActive = evaluateEnrollmentEligibility(activeStudent, '2025 - Term 2', existing, defaultPolicy)
    expect(priorActive.eligible).toBe(false)
    expect(priorActive.canOverride).toBe(true)

    // With Completed prior enrollment + partial clearance rule -> eligible if within limit
    const completedHistory: EnrollmentRecord[] = [{ ...existing[0]!, status: 'Completed' }]
    const partialPolicy: EnrollmentPolicy = {
      ...defaultPolicy,
      feeClearanceRule: 'partial_or_cleared',
      maxFeeBalanceAllowed: 500,
    }
    expect(
      evaluateEnrollmentEligibility(activeStudent, '2025 - Term 2', completedHistory, partialPolicy).eligible
    ).toBe(true)

    // Full clearance blocks balance > 0
    const strictPolicy: EnrollmentPolicy = {
      ...defaultPolicy,
      feeClearanceRule: 'full_clearance',
      allowManualOverride: false,
    }
    const strictRes = evaluateEnrollmentEligibility(activeStudent, '2025 - Term 2', completedHistory, strictPolicy)
    expect(strictRes.eligible).toBe(false)
    expect(strictRes.canOverride).toBe(false)
  })
})
