import {
  AlertCircle,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarCheck2,
  CalendarRange,
  CircleDollarSign,
  ClipboardList,
  Compass,
  FileText,
  GraduationCap,
  HeartHandshake,
  HeartPulse,
  Home,
  LayoutGrid,
  MessageSquare,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import { SIDEBAR_ITEMS, type SidebarItemId } from '@/data/mockAttendance'
import type { ActiveWorkspaceId } from '@/data/moduleRegistry'
import type { CapacityStatus } from '@/services/ipc'

export type WorkbenchDomainId =
  | 'overview'
  | 'learners'
  | 'academics'
  | 'operations'
  | 'finance'
  | 'reports'
  | 'platform'

export interface DesktopReminderItem {
  id: string
  label: string
  count: number
  targetNav: SidebarItemId
  tone: 'amber' | 'blue' | 'rose' | 'emerald'
}

export interface DesktopCapacitySummary {
  activeStudents: number
  capacityLimit: number
  capacityStatus: CapacityStatus
}

export interface DesktopFloatingWindowSummary {
  id: string
  title: string
  minimized: boolean
  isActive: boolean
}

export const WORKSPACE_OPTIONS: Array<{ id: ActiveWorkspaceId; label: string }> = [
  { id: 'early_childhood', label: 'Early Childhood' },
  { id: 'primary', label: 'Primary' },
  { id: 'secondary', label: 'Secondary' },
  { id: 'higher_ed', label: 'Higher Education' },
]

export const NAV_ICON_MAP: Record<SidebarItemId, typeof LayoutGrid> = {
  welcome: Compass,
  dashboard: Home,
  'my-institution': Building2,
  'ec-pickup': ShieldCheck,
  'ec-milestones': Award,
  'ec-care': HeartHandshake,
  'ec-allergies': AlertCircle,
  admission: UserPlus,
  registration: UserCheck,
  students: Users,
  academics: BookOpen,
  'higher-ed': GraduationCap,
  timetable: CalendarRange,
  homework: ClipboardList,
  exam: FileText,
  attendance: CalendarCheck2,
  'health-sickbay': HeartPulse,
  messaging: MessageSquare,
  'fees-collection': CircleDollarSign,
  'staff-hr': UserCog,
  reports: BarChart3,
  'ai-assistant': Sparkles,
  'platform-ops': ShieldCheck,
  'website-setting': Settings,
}

export interface WorkbenchDomainDefinition {
  id: WorkbenchDomainId
  title: string
  shortLabel: string
  icon: typeof LayoutGrid
  navIds: SidebarItemId[]
}

export const WORKBENCH_DOMAINS: WorkbenchDomainDefinition[] = [
  {
    id: 'overview',
    title: 'Overview',
    shortLabel: 'Overview',
    icon: Home,
    navIds: ['welcome', 'dashboard', 'my-institution'],
  },
  {
    id: 'learners',
    title: 'Learners & Admissions',
    shortLabel: 'Learners',
    icon: Users,
    navIds: [
      'students',
      'admission',
      'registration',
      'ec-pickup',
      'ec-milestones',
      'ec-care',
      'ec-allergies',
    ],
  },
  {
    id: 'academics',
    title: 'Academics & Grading',
    shortLabel: 'Academics',
    icon: BookOpen,
    navIds: ['academics', 'higher-ed', 'timetable', 'homework', 'exam'],
  },
  {
    id: 'operations',
    title: 'Operations & Comms',
    shortLabel: 'Operations',
    icon: CalendarCheck2,
    navIds: ['attendance', 'health-sickbay', 'messaging'],
  },
  {
    id: 'finance',
    title: 'Finance & HR',
    shortLabel: 'Finance & HR',
    icon: CircleDollarSign,
    navIds: ['fees-collection', 'staff-hr'],
  },
  {
    id: 'reports',
    title: 'Reports & Insights',
    shortLabel: 'Reports',
    icon: BarChart3,
    navIds: ['reports', 'ai-assistant'],
  },
  {
    id: 'platform',
    title: 'Platform & Settings',
    shortLabel: 'Platform',
    icon: ShieldCheck,
    navIds: ['platform-ops', 'website-setting'],
  },
]

export function getDomainForNav(navId: SidebarItemId): WorkbenchDomainId {
  for (const domain of WORKBENCH_DOMAINS) {
    if (domain.navIds.includes(navId)) return domain.id
  }
  return 'overview'
}

export function getDynamicNavLabel(
  id: SidebarItemId,
  terms: ReturnType<typeof useSchoolConfig>['terms'],
  ecMode: boolean
): string {
  if (id === 'welcome') return 'Welcome'
  if (id === 'dashboard') return ecMode ? 'Early Childhood Home' : 'Dashboard'
  if (id === 'my-institution') return 'My Institution'
  if (id === 'registration') return `${terms.learnerSingular} Registration`
  if (id === 'students') return terms.learnerPlural
  if (id === 'academics') return terms.cohortPlural
  if (id === 'staff-hr') return `${terms.instructorPlural} & HR`
  return SIDEBAR_ITEMS.find((item) => item.id === id)?.label ?? id
}

export const REMINDER_DOT_CLASS: Record<DesktopReminderItem['tone'], string> = {
  amber: 'bg-[#FEF3C7] text-[#B45309]',
  blue: 'bg-[#DBEAFE] text-[#1D4ED8]',
  rose: 'bg-[#FEE2E2] text-[#B91C1C]',
  emerald: 'bg-[#DCFCE7] text-[#15803D]',
}
