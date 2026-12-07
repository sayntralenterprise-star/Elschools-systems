import type { SidebarItemId } from '@/data/mockAttendance'

export type EditionScope =
  | 'early_childhood'
  | 'primary'
  | 'secondary'
  | 'higher_ed'
  | 'institution_suite'

export type LevelFilter = 'all' | 'early_childhood' | 'primary' | 'secondary' | 'higher_ed'

export type ModuleId =
  | 'admissions'
  | 'students'
  | 'early-childhood'
  | 'academics'
  | 'higher-ed'
  | 'homework'
  | 'timetable'
  | 'attendance'
  | 'exams'
  | 'fees'
  | 'staff-hr'
  | 'communication'
  | 'health-sickbay'
  | 'reports'
  | 'ai-assistant'
  | 'platform-ops'

export interface SchoolModuleDefinition {
  id: ModuleId
  name: string
  description: string
  category: 'Core Academic' | 'Operations' | 'Finance & HR' | 'Insights'
  sidebarIds: SidebarItemId[]
  defaultEnabled: boolean
  supportedEditions?: Array<'early_childhood' | 'primary' | 'secondary' | 'higher_ed'>
}

export const SCHOOL_MODULES: SchoolModuleDefinition[] = [
  {
    id: 'admissions',
    name: 'Admissions & Enrolment',
    description: 'Applicant registration, document checks, admission letters, CSV import, and student number generation.',
    category: 'Core Academic',
    sidebarIds: ['admission', 'registration'],
    defaultEnabled: true,
  },
  {
    id: 'students',
    name: 'Student Information',
    description: 'Student biodata, linked guardian profiles, pickup permissions, medical summaries, and enrolment statuses.',
    category: 'Core Academic',
    sidebarIds: ['students'],
    defaultEnabled: true,
  },
  {
    id: 'early-childhood',
    name: 'Early Childhood Care & Pickup',
    description: 'Authorised guardian pickup gate checks, developmental milestones, daily care logs, and allergies.',
    category: 'Core Academic',
    sidebarIds: ['ec-pickup', 'ec-milestones', 'ec-care', 'ec-allergies'],
    defaultEnabled: true,
    supportedEditions: ['early_childhood'],
  },
  {
    id: 'academics',
    name: 'Academic Management',
    description: 'Academic years, terms, classes, streams, subjects, curriculum, and student promotions.',
    category: 'Core Academic',
    sidebarIds: ['academics'],
    defaultEnabled: true,
  },
  {
    id: 'higher-ed',
    name: 'Higher Ed & Programmes',
    description: 'Faculties, departments, credit-unit courses, prerequisite registration, 5.0 CGPA, and graduation clearance.',
    category: 'Core Academic',
    sidebarIds: ['higher-ed'],
    defaultEnabled: true,
    supportedEditions: ['higher_ed'],
  },
  {
    id: 'homework',
    name: 'Homework & Assignments',
    description: 'Create class assignments, track student submissions, and grade homework.',
    category: 'Core Academic',
    sidebarIds: ['homework'],
    defaultEnabled: true,
  },
  {
    id: 'timetable',
    name: 'Timetable & Scheduling',
    description: 'Weekly lessons, teacher & room allocation, exam schedules, and clash detection.',
    category: 'Core Academic',
    sidebarIds: ['timetable'],
    defaultEnabled: true,
  },
  {
    id: 'attendance',
    name: 'Attendance Management',
    description: 'Yearly student matrix, staff roll call, late/early permission passes, and parent alerts.',
    category: 'Operations',
    sidebarIds: ['attendance'],
    defaultEnabled: true,
  },
  {
    id: 'exams',
    name: 'Examinations & Assessment',
    description: 'Composable gradebook, 4-stage marks lock, audited amendments, Uganda rule packs, and report cards.',
    category: 'Core Academic',
    sidebarIds: ['exam'],
    defaultEnabled: true,
  },
  {
    id: 'fees',
    name: 'Fees & Financial Management',
    description: 'Immutable fee ledger, void-with-reason audit trail, Cash/Bank/MoMo receipts, and CSV reconciliation.',
    category: 'Finance & HR',
    sidebarIds: ['fees-collection'],
    defaultEnabled: true,
  },
  {
    id: 'staff-hr',
    name: 'Staff & HR Management',
    description: 'Employee profiles, onboarding, teaching workload, leave approvals, and payroll.',
    category: 'Finance & HR',
    sidebarIds: ['staff-hr'],
    defaultEnabled: true,
  },
  {
    id: 'communication',
    name: 'Communication Management',
    description: 'Notice board, circulars, SMS/Email/WhatsApp broadcasts, fee/attendance alerts, and parent inquiries.',
    category: 'Operations',
    sidebarIds: ['messaging'],
    defaultEnabled: true,
  },
  {
    id: 'health-sickbay',
    name: 'Health & Sickbay',
    description: 'Student medical records, allergy alerts, clinic visits, and medication administration logs.',
    category: 'Operations',
    sidebarIds: ['health-sickbay'],
    defaultEnabled: true,
  },
  {
    id: 'reports',
    name: 'Reports & Analytics',
    description: 'Institutional, academic, financial, attendance, and staff reports with CSV export.',
    category: 'Insights',
    sidebarIds: ['reports'],
    defaultEnabled: true,
  },
  {
    id: 'ai-assistant',
    name: 'AI Intelligence Assistant',
    description: 'Optional 6-agent AI assistant with local PII pseudonymisation, consent preview, and credit caps.',
    category: 'Insights',
    sidebarIds: ['ai-assistant'],
    defaultEnabled: true,
  },
  {
    id: 'platform-ops',
    name: 'Platform, Backups & Licensing',
    description: 'Perpetual licence & soft capacity, SQLite backups, ungated FR-102 export, Cloudflare R2 sync, updates, and audit log.',
    category: 'Insights',
    sidebarIds: ['platform-ops'],
    defaultEnabled: true,
  },
]

