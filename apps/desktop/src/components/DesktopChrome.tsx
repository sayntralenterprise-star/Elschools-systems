import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  Clock,
  MessageSquare,
  Minus,
  Square,
  Star,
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
import {
  isEarlyChildhoodMode,
  isSidebarItemEnabled,
  type EditionScope,
  type EnabledModulesMap,
  type LevelFilter,
} from '@/data/moduleRegistry'
import { cn } from '@/lib/utils'

const FAVORITES_STORAGE_KEY = 'emp_desktop_favorites_v1'
const DEFAULT_FAVORITES: SidebarItemId[] = ['dashboard', 'admission', 'students']

export interface DesktopReminderItem {
  id: string
  label: string
  count: number
  targetNav: SidebarItemId
  tone: 'amber' | 'blue' | 'rose' | 'emerald'
}

interface DesktopChromeProps {
  activeNav: SidebarItemId
  openWindows: SidebarItemId[]
  minimizedWindows: SidebarItemId[]
  windowMode: MdiWindowMode
  enabledModules: EnabledModulesMap
  reminders: DesktopReminderItem[]
  sidebarCollapsed: boolean
  showOpenWindowsBar: boolean
  onNavigate: (id: SidebarItemId, options?: NavigationOptions) => void
  onSetWindowMode: (mode: MdiWindowMode) => void
  onMinimizeWindow: (id: SidebarItemId) => void
  onRestoreAllMinimized: () => void
  onCloseWindow: (id: SidebarItemId) => void
  onCloseOtherWindows: () => void
  onToggleSidebar: () => void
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
      icon?: 'star'
      onSelect: () => void
    }

interface MenuDefinition {
  id: string
  label: string
  hideBelowMd?: boolean
  items: MenuActionItem[]
}

