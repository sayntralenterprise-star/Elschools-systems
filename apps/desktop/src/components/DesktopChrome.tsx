import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AppWindow,
  Check,
  Clock,
  Columns2,
  Compass,
  Copy,
  Home,
  MessageSquare,
  Minus,
  MoreHorizontal,
  Search,
  Settings,
  Sparkles,
  Square,
  User,
  X,
} from 'lucide-react'
import type { MdiWindowMode } from '@/components/MdiWindowFrame'
import type { NavigationOptions } from '@/components/Topbar'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import { SIDEBAR_ITEMS, type SidebarItemId } from '@/data/mockAttendance'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import {
  WORKSPACE_DISPLAY_NAMES,
  isEarlyChildhoodMode,
  isSidebarItemEnabled,
  resolveActiveWorkspace,
  type ActiveWorkspaceId,
  type EnabledModulesMap,
} from '@/data/moduleRegistry'
import { cn } from '@/lib/utils'
import type { CapacityStatus } from '@/services/ipc'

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

interface DesktopChromeProps {
  activeNav: SidebarItemId
  openWindows: SidebarItemId[]
  minimizedWindows: SidebarItemId[]
  windowMode: MdiWindowMode
  enabledModules: EnabledModulesMap
  students: ManagedStudent[]
  reminders: DesktopReminderItem[]
  capacity: DesktopCapacitySummary
  floatingWindows?: DesktopFloatingWindowSummary[]
  showOpenWindowsBar: boolean
  canTileSplit: boolean
  allMinimized: boolean
  onNavigate: (id: SidebarItemId, options?: NavigationOptions) => void
  onSetWindowMode: (mode: MdiWindowMode) => void
  onMinimizeWindow: (id: SidebarItemId) => void
  onRestoreAllMinimized: () => void
  onCloseWindow: (id: SidebarItemId) => void
  onCloseOtherWindows: () => void
  onOpenFloatingModuleWindow?: (id: SidebarItemId) => void
  onFocusFloatingWindow?: (id: string) => void
  onCloseFloatingWindow?: (id: string) => void
  onCloseAllFloatingWindows?: () => void
  onOpenGlobalSetup?: () => void
  onReplayWelcome?: () => void
  onStartWalkthrough?: () => void
  onToggleOpenWindowsBar: () => void
  onFocusSearch: () => void
  onLogout: () => void
  onNotice: (message: string) => void
}

type MenuActionItem =
  | { kind: 'separator'; id: string }
  | {
      kind: 'action'
      id: string
      label: string
      shortcut?: string
      checked?: boolean
      disabled?: boolean
      onSelect: () => void
    }

interface MenuDefinition {
  id: string
  label: string
  items: MenuActionItem[]
}

const WORKSPACE_OPTIONS: Array<{ id: ActiveWorkspaceId; label: string }> = [
  { id: 'early_childhood', label: 'Early Childhood' },
  { id: 'primary', label: 'Primary' },
  { id: 'secondary', label: 'Secondary' },
  { id: 'higher_ed', label: 'Higher Education' },
]

function getPrimaryMenuForNav(navId: SidebarItemId): string | null {
  if (navId === 'my-institution' || navId === 'website-setting' || navId === 'platform-ops') {
    return 'institution'
  }
  if (
    navId === 'students' ||
    navId === 'admission' ||
    navId === 'registration' ||
    navId === 'ec-pickup' ||
    navId === 'ec-milestones' ||
    navId === 'ec-care' ||
    navId === 'ec-allergies'
  ) {
    return 'students'
  }
  if (
    navId === 'academics' ||
    navId === 'exam' ||
    navId === 'homework' ||
    navId === 'timetable' ||
    navId === 'higher-ed'
  ) {
    return 'academics'
  }
  if (navId === 'attendance' || navId === 'health-sickbay' || navId === 'messaging') {
    return 'operations'
  }
  if (navId === 'fees-collection') return 'finance'
  if (navId === 'staff-hr') return 'teachers'
  if (navId === 'reports') return 'reports'
  return null
}

const REMINDER_DOT_CLASS: Record<DesktopReminderItem['tone'], string> = {
  amber: 'bg-[#FEF3C7] text-[#B45309]',
  blue: 'bg-[#DBEAFE] text-[#1D4ED8]',
  rose: 'bg-[#FEE2E2] text-[#B91C1C]',
  emerald: 'bg-[#DCFCE7] text-[#15803D]',
}

function getDynamicNavLabel(
  id: SidebarItemId,
  terms: ReturnType<typeof useSchoolConfig>['terms'],
  ecMode: boolean
): string {
  if (id === 'dashboard') return ecMode ? 'Early Childhood Home' : 'Dashboard'
  if (id === 'my-institution') return 'My Institution'
  if (id === 'registration') return `${terms.learnerSingular} Registration`
  if (id === 'students') return terms.learnerPlural
  if (id === 'academics') return terms.cohortPlural
  if (id === 'staff-hr') return `${terms.instructorPlural} & HR`
  return SIDEBAR_ITEMS.find((item) => item.id === id)?.label ?? id
}

