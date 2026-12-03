import {
  Baby,
  BarChart3,
  BookOpen,
  Building2,
  CalendarCheck2,
  CalendarRange,
  CircleDollarSign,
  ClipboardList,
  FileText,
  GraduationCap,
  HeartPulse,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCog,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { SchoolBrandMark } from '@/components/Avatars'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import { SIDEBAR_ITEMS, type SidebarGroup, type SidebarItemId } from '@/data/mockAttendance'
import {
  isSidebarItemEnabled,
  type EditionScope,
  type EnabledModulesMap,
  type LevelFilter,
} from '@/data/moduleRegistry'
import { cn } from '@/lib/utils'

const ICON_MAP: Record<SidebarItemId, typeof LayoutGrid> = {
  dashboard: LayoutGrid,
  admission: UserPlus,
  students: Users,
  'early-childhood': Baby,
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
  early_childhood: 'Early Childhood',
  primary: 'Primary Edition',
  secondary: 'Secondary Edition',
  higher_ed: 'Higher Education',
  institution_suite: 'Institution Suite',
}

const LEVEL_FILTER_OPTIONS: Array<{ id: LevelFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'early_childhood', label: 'EC' },
  { id: 'primary', label: 'Prim' },
  { id: 'secondary', label: 'Sec' },
  { id: 'higher_ed', label: 'HE' },
]

const SIDEBAR_GROUPS: SidebarGroup[] = [
  'Overview',
  'Academics',
  'Operations',
  'Finance & HR',
  'Insights & System',
]

interface SidebarProps {
  activeItem: SidebarItemId
  enabledModules: EnabledModulesMap
  onSelectItem: (id: SidebarItemId) => void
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
  onSelectItem,
  onManageSchools,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onLogout,
}: SidebarProps) {
  const { school, terms, tenants, switchSchool, setActiveLevelFilter, isEmbedMode } = useSchoolConfig()
  const visibleItems = SIDEBAR_ITEMS.filter((item) =>
    isSidebarItemEnabled(item.id, enabledModules, school.editionScope, school.activeLevelFilter)
  )

  const getDynamicLabel = (id: SidebarItemId, fallback: string) => {
    if (id === 'students') return terms.learnerPlural
    if (id === 'academics') return terms.cohortPlural
    if (id === 'staff-hr') return `${terms.instructorPlural} & HR`
    return fallback
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/35 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[var(--color-border-subtle)] bg-[var(--color-surface)] transition-all duration-[var(--duration-normal)]',
          collapsed ? 'lg:w-[76px]' : 'lg:w-[248px]',
          mobileOpen ? 'w-[248px] translate-x-0' : 'w-[248px] -translate-x-full lg:translate-x-0'
        )}
      >
        {/* Brand Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--color-border-subtle)] px-4">
          <div className={cn('flex items-center gap-2.5 overflow-hidden', collapsed && 'lg:hidden')}>
            <SchoolBrandMark
              shortCode={school.shortCode}
              logoUrl={school.logoUrl}
              schoolName={school.schoolName}
              className="h-7 w-7"
            />
            <span className="truncate text-[15px] font-bold tracking-tight text-[var(--color-ink)]">
              {school.schoolName}
            </span>
          </div>

          {collapsed && (
            <div className="hidden lg:flex lg:w-full lg:justify-center">
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Expand sidebar"
                className="rounded-[var(--radius-md)] p-1.5 text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'hidden rounded-[var(--radius-md)] p-1.5 text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)] lg:inline-flex',
              collapsed && 'lg:hidden'
            )}
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-[var(--radius-md)] p-1.5 text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)] lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Multi-School Tenant Switcher */}
        {!isEmbedMode && !collapsed && (
          <div className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-3 py-2.5">
            <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
              <span className="flex items-center gap-1">
                <Building2 className="h-3 w-3 text-[var(--color-accent)]" aria-hidden="true" />
                Active School
              </span>
              <button
                type="button"
                onClick={onManageSchools}
                className="font-semibold text-[var(--color-accent)] hover:underline"
              >
                Configure
              </button>
            </div>
            <select
              aria-label="Switch active school"
              value={school.id}
              onChange={(e) => switchSchool(e.target.value)}
              className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs font-medium text-[var(--color-ink)]"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.schoolName} ({t.currencyCode})
                </option>
              ))}
            </select>
            <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px]">
              <span className="rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 font-semibold text-[var(--color-accent)]">
                {EDITION_BADGE_LABELS[school.editionScope]}
              </span>
            </div>
            {school.editionScope === 'institution_suite' && (
              <div className="mt-1.5 flex gap-1" aria-label="Filter edition level">
                {LEVEL_FILTER_OPTIONS.map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setActiveLevelFilter(lvl.id)}
                    className={cn(
                      'flex-1 rounded-[var(--radius-sm)] py-0.5 text-[10px] font-semibold transition-colors',
                      school.activeLevelFilter === lvl.id
                        ? 'bg-[var(--color-accent)] text-white'
                        : 'bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                    )}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Grouped Navigation Links */}
        <nav aria-label="Main menu" className="flex-1 overflow-y-auto px-3 py-3">
          <div className="space-y-4">
            {SIDEBAR_GROUPS.map((group, groupIdx) => {
              const groupItems = visibleItems.filter((item) => item.group === group)
              if (groupItems.length === 0) return null

              return (
                <div key={group}>
                  {group !== 'Overview' && (
                    <div className="mb-1.5 px-3">
                      {collapsed ? (
                        groupIdx > 0 && (
                          <div className="hidden h-px bg-[var(--color-border-subtle)] lg:block" />
                        )
                      ) : (
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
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
                              'flex w-full items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2 text-[13px] font-medium transition-colors',
                              isActive
                                ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-semibold'
                                : 'text-[var(--color-body)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]',
                              collapsed && 'lg:justify-center lg:px-2'
                            )}
                          >
                            <Icon
                              className={cn(
                                'h-4 w-4 shrink-0',
                                isActive ? 'text-[var(--color-accent)]' : 'text-[var(--color-muted)]'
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
        </nav>

        {/* Single Pinned Bottom Log Out */}
        <div className="shrink-0 border-t border-[var(--color-border-subtle)] p-3">
          <button
            type="button"
            onClick={onLogout}
            title={collapsed ? 'Log Out' : undefined}
            className={cn(
              'flex w-full items-center justify-between rounded-[var(--radius-md)] px-3 py-2 text-[13px] font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]',
              collapsed && 'lg:justify-center lg:px-2'
            )}
          >
            <span className={cn(collapsed && 'lg:hidden')}>Log Out</span>
            <LogOut className="h-4 w-4 shrink-0 text-[var(--color-body)]" aria-hidden="true" />
          </button>
        </div>
      </aside>
    </>
  )
}
