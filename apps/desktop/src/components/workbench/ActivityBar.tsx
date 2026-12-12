import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Building2,
  Check,
  Keyboard,
  LogOut,
  MoreHorizontal,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { AdminAvatar } from '@/components/Avatars'
import type { NavigationOptions } from '@/components/Topbar'
import {
  WORKBENCH_DOMAINS,
  getDynamicNavLabel,
  type DesktopCapacitySummary,
  type DesktopReminderItem,
  type WorkbenchDomainId,
} from '@/components/workbench/workbenchConfig'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { SidebarItemId } from '@/data/mockAttendance'
import { isEarlyChildhoodMode, isSidebarItemEnabled, type EnabledModulesMap } from '@/data/moduleRegistry'
import { canAccessNav } from '@/lib/rbac'
import { cn } from '@/lib/utils'
import type { AuthSession } from '@/services/ipc'

interface ActivityBarProps {
  activeDomain: WorkbenchDomainId
  sidebarOpen: boolean
  enabledModules: EnabledModulesMap
  reminders: DesktopReminderItem[]
  capacity: DesktopCapacitySummary
  aiDrawerOpen: boolean
  session?: AuthSession | null
  onSelectDomain: (domainId: WorkbenchDomainId) => void
  onNavigate: (id: SidebarItemId, options?: NavigationOptions) => void
  onOpenQuickFind: () => void
  onOpenAiDrawer: () => void
  onOpenGlobalSetup?: () => void
  onOpenShortcuts: () => void
  onLogout: () => void
}

