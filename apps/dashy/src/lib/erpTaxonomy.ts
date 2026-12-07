/**
 * ERP + Moodle Master Data Registry & Pluggable Taxonomy Engine.
 * Zero hardcoded academic limits: Institutions configure their own Academic Years,
 * Periods, Departments/Faculties, Streams/Cohorts, Statuses, Outcomes, and Grade Scales.
 */

import type { GradeEvaluation, GradeScaleBand, GradingPlugin } from '@/lib/gradingEngine'

export interface AcademicYearRecord {
  id: string
  label: string
  startDate: string
  endDate: string
  isActive: boolean
}

export interface AcademicPeriodRecord {
  id: string
  academicYearId: string
  label: string
  isCurrent: boolean
}

export interface ErpTaxonomyConfig {
  academicYears: AcademicYearRecord[]
  academicPeriods: AcademicPeriodRecord[]
  departments: string[]
  streams: string[]
  studentStatuses: string[]
  enrollmentStatuses: string[]
  promotionOutcomes: string[]
  behaviourCategories: string[]
}

export type StudentActivityCategory =
  | 'admission'
  | 'registration'
  | 'enrollment'
  | 'academic'
  | 'promotion'
  | 'status'
  | 'conduct'

export interface StudentActivityEvent {
  id: string
  studentId: string
  timestamp: string
  actor: string
  category: StudentActivityCategory
  action: string
  detail: string
}

export function getDefaultErpTaxonomy(
  institutionType: string,
  sessionType?: string
): ErpTaxonomyConfig {
  const defaultStatuses = ['Active', 'Graduated', 'Transferred', 'Suspended', 'Withdrawn']
  const defaultEnrollStatuses = [
    'Enrolled',
    'Pending Approval',
    'Deferred',
    'Completed',
    'Withdrawn',
  ]
  const defaultOutcomes = ['Promoted', 'Continuing', 'Repeated', 'Graduated', 'Transferred']
  const defaultBehaviour = [
    'Commendation',
    'Lab Excellence',
    'Academic Coaching',
    'Punctuality Note',
    'Attendance Notice',
  ]

  if (institutionType === 'university-college') {
    return {
      academicYears: [
        { id: 'AY-2024', label: '2024/2025', startDate: '2024-08-19', endDate: '2025-05-30', isActive: false },
        { id: 'AY-2025', label: '2025/2026', startDate: '2025-08-18', endDate: '2026-05-29', isActive: true },
      ],
      academicPeriods: [
        { id: 'PER-25-S1', academicYearId: 'AY-2025', label: 'Semester 1', isCurrent: true },
        { id: 'PER-25-S2', academicYearId: 'AY-2025', label: 'Semester 2', isCurrent: false },
        { id: 'PER-24-S2', academicYearId: 'AY-2024', label: 'Semester 2', isCurrent: false },
      ],
      departments: ['Computing', 'Engineering', 'Business', 'Humanities'],
      streams: ['Day Group', 'Evening Group', 'Weekend'],
      studentStatuses: [...defaultStatuses, 'Academic Leave'],
      enrollmentStatuses: defaultEnrollStatuses,
      promotionOutcomes: [...defaultOutcomes, 'Probation'],
      behaviourCategories: defaultBehaviour,
    }
  }

  if (institutionType === 'tvet-vocational') {
    return {
      academicYears: [
        { id: 'AY-2024', label: '2024', startDate: '2024-01-15', endDate: '2024-12-06', isActive: false },
        { id: 'AY-2025', label: '2025', startDate: '2025-01-20', endDate: '2025-12-05', isActive: true },
      ],
      academicPeriods: [
        { id: 'PER-25-M1', academicYearId: 'AY-2025', label: 'Module 1', isCurrent: true },
        { id: 'PER-25-M2', academicYearId: 'AY-2025', label: 'Module 2', isCurrent: false },
        { id: 'PER-25-M3', academicYearId: 'AY-2025', label: 'Module 3', isCurrent: false },
      ],
      departments: ['Electrical & Electronics', 'Automotive', 'Hospitality', 'ICT Systems'],
      streams: ['Morning Cohort', 'Afternoon Cohort', 'Apprenticeship'],
      studentStatuses: defaultStatuses,
      enrollmentStatuses: defaultEnrollStatuses,
      promotionOutcomes: ['Certified', ...defaultOutcomes],
      behaviourCategories: defaultBehaviour,
    }
  }

  if (institutionType === 'early-childhood') {
    return {
      academicYears: [
        { id: 'AY-2024', label: '2024', startDate: '2024-02-05', endDate: '2024-11-29', isActive: false },
        { id: 'AY-2025', label: '2025', startDate: '2025-02-03', endDate: '2025-11-28', isActive: true },
      ],
      academicPeriods: [
        { id: 'PER-25-T1', academicYearId: 'AY-2025', label: 'Term 1', isCurrent: false },
        { id: 'PER-25-T2', academicYearId: 'AY-2025', label: 'Term 2', isCurrent: true },
        { id: 'PER-25-T3', academicYearId: 'AY-2025', label: 'Term 3', isCurrent: false },
      ],
      departments: ['Early Years'],
      streams: ['Nursery Wing', 'Playgroup A', 'Playgroup B'],
      studentStatuses: defaultStatuses,
      enrollmentStatuses: defaultEnrollStatuses,
      promotionOutcomes: defaultOutcomes,
      behaviourCategories: ['Milestone Achievement', 'Social Play', 'Guardian Note'],
    }
  }

  const periodLabels =
    sessionType === '2 Semesters'
      ? ['Semester 1', 'Semester 2']
      : sessionType === '4 Quarters'
        ? ['Quarter 1', 'Quarter 2', 'Quarter 3', 'Quarter 4']
        : ['Term 1', 'Term 2', 'Term 3']

  return {
    academicYears: [
      { id: 'AY-2023', label: '2023', startDate: '2023-02-06', endDate: '2023-12-01', isActive: false },
      { id: 'AY-2024', label: '2024', startDate: '2024-02-05', endDate: '2024-11-29', isActive: false },
      { id: 'AY-2025', label: '2025', startDate: '2025-02-03', endDate: '2025-11-28', isActive: true },
    ],
    academicPeriods: periodLabels.map((lbl, idx) => ({
      id: `PER-25-${idx + 1}`,
      academicYearId: 'AY-2025',
      label: lbl,
      isCurrent: idx === Math.min(1, periodLabels.length - 1),
    })),
    departments: ['Science', 'Arts', 'Commerce', 'General'],
    streams: ['Section A', 'Section B', 'Section C'],
    studentStatuses: defaultStatuses,
    enrollmentStatuses: defaultEnrollStatuses,
    promotionOutcomes: defaultOutcomes,
    behaviourCategories: defaultBehaviour,
  }
}

