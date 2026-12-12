import { useState } from 'react'
import {
  AppWindow,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import type { NavigationOptions } from '@/components/Topbar'
import {
  NAV_ICON_MAP,
  WORKBENCH_DOMAINS,
  getDynamicNavLabel,
  type DesktopFloatingWindowSummary,
  type DesktopReminderItem,
  type WorkbenchDomainId,
} from '@/components/workbench/workbenchConfig'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { SidebarItemId } from '@/data/mockAttendance'
import {
  WORKSPACE_DISPLAY_NAMES,
  isEarlyChildhoodMode,
  isSidebarItemEnabled,
  resolveActiveWorkspace,
  type EnabledModulesMap,
} from '@/data/moduleRegistry'
import { canAccessNav } from '@/lib/rbac'
import { cn } from '@/lib/utils'
import type { AuthSession } from '@/services/ipc'

interface WorkbenchSidebarProps {
  activeDomain: WorkbenchDomainId
  activeNav: SidebarItemId
  openWindows: SidebarItemId[]
  minimizedWindows: SidebarItemId[]
  floatingWindows: DesktopFloatingWindowSummary[]
  enabledModules: EnabledModulesMap
  reminders: DesktopReminderItem[]
  sidebarOpen: boolean
  mobileOpen: boolean
  session?: AuthSession | null
  onSelectDomain: (domainId: WorkbenchDomainId) => void
  onNavigate: (id: SidebarItemId, options?: NavigationOptions) => void
  onCloseWindow: (id: SidebarItemId) => void
  onFocusFloatingWindow?: (id: string) => void
  onCloseFloatingWindow?: (id: string) => void
  onOpenFloatingModuleWindow?: (id: SidebarItemId) => void
  onCollapseSidebar: () => void
  onCloseMobile: () => void
  onOpenGlobalSetup?: () => void
}

const OVERVIEW_QUICK_IDS: SidebarItemId[] = [
  'students',
  'admission',
  'attendance',
  'exam',
  'fees-collection',
  'staff-hr',
  'reports',
  'website-setting',
]

export function WorkbenchSidebar({
  activeDomain,
  activeNav,
  openWindows,
  minimizedWindows,
  floatingWindows,
  enabledModules,
  reminders,
  sidebarOpen,
  mobileOpen,
  session = null,
  onSelectDomain,
  onNavigate,
  onCloseWindow,
  onFocusFloatingWindow,
  onCloseFloatingWindow,
  onOpenFloatingModuleWindow,
  onCollapseSidebar,
  onCloseMobile,
  onOpenGlobalSetup,
}: WorkbenchSidebarProps) {
  const { school, terms } = useSchoolConfig()
  const [openViewsExpanded, setOpenViewsExpanded] = useState(true)
  const [domainSectionExpanded, setDomainSectionExpanded] = useState(true)
  const [quickLinksExpanded, setQuickLinksExpanded] = useState(true)

  const ecMode = isEarlyChildhoodMode(school.editionScope, school.activeLevelFilter)
  const activeWorkspace = resolveActiveWorkspace(school.editionScope, school.activeLevelFilter)
  const editionSubtitle = `${WORKSPACE_DISPLAY_NAMES[activeWorkspace]} Edition`

  const isNavEnabled = (id: SidebarItemId) =>
    isSidebarItemEnabled(id, enabledModules, school.editionScope, school.activeLevelFilter) &&
    canAccessNav(id, session)

  const currentDomain =
    WORKBENCH_DOMAINS.find((d) => d.id === activeDomain) ?? WORKBENCH_DOMAINS[0]!
  const domainNavItems = currentDomain.navIds.filter((id) => isNavEnabled(id))
  const visibleDomains = WORKBENCH_DOMAINS.filter((d) => d.navIds.some((id) => isNavEnabled(id)))
  const overviewQuickItems = OVERVIEW_QUICK_IDS.filter((id) => isNavEnabled(id))

  const getBadgeForNav = (id: SidebarItemId): number => {
    if (id === 'admission') {
      return reminders.find((r) => r.id === 'pending-admissions')?.count ?? 0
    }
    if (id === 'registration') {
      return reminders.find((r) => r.id === 'admitted-queue')?.count ?? 0
    }
    if (id === 'attendance') {
      return reminders.find((r) => r.id === 'pending-passes')?.count ?? 0
    }
    if (id === 'fees-collection') {
      return reminders.find((r) => r.id === 'fee-balances')?.count ?? 0
    }
    return 0
  }

  const renderSidebarBody = () => (
    <div className="flex h-full flex-col bg-[var(--color-chrome-sidebar)] text-[var(--color-chrome-ink)]">
      {/* Primary Side Bar Header */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[var(--color-chrome-border)] bg-[var(--color-chrome-footer)] px-3">
        <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-[var(--color-chrome-ink)]">
          {currentDomain.title}
        </span>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onCollapseSidebar}
            title="Collapse Side Bar (Ctrl+B)"
            aria-label="Collapse primary side bar"
            className="hidden h-6 w-6 items-center justify-center rounded text-[var(--color-chrome-muted)] transition-colors hover:bg-[var(--color-chrome-elevated)] hover:text-[var(--color-chrome-ink)] lg:inline-flex"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation drawer"
            className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--color-chrome-muted)] transition-colors hover:bg-[var(--color-chrome-elevated)] hover:text-[var(--color-chrome-ink)] lg:hidden"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile Domain Switcher Pills (visible only on < sm where ActivityBar is hidden) */}
      <div className="flex shrink-0 flex-wrap gap-1 border-b border-[var(--color-chrome-border)] px-2.5 py-2 sm:hidden">
        {visibleDomains.map((dom) => {
          const DomIcon = dom.icon
          const selected = dom.id === activeDomain
          return (
            <button
              key={dom.id}
              type="button"
              onClick={() => onSelectDomain(dom.id)}
              className={cn(
                'inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] font-medium transition-colors',
                selected
                  ? 'bg-[var(--color-chrome-elevated)] text-[var(--color-chrome-ink)]'
                  : 'bg-[var(--color-chrome-subtle)] text-[var(--color-chrome-body)] hover:text-[var(--color-chrome-ink)]'
              )}
            >
              <DomIcon className="h-3 w-3 shrink-0 text-[var(--color-chrome-accent)]" aria-hidden="true" />
              <span>{dom.shortLabel}</span>
            </button>
          )
        })}
      </div>

      {/* Scrollable Accordion Sections */}
      <div className="min-h-0 flex-1 overflow-y-auto py-1.5">
        {/* Section 1: Open Views (VS Code-style Open Editors accordion) */}
        {(openWindows.length > 1 || floatingWindows.length > 0) && (
          <div className="border-b border-[var(--color-chrome-border)] pb-1.5">
            <button
              type="button"
              onClick={() => setOpenViewsExpanded((prev) => !prev)}
              aria-expanded={openViewsExpanded}
              className="flex w-full items-center justify-between px-2.5 py-1 text-left text-[10px] font-bold uppercase tracking-wider text-[var(--color-chrome-muted)] hover:bg-[var(--color-chrome-hover)]"
            >
              <span className="flex items-center gap-1">
                {openViewsExpanded ? (
                  <ChevronDown className="h-3 w-3 shrink-0" />
                ) : (
                  <ChevronRight className="h-3 w-3 shrink-0" />
                )}
                <span>Open Views</span>
              </span>
              <span className="rounded bg-[var(--color-chrome-elevated)] px-1.5 py-0.2 text-[9px] text-[var(--color-chrome-accent)] tabular-nums">
                {openWindows.length + floatingWindows.length}
              </span>
            </button>

            {openViewsExpanded && (
              <ul className="mt-0.5 space-y-0.5 px-1.5">
                {openWindows.map((winId) => {
                  const Icon = NAV_ICON_MAP[winId]
                  const isMinimized = minimizedWindows.includes(winId)
                  const isActive =
                    winId === activeNav &&
                    !isMinimized &&
                    !floatingWindows.some((fw) => fw.isActive && !fw.minimized)
                  const label = getDynamicNavLabel(winId, terms, ecMode)

                  return (
                    <li
                      key={winId}
                      className={cn(
                        'group flex items-center justify-between gap-1 rounded-[4px] px-2 py-1 text-xs transition-colors',
                        isActive
                          ? 'bg-[var(--color-chrome-elevated)] font-semibold text-[var(--color-chrome-ink)]'
                          : 'text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(winId)
                          onCloseMobile()
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <Icon
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            isActive ? 'text-[var(--color-chrome-accent)]' : 'text-[var(--color-chrome-muted)]'
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate">{label}</span>
                        {isMinimized && (
                          <span className="shrink-0 text-[9px] text-[var(--color-chrome-muted)]">(Min)</span>
                        )}
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5">
                        {winId !== 'dashboard' && onOpenFloatingModuleWindow && (
                          <button
                            type="button"
                            onClick={() => onOpenFloatingModuleWindow(winId)}
                            title={`Pop out ${label}`}
                            aria-label={`Pop out ${label}`}
                            className="rounded p-0.5 text-[var(--color-chrome-muted)] opacity-0 transition-opacity hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)] group-hover:opacity-100"
                          >
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                        {winId !== 'dashboard' && (
                          <button
                            type="button"
                            onClick={() => onCloseWindow(winId)}
                            title={`Close ${label}`}
                            aria-label={`Close ${label}`}
                            className="rounded p-0.5 text-[var(--color-chrome-muted)] opacity-75 transition-opacity hover:bg-[#DC2626] hover:text-white group-hover:opacity-100"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}

                {floatingWindows.map((fw) => (
                  <li
                    key={fw.id}
                    className={cn(
                      'group flex items-center justify-between gap-1 rounded-[4px] px-2 py-1 text-xs transition-colors',
                      fw.isActive && !fw.minimized
                        ? 'bg-[var(--color-chrome-elevated)] font-semibold text-[var(--color-chrome-ink)]'
                        : 'text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onFocusFloatingWindow?.(fw.id)
                        onCloseMobile()
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <AppWindow className="h-3.5 w-3.5 shrink-0 text-[var(--color-chrome-accent)]" aria-hidden="true" />
                      <span className="truncate">{fw.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCloseFloatingWindow?.(fw.id)}
                      title={`Close ${fw.title}`}
                      aria-label={`Close ${fw.title}`}
                      className="rounded p-0.5 text-[var(--color-chrome-muted)] hover:bg-[#DC2626] hover:text-white"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Section 2: Active Domain Modules */}
        <div className="pt-1.5">
          <button
            type="button"
            onClick={() => setDomainSectionExpanded((prev) => !prev)}
            aria-expanded={domainSectionExpanded}
            className="flex w-full items-center justify-between px-2.5 py-1 text-left text-[10px] font-bold uppercase tracking-wider text-[var(--color-chrome-muted)] hover:bg-[var(--color-chrome-hover)]"
          >
            <span className="flex items-center gap-1">
              {domainSectionExpanded ? (
                <ChevronDown className="h-3 w-3 shrink-0" />
              ) : (
                <ChevronRight className="h-3 w-3 shrink-0" />
              )}
              <span>{currentDomain.title}</span>
            </span>
          </button>

          {domainSectionExpanded && (
            <ul className="mt-0.5 space-y-0.5 px-1.5">
              {domainNavItems.map((id) => {
                const Icon = NAV_ICON_MAP[id]
                const isActive = activeNav === id
                const label = getDynamicNavLabel(id, terms, ecMode)
                const badgeCount = getBadgeForNav(id)

                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(id)
                        onCloseMobile()
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'relative flex w-full items-center justify-between gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] font-medium transition-colors',
                        isActive
                          ? 'bg-[var(--color-chrome-elevated)] font-semibold text-[var(--color-chrome-ink)] before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:rounded-r before:bg-[var(--color-chrome-accent)]'
                          : 'text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            isActive ? 'text-[var(--color-chrome-accent)]' : 'text-[var(--color-chrome-muted)]'
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate">{label}</span>
                      </span>
                      {badgeCount > 0 && (
                        <span className="shrink-0 rounded-full bg-[var(--color-chrome-pill)] px-1.5 py-0.2 text-[10px] font-bold leading-tight text-white tabular-nums">
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {/* Section 3: Quick Access Shortcuts when in Overview */}
        {activeDomain === 'overview' && overviewQuickItems.length > 0 && (
          <div className="mt-2 border-t border-[var(--color-chrome-border)] pt-1.5">
            <button
              type="button"
              onClick={() => setQuickLinksExpanded((prev) => !prev)}
              aria-expanded={quickLinksExpanded}
              className="flex w-full items-center justify-between px-2.5 py-1 text-left text-[10px] font-bold uppercase tracking-wider text-[var(--color-chrome-muted)] hover:bg-[var(--color-chrome-hover)]"
            >
              <span className="flex items-center gap-1">
                {quickLinksExpanded ? (
                  <ChevronDown className="h-3 w-3 shrink-0" />
                ) : (
                  <ChevronRight className="h-3 w-3 shrink-0" />
                )}
                <span>Core Modules</span>
              </span>
            </button>

            {quickLinksExpanded && (
              <ul className="mt-0.5 space-y-0.5 px-1.5">
                {overviewQuickItems.map((id) => {
                  const Icon = NAV_ICON_MAP[id]
                  const isActive = activeNav === id
                  const label = getDynamicNavLabel(id, terms, ecMode)
                  const badgeCount = getBadgeForNav(id)
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(id)
                          onCloseMobile()
                        }}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] font-medium transition-colors',
                          isActive
                            ? 'bg-[var(--color-chrome-elevated)] font-semibold text-[var(--color-chrome-ink)]'
                            : 'text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Icon
                            className={cn(
                              'h-3.5 w-3.5 shrink-0',
                              isActive ? 'text-[var(--color-chrome-accent)]' : 'text-[var(--color-chrome-muted)]'
                            )}
                            aria-hidden="true"
                          />
                          <span className="truncate">{label}</span>
                        </span>
                        {badgeCount > 0 && (
                          <span className="shrink-0 rounded-full bg-[var(--color-chrome-elevated)] px-1.5 py-0.2 text-[10px] font-semibold text-[var(--color-chrome-accent)] tabular-nums">
                            {badgeCount}
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Compact Sidebar Footer */}
      <div className="shrink-0 border-t border-[var(--color-chrome-border)] bg-[var(--color-chrome-footer)] px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[10px] font-medium text-[var(--color-chrome-accent)]">{editionSubtitle}</span>
          {onOpenGlobalSetup && (
            <button
              type="button"
              onClick={() => {
                onOpenGlobalSetup()
                onCloseMobile()
              }}
              title="Open Global School Setup"
              className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-chrome-body)] transition-colors hover:bg-[var(--color-chrome-elevated)] hover:text-[var(--color-chrome-ink)]"
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              <span>Setup</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop Inline Primary Side Bar with inner rounded border */}
      {sidebarOpen && (
        <aside
          aria-label="Primary side bar"
          className="no-print hidden w-[238px] shrink-0 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-chrome-border)] bg-[var(--color-chrome-sidebar)] lg:block"
        >
          {renderSidebarBody()}
        </aside>
      )}

      {/* Responsive Slide-Out Drawer on Mobile / Tablet */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Mobile navigation side bar"
            className="relative z-10 m-1.5 h-[calc(100dvh-0.75rem)] w-[264px] max-w-[85vw] shrink-0 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-chrome-border)] shadow-2xl"
          >
            {renderSidebarBody()}
          </aside>
        </div>
      )}
    </>
  )
}