export function ActivityBar({
  activeDomain,
  sidebarOpen,
  enabledModules,
  reminders,
  capacity,
  aiDrawerOpen,
  session = null,
  onSelectDomain,
  onNavigate,
  onOpenQuickFind,
  onOpenAiDrawer,
  onOpenGlobalSetup,
  onOpenShortcuts,
  onLogout,
}: ActivityBarProps) {
  const { school, terms, tenants, switchSchool } = useSchoolConfig()
  const [openPopover, setOpenPopover] = useState<'more' | 'account' | 'settings' | null>(null)
  const railRef = useRef<HTMLElement>(null)

  const ecMode = isEarlyChildhoodMode(school.editionScope, school.activeLevelFilter)

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (railRef.current && !railRef.current.contains(e.target as Node)) {
        setOpenPopover(null)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPopover(null)
    }
    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const isNavEnabled = (id: SidebarItemId) =>
    isSidebarItemEnabled(id, enabledModules, school.editionScope, school.activeLevelFilter) &&
    canAccessNav(id, session)

  const visibleDomains = WORKBENCH_DOMAINS.filter((domain) =>
    domain.navIds.some((id) => isNavEnabled(id))
  )

  const pendingAdmissions =
    (reminders.find((r) => r.id === 'pending-admissions')?.count ?? 0) +
    (reminders.find((r) => r.id === 'admitted-queue')?.count ?? 0)
  const pendingAttendance = reminders.find((r) => r.id === 'pending-passes')?.count ?? 0
  const totalReminders = reminders.reduce((sum, r) => sum + r.count, 0)
  const isCapWarn = capacity.capacityStatus !== 'ok'

  const getDomainBadge = (domainId: WorkbenchDomainId): { count?: number; warn?: boolean } => {
    if (domainId === 'learners' && pendingAdmissions > 0) {
      return { count: pendingAdmissions }
    }
    if (domainId === 'operations' && pendingAttendance > 0) {
      return { count: pendingAttendance }
    }
    if (domainId === 'platform' && isCapWarn) {
      return { warn: true }
    }
    return {}
  }

  return (
    <aside
      ref={railRef}
      aria-label="Activity bar"
      className="no-print relative z-40 hidden h-full min-h-0 w-12 shrink-0 select-none flex-col items-center justify-between rounded-[10px] border border-[var(--color-chrome-border)] bg-[var(--color-chrome-sidebar)] py-1 text-[var(--color-chrome-body)] sm:flex"
    >
      {/* Top Domain Icons (scrollable on short viewports so bottom controls never clip) */}
      <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-0.5 overflow-y-auto overflow-x-hidden py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {visibleDomains.map((domain, index) => {
          const Icon = domain.icon
          const isActive = activeDomain === domain.id && sidebarOpen
          const isCurrentDomain = activeDomain === domain.id
          const badge = getDomainBadge(domain.id)
          const label = domain.id === 'overview' ? 'Overview' : domain.title

          return (
            <div key={domain.id} className="flex w-full shrink-0 flex-col items-center">
              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null)
                  onSelectDomain(domain.id)
                }}
                title={label}
                aria-label={label}
                aria-pressed={isActive}
                className={cn(
                  'relative flex h-9 w-full shrink-0 items-center justify-center transition-colors lg:h-10',
                  isActive
                    ? 'text-[var(--color-chrome-ink)] before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-r before:bg-[var(--color-chrome-accent)]'
                    : isCurrentDomain
                      ? 'text-[var(--color-chrome-accent)] hover:text-[var(--color-chrome-ink)]'
                      : 'text-[var(--color-chrome-muted)] hover:text-[var(--color-chrome-ink)]'
                )}
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />

                {badge.warn ? (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1 right-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#F59E0B] text-[#0F2744]"
                  >
                    <AlertTriangle className="h-2.5 w-2.5" />
                  </span>
                ) : badge.count && badge.count > 0 ? (
                  <span className="absolute bottom-1 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-chrome-pill)] px-1 text-[9px] font-bold leading-none text-white tabular-nums">
                    {badge.count > 99 ? '99+' : badge.count}
                  </span>
                ) : null}
              </button>

              {/* Place Quick Find magnifying glass right below Overview (matching VS Code slot #2) */}
              {index === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenPopover(null)
                    onOpenQuickFind()
                  }}
                  title="Quick Find (Ctrl+K)"
                  aria-label="Quick Find"
                  className="relative flex h-9 w-full shrink-0 items-center justify-center text-[var(--color-chrome-muted)] transition-colors hover:text-[var(--color-chrome-ink)] lg:h-10"
                >
                  <Search className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              )}
            </div>
          )
        })}
      </div>

      {/* Bottom Pinned Icons: AI, Overflow, Account, Settings */}
      <div className="relative flex w-full shrink-0 flex-col items-center gap-0.5 border-t border-[var(--color-chrome-border)] pt-1">
        {isNavEnabled('ai-assistant') && (
          <button
            type="button"
            onClick={() => {
              setOpenPopover(null)
              onOpenAiDrawer()
            }}
            title="elshad.ai Assistant"
            aria-label="Open elshad.ai Assistant"
            aria-pressed={aiDrawerOpen}
            className={cn(
              'relative flex h-9 w-full items-center justify-center transition-colors',
              aiDrawerOpen
                ? 'text-[var(--color-chrome-accent)] before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-r before:bg-[var(--color-chrome-accent)]'
                : 'text-[var(--color-chrome-muted)] hover:text-[var(--color-chrome-ink)]'
            )}
          >
            <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setOpenPopover((prev) => (prev === 'more' ? null : 'more'))}
          title="All Modules & Quick Actions"
          aria-label="More navigation options"
          aria-expanded={openPopover === 'more'}
          className={cn(
            'flex h-8 w-full items-center justify-center transition-colors',
            openPopover === 'more'
              ? 'text-[var(--color-chrome-ink)]'
              : 'text-[var(--color-chrome-muted)] hover:text-[var(--color-chrome-ink)]'
          )}
        >
          <MoreHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => setOpenPopover((prev) => (prev === 'account' ? null : 'account'))}
          title={`${school.adminName} · ${school.adminRole}`}
          aria-label="Account & Institution Switcher"
          aria-expanded={openPopover === 'account'}
          className="relative flex h-10 w-full items-center justify-center transition-colors hover:bg-[var(--color-chrome-hover)]"
        >
          <AdminAvatar className="h-7 w-7 ring-1 ring-[var(--color-chrome-border)]" />
          {totalReminders > 0 && (
            <span className="absolute bottom-1 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-chrome-pill)] px-1 text-[9px] font-bold leading-none text-white tabular-nums">
              {totalReminders > 99 ? '99+' : totalReminders}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setOpenPopover((prev) => (prev === 'settings' ? null : 'settings'))}
          title="Manage & Settings"
          aria-label="Manage and settings"
          aria-expanded={openPopover === 'settings'}
          className={cn(
            'flex h-9 w-full items-center justify-center transition-colors',
            openPopover === 'settings'
              ? 'text-[var(--color-chrome-ink)]'
              : 'text-[var(--color-chrome-muted)] hover:text-[var(--color-chrome-ink)]'
          )}
        >
          <Settings className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>

        {/* Overflow Popover */}
        {openPopover === 'more' && (
          <div className="absolute bottom-24 left-full z-50 ml-1.5 max-h-[70vh] w-60 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] py-1.5 text-[var(--color-ink)] shadow-2xl">
            <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
              Quick Jump
            </p>
            {visibleDomains.flatMap((domain) =>
              domain.navIds
                .filter((id) => isNavEnabled(id))
                .map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setOpenPopover(null)
                      onNavigate(id)
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-[var(--color-ink)] hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
                  >
                    <span className="truncate">{getDynamicNavLabel(id, terms, ecMode)}</span>
                    <span className="text-[10px] text-[var(--color-muted)]">{domain.shortLabel}</span>
                  </button>
                ))
            )}
          </div>
        )}

        {/* Account Popover */}
        {openPopover === 'account' && (
          <div className="absolute bottom-11 left-full z-50 ml-1.5 w-64 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] py-1.5 text-[var(--color-ink)] shadow-2xl">
            <div className="border-b border-[var(--color-border-subtle)] px-3 py-2">
              <p className="truncate text-xs font-semibold text-[var(--color-ink)]">
                {session?.full_name || school.adminName}
              </p>
              <p className="truncate text-[11px] text-[var(--color-muted)]">
                {school.adminRole} · {school.schoolName}
              </p>
            </div>

            <div className="py-1">
              <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                Switch Institution
              </p>
              {tenants.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setOpenPopover(null)
                    switchSchool(t.id)
                    onNavigate('dashboard')
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Building2 className="h-3.5 w-3.5 shrink-0 text-[var(--color-muted)]" />
                    <span className="truncate">{t.schoolName}</span>
                  </span>
                  {t.id === school.id && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" />
                  )}
                </button>
              ))}
            </div>

            <div className="border-t border-[var(--color-border-subtle)] pt-1">
              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null)
                  onNavigate('my-institution')
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
              >
                <Building2 className="h-3.5 w-3.5 text-[var(--color-muted)]" />
                <span>My Institution Profile</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null)
                  onLogout()
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out / Switch User</span>
              </button>
            </div>
          </div>
        )}

        {/* Settings Popover */}
        {openPopover === 'settings' && (
          <div className="absolute bottom-1 left-full z-50 ml-1.5 w-60 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] py-1.5 text-[var(--color-ink)] shadow-2xl">
            <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
              Settings &amp; Setup
            </p>
            <button
              type="button"
              onClick={() => {
                setOpenPopover(null)
                onNavigate('website-setting')
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
            >
              <Settings className="h-3.5 w-3.5 text-[var(--color-muted)]" />
              <span>All Institution Settings...</span>
            </button>
            {onOpenGlobalSetup && (
              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null)
                  onOpenGlobalSetup()
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--color-muted)]" />
                <span>Global School Setup...</span>
              </button>
            )}
            <div className="my-1 border-t border-[var(--color-border-subtle)]" />
            <button
              type="button"
              onClick={() => {
                setOpenPopover(null)
                onNavigate('website-setting', { settingsTab: 'branding' })
              }}
              className="flex w-full items-center px-3 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
            >
              Branding &amp; Theme
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenPopover(null)
                onNavigate('website-setting', { settingsTab: 'academic' })
              }}
              className="flex w-full items-center px-3 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
            >
              Academic &amp; ID Policy
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenPopover(null)
                onNavigate('website-setting', { settingsTab: 'roles' })
              }}
              className="flex w-full items-center px-3 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
            >
              Users &amp; Roles
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenPopover(null)
                onNavigate('website-setting', { settingsTab: 'ai' })
              }}
              className="flex w-full items-center px-3 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
            >
              elshad.ai Preferences
            </button>
            <div className="my-1 border-t border-[var(--color-border-subtle)]" />
            <button
              type="button"
              onClick={() => {
                setOpenPopover(null)
                onOpenShortcuts()
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
            >
              <Keyboard className="h-3.5 w-3.5 text-[var(--color-muted)]" />
              <span>Keyboard Shortcuts</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  )
}
