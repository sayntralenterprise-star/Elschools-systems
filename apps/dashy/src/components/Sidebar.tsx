import { useState } from 'react'
import {
  AlertCircle,
  AppWindow,
  BarChart3,
  BookOpen,
  Building2,
  CalendarCheck2,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  FileText,
  GraduationCap,
  HeartHandshake,
  HeartPulse,
  LayoutGrid,
  LayoutList,
  LogOut,
  MessageSquare,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { SchoolBrandMark } from '@/components/Avatars'
import type { NavigationOptions } from '@/components/Topbar'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import { SIDEBAR_ITEMS, type SidebarGroup, type SidebarItemId } from '@/data/mockAttendance'
import {
  isEarlyChildhoodMode,
  isSidebarItemEnabled,
  type EditionScope,
  type EnabledModulesMap,
  type LevelFilter,
} from '@/data/moduleRegistry'
import { cn } from '@/lib/utils'
import type { CapacityStatus } from '@/services/ipc'

const ICON_MAP: Record<SidebarItemId, typeof LayoutGrid> = {
  dashboard: LayoutGrid,
  'my-institution': Building2,
  'ec-pickup': ShieldCheck,
  'ec-milestones': Sparkles,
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

const EDITION_BADGE_LABELS: Record<EditionScope, string> = {
  early_childhood: 'Early Childhood Edition',
  primary: 'Primary Edition',
  secondary: 'Secondary Edition',
  higher_ed: 'Higher Education Edition',
  institution_suite: 'Institution Suite',
}

const LEVEL_FILTER_OPTIONS: Array<{ id: LevelFilter; label: string }> = [
  { id: 'all', label: 'Workspace: All Editions' },
  { id: 'early_childhood', label: 'Workspace: Early Childhood' },
  { id: 'primary', label: 'Workspace: Primary' },
  { id: 'secondary', label: 'Workspace: Secondary' },
  { id: 'higher_ed', label: 'Workspace: Higher Education' },
]

const SIDEBAR_GROUPS: SidebarGroup[] = [
  'Overview',
  'Early Childhood',
  'Academics',
  'Operations',
  'Finance & HR',
  'Insights & System',
]

type RailPanelMode = 'shortcuts' | 'open-windows'

export interface SidebarBalancesSummary {
  outstandingFeesUsd: number
  pendingAdmissions: number
  monthlyPayrollUsd: number
  activeStudents: number
  capacityLimit: number
  capacityStatus: CapacityStatus
}

interface SidebarProps {
  activeItem: SidebarItemId
  enabledModules: EnabledModulesMap
  openWindows: SidebarItemId[]
  minimizedWindows?: SidebarItemId[]
  balances: SidebarBalancesSummary
  onSelectItem: (id: SidebarItemId) => void
  onNavigateWithOptions: (id: SidebarItemId, options?: NavigationOptions) => void
  onCloseWindow: (id: SidebarItemId) => void
  onManageSchools: () => void
  collapsed: boolean
  onToggleCollapse: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
  onLogout: () => void
}

export function Sidebar({
  activeItem,
  enabledModules,
  openWindows,
  minimizedWindows = [],
  balances,
  onSelectItem,
  onNavigateWithOptions,
  onCloseWindow,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onLogout,
}: SidebarProps) {
  const {
    school,
    terms,
    setActiveLevelFilter,
    isEmbedMode,
  } = useSchoolConfig()

  const [railPanel, setRailPanel] = useState<RailPanelMode>('shortcuts')

  const visibleItems = SIDEBAR_ITEMS.filter((item) =>
    isSidebarItemEnabled(item.id, enabledModules, school.editionScope, school.activeLevelFilter)
  )

  const getDynamicLabel = (id: SidebarItemId, fallback: string) => {
    if (id === 'registration') return `${terms.learnerSingular} Registration`
    if (id === 'students') return terms.learnerPlural
    if (id === 'academics') return terms.cohortPlural
    if (id === 'staff-hr') return `${terms.instructorPlural} & HR`
    return fallback
  }

  const ecMode = isEarlyChildhoodMode(school.editionScope, school.activeLevelFilter)
  const editionSubtitle = ecMode
    ? EDITION_BADGE_LABELS.early_childhood
    : EDITION_BADGE_LABELS[school.editionScope]

  const isCapBlocked = balances.capacityStatus === 'blocked_over_110'
  const isCapWarn = balances.capacityStatus !== 'ok'

  return (
    <>
      {mobileOpen && (
        <div
          className="absolute inset-0 z-30 bg-black/45 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={cn(
          'absolute inset-y-0 left-0 z-40 flex shrink-0 flex-col border-r border-[#1F3B5E] bg-[#132944] text-slate-100 transition-all duration-[var(--duration-normal)] lg:static lg:translate-x-0',
          collapsed ? 'lg:w-[68px]' : 'lg:w-[248px]',
          mobileOpen ? 'w-[248px] translate-x-0' : 'w-[248px] -translate-x-full'
        )}
      >
        {/* Brand & School Switcher Header */}
        <div className="shrink-0 border-b border-[#1F3B5E] bg-[#0F223A]">
          <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2.5">
            {!collapsed ? (
              <>
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <SchoolBrandMark
                    shortCode={school.shortCode}
                    logoUrl={school.logoUrl}
                    schoolName={school.schoolName}
                    className="h-7 w-7 shrink-0"
                  />
                  <span className="truncate text-sm font-bold tracking-tight text-white">
                    {school.schoolName}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onToggleCollapse}
                  aria-label="Collapse navigation rail"
                  title="Collapse Left Rail (Ctrl+B)"
                  className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-slate-300 transition-colors hover:bg-[#1E3F66] hover:text-white lg:inline-flex"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close navigation menu"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-slate-300 hover:bg-[#1E3F66] hover:text-white lg:hidden"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Expand navigation rail"
                title="Expand Left Rail (Ctrl+B)"
                className="mx-auto inline-flex h-8 w-9 items-center justify-center rounded-[6px] text-slate-200 transition-colors hover:bg-[#1E3F66] hover:text-white"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {!isEmbedMode && !collapsed && (
            <div className="px-3 pb-2.5">
              {school.editionScope === 'institution_suite' ? (
                <select
                  aria-label="Switch edition workspace"
                  value={school.activeLevelFilter}
                  onChange={(e) => {
                    setActiveLevelFilter(e.target.value as LevelFilter)
                    onSelectItem('dashboard')
                  }}
                  className="h-8 w-full rounded-[6px] border border-[#294970] bg-[#163152] px-2.5 text-xs font-medium text-[#7DD3FC] focus:border-[#38BDF8] focus:outline-none"
                >
                  {LEVEL_FILTER_OPTIONS.map((lvl) => (
                    <option key={lvl.id} value={lvl.id} className="bg-[#0F2744] text-white">
                      {lvl.label}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="truncate px-0.5 text-[11px] font-medium text-[#7DD3FC]">
                  {editionSubtitle}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Clean 2-Tab Navigation / Open Windows Switcher */}
        {!collapsed && (
          <div className="shrink-0 border-b border-[#1F3B5E] px-3 py-2">
            <div
              role="tablist"
              aria-label="Sidebar view"
              className="grid grid-cols-2 gap-1 rounded-[6px] bg-[#0E2036] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={railPanel === 'shortcuts'}
                onClick={() => setRailPanel('shortcuts')}
                className={cn(
                  'inline-flex h-7 items-center justify-center gap-1.5 rounded-[4px] px-2 text-xs font-medium transition-colors',
                  railPanel === 'shortcuts'
                    ? 'bg-[#1E3F66] font-semibold text-white'
                    : 'text-slate-300 hover:text-white'
                )}
              >
                <LayoutList
                  className={cn(
                    'h-3.5 w-3.5 shrink-0',
                    railPanel === 'shortcuts' ? 'text-[#7DD3FC]' : 'text-slate-400'
                  )}
                  aria-hidden="true"
                />
                <span>Menu</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={railPanel === 'open-windows'}
                onClick={() => setRailPanel('open-windows')}
                className={cn(
                  'inline-flex h-7 items-center justify-center gap-1.5 rounded-[4px] px-2 text-xs font-medium transition-colors',
                  railPanel === 'open-windows'
                    ? 'bg-[#1E3F66] font-semibold text-white'
                    : 'text-slate-300 hover:text-white'
                )}
              >
                <AppWindow
                  className={cn(
                    'h-3.5 w-3.5 shrink-0',
                    railPanel === 'open-windows' ? 'text-[#7DD3FC]' : 'text-slate-400'
                  )}
                  aria-hidden="true"
                />
                <span>Windows</span>
                {openWindows.length > 1 && (
                  <span className="rounded-full bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {openWindows.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Spacious Scrollable Rail Body */}
        <nav aria-label="Main menu" className="flex-1 overflow-y-auto px-3 py-3">
          {collapsed || railPanel === 'shortcuts' ? (
            <div className="space-y-5">
              {SIDEBAR_GROUPS.map((group, groupIdx) => {
                const groupItems = visibleItems.filter((item) => item.group === group)
                if (groupItems.length === 0) return null

                return (
                  <div key={group}>
                    {group !== 'Overview' && (
                      <div className="mb-1.5 px-2.5">
                        {collapsed ? (
                          groupIdx > 0 && <div className="h-px bg-[#1F3B5E]" />
                        ) : (
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400/90">
                            {group}
                          </p>
                        )}
                      </div>
                    )}

                    <ul className="space-y-0.5">
                      {groupItems.map((item) => {
                        const Icon = ICON_MAP[item.id]
                        const isActive = activeItem === item.id
                        const label = getDynamicLabel(item.id, item.label)

                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectItem(item.id)
                                onCloseMobile()
                              }}
                              title={collapsed ? label : undefined}
                              aria-current={isActive ? 'page' : undefined}
                              className={cn(
                                'flex w-full items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-[13px] font-medium transition-colors',
                                isActive
                                  ? 'bg-[#1E3F66] font-semibold text-white'
                                  : 'text-slate-200/90 hover:bg-[#193556] hover:text-white',
                                collapsed && 'lg:justify-center lg:px-2'
                              )}
                            >
                              <Icon
                                className={cn(
                                  'h-4 w-4 shrink-0',
                                  isActive ? 'text-[#7DD3FC]' : 'text-slate-400'
                                )}
                                aria-hidden="true"
                              />
                              <span className={cn('truncate', collapsed && 'lg:hidden')}>
                                {label}
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400/90">
                Open Windows ({openWindows.length})
              </p>
              {openWindows.map((winId) => {
                const isMinimized = minimizedWindows.includes(winId)
                const isActive = winId === activeItem && !isMinimized
                const fallbackLabel =
                  SIDEBAR_ITEMS.find((item) => item.id === winId)?.label ?? winId
                const label = getDynamicLabel(winId, fallbackLabel)
                return (
                  <div
                    key={winId}
                    className={cn(
                      'flex items-center justify-between gap-1.5 rounded-[6px] px-2.5 py-2 text-xs transition-colors',
                      isActive
                        ? 'bg-[#1E3F66] font-semibold text-white'
                        : 'text-slate-200 hover:bg-[#193556]'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectItem(winId)
                        onCloseMobile()
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <AppWindow
                        className={cn(
                          'h-3.5 w-3.5 shrink-0',
                          isActive ? 'text-[#7DD3FC]' : 'text-slate-400'
                        )}
                        aria-hidden="true"
                      />
                      <span className="truncate">{label}</span>
                      {isMinimized && (
                        <span className="shrink-0 rounded bg-[#0E2036] px-1.5 py-0.5 text-[9px] font-semibold uppercase text-slate-300">
                          Min
                        </span>
                      )}
                    </button>
                    {winId !== 'dashboard' && (
                      <button
                        type="button"
                        onClick={() => onCloseWindow(winId)}
                        aria-label={`Close ${label}`}
                        className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </nav>

        {/* Sleek Single-Line Licence & Sign-Out Footer */}
        <div className="flex h-11 shrink-0 items-center justify-between border-t border-[#1F3B5E] bg-[#0E2036] px-3">
          {!collapsed ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onNavigateWithOptions('platform-ops', { platformTab: 'licensing' })
                  onCloseMobile()
                }}
                title="View Licence & Capacity"
                className="inline-flex min-w-0 items-center gap-2 text-left text-[11px] text-slate-300 transition-colors hover:text-white"
              >
                <span
                  className={cn(
                    'h-2 w-2 shrink-0 rounded-full',
                    isCapBlocked
                      ? 'bg-[#EF4444]'
                      : isCapWarn
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#10B981]'
                  )}
                  aria-hidden="true"
                />
                <span className="truncate font-medium">
                  {isCapWarn ? 'Cap Alert' : 'Licence Active'}
                </span>
                <span className="shrink-0 tabular-nums text-[10px] text-slate-400">
                  {balances.activeStudents}/{balances.capacityLimit}
                </span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                title="Sign Out"
                aria-label="Sign out"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-slate-300 transition-colors hover:bg-[#1E3F66] hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onLogout}
              title="Log Out"
              aria-label="Log out"
              className="mx-auto inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-slate-300 transition-colors hover:bg-[#1E3F66] hover:text-white"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </aside>
    </>
  )
}