export function DesktopChrome({
  activeNav,
  openWindows,
  minimizedWindows,
  windowMode,
  enabledModules,
  students,
  reminders,
  capacity,
  floatingWindows = [],
  showOpenWindowsBar,
  canTileSplit,
  allMinimized,
  onNavigate,
  onSetWindowMode,
  onMinimizeWindow,
  onRestoreAllMinimized,
  onCloseWindow,
  onCloseOtherWindows,
  onOpenFloatingModuleWindow,
  onFocusFloatingWindow,
  onCloseFloatingWindow,
  onCloseAllFloatingWindows,
  onOpenGlobalSetup,
  onReplayWelcome,
  onStartWalkthrough,
  onToggleOpenWindowsBar,
  onFocusSearch,
  onLogout,
  onNotice,
}: DesktopChromeProps) {
  const { school, terms, tenants, switchSchool, setActiveLevelFilter, isEmbedMode } =
    useSchoolConfig()
  const ecMode = isEarlyChildhoodMode(school.editionScope, school.activeLevelFilter)

  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [remindersOpen, setRemindersOpen] = useState(false)
  const [quickFindOpen, setQuickFindOpen] = useState(false)
  const [quickFindQuery, setQuickFindQuery] = useState('')
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [barWidth, setBarWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  )

  const chromeRef = useRef<HTMLDivElement>(null)
  const menuBarRef = useRef<HTMLDivElement>(null)
  const quickFindInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const el = menuBarRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    setBarWidth(el.clientWidth || window.innerWidth)
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width
      if (typeof width === 'number' && width > 0) {
        setBarWidth(width)
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (chromeRef.current && !chromeRef.current.contains(e.target as Node)) {
        setOpenMenuId(null)
        setRemindersOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null)
        setRemindersOpen(false)
      }
    }
    const handleFocusSearch = () => {
      setOpenMenuId(null)
      setRemindersOpen(false)
      setQuickFindOpen(true)
      setTimeout(() => {
        quickFindInputRef.current?.focus()
        quickFindInputRef.current?.select()
      }, 30)
    }
    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('emp:focus-search', handleFocusSearch)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('emp:focus-search', handleFocusSearch)
    }
  }, [])

  const isNavEnabled = (id: SidebarItemId) =>
    isSidebarItemEnabled(id, enabledModules, school.editionScope, school.activeLevelFilter)

  const handleToggleFullscreen = () => {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen?.()
      } else {
        void document.documentElement.requestFullscreen?.()
      }
    } catch {
      onNotice('Fullscreen toggle is unavailable in this window.')
    }
  }

  const activeRemindersCount = reminders.reduce((sum, r) => sum + r.count, 0)
  const activeWorkspace = resolveActiveWorkspace(school.editionScope, school.activeLevelFilter)
  const editionTitle = `${WORKSPACE_DISPLAY_NAMES[activeWorkspace]} Edition`

  const qfNorm = quickFindQuery.trim().toLowerCase()
  const quickFindModules = SIDEBAR_ITEMS.filter((item) => {
    if (!isNavEnabled(item.id)) return false
    if (!qfNorm) return true
    const label = getDynamicNavLabel(item.id, terms, ecMode).toLowerCase()
    return label.includes(qfNorm) || item.group.toLowerCase().includes(qfNorm)
  }).slice(0, 6)
  const quickFindStudents =
    qfNorm && (enabledModules.students ?? true)
      ? students
          .filter(
            (st) =>
              st.name.toLowerCase().includes(qfNorm) ||
              st.studentNumber.toLowerCase().includes(qfNorm) ||
              st.classLevel.toLowerCase().includes(qfNorm)
          )
          .slice(0, 5)
      : []

  const menus = useMemo<MenuDefinition[]>(() => {
    const closeAnd = (fn: () => void) => () => {
      setOpenMenuId(null)
      fn()
    }

    const visibleCount = openWindows.filter((id) => !minimizedWindows.includes(id)).length

    const academicsItems: MenuActionItem[] = [
      {
        kind: 'action',
        id: 'acad-classes',
        label: terms.cohortPlural,
        checked: activeNav === 'academics',
        disabled: !isNavEnabled('academics'),
        onSelect: closeAnd(() => onNavigate('academics')),
      },
      {
        kind: 'action',
        id: 'acad-homework',
        label: 'Assignments',
        checked: activeNav === 'homework',
        disabled: !isNavEnabled('homework'),
        onSelect: closeAnd(() => onNavigate('homework')),
      },
      {
        kind: 'action',
        id: 'acad-exams',
        label: 'Grading',
        checked: activeNav === 'exam',
        disabled: !isNavEnabled('exam'),
        onSelect: closeAnd(() => onNavigate('exam')),
      },
      {
        kind: 'action',
        id: 'acad-timetable',
        label: 'Timetable',
        checked: activeNav === 'timetable',
        disabled: !isNavEnabled('timetable'),
        onSelect: closeAnd(() => onNavigate('timetable')),
      },
      ...(isNavEnabled('higher-ed')
        ? [
            { kind: 'separator', id: 'sep-he' } as const,
            {
              kind: 'action',
              id: 'acad-he',
              label: 'Higher Education',
              checked: activeNav === 'higher-ed',
              onSelect: closeAnd(() => onNavigate('higher-ed')),
            } as const,
          ]
        : []),
    ]

    const viewLevelItems: MenuActionItem[] =
      school.editionScope === 'institution_suite'
        ? [
            { kind: 'separator', id: 'sep-view-levels' },
            ...(
              [
                ['early_childhood', 'Edition: Early Childhood'],
                ['primary', 'Edition: Primary'],
                ['secondary', 'Edition: Secondary'],
                ['higher_ed', 'Edition: Higher Education'],
              ] as Array<[ActiveWorkspaceId, string]>
            ).map(([levelId, label]) => ({
              kind: 'action' as const,
              id: `lvl-${levelId}`,
              label,
              checked: activeWorkspace === levelId,
              onSelect: closeAnd(() => {
                setActiveLevelFilter(levelId)
                onNavigate('dashboard')
              }),
            })),
          ]
        : []

    return [
      {
        id: 'file',
        label: 'File',
        items: [
          ...tenants.map((t) => ({
            kind: 'action' as const,
            id: `tenant-${t.id}`,
            label: `Open ${t.schoolName}`,
            checked: t.id === school.id,
            onSelect: closeAnd(() => {
              switchSchool(t.id)
              onNavigate('dashboard')
            }),
          })),
          { kind: 'separator', id: 'sep-file-1' },
          {
            kind: 'action',
            id: 'file-admission',
            label: 'New Admission Application...',
            disabled: !isNavEnabled('admission'),
            onSelect: closeAnd(() => onNavigate('admission')),
          },
          {
            kind: 'action',
            id: 'file-register',
            label: `Direct ${terms.learnerSingular} Registration`,
            disabled: !isNavEnabled('registration'),
            onSelect: closeAnd(() => onNavigate('registration')),
          },
          {
            kind: 'action',
            id: 'file-manage-schools',
            label: 'Manage Schools & Embed...',
            onSelect: closeAnd(() => onNavigate('website-setting', { settingsTab: 'embed' })),
          },
          {
            kind: 'action',
            id: 'file-backups',
            label: 'Backups & FR-102 Export...',
            onSelect: closeAnd(() => onNavigate('platform-ops', { platformTab: 'backups' })),
          },
          {
            kind: 'action',
            id: 'file-print',
            label: 'Print Current View',
            shortcut: 'Ctrl+P',
            onSelect: closeAnd(() => window.print()),
          },
          { kind: 'separator', id: 'sep-file-2' },
          {
            kind: 'action',
            id: 'file-logout',
            label: 'Sign Out / Switch User',
            onSelect: closeAnd(onLogout),
          },
        ],
      },
      {
        id: 'edit',
        label: 'Edit',
        items: [
          {
            kind: 'action',
            id: 'edit-search',
            label: 'Quick Find Module or Learner...',
            shortcut: 'Ctrl+K',
            onSelect: closeAnd(() => {
              onFocusSearch()
            }),
          },
          {
            kind: 'action',
            id: 'edit-copy',
            label: 'Copy Active School Summary',
            onSelect: closeAnd(() => {
              const summary = `${school.schoolName} (${school.shortCode}) · ${editionTitle} · ${school.currentSession}`
              try {
                void navigator.clipboard?.writeText(summary)
              } catch {
                // ignore clipboard restrictions
              }
              onNotice(`Copied "${summary}" to clipboard.`)
            }),
          },
          { kind: 'separator', id: 'sep-edit-1' },
          {
            kind: 'action',
            id: 'edit-academic-policy',
            label: 'Academic & ID Policy Preferences',
            onSelect: closeAnd(() => onNavigate('website-setting', { settingsTab: 'academic' })),
          },
          {
            kind: 'action',
            id: 'edit-branding',
            label: 'Branding & Theme Settings',
            onSelect: closeAnd(() => onNavigate('website-setting', { settingsTab: 'branding' })),
          },
        ],
      },
      {
        id: 'view',
        label: 'View',
        items: [
          {
            kind: 'action',
            id: 'view-dashboard',
            label: ecMode ? 'Early Childhood Home' : 'Home Dashboard',
            checked: activeNav === 'dashboard',
            onSelect: closeAnd(() => onNavigate('dashboard')),
          },
          {
            kind: 'action',
            id: 'view-windows-bar',
            label: 'Open Window Bar',
            checked: showOpenWindowsBar,
            onSelect: closeAnd(onToggleOpenWindowsBar),
          },
          ...viewLevelItems,
        ],
      },
      {
        id: 'lists',
        label: 'Lists',
        items: [
          {
            kind: 'action',
            id: 'list-students',
            label: `${terms.learnerPlural} Directory`,
            checked: activeNav === 'students',
            disabled: !isNavEnabled('students'),
            onSelect: closeAnd(() => onNavigate('students')),
          },
          {
            kind: 'action',
            id: 'list-cohorts',
            label: `${terms.cohortPlural} List`,
            checked: activeNav === 'academics',
            disabled: !isNavEnabled('academics'),
            onSelect: closeAnd(() => onNavigate('academics')),
          },
          {
            kind: 'action',
            id: 'list-staff',
            label: `${terms.instructorPlural} & Staff Roster`,
            checked: activeNav === 'staff-hr',
            disabled: !isNavEnabled('staff-hr'),
            onSelect: closeAnd(() => onNavigate('staff-hr')),
          },
          {
            kind: 'action',
            id: 'list-attendance',
            label: 'Attendance Matrix',
            checked: activeNav === 'attendance',
            disabled: !isNavEnabled('attendance'),
            onSelect: closeAnd(() => onNavigate('attendance')),
          },
          {
            kind: 'action',
            id: 'list-fees',
            label: 'Fee Structures & Invoices',
            checked: activeNav === 'fees-collection',
            disabled: !isNavEnabled('fees-collection'),
            onSelect: closeAnd(() => onNavigate('fees-collection')),
          },
        ],
      },
      {
        id: 'institution',
        label: 'Institution',
        items: [
          {
            kind: 'action',
            id: 'inst-dashboard',
            label: ecMode ? 'Early Childhood Home' : 'Home Dashboard',
            checked: activeNav === 'dashboard',
            onSelect: closeAnd(() => onNavigate('dashboard')),
          },
          {
            kind: 'action',
            id: 'inst-home',
            label: 'My Institution',
            checked: activeNav === 'my-institution',
            onSelect: closeAnd(() => onNavigate('my-institution')),
          },
          ...(onOpenGlobalSetup
            ? [
                {
                  kind: 'action' as const,
                  id: 'inst-global-setup',
                  label: 'Global School Setup...',
                  onSelect: closeAnd(onOpenGlobalSetup),
                },
              ]
            : []),
          { kind: 'separator', id: 'sep-inst-1' },
          {
            kind: 'action',
            id: 'inst-settings',
            label: 'All Institution Settings',
            checked: activeNav === 'website-setting',
            onSelect: closeAnd(() => onNavigate('website-setting')),
          },
          {
            kind: 'action',
            id: 'inst-branding',
            label: 'Branding & Theme Settings',
            onSelect: closeAnd(() => onNavigate('website-setting', { settingsTab: 'branding' })),
          },
          {
            kind: 'action',
            id: 'inst-policy',
            label: 'Academic & ID Policy',
            onSelect: closeAnd(() => onNavigate('website-setting', { settingsTab: 'academic' })),
          },
          {
            kind: 'action',
            id: 'inst-roles',
            label: 'Users & Roles',
            onSelect: closeAnd(() => onNavigate('website-setting', { settingsTab: 'roles' })),
          },
          {
            kind: 'action',
            id: 'inst-ai-settings',
            label: 'elshad.ai Settings',
            onSelect: closeAnd(() => onNavigate('website-setting', { settingsTab: 'ai' })),
          },
          { kind: 'separator', id: 'sep-inst-2' },
          {
            kind: 'action',
            id: 'inst-platform',
            label: 'Platform & Offline Ops',
            checked: activeNav === 'platform-ops',
            disabled: !isNavEnabled('platform-ops'),
            onSelect: closeAnd(() => onNavigate('platform-ops')),
          },
          {
            kind: 'action',
            id: 'inst-licence',
            label: `Licence & Capacity (${capacity.activeStudents}/${capacity.capacityLimit})`,
            onSelect: closeAnd(() => onNavigate('platform-ops', { platformTab: 'licensing' })),
          },
        ],
      },
      {
        id: 'students',
        label: 'Students',
        items: [
          {
            kind: 'action',
            id: 'stu-directory',
            label: `${terms.learnerPlural} Directory`,
            checked: activeNav === 'students',
            disabled: !isNavEnabled('students'),
            onSelect: closeAnd(() => onNavigate('students')),
          },
          {
            kind: 'action',
            id: 'stu-admissions',
            label: 'Admissions Pipeline',
            checked: activeNav === 'admission',
            disabled: !isNavEnabled('admission'),
            onSelect: closeAnd(() => onNavigate('admission')),
          },
          {
            kind: 'action',
            id: 'stu-registration',
            label: `${terms.learnerSingular} Registration`,
            checked: activeNav === 'registration',
            disabled: !isNavEnabled('registration'),
            onSelect: closeAnd(() => onNavigate('registration')),
          },
          { kind: 'separator', id: 'sep-stu-1' },
          {
            kind: 'action',
            id: 'stu-attendance',
            label: 'Attendance Register',
            checked: activeNav === 'attendance',
            disabled: !isNavEnabled('attendance'),
            onSelect: closeAnd(() => onNavigate('attendance')),
          },
          {
            kind: 'action',
            id: 'stu-health',
            label: 'Health & Sickbay',
            checked: activeNav === 'health-sickbay',
            disabled: !isNavEnabled('health-sickbay'),
            onSelect: closeAnd(() => onNavigate('health-sickbay')),
          },
          ...(ecMode
            ? [
                { kind: 'separator', id: 'sep-stu-ec' } as const,
                {
                  kind: 'action' as const,
                  id: 'stu-ec-pickup',
                  label: 'Pickup Gate',
                  checked: activeNav === 'ec-pickup',
                  disabled: !isNavEnabled('ec-pickup'),
                  onSelect: closeAnd(() => onNavigate('ec-pickup')),
                },
                {
                  kind: 'action' as const,
                  id: 'stu-ec-milestones',
                  label: 'Milestones',
                  checked: activeNav === 'ec-milestones',
                  disabled: !isNavEnabled('ec-milestones'),
                  onSelect: closeAnd(() => onNavigate('ec-milestones')),
                },
                {
                  kind: 'action' as const,
                  id: 'stu-ec-care',
                  label: 'Daily Care',
                  checked: activeNav === 'ec-care',
                  disabled: !isNavEnabled('ec-care'),
                  onSelect: closeAnd(() => onNavigate('ec-care')),
                },
                {
                  kind: 'action' as const,
                  id: 'stu-ec-allergies',
                  label: 'Allergies & Safety',
                  checked: activeNav === 'ec-allergies',
                  disabled: !isNavEnabled('ec-allergies'),
                  onSelect: closeAnd(() => onNavigate('ec-allergies')),
                },
                {
                  kind: 'action' as const,
                  id: 'stu-ec-playgroups',
                  label: terms.cohortPlural,
                  checked: activeNav === 'academics',
                  disabled: !isNavEnabled('academics'),
                  onSelect: closeAnd(() => onNavigate('academics')),
                },
              ]
            : []),
        ],
      },
      {
        id: 'teachers',
        label: 'Teachers',
        items: [
          {
            kind: 'action',
            id: 'tea-roster',
            label: 'Teachers & Staff Roster',
            checked: activeNav === 'staff-hr',
            disabled: !isNavEnabled('staff-hr'),
            onSelect: closeAnd(() => onNavigate('staff-hr')),
          },
          {
            kind: 'action',
            id: 'tea-attendance',
            label: 'Staff Roll Call & Leave',
            disabled: !isNavEnabled('attendance'),
            onSelect: closeAnd(() => onNavigate('attendance')),
          },
          ...(!ecMode
            ? [
                { kind: 'separator', id: 'sep-tea-1' } as const,
                {
                  kind: 'action' as const,
                  id: 'tea-timetable',
                  label: 'Timetable',
                  checked: activeNav === 'timetable',
                  disabled: !isNavEnabled('timetable'),
                  onSelect: closeAnd(() => onNavigate('timetable')),
                },
                {
                  kind: 'action' as const,
                  id: 'tea-homework',
                  label: 'Assignments',
                  checked: activeNav === 'homework',
                  disabled: !isNavEnabled('homework'),
                  onSelect: closeAnd(() => onNavigate('homework')),
                },
                {
                  kind: 'action' as const,
                  id: 'tea-exams',
                  label: 'Grading',
                  checked: activeNav === 'exam',
                  disabled: !isNavEnabled('exam'),
                  onSelect: closeAnd(() => onNavigate('exam')),
                },
              ]
            : []),
        ],
      },
      ...(!ecMode
        ? [
            {
              id: 'academics',
              label: 'Academics',
              items: academicsItems,
            },
          ]
        : []),
      {
        id: 'operations',
        label: 'Operations',
        items: [
          {
            kind: 'action',
            id: 'ops-attendance',
            label: 'Attendance Register',
            checked: activeNav === 'attendance',
            disabled: !isNavEnabled('attendance'),
            onSelect: closeAnd(() => onNavigate('attendance')),
          },
          {
            kind: 'action',
            id: 'ops-health',
            label: 'Health & Sickbay',
            checked: activeNav === 'health-sickbay',
            disabled: !isNavEnabled('health-sickbay'),
            onSelect: closeAnd(() => onNavigate('health-sickbay')),
          },
          { kind: 'separator', id: 'sep-ops-1' },
          {
            kind: 'action',
            id: 'ops-notices',
            label: 'Notice Board & Circulars',
            checked: activeNav === 'messaging',
            disabled: !isNavEnabled('messaging'),
            onSelect: closeAnd(() => onNavigate('messaging', { commTab: 'notices' })),
          },
          {
            kind: 'action',
            id: 'ops-inquiries',
            label: `${terms.guardianLabel} Inquiries`,
            disabled: !isNavEnabled('messaging'),
            onSelect: closeAnd(() => onNavigate('messaging', { commTab: 'inquiries' })),
          },
        ],
      },
      {
        id: 'finance',
        label: 'Finance',
        items: [
          {
            kind: 'action',
            id: 'fin-fees',
            label: 'Fees Collection & Ledger',
            checked: activeNav === 'fees-collection',
            disabled: !isNavEnabled('fees-collection'),
            onSelect: closeAnd(() => onNavigate('fees-collection')),
          },
          {
            kind: 'action',
            id: 'fin-payroll',
            label: `${terms.instructorPlural} & Payroll`,
            checked: activeNav === 'staff-hr',
            disabled: !isNavEnabled('staff-hr'),
            onSelect: closeAnd(() => onNavigate('staff-hr')),
          },
        ],
      },
      {
        id: 'reports',
        label: 'Reports',
        items: [
          {
            kind: 'action',
            id: 'rep-hub',
            label: 'Reports & Analytics Center',
            checked: activeNav === 'reports',
            disabled: !isNavEnabled('reports'),
            onSelect: closeAnd(() => onNavigate('reports')),
          },
          {
            kind: 'action',
            id: 'rep-ai',
            label: 'elshad.ai',
            checked: activeNav === 'ai-assistant',
            disabled: !isNavEnabled('ai-assistant'),
            onSelect: closeAnd(() => onNavigate('ai-assistant')),
          },
          {
            kind: 'action',
            id: 'rep-audit',
            label: 'Platform Audit & Sync',
            checked: activeNav === 'platform-ops',
            disabled: !isNavEnabled('platform-ops'),
            onSelect: closeAnd(() => onNavigate('platform-ops')),
          },
        ],
      },
      {
        id: 'window',
        label: 'Window',
        items: [
          {
            kind: 'action',
            id: 'win-mode-maximized',
            label: 'Maximize Window',
            checked: windowMode === 'maximized',
            onSelect: closeAnd(() => onSetWindowMode('maximized')),
          },
          {
            kind: 'action',
            id: 'win-mode-restored',
            label: 'Restore Framed Window',
            checked: windowMode === 'restored',
            onSelect: closeAnd(() => onSetWindowMode('restored')),
          },
          {
            kind: 'action',
            id: 'win-mode-tile',
            label: 'Tile Side-by-Side (2 Windows)',
            checked: windowMode === 'tile-vertical',
            disabled: visibleCount < 2,
            onSelect: closeAnd(() => onSetWindowMode('tile-vertical')),
          },
          { kind: 'separator', id: 'sep-win-0' },
          {
            kind: 'action',
            id: 'win-minimize-current',
            label: 'Minimize Active Window',
            disabled: visibleCount === 0,
            onSelect: closeAnd(() => onMinimizeWindow(activeNav)),
          },
          {
            kind: 'action',
            id: 'win-restore-all',
            label: 'Restore All Minimized',
            disabled: minimizedWindows.length === 0,
            onSelect: closeAnd(onRestoreAllMinimized),
          },
          {
            kind: 'action',
            id: 'win-close-current',
            label: 'Close Active Window',
            disabled: activeNav === 'dashboard' || visibleCount === 0,
            onSelect: closeAnd(() => onCloseWindow(activeNav)),
          },
          {
            kind: 'action',
            id: 'win-close-others',
            label: 'Close All Except Dashboard',
            disabled: openWindows.length <= 1,
            onSelect: closeAnd(onCloseOtherWindows),
          },
          { kind: 'separator', id: 'sep-win-float' },
          {
            kind: 'action',
            id: 'win-popout-current',
            label: 'Pop Out Active View to Floating Window',
            disabled: activeNav === 'dashboard' || visibleCount === 0 || !onOpenFloatingModuleWindow,
            onSelect: closeAnd(() => onOpenFloatingModuleWindow?.(activeNav)),
          },
          {
            kind: 'action',
            id: 'win-close-all-floating',
            label: 'Close All Floating Windows',
            disabled: floatingWindows.length === 0 || !onCloseAllFloatingWindows,
            onSelect: closeAnd(() => onCloseAllFloatingWindows?.()),
          },
          { kind: 'separator', id: 'sep-win-1' },
          ...openWindows.map((winId, idx) => {
            const isMinimized = minimizedWindows.includes(winId)
            return {
              kind: 'action' as const,
              id: `win-${winId}`,
              label: `${idx + 1} ${getDynamicNavLabel(winId, terms, ecMode)}${
                isMinimized ? ' (Minimized)' : ''
              }`,
              checked: activeNav === winId && !isMinimized,
              onSelect: closeAnd(() => onNavigate(winId)),
            }
          }),
          ...(floatingWindows.length > 0
            ? [
                { kind: 'separator', id: 'sep-win-2' } as const,
                ...floatingWindows.map((fw) => ({
                  kind: 'action' as const,
                  id: `fwin-${fw.id}`,
                  label: `${fw.title}${fw.minimized ? ' (Minimized)' : ''}`,
                  checked: fw.isActive && !fw.minimized,
                  onSelect: closeAnd(() => onFocusFloatingWindow?.(fw.id)),
                })),
              ]
            : []),
        ],
      },
      {
        id: 'help',
        label: 'Help',
        items: [
          {
            kind: 'action',
            id: 'help-welcome',
            label: 'Welcome & Splash Screen',
            disabled: !onReplayWelcome,
            onSelect: closeAnd(() => onReplayWelcome?.()),
          },
          {
            kind: 'action',
            id: 'help-walkthrough',
            label: 'Interactive Walkthrough',
            disabled: !onStartWalkthrough,
            onSelect: closeAnd(() => onStartWalkthrough?.()),
          },
          { kind: 'separator', id: 'sep-help-0' },
          {
            kind: 'action',
            id: 'help-shortcuts',
            label: 'Keyboard Shortcuts...',
            onSelect: closeAnd(() => setShortcutsOpen(true)),
          },
          {
            kind: 'action',
            id: 'help-licence',
            label: `Licence & Capacity Status (${capacity.activeStudents}/${capacity.capacityLimit})`,
            onSelect: closeAnd(() => onNavigate('platform-ops', { platformTab: 'licensing' })),
          },
          {
            kind: 'action',
            id: 'help-sync',
            label: 'Cloudflare R2 & Updates',
            onSelect: closeAnd(() => onNavigate('platform-ops', { platformTab: 'cloud' })),
          },
          { kind: 'separator', id: 'sep-help-1' },
          {
            kind: 'action',
            id: 'help-about',
            label: 'About EduManage Pro',
            onSelect: closeAnd(() => setAboutOpen(true)),
          },
        ],
      },
    ]
  }, [
    activeNav,
    activeWorkspace,
    capacity.activeStudents,
    capacity.capacityLimit,
    ecMode,
    editionTitle,
    enabledModules,
    floatingWindows,
    minimizedWindows,
    onCloseAllFloatingWindows,
    onCloseOtherWindows,
    onCloseWindow,
    onFocusFloatingWindow,
    onFocusSearch,
    onLogout,
    onMinimizeWindow,
    onNavigate,
    onNotice,
    onOpenFloatingModuleWindow,
    onOpenGlobalSetup,
    onReplayWelcome,
    onRestoreAllMinimized,
    onSetWindowMode,
    onStartWalkthrough,
    onToggleOpenWindowsBar,
    openWindows,
    school,
    setActiveLevelFilter,
    showOpenWindowsBar,
    switchSchool,
    tenants,
    terms,
    windowMode,
  ])

  const activeMenuId = getPrimaryMenuForNav(activeNav)
  const isCapBlocked = capacity.capacityStatus === 'blocked_over_110'
  const isCapWarn = capacity.capacityStatus !== 'ok'

  const overflowMenuIds = useMemo(() => {
    if (barWidth >= 1060) return new Set<string>()
    if (barWidth >= 900) return new Set<string>(['lists', 'help'])
    if (barWidth >= 760) return new Set<string>(['edit', 'lists', 'finance', 'reports', 'help'])
    if (barWidth >= 600) {
      return new Set<string>([
        'edit',
        'view',
        'lists',
        'teachers',
        'operations',
        'finance',
        'reports',
        'help',
      ])
    }
    return new Set<string>(menus.filter((m) => m.id !== 'file').map((m) => m.id))
  }, [barWidth, menus])

  const visibleMenus = menus.filter((m) => !overflowMenuIds.has(m.id))
  const overflowMenus = menus.filter((m) => overflowMenuIds.has(m.id))

  return (
    <div ref={chromeRef} className="no-print relative z-50 shrink-0 select-none">
      {/* Row 1: Native Desktop Title Bar (hidden in embed mode) */}
      {!isEmbedMode && (
        <div className="flex h-8 items-center justify-between bg-[#0F2744] px-3 text-white">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-[9px] font-extrabold tracking-tight text-white shadow-xs">
              EM
            </span>
            <span className="hidden text-[11px] font-semibold text-white/80 sm:inline">
              {school.shortCode}
            </span>
            {school.editionScope === 'institution_suite' && (
              <select
                aria-label="Switch edition"
                value={activeWorkspace}
                onChange={(e) => {
                  setActiveLevelFilter(e.target.value as ActiveWorkspaceId)
                  onNavigate('dashboard')
                }}
                className="hidden h-5 rounded-[var(--radius-sm)] border border-white/20 bg-white/10 px-1.5 text-[11px] font-medium text-white focus:border-[#7DD3FC] focus:outline-none md:inline-flex"
              >
                {WORKSPACE_OPTIONS.map((ws) => (
                  <option key={ws.id} value={ws.id} className="bg-[#0F2744] text-white">
                    {ws.label}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => onNavigate('platform-ops', { platformTab: 'licensing' })}
              title="View Licence & Capacity"
              className="hidden items-center gap-1.5 rounded bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/85 transition-colors hover:bg-white/20 xl:inline-flex"
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 shrink-0 rounded-full',
                  isCapBlocked
                    ? 'bg-[#EF4444]'
                    : isCapWarn
                      ? 'bg-[#F59E0B]'
                      : 'bg-[#10B981]'
                )}
                aria-hidden="true"
              />
              <span>{isCapWarn ? 'Cap Alert' : 'Licence Active'}</span>
              <span className="tabular-nums text-white/70">
                {capacity.activeStudents}/{capacity.capacityLimit}
              </span>
            </button>
          </div>

          <p className="min-w-0 truncate px-3 text-center text-[12px] font-medium tracking-tight text-white/95">
            {school.schoolName} - EduManage Pro: {editionTitle} ({school.currentSession})
          </p>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              disabled={allMinimized}
              onClick={() => onMinimizeWindow(activeNav)}
              title="Minimize Active Window"
              aria-label="Minimize active window"
              className={cn(
                'inline-flex h-6 w-7 items-center justify-center rounded transition-colors',
                allMinimized
                  ? 'cursor-not-allowed text-white/35'
                  : 'text-white/80 hover:bg-white/15 hover:text-white'
              )}
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title="Toggle Fullscreen"
              aria-label="Toggle fullscreen"
              className="inline-flex h-6 w-7 items-center justify-center rounded text-white/80 transition-colors hover:bg-white/15 hover:text-white"
            >
              <Square className="h-3 w-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out / Lock Session"
              aria-label="Sign out"
              className="inline-flex h-6 w-7 items-center justify-center rounded text-white/80 transition-colors hover:bg-[#DC2626] hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Row 2: Single-Line Responsive Desktop Menu Bar + Quick Utilities + MDI Window Controls */}
      <div
        ref={menuBarRef}
        className="flex h-8 flex-nowrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[#F3F5F8] px-2 text-[12px] text-[var(--color-ink)]"
      >
        <div className="flex min-w-0 flex-nowrap items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              setOpenMenuId(null)
              setRemindersOpen(false)
              onNavigate('dashboard')
            }}
            title={ecMode ? 'Early Childhood Home' : 'Home Dashboard'}
            aria-label={ecMode ? 'Early Childhood Home' : 'Home Dashboard'}
            aria-current={activeNav === 'dashboard' ? 'page' : undefined}
            className={cn(
              'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] transition-colors',
              activeNav === 'dashboard'
                ? 'bg-[#DCE6F5] text-[#0F2744]'
                : 'text-[#1F2937] hover:bg-[#E5E9F0]'
            )}
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <div className="mx-0.5 h-3.5 w-px shrink-0 bg-[var(--color-border)]" aria-hidden="true" />

          <nav aria-label="Application menu bar" className="flex min-w-0 flex-nowrap items-center gap-0.5">
            {visibleMenus.map((menu) => {
              const isOpen = openMenuId === menu.id
              const isActiveGroup = activeMenuId === menu.id
              return (
                <div key={menu.id} className="relative shrink-0">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    onClick={() => {
                      setRemindersOpen(false)
                      setOpenMenuId((prev) => (prev === menu.id ? null : menu.id))
                    }}
                    onMouseEnter={() => {
                      if (openMenuId && openMenuId !== menu.id) {
                        setOpenMenuId(menu.id)
                      }
                    }}
                    className={cn(
                      'whitespace-nowrap rounded-[4px] px-1.5 py-1 text-[12px] leading-none transition-colors',
                      isOpen
                        ? 'bg-[#DCE6F5] font-medium text-[#0F2744]'
                        : isActiveGroup
                          ? 'bg-[#E5EDF8]/80 font-medium text-[#0F2744] underline decoration-[#2563EB] decoration-2 underline-offset-[5px]'
                          : 'text-[#1F2937] hover:bg-[#E5E9F0]'
                    )}
                  >
                    {menu.label}
                  </button>

                {isOpen && (
                  <div
                    role="menu"
                    aria-label={`${menu.label} menu`}
                    className="absolute left-0 top-full z-50 mt-0.5 min-w-[230px] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] py-1 shadow-xl"
                  >
                    {menu.items.map((item) => {
                      if (item.kind === 'separator') {
                        return (
                          <div
                            key={item.id}
                            role="separator"
                            className="my-1 border-t border-[var(--color-border-subtle)]"
                          />
                        )
                      }
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          disabled={item.disabled}
                          onClick={item.onSelect}
                          className={cn(
                            'flex w-full items-center justify-between gap-4 px-3 py-1.5 text-left text-xs transition-colors',
                            item.disabled
                              ? 'cursor-not-allowed text-[var(--color-muted)] opacity-55'
                              : 'text-[var(--color-ink)] hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]'
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                              {item.checked ? (
                                <Check className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                              ) : null}
                            </span>
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.shortcut && (
                            <span className="shrink-0 font-mono text-[10px] text-[var(--color-muted)]">
                              {item.shortcut}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}

          {overflowMenus.length > 0 && (
            <div className="relative shrink-0">
              <button
                type="button"
                aria-expanded={openMenuId === '__overflow__'}
                aria-haspopup="menu"
                aria-label="More menus"
                title="More menus"
                onClick={() => {
                  setRemindersOpen(false)
                  setOpenMenuId((prev) => (prev === '__overflow__' ? null : '__overflow__'))
                }}
                className={cn(
                  'inline-flex h-6 w-6 items-center justify-center rounded-[4px] transition-colors',
                  openMenuId === '__overflow__'
                    ? 'bg-[#DCE6F5] text-[#0F2744]'
                    : 'text-[#1F2937] hover:bg-[#E5E9F0]'
                )}
              >
                <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              {openMenuId === '__overflow__' && (
                <div
                  role="menu"
                  aria-label="More application menus"
                  className="absolute left-0 top-full z-50 mt-0.5 max-h-[70vh] min-w-[240px] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] py-1.5 shadow-xl"
                >
                  {overflowMenus.map((menu, menuIdx) => (
                    <div
                      key={menu.id}
                      className={cn(
                        menuIdx > 0 && 'mt-1 border-t border-[var(--color-border-subtle)] pt-1'
                      )}
                    >
                      <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                        {menu.label}
                      </p>
                      {menu.items.map((item) => {
                        if (item.kind === 'separator') return null
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="menuitem"
                            disabled={item.disabled}
                            onClick={item.onSelect}
                            className={cn(
                              'flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left text-xs transition-colors',
                              item.disabled
                                ? 'cursor-not-allowed text-[var(--color-muted)] opacity-55'
                                : 'text-[var(--color-ink)] hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]'
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                                {item.checked ? (
                                  <Check className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                                ) : null}
                              </span>
                              <span className="truncate">{item.label}</span>
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {isNavEnabled('ai-assistant') && (
            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null)
                setRemindersOpen(false)
                onNavigate('ai-assistant')
              }}
              title="elshad.ai"
              aria-label="Open elshad.ai"
              aria-current={activeNav === 'ai-assistant' ? 'page' : undefined}
              className={cn(
                'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[4px] px-1.5 py-1 text-[12px] leading-none transition-colors',
                activeNav === 'ai-assistant'
                  ? 'bg-[#E5EDF8]/80 font-medium text-[#0F2744] underline decoration-[#2563EB] decoration-2 underline-offset-[5px]'
                  : 'text-[#1F2937] hover:bg-[#E5E9F0]'
              )}
            >
              <Sparkles className="h-3 w-3 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
              <span>elshad.ai</span>
            </button>
          )}
          </nav>
        </div>

        {/* Utility, Reminders Badge & MDI Child Window Controls */}
        <div className="relative flex shrink-0 flex-nowrap items-center gap-1 pr-0.5">
          <button
            type="button"
            onClick={() => setQuickFindOpen(true)}
            title="Quick Find (Ctrl+K)"
            aria-label="Quick find module or learner"
            className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--color-muted)] transition-colors hover:bg-[#E5E9F0] hover:text-[var(--color-ink)]"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('messaging', { commTab: 'inquiries' })}
            title="Messages & Parent Inquiries"
            aria-label="Open messages and inquiries"
            className={cn(
              'hidden h-6 w-6 items-center justify-center rounded transition-colors sm:inline-flex',
              activeNav === 'messaging'
                ? 'bg-[#DCE6F5] text-[#0F2744]'
                : 'text-[var(--color-muted)] hover:bg-[#E5E9F0] hover:text-[var(--color-ink)]'
            )}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('website-setting')}
            title="Institution Settings"
            aria-label="Institution settings"
            className={cn(
              'hidden h-6 w-6 items-center justify-center rounded transition-colors sm:inline-flex',
              activeNav === 'website-setting'
                ? 'bg-[#DCE6F5] text-[#0F2744]'
                : 'text-[var(--color-muted)] hover:bg-[#E5E9F0] hover:text-[var(--color-ink)]'
            )}
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenMenuId(null)
              setRemindersOpen((prev) => !prev)
            }}
            aria-expanded={remindersOpen}
            aria-label={`Desktop reminders (${activeRemindersCount})`}
            title="Action Reminders"
            className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-semibold transition-colors hover:bg-[#E5E9F0]"
          >
            <Clock className="h-3.5 w-3.5 text-[var(--color-body)]" aria-hidden="true" />
            <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums text-white">
              {activeRemindersCount}
            </span>
          </button>

          <div className="mx-1 hidden h-4 w-px bg-[var(--color-border)] sm:block" aria-hidden="true" />

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={!canTileSplit}
              onClick={() =>
                onSetWindowMode(windowMode === 'tile-vertical' ? 'maximized' : 'tile-vertical')
              }
              title={
                canTileSplit
                  ? windowMode === 'tile-vertical'
                    ? 'Exit Side-by-Side Tile'
                    : 'Tile 2 Windows Side-by-Side'
                  : 'Open at least 2 windows to tile side-by-side'
              }
              aria-label="Tile two windows side-by-side"
              className={cn(
                'hidden h-6 w-6 items-center justify-center rounded transition-colors sm:inline-flex',
                !canTileSplit
                  ? 'cursor-not-allowed text-slate-400 opacity-50'
                  : windowMode === 'tile-vertical'
                    ? 'bg-[#1B365D] text-white'
                    : 'text-[var(--color-body)] hover:bg-[#E5E9F0]'
              )}
            >
              <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={allMinimized}
              onClick={() => onMinimizeWindow(activeNav)}
              title={`Minimize ${getDynamicNavLabel(activeNav, terms, ecMode)}`}
              aria-label={`Minimize ${getDynamicNavLabel(activeNav, terms, ecMode)}`}
              className={cn(
                'inline-flex h-6 w-6 items-center justify-center rounded transition-colors',
                allMinimized
                  ? 'cursor-not-allowed text-slate-400 opacity-50'
                  : 'text-[var(--color-body)] hover:bg-[#E5E9F0]'
              )}
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() =>
                onSetWindowMode(windowMode === 'maximized' ? 'restored' : 'maximized')
              }
              title={
                windowMode === 'maximized'
                  ? 'Restore Framed MDI Window'
                  : 'Maximize Active Window'
              }
              aria-label={
                windowMode === 'maximized'
                  ? 'Restore framed MDI window'
                  : 'Maximize active window'
              }
              className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--color-body)] transition-colors hover:bg-[#E5E9F0]"
            >
              {windowMode === 'maximized' ? (
                <Copy className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Square className="h-3 w-3" aria-hidden="true" />
              )}
            </button>

            {activeNav !== 'dashboard' && !allMinimized && (
              <button
                type="button"
                onClick={() => onCloseWindow(activeNav)}
                title={`Close ${getDynamicNavLabel(activeNav, terms, ecMode)}`}
                aria-label={`Close ${getDynamicNavLabel(activeNav, terms, ecMode)} window`}
                className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--color-body)] transition-colors hover:bg-[#DC2626] hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {remindersOpen && (
            <div className="absolute right-0 top-full z-50 mt-1 w-72 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-xl">
              <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] px-2 pb-1.5">
                <p className="text-xs font-semibold text-[var(--color-ink)]">
                  School Action Reminders
                </p>
                <span className="text-[11px] font-semibold tabular-nums text-[var(--color-accent)]">
                  {activeRemindersCount} pending
                </span>
              </div>
              <div className="mt-1.5 space-y-1">
                {reminders.filter((r) => r.count > 0).length > 0 ? (
                  reminders
                    .filter((r) => r.count > 0)
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setRemindersOpen(false)
                          onNavigate(item.targetNav)
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-xs transition-colors hover:bg-[var(--color-surface-muted)]"
                      >
                        <span className="truncate font-medium text-[var(--color-body)]">
                          {item.label}
                        </span>
                        <span
                          className={cn(
                            'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums',
                            REMINDER_DOT_CLASS[item.tone]
                          )}
                        >
                          {item.count}
                        </span>
                      </button>
                    ))
                ) : (
                  <p className="px-2 py-3 text-center text-xs text-[var(--color-muted)]">
                    All pending school tasks are caught up.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row 3: QuickBooks-style Open Windows Tab Strip */}
      {showOpenWindowsBar && (openWindows.length > 1 || floatingWindows.length > 0) && (
        <div
          aria-label="Open windows"
          className="flex h-8 items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3"
        >
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
            <span className="hidden shrink-0 pr-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)] sm:inline">
              Open Windows:
            </span>
            {openWindows.map((winId) => {
              const isActive = winId === activeNav && !floatingWindows.some((fw) => fw.isActive && !fw.minimized)
              const label = getDynamicNavLabel(winId, terms, ecMode)
              return (
                <div
                  key={winId}
                  className={cn(
                    'group inline-flex h-6 max-w-[170px] shrink-0 items-center gap-1 rounded-[var(--radius-sm)] border px-2 text-[11px] transition-colors',
                    isActive
                      ? 'border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)] font-semibold text-[var(--color-accent)]'
                      : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] text-[var(--color-body)] hover:bg-[var(--color-surface-muted)]'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onNavigate(winId)}
                    className="truncate text-left"
                  >
                    {label}
                  </button>
                  {winId !== 'dashboard' && (
                    <button
                      type="button"
                      onClick={() => onCloseWindow(winId)}
                      aria-label={`Close ${label}`}
                      className="rounded p-0.5 text-[var(--color-muted)] hover:bg-black/10 hover:text-[var(--color-ink)]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )
            })}

            {floatingWindows.map((fw) => (
              <div
                key={fw.id}
                className={cn(
                  'group inline-flex h-6 max-w-[190px] shrink-0 items-center gap-1 rounded-[var(--radius-sm)] border px-2 text-[11px] transition-colors',
                  fw.isActive && !fw.minimized
                    ? 'border-[#1B365D]/40 bg-[#E5EDF8] font-semibold text-[#0F2744]'
                    : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] text-[var(--color-body)] hover:bg-[var(--color-surface-muted)]'
                )}
              >
                <AppWindow className="h-3 w-3 shrink-0 text-[#1B365D]" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => onFocusFloatingWindow?.(fw.id)}
                  className="truncate text-left"
                >
                  {fw.title}
                </button>
                <button
                  type="button"
                  onClick={() => onCloseFloatingWindow?.(fw.id)}
                  aria-label={`Close ${fw.title}`}
                  className="rounded p-0.5 text-[var(--color-muted)] hover:bg-black/10 hover:text-[var(--color-ink)]"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Find Dialog (Ctrl+K) */}
      <Dialog
        open={quickFindOpen}
        onOpenChange={(open) => {
          setQuickFindOpen(open)
          if (!open) setQuickFindQuery('')
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Quick Find</DialogTitle>
            <DialogDescription>
              Jump directly to any module page or {terms.learnerSingular.toLowerCase()} record.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
                aria-hidden="true"
              />
              <input
                ref={quickFindInputRef}
                type="search"
                value={quickFindQuery}
                onChange={(e) => setQuickFindQuery(e.target.value)}
                placeholder={`Search pages or ${terms.learnerPlural.toLowerCase()}...`}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] pl-9 pr-3 text-xs outline-none focus:border-[var(--color-accent)]"
              />
            </div>

            <div className="max-h-64 space-y-2 overflow-y-auto">
              {quickFindModules.length === 0 && quickFindStudents.length === 0 ? (
                <p className="py-4 text-center text-xs text-[var(--color-muted)]">
                  No matching pages or {terms.learnerPlural.toLowerCase()}.
                </p>
              ) : (
                <>
                  {quickFindModules.length > 0 && (
                    <div className="space-y-0.5">
                      <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                        Pages
                      </p>
                      {quickFindModules.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onNavigate(item.id)
                            setQuickFindOpen(false)
                            setQuickFindQuery('')
                          }}
                          className="flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
                        >
                          <span className="flex items-center gap-2 font-medium text-[var(--color-ink)]">
                            <Compass className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                            {getDynamicNavLabel(item.id, terms, ecMode)}
                          </span>
                          <span className="text-[10px] text-[var(--color-muted)]">{item.group}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {quickFindStudents.length > 0 && (
                    <div className="space-y-0.5 border-t border-[var(--color-border-subtle)] pt-2">
                      <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                        {terms.learnerPlural}
                      </p>
                      {quickFindStudents.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            onNavigate('students', { studentId: st.id })
                            setQuickFindOpen(false)
                            setQuickFindQuery('')
                          }}
                          className="flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
                        >
                          <span className="flex items-center gap-2 font-medium text-[var(--color-ink)]">
                            <User className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                            {st.name}
                          </span>
                          <span className="font-mono text-[10px] text-[var(--color-muted)]">
                            {st.studentNumber}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Keyboard Shortcuts Dialog */}
      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Keyboard Shortcuts</DialogTitle>
            <DialogDescription>
              Desktop navigation shortcuts across {school.schoolName}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-xs">
            {[
              ['Ctrl + K', 'Focus global module & learner search'],
              ['Ctrl + P', 'Print the active report or register'],
              ['Esc', 'Close open menus or reminder popovers'],
            ].map(([keys, desc]) => (
              <div
                key={keys}
                className="flex items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-3 py-2"
              >
                <span className="text-[var(--color-body)]">{desc}</span>
                <kbd className="shrink-0 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--color-ink)]">
                  {keys}
                </kbd>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* About Dialog */}
      <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>EduManage Pro · Desktop Edition</DialogTitle>
            <DialogDescription>
              Offline-first multi-edition school management suite.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-xs text-[var(--color-body)]">
            <div className="flex justify-between border-b border-[var(--color-border-subtle)] pb-1.5">
              <span className="text-[var(--color-muted)]">Active Institution</span>
              <span className="font-semibold text-[var(--color-ink)]">{school.schoolName}</span>
            </div>
            <div className="flex justify-between border-b border-[var(--color-border-subtle)] pb-1.5">
              <span className="text-[var(--color-muted)]">Active Edition</span>
              <span className="font-semibold text-[var(--color-ink)]">{editionTitle}</span>
            </div>
            <div className="flex justify-between border-b border-[var(--color-border-subtle)] pb-1.5">
              <span className="text-[var(--color-muted)]">Session &amp; Currency</span>
              <span className="font-semibold text-[var(--color-ink)]">
                {school.currentSession} · {school.currencyCode}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--color-muted)]">Engine Mode</span>
              <span className="font-semibold text-[#15803D]">Offline-First SQLite Ready</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