export function formatAcademicPeriodLabel(
  period: AcademicPeriodRecord,
  years: AcademicYearRecord[]
): string {
  const yr = years.find((y) => y.id === period.academicYearId)
  if (!yr) return period.label
  if (period.label.startsWith(yr.label)) return period.label
  return `${yr.label} - ${period.label}`
}

export function getMasterEnrollmentPeriods(taxonomy: ErpTaxonomyConfig): string[] {
  const yearOrder = new Map<string, number>()
  const sortedYears = taxonomy.academicYears
    .slice()
    .sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
      return b.label.localeCompare(a.label)
    })
  sortedYears.forEach((y, idx) => yearOrder.set(y.id, idx))

  const orderedPeriods = taxonomy.academicPeriods.slice().sort((a, b) => {
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1
    const ya = yearOrder.get(a.academicYearId) ?? 99
    const yb = yearOrder.get(b.academicYearId) ?? 99
    if (ya !== yb) return ya - yb
    return a.label.localeCompare(b.label)
  })

  const seen = new Set<string>()
  const out: string[] = []
  for (const p of orderedPeriods) {
    const formatted = formatAcademicPeriodLabel(p, taxonomy.academicYears).trim()
    if (formatted && !seen.has(formatted)) {
      seen.add(formatted)
      out.push(formatted)
    }
  }
  return out
}

export function getNextProgressionLevel(
  currentLevel: string,
  orderedClassLevels: string[]
): string {
  const cleanCurrent = currentLevel.trim().toLowerCase()
  const idx = orderedClassLevels.findIndex((lvl) => lvl.trim().toLowerCase() === cleanCurrent)
  if (idx >= 0 && idx + 1 < orderedClassLevels.length) {
    return orderedClassLevels[idx + 1]!
  }
  return 'Graduated'
}

export function resolveEffectiveGradingPlugin(
  basePlugin: GradingPlugin,
  customBands?: GradeScaleBand[]
): GradingPlugin {
  if (!customBands || customBands.length === 0) return basePlugin

  const sortedBands = customBands.slice().sort((a, b) => b.min - a.min)
  const evaluate = (total: number, absent: boolean, passMark: number): GradeEvaluation => {
    if (absent) {
      return {
        grade: 'ABS',
        points: '—',
        remark: 'Absent from Exam',
        passed: false,
      }
    }
    const rounded = Math.round(total)
    const matched =
      sortedBands.find((b) => rounded >= b.min && rounded <= b.max) ??
      sortedBands.find((b) => rounded >= b.min) ??
      sortedBands[sortedBands.length - 1]
    return {
      grade: matched?.grade ?? 'F',
      points: matched?.points ?? '0.0',
      remark: matched?.remark ?? 'Review',
      passed: rounded >= passMark,
    }
  }

  return {
    ...basePlugin,
    name: `${basePlugin.name} (Custom Scale)`,
    bands: sortedBands,
    evaluate,
  }
}