const EDITION_TITLES: Record<EditionScope, string> = {
  early_childhood: 'Early Childhood Edition',
  primary: 'Primary Edition',
  secondary: 'Secondary Edition',
  higher_ed: 'Higher Education Edition',
  institution_suite: 'Institution Suite',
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
  reminders,
  sidebarCollapsed,
  showOpenWindowsBar,
  onNavigate,
  onSetWindowMode,
  onMinimizeWindow,
  onRestoreAllMinimized,
  onCloseWindow,
  onCloseOtherWindows,
  onToggleSidebar,
  onToggleOpenWindowsBar,
  onFocusSearch,
  onLogout,
  onNotice,
}: DesktopChromeProps) {
  const { school, terms, tenants, switchSchool, setActiveLevelFilter } = useSchoolConfig()
  const ecMode = isEarlyChildhoodMode(school.editionScope, school.activeLevelFilter)

  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [remindersOpen, setRemindersOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [favorites, setFavorites] = useState<SidebarItemId[]>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) return parsed as SidebarItemId[]
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_FAVORITES
  })

  const chromeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites))
    } catch {
      // ignore storage errors
    }
  }, [favorites])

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
    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const isNavEnabled = (id: SidebarItemId) =>
    isSidebarItemEnabled(id, enabledModules, school.editionScope, school.activeLevelFilter)

  const activeNavLabel = getDynamicNavLabel(activeNav, terms, ecMode)
  const isCurrentFavorited = favorites.includes(activeNav)

  const toggleFavorite = (id: SidebarItemId) => {
    const label = getDynamicNavLabel(id, terms, ecMode)
    setFavorites((prev) => {
      const exists = prev.includes(id)
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id]
      onNotice(exists ? `Removed "${label}" from Favorites.` : `Pinned "${label}" to Favorites.`)
      return next
    })
  }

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
  const editionTitle = ecMode ? EDITION_TITLES.early_childhood : EDITION_TITLES[school.editionScope]

  const menus = useMemo<MenuDefinition[]>(() => {
    const closeAnd = (fn: () => void) => () => {
      setOpenMenuId(null)
      fn()
    }

    const visibleCount = openWindows.filter((id) => !minimizedWindows.includes(id)).length

    const enabledFavorites = favorites.filter((id) => isNavEnabled(id))

    const academicsOrEcItems: MenuActionItem[] = ecMode
      ? [
          {
            kind: 'action',
            id: 'ec-home',
            label: 'Early Childhood Dashboard',
            checked: activeNav === 'dashboard',
            onSelect: closeAnd(() => onNavigate('dashboard')),
          },
          {
            kind: 'action',
            id: 'ec-pickup',
            label: 'Pickup Gate',
            disabled: !isNavEnabled('ec-pickup'),
            onSelect: closeAnd(() => onNavigate('ec-pickup')),
          },
          {
            kind: 'action',
            id: 'ec-milestones',
            label: 'Milestones',
            disabled: !isNavEnabled('ec-milestones'),
            onSelect: closeAnd(() => onNavigate('ec-milestones')),
          },
          {
            kind: 'action',
            id: 'ec-care',
            label: 'Daily Care',
            disabled: !isNavEnabled('ec-care'),
            onSelect: closeAnd(() => onNavigate('ec-care')),
          },
          {
            kind: 'action',
            id: 'ec-allergies',
            label: 'Allergies & Safety',
            disabled: !isNavEnabled('ec-allergies'),
            onSelect: closeAnd(() => onNavigate('ec-allergies')),
          },
          { kind: 'separator', id: 'sep-ec-1' },
          {
            kind: 'action',
            id: 'ec-playgroups',
            label: terms.cohortPlural,
            disabled: !isNavEnabled('academics'),
            onSelect: closeAnd(() => onNavigate('academics')),
          },
        ]
      : [
          {
            kind: 'action',
            id: 'acad-classes',
            label: terms.cohortPlural,
            disabled: !isNavEnabled('academics'),
            onSelect: closeAnd(() => onNavigate('academics')),
          },
          {
            kind: 'action',
            id: 'acad-exams',
            label: 'Examinations',
            disabled: !isNavEnabled('exam'),
            onSelect: closeAnd(() => onNavigate('exam')),
          },
          {
            kind: 'action',
            id: 'acad-timetable',
            label: 'Timetable',
            disabled: !isNavEnabled('timetable'),
            onSelect: closeAnd(() => onNavigate('timetable')),
          },
          {
            kind: 'action',
            id: 'acad-homework',
            label: 'Homework',
            disabled: !isNavEnabled('homework'),
            onSelect: closeAnd(() => onNavigate('homework')),
          },
          ...(isNavEnabled('higher-ed')
            ? [
                { kind: 'separator', id: 'sep-he' } as const,
                {
                  kind: 'action',
                  id: 'acad-he',
                  label: 'Higher Education',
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
                ['all', 'Workspace: All Editions'],
                ['early_childhood', 'Workspace: Early Childhood'],
                ['primary', 'Workspace: Primary'],
                ['secondary', 'Workspace: Secondary'],
                ['higher_ed', 'Workspace: Higher Education'],
              ] as Array<[LevelFilter, string]>
            ).map(([levelId, label]) => ({
              kind: 'action' as const,
              id: `lvl-${levelId}`,
              label,
              checked: school.activeLevelFilter === levelId,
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
            onSelect: closeAnd(() => onNavigate('admission')),
          },
          {
            kind: 'action',
            id: 'file-register',
            label: `Direct ${terms.learnerSingular} Registration`,
            onSelect: closeAnd(() => onNavigate('registration')),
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
        hideBelowMd: true,
        items: [
          {
            kind: 'action',
            id: 'edit-search',
            label: 'Quick Find Module or Learner...',
            shortcut: 'Ctrl+K',
            onSelect: closeAnd(onFocusSearch),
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
            id: 'view-sidebar',
            label: sidebarCollapsed ? 'Expand Left Icon Bar' : 'Collapse Left Icon Bar',
            shortcut: 'Ctrl+B',
            onSelect: closeAnd(onToggleSidebar),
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
        hideBelowMd: true,
        items: [
          {
            kind: 'action',
            id: 'list-students',
            label: `${terms.learnerPlural} Directory`,
            disabled: !isNavEnabled('students'),
            onSelect: closeAnd(() => onNavigate('students')),
          },
          {
            kind: 'action',
            id: 'list-cohorts',
            label: `${terms.cohortPlural} List`,
            disabled: !isNavEnabled('academics'),
            onSelect: closeAnd(() => onNavigate('academics')),
          },
          {
            kind: 'action',
            id: 'list-staff',
            label: `${terms.instructorPlural} & Staff Roster`,
            disabled: !isNavEnabled('staff-hr'),
            onSelect: closeAnd(() => onNavigate('staff-hr')),
          },
          {
            kind: 'action',
            id: 'list-attendance',
            label: 'Attendance Matrix',
            disabled: !isNavEnabled('attendance'),
            onSelect: closeAnd(() => onNavigate('attendance')),
          },
          {
            kind: 'action',
            id: 'list-fees',
            label: 'Fee Structures & Invoices',
            disabled: !isNavEnabled('fees-collection'),
            onSelect: closeAnd(() => onNavigate('fees-collection')),
          },
        ],
      },
      {
        id: 'favorites',
        label: 'Favorites',
        items: [
          {
            kind: 'action',
            id: 'fav-toggle-current',
            label: isCurrentFavorited
              ? `Remove "${activeNavLabel}" from Favorites`
              : `Pin "${activeNavLabel}" to Favorites`,
            icon: 'star',
            onSelect: closeAnd(() => toggleFavorite(activeNav)),
          },
          { kind: 'separator', id: 'sep-fav-1' },
          ...(enabledFavorites.length > 0
            ? enabledFavorites.map((favId) => ({
                kind: 'action' as const,
                id: `fav-${favId}`,
                label: getDynamicNavLabel(favId, terms, ecMode),
                checked: activeNav === favId,
                onSelect: closeAnd(() => onNavigate(favId)),
              }))
            : [
                {
                  kind: 'action' as const,
                  id: 'fav-empty',
                  label: 'No pinned shortcuts yet',
                  disabled: true,
                  onSelect: () => {},
                },
              ]),
        ],
      },
      {
        id: 'institution',
        label: 'Institution',
        items: [
          {
            kind: 'action',
            id: 'inst-home',
            label: 'My Institution',
            checked: activeNav === 'my-institution',
            onSelect: closeAnd(() => onNavigate('my-institution')),
          },
          { kind: 'separator', id: 'sep-inst-1' },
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
            id: 'inst-licence',
            label: 'Licence & Capacity',
            onSelect: closeAnd(() => onNavigate('platform-ops', { platformTab: 'licensing' })),
          },
        ],
      },
      {
        id: 'admissions',
        label: 'Admissions',
        hideBelowMd: true,
        items: [
          {
            kind: 'action',
            id: 'adm-pipeline',
            label: 'Applications Pipeline',
            disabled: !isNavEnabled('admission'),
            onSelect: closeAnd(() => onNavigate('admission')),
          },
          {
            kind: 'action',
            id: 'adm-register',
            label: `${terms.learnerSingular} Registration Queue`,
            disabled: !isNavEnabled('registration'),
            onSelect: closeAnd(() => onNavigate('registration')),
          },
          { kind: 'separator', id: 'sep-adm-1' },
          {
            kind: 'action',
            id: 'adm-rules',
            label: 'ID Pattern & Enrolment Rules',
            onSelect: closeAnd(() => onNavigate('website-setting', { settingsTab: 'academic' })),
          },
        ],
      },
      {
        id: 'academics',
        label: ecMode ? 'Early Childhood' : 'Academics',
        hideBelowMd: true,
        items: academicsOrEcItems,
      },
      {
        id: 'operations',
        label: 'Operations',
        hideBelowMd: true,
        items: [
          {
            kind: 'action',
            id: 'ops-attendance',
            label: 'Attendance Register',
            disabled: !isNavEnabled('attendance'),
            onSelect: closeAnd(() => onNavigate('attendance')),
          },
          {
            kind: 'action',
            id: 'ops-health',
            label: 'Health & Sickbay',
            disabled: !isNavEnabled('health-sickbay'),
            onSelect: closeAnd(() => onNavigate('health-sickbay')),
          },
          { kind: 'separator', id: 'sep-ops-1' },
          {
            kind: 'action',
            id: 'ops-notices',
            label: 'Notice Board & Circulars',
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
        hideBelowMd: true,
        items: [
          {
            kind: 'action',
            id: 'fin-fees',
            label: 'Fees Collection & Ledger',
            disabled: !isNavEnabled('fees-collection'),
            onSelect: closeAnd(() => onNavigate('fees-collection')),
          },
          {
            kind: 'action',
            id: 'fin-payroll',
            label: `${terms.instructorPlural} & Payroll`,
            disabled: !isNavEnabled('staff-hr'),
            onSelect: closeAnd(() => onNavigate('staff-hr')),
          },
        ],
      },
      {
        id: 'reports',
        label: 'Reports',
        hideBelowMd: true,
        items: [
          {
            kind: 'action',
            id: 'rep-hub',
            label: 'Reports & Analytics Center',
            disabled: !isNavEnabled('reports'),
            onSelect: closeAnd(() => onNavigate('reports')),
          },
          {
            kind: 'action',
            id: 'rep-ai',
            label: 'AI Intelligence Assistant',
            disabled: !isNavEnabled('ai-assistant'),
            onSelect: closeAnd(() => onNavigate('ai-assistant')),
          },
          {
            kind: 'action',
            id: 'rep-audit',
            label: 'Platform Audit & Sync',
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
        ],
      },
      {
        id: 'help',
        label: 'Help',
        hideBelowMd: true,
        items: [
          {
            kind: 'action',
            id: 'help-shortcuts',
            label: 'Keyboard Shortcuts...',
            onSelect: closeAnd(() => setShortcutsOpen(true)),
          },
          {
            kind: 'action',
            id: 'help-licence',
            label: 'Licence & Capacity Status',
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
    activeNavLabel,
    ecMode,
    editionTitle,
    enabledModules,
    favorites,
    isCurrentFavorited,
    minimizedWindows,
    onCloseOtherWindows,
    onCloseWindow,
    onFocusSearch,
    onLogout,
    onMinimizeWindow,
    onNavigate,
    onNotice,
    onRestoreAllMinimized,
    onSetWindowMode,
    onToggleOpenWindowsBar,
    onToggleSidebar,
    openWindows,
    school,
    setActiveLevelFilter,
    showOpenWindowsBar,
    sidebarCollapsed,
    switchSchool,
    tenants,
    terms,
    windowMode,
  ])

  return (
    <div ref={chromeRef} className="no-print relative z-50 shrink-0 select-none">
      {/* Row 1: Native Desktop Title Bar */}
      <div className="flex h-8 items-center justify-between bg-[#0F2744] px-3 text-white">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-[9px] font-extrabold tracking-tight text-white shadow-xs">
            EM
          </span>
          <span className="hidden text-[11px] font-semibold text-white/80 sm:inline">
            {school.shortCode}
          </span>
        </div>

        <p className="min-w-0 truncate px-3 text-center text-[12px] font-medium tracking-tight text-white/95">
          {school.schoolName} - EduManage Pro: {editionTitle} ({school.currentSession})
        </p>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarCollapsed ? 'Expand Sidebar (Ctrl+B)' : 'Collapse Sidebar (Ctrl+B)'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="inline-flex h-6 w-7 items-center justify-center rounded text-white/80 transition-colors hover:bg-white/15 hover:text-white"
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

      {/* Row 2: Classic Desktop Menu Bar + Live Reminders Cluster */}
      <div className="flex h-8 items-center justify-between border-b border-[var(--color-border)] bg-[#F3F5F8] px-2 text-[12px] text-[var(--color-ink)]">
        <nav aria-label="Application menu bar" className="flex min-w-0 items-center gap-0.5">
          {menus.map((menu) => {
            const isOpen = openMenuId === menu.id
            return (
              <div key={menu.id} className={cn('relative', menu.hideBelowMd && 'hidden md:block')}>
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
                    'rounded-[4px] px-2 py-1 text-[12px] leading-none transition-colors',
                    isOpen
                      ? 'bg-[#DCE6F5] font-medium text-[#0F2744]'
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
                              ) : item.icon === 'star' ? (
                                <Star className="h-3.5 w-3.5 text-[#D97706]" />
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
        </nav>

        {/* QuickBooks-style Utility & Reminders Badge */}
        <div className="relative flex shrink-0 items-center gap-1.5 pr-1">
          <button
            type="button"
            onClick={() => onNavigate('messaging', { commTab: 'inquiries' })}
            title="Messages & Parent Inquiries"
            aria-label="Open messages and inquiries"
            className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--color-muted)] transition-colors hover:bg-[#E5E9F0] hover:text-[var(--color-ink)]"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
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
      {showOpenWindowsBar && (
        <div
          aria-label="Open windows"
          className="flex h-8 items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3"
        >
          <div className="flex min-w-0 items-center gap-1 overflow-hidden">
            <span className="hidden shrink-0 pr-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)] sm:inline">
              Open Windows:
            </span>
            {openWindows.map((winId) => {
              const isActive = winId === activeNav
              const label = getDynamicNavLabel(winId, terms, ecMode)
              return (
                <div
                  key={winId}
                  className={cn(
                    'group inline-flex h-6 max-w-[170px] items-center gap-1 rounded-[var(--radius-sm)] border px-2 text-[11px] transition-colors',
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
          </div>

          <button
            type="button"
            onClick={() => toggleFavorite(activeNav)}
            title={
              isCurrentFavorited
                ? `Remove "${activeNavLabel}" from Favorites`
                : `Pin "${activeNavLabel}" to Favorites`
            }
            className="inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-sm)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
          >
            <Star
              className={cn(
                'h-3.5 w-3.5',
                isCurrentFavorited ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[var(--color-muted)]'
              )}
              aria-hidden="true"
            />
            <span className="hidden md:inline">
              {isCurrentFavorited ? 'Pinned' : 'Pin Favorite'}
            </span>
          </button>
        </div>
      )}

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
              ['Ctrl + B', 'Expand / collapse the left navigation bar'],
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