export type EnabledModulesMap = Record<ModuleId, boolean>

export function getDefaultEnabledModules(): EnabledModulesMap {
  return Object.fromEntries(
    SCHOOL_MODULES.map((m) => [m.id, m.defaultEnabled])
  ) as EnabledModulesMap
}

export const EARLY_CHILDHOOD_SIDEBAR_IDS: readonly SidebarItemId[] = [
  'ec-pickup',
  'ec-milestones',
  'ec-care',
  'ec-allergies',
]

export function isEarlyChildhoodMode(
  editionScope: EditionScope,
  activeLevelFilter: LevelFilter = 'all'
): boolean {
  return (
    editionScope === 'early_childhood' ||
    (editionScope === 'institution_suite' && activeLevelFilter === 'early_childhood')
  )
}

export function isSidebarItemVisibleForEdition(
  sidebarId: SidebarItemId,
  editionScope: EditionScope,
  activeLevelFilter: LevelFilter = 'all'
): boolean {
  const ecMode = isEarlyChildhoodMode(editionScope, activeLevelFilter)

  if (EARLY_CHILDHOOD_SIDEBAR_IDS.includes(sidebarId)) {
    return ecMode
  }

  if (ecMode) {
    if (
      sidebarId === 'exam' ||
      sidebarId === 'homework' ||
      sidebarId === 'timetable' ||
      sidebarId === 'higher-ed'
    ) {
      return false
    }
  }

  if (sidebarId === 'higher-ed') {
    return (
      editionScope === 'higher_ed' ||
      (editionScope === 'institution_suite' &&
        (activeLevelFilter === 'all' || activeLevelFilter === 'higher_ed'))
    )
  }

  return true
}

export function isSidebarItemEnabled(
  sidebarId: SidebarItemId,
  enabledModules: EnabledModulesMap,
  editionScope: EditionScope = 'institution_suite',
  activeLevelFilter: LevelFilter = 'all'
): boolean {
  if (!isSidebarItemVisibleForEdition(sidebarId, editionScope, activeLevelFilter)) {
    return false
  }
  const owner = SCHOOL_MODULES.find((m) => m.sidebarIds.includes(sidebarId))
  if (!owner) return true
  return enabledModules[owner.id] ?? true
}
