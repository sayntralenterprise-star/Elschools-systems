import { useEffect, useMemo, useRef, useState } from 'react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import {
  AppWindow,
  ArrowLeft,
  ArrowRight,
  Check,
  Columns2,
  Copy,
  ExternalLink,
  Maximize2,
  Menu,
  Minus,
  Moon,
  MoreHorizontal,
  PanelLeft,
  PanelRight,
  Search,
  Sparkles,
  Square,
  Sun,
  X,
} from 'lucide-react'
import { SchoolBrandMark } from '@/components/Avatars'
import type { MdiWindowMode } from '@/components/MdiWindowFrame'
import type { NavigationOptions } from '@/components/Topbar'
import {
  WORKSPACE_OPTIONS,
  getDynamicNavLabel,
  type DesktopCapacitySummary,
  type DesktopFloatingWindowSummary,
} from '@/components/workbench/workbenchConfig'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { SidebarItemId } from '@/data/mockAttendance'
import {
  WORKSPACE_DISPLAY_NAMES,
  isEarlyChildhoodMode,
  resolveActiveWorkspace,
  type ActiveWorkspaceId,
} from '@/data/moduleRegistry'
import { THEME_MODES } from '@/data/schoolPresets'
import { isTauriRuntime } from '@/services/empBridge'
import { cn } from '@/lib/utils'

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

interface TopCommandBarProps {
  activeNav: SidebarItemId
  openWindows: SidebarItemId[]
  minimizedWindows: SidebarItemId[]
  floatingWindows: DesktopFloatingWindowSummary[]
  windowMode: MdiWindowMode
  sidebarOpen: boolean
  showOpenWindowsBar: boolean
  canGoBack: boolean
  canGoForward: boolean
  canTileSplit: boolean
  allMinimized: boolean
  aiDrawerOpen: boolean
  capacity: DesktopCapacitySummary
  onGoBack: () => void
  onGoForward: () => void
  onNavigate: (id: SidebarItemId, options?: NavigationOptions) => void
  onToggleSidebar: () => void
  onOpenMobileMenu: () => void
  onOpenQuickFind: () => void
  onOpenAiDrawer: () => void
  onOpenGlobalSetup?: () => void
  onReplayWelcome?: () => void
  onStartWalkthrough?: () => void
  onOpenShortcuts: () => void
  onOpenAbout: () => void
  onToggleOpenWindowsBar: () => void
  onSetWindowMode: (mode: MdiWindowMode) => void
  onMinimizeWindow: (id: SidebarItemId) => void
  onRestoreAllMinimized: () => void
  onCloseWindow: (id: SidebarItemId) => void
  onCloseOtherWindows: () => void
  onOpenFloatingModuleWindow?: (id: SidebarItemId) => void
  onFocusFloatingWindow?: (id: string) => void
  onCloseAllFloatingWindows?: () => void
  onLogout: () => void
  onNotice: (message: string) => void
}

export function TopCommandBar({
  activeNav,
  openWindows,
  minimizedWindows,
  floatingWindows,
  windowMode,
  sidebarOpen,
  showOpenWindowsBar,
  canGoBack,
  canGoForward,
  canTileSplit,
  allMinimized,
  aiDrawerOpen,
  capacity,
  onGoBack,
  onGoForward,
  onNavigate,
  onToggleSidebar,
  onOpenMobileMenu,
  onOpenQuickFind,
  onOpenAiDrawer,
  onOpenGlobalSetup,
  onReplayWelcome,
  onStartWalkthrough,
  onOpenShortcuts,
  onOpenAbout,
  onToggleOpenWindowsBar,
  onSetWindowMode,
  onMinimizeWindow,
  onRestoreAllMinimized,
  onCloseWindow,
  onCloseOtherWindows,
  onOpenFloatingModuleWindow,
  onFocusFloatingWindow,
  onCloseAllFloatingWindows,
  onLogout,
  onNotice,
}: TopCommandBarProps) {
  const {
    school,
    terms,
    tenants,
    themeMode,
    setThemeMode,
    switchSchool,
    setActiveLevelFilter,
    isEmbedMode,
    isEmbedLockedByUrl,
    setEmbedMode,
  } = useSchoolConfig()

  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [barWidth, setBarWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  )

  const barRef = useRef<HTMLElement>(null)

  const ecMode = isEarlyChildhoodMode(school.editionScope, school.activeLevelFilter)
  const activeWorkspace = resolveActiveWorkspace(school.editionScope, school.activeLevelFilter)
  const editionTitle = `${WORKSPACE_DISPLAY_NAMES[activeWorkspace]} Edition`

  useEffect(() => {
    const el = barRef.current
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
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenuId(null)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null)
      }
    }
    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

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

  const handleNativeMinimize = () => {
    if (isTauriRuntime()) {
      void getCurrentWindow().minimize()
      return
    }
    onMinimizeWindow(activeNav)
  }

  const handleNativeMaximizeToggle = () => {
    if (isTauriRuntime()) {
      void getCurrentWindow().toggleMaximize()
      return
    }
    handleToggleFullscreen()
  }

  const handleNativeClose = () => {
    if (isTauriRuntime()) {
      void getCurrentWindow().close()
      return
    }
    onLogout()
  }

  const menus = useMemo<MenuDefinition[]>(() => {
    const closeAnd = (fn: () => void) => () => {
      setOpenMenuId(null)
      fn()
    }
    const visibleCount = openWindows.filter((id) => !minimizedWindows.includes(id)).length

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
          ...(onOpenGlobalSetup
            ? [
                {
                  kind: 'action' as const,
                  id: 'file-global-setup',
                  label: 'Global School Setup...',
                  onSelect: closeAnd(onOpenGlobalSetup),
                },
              ]
            : []),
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
            onSelect: closeAnd(onOpenQuickFind),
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
          {
            kind: 'action',
            id: 'edit-all-settings',
            label: 'All Institution Settings...',
            checked: activeNav === 'website-setting',
            onSelect: closeAnd(() => onNavigate('website-setting')),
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
            id: 'view-sidebar',
            label: 'Primary Side Bar',
            shortcut: 'Ctrl+B',
            checked: sidebarOpen,
            onSelect: closeAnd(onToggleSidebar),
          },
          {
            kind: 'action',
            id: 'view-windows-bar',
            label: 'Open Tabs Bar',
            checked: showOpenWindowsBar,
            onSelect: closeAnd(onToggleOpenWindowsBar),
          },
          {
            kind: 'action',
            id: 'view-ai-drawer',
            label: 'elshad.ai Chat Panel',
            checked: aiDrawerOpen,
            onSelect: closeAnd(onOpenAiDrawer),
          },
          { kind: 'separator', id: 'sep-view-theme' },
          ...THEME_MODES.map((t) => ({
            kind: 'action' as const,
            id: `view-theme-${t.id}`,
            label: `Theme: ${t.name}`,
            checked: themeMode === t.id,
            onSelect: closeAnd(() => {
              setThemeMode(t.id)
              onNotice(`Theme switched to ${t.name}.`)
            }),
          })),
          ...viewLevelItems,
        ],
      },
      {
        id: 'window',
        label: 'Window',
        items: [
          {
            kind: 'action',
            id: 'win-mode-maximized',
            label: 'Maximize Workspace',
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
            label: 'Split Side-by-Side (2 Views)',
            checked: windowMode === 'tile-vertical',
            disabled: visibleCount < 2,
            onSelect: closeAnd(() => onSetWindowMode('tile-vertical')),
          },
          { kind: 'separator', id: 'sep-win-0' },
          {
            kind: 'action',
            id: 'win-minimize-current',
            label: 'Minimize Active View',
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
            label: 'Close Active View',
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
            onSelect: closeAnd(onOpenShortcuts),
          },
          {
            kind: 'action',
            id: 'help-licence',
            label: `Licence & Capacity (${capacity.activeStudents}/${capacity.capacityLimit})`,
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
            onSelect: closeAnd(onOpenAbout),
          },
        ],
      },
    ]
  }, [
    activeNav,
    activeWorkspace,
    aiDrawerOpen,
    capacity.activeStudents,
    capacity.capacityLimit,
    ecMode,
    editionTitle,
    floatingWindows,
    minimizedWindows,
    onCloseAllFloatingWindows,
    onCloseOtherWindows,
    onCloseWindow,
    onFocusFloatingWindow,
    onLogout,
    onMinimizeWindow,
    onNavigate,
    onNotice,
    onOpenAbout,
    onOpenAiDrawer,
    onOpenFloatingModuleWindow,
    onOpenGlobalSetup,
    onOpenQuickFind,
    onOpenShortcuts,
    onReplayWelcome,
    onRestoreAllMinimized,
    onSetWindowMode,
    onStartWalkthrough,
    onToggleOpenWindowsBar,
    onToggleSidebar,
    openWindows,
    school,
    setActiveLevelFilter,
    showOpenWindowsBar,
    sidebarOpen,
    switchSchool,
    tenants,
    terms,
    windowMode,
  ])

  const overflowMenuIds = useMemo(() => {
    if (barWidth >= 1020) return new Set<string>()
    if (barWidth >= 820) return new Set<string>(['window', 'help'])
    if (barWidth >= 640) return new Set<string>(['edit', 'view', 'window', 'help'])
    return new Set<string>(menus.map((m) => m.id))
  }, [barWidth, menus])

  const visibleMenus = menus.filter((m) => !overflowMenuIds.has(m.id))
  const overflowMenus = menus.filter((m) => overflowMenuIds.has(m.id))

  return (
    <header
      ref={barRef}
      data-tauri-drag-region
      aria-label="Workbench command and title bar"
      className="no-print relative z-50 flex h-9 shrink-0 select-none items-center justify-between gap-2 border-b border-[var(--color-chrome-border)] bg-[var(--color-chrome)] px-2.5 text-[var(--color-chrome-ink)]"
    >
      {/* Left: Mobile Drawer Trigger, App Mark, Compact Menus, Back/Forward History */}
      <div className="flex min-w-0 shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation sidebar"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--color-chrome-body)] transition-colors hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)] lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          title={`${school.schoolName} · ${editionTitle}`}
          className="flex shrink-0 items-center gap-1.5 rounded px-1 py-0.5 transition-colors hover:bg-[var(--color-chrome-hover)]"
        >
          <SchoolBrandMark
            shortCode={school.shortCode}
            logoUrl={school.logoUrl}
            schoolName={school.schoolName}
            className="h-5 w-5"
          />
          <span className="hidden text-[11px] font-bold tracking-tight text-[var(--color-chrome-ink)] sm:inline">
            {school.shortCode}
          </span>
        </button>

        {!isEmbedMode && (
          <nav aria-label="Application menu bar" className="hidden items-center gap-0.5 sm:flex">
            {visibleMenus.map((menu) => {
              const isOpen = openMenuId === menu.id
              return (
                <div key={menu.id} className="relative shrink-0">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    onClick={() => setOpenMenuId((prev) => (prev === menu.id ? null : menu.id))}
                    onMouseEnter={() => {
                      if (openMenuId && openMenuId !== menu.id) setOpenMenuId(menu.id)
                    }}
                    className={cn(
                      'rounded-[4px] px-1.5 py-1 text-[11px] leading-none transition-colors',
                      isOpen
                        ? 'bg-[var(--color-chrome-elevated)] font-medium text-[var(--color-chrome-ink)]'
                        : 'text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
                    )}
                  >
                    {menu.label}
                  </button>

                  {isOpen && (
                    <div
                      role="menu"
                      aria-label={`${menu.label} menu`}
                      className="absolute left-0 top-full z-50 mt-1 min-w-[230px] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] py-1 text-[var(--color-ink)] shadow-xl"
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
                  aria-label="More application menus"
                  title="More menus"
                  onClick={() =>
                    setOpenMenuId((prev) => (prev === '__overflow__' ? null : '__overflow__'))
                  }
                  className={cn(
                    'inline-flex h-6 w-6 items-center justify-center rounded-[4px] transition-colors',
                    openMenuId === '__overflow__'
                      ? 'bg-[var(--color-chrome-elevated)] text-[var(--color-chrome-ink)]'
                      : 'text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
                  )}
                >
                  <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                {openMenuId === '__overflow__' && (
                  <div
                    role="menu"
                    aria-label="More application menus"
                    className="absolute left-0 top-full z-50 mt-1 max-h-[70vh] min-w-[240px] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] py-1.5 text-[var(--color-ink)] shadow-xl"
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
          </nav>
        )}

        <div className="hidden items-center gap-0.5 pl-1 md:flex">
          <button
            type="button"
            disabled={!canGoBack}
            onClick={onGoBack}
            title="Go Back (Alt+Left)"
            aria-label="Go back"
            className={cn(
              'inline-flex h-6 w-6 items-center justify-center rounded transition-colors',
              canGoBack
                ? 'text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
                : 'cursor-not-allowed text-[var(--color-chrome-muted)] opacity-40'
            )}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={onGoForward}
            title="Go Forward (Alt+Right)"
            aria-label="Go forward"
            className={cn(
              'inline-flex h-6 w-6 items-center justify-center rounded transition-colors',
              canGoForward
                ? 'text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
                : 'cursor-not-allowed text-[var(--color-chrome-muted)] opacity-40'
            )}
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Center: VS Code-style Command / Quick Find Pill + elshad.ai Chat Toggle */}
      <div
        data-tauri-drag-region
        className="flex min-w-0 flex-1 items-center justify-center gap-1.5 px-1"
      >
        <button
          type="button"
          onClick={onOpenQuickFind}
          title="Quick Find module or learner (Ctrl+K)"
          aria-label="Quick Find (Ctrl+K)"
          className="flex h-6 w-full max-w-[380px] min-w-0 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-chrome-border)] bg-[var(--color-chrome-elevated)] px-2.5 text-[11px] text-[var(--color-chrome-ink)] transition-colors hover:border-[var(--color-chrome-accent)]"
        >
          <Search className="h-3 w-3 shrink-0 text-[var(--color-chrome-accent)]" aria-hidden="true" />
          <span className="truncate font-medium">{school.schoolName}</span>
          <span className="hidden shrink-0 rounded bg-[var(--color-chrome-subtle)] px-1.5 py-0.2 font-mono text-[10px] text-[var(--color-chrome-muted)] sm:inline">
            Ctrl+K
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenAiDrawer}
          title="Open elshad.ai Assistant"
          aria-label="Toggle elshad.ai chat slide-out"
          aria-pressed={aiDrawerOpen}
          className={cn(
            'inline-flex h-6 shrink-0 items-center gap-1 rounded-[var(--radius-md)] border px-2 text-[11px] font-medium transition-colors',
            aiDrawerOpen
              ? 'border-[var(--color-chrome-accent)] bg-[var(--color-chrome-elevated)] text-[var(--color-chrome-ink)]'
              : 'border-[var(--color-chrome-border)] bg-[var(--color-chrome-subtle)] text-[var(--color-chrome-accent)] hover:bg-[var(--color-chrome-elevated)] hover:text-[var(--color-chrome-ink)]'
          )}
        >
          <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">elshad.ai</span>
        </button>
      </div>

      {/* Right: Edition Switcher, Layout Toggles, & Window Controls */}
      <div className="flex shrink-0 items-center gap-1">
        {isEmbedMode && !isEmbedLockedByUrl && (
          <button
            type="button"
            onClick={() => setEmbedMode(false)}
            className="inline-flex h-6 items-center gap-1 rounded-full border border-[var(--color-chrome-border)] bg-[var(--color-chrome-elevated)] px-2 text-[10px] font-semibold text-[var(--color-chrome-ink)] hover:bg-[var(--color-chrome-hover)]"
          >
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
            <span className="hidden sm:inline">Exit Embed</span>
          </button>
        )}

        {!isEmbedMode && school.editionScope === 'institution_suite' && (
          <select
            aria-label="Switch edition"
            value={activeWorkspace}
            onChange={(e) => {
              setActiveLevelFilter(e.target.value as ActiveWorkspaceId)
              onNavigate('dashboard')
            }}
            className="hidden h-6 rounded-[var(--radius-sm)] border border-[var(--color-chrome-border)] bg-[var(--color-chrome-elevated)] px-1.5 text-[11px] font-medium text-[var(--color-chrome-ink)] focus:border-[var(--color-chrome-accent)] focus:outline-none xl:inline-flex"
          >
            {WORKSPACE_OPTIONS.map((ws) => (
              <option key={ws.id} value={ws.id} className="bg-[var(--color-chrome)] text-[var(--color-chrome-ink)]">
                {ws.label}
              </option>
            ))}
          </select>
        )}

        {/* Quick Theme Toggle (Daylight Crisp <-> Midnight Dimmed) */}
        <button
          type="button"
          onClick={() => {
            const next = themeMode === 'github-dark-dimmed' ? 'github-light' : 'github-dark-dimmed'
            setThemeMode(next)
            onNotice(
              `Theme switched to ${next === 'github-dark-dimmed' ? 'Midnight Dimmed' : 'Daylight Crisp'}.`
            )
          }}
          title={
            themeMode === 'github-dark-dimmed'
              ? 'Switch to Daylight Crisp theme'
              : 'Switch to Midnight Dimmed theme'
          }
          aria-label="Toggle Daylight Crisp / Midnight Dimmed theme"
          className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--color-chrome-body)] transition-colors hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]"
        >
          {themeMode === 'github-dark-dimmed' ? (
            <Sun className="h-3.5 w-3.5 text-[#c69026]" aria-hidden="true" />
          ) : (
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        {/* Workbench Layout Toggles (inspired by VS Code top-right panel icons) */}
        <div className="hidden items-center gap-0.5 border-l border-[var(--color-chrome-border)] pl-1.5 sm:flex">
          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarOpen ? 'Hide Primary Side Bar (Ctrl+B)' : 'Show Primary Side Bar (Ctrl+B)'}
            aria-label="Toggle primary side bar"
            aria-pressed={sidebarOpen}
            className={cn(
              'hidden h-6 w-6 items-center justify-center rounded transition-colors lg:inline-flex',
              sidebarOpen
                ? 'bg-[var(--color-chrome-elevated)] text-[var(--color-chrome-accent)]'
                : 'text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
            )}
          >
            <PanelLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleOpenWindowsBar}
            title={showOpenWindowsBar ? 'Hide Open Tabs Strip' : 'Show Open Tabs Strip'}
            aria-label="Toggle open tabs strip"
            aria-pressed={showOpenWindowsBar}
            className={cn(
              'inline-flex h-6 w-6 items-center justify-center rounded transition-colors',
              showOpenWindowsBar
                ? 'bg-[var(--color-chrome-elevated)] text-[var(--color-chrome-accent)]'
                : 'text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
            )}
          >
            <AppWindow className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!canTileSplit}
            onClick={() =>
              onSetWindowMode(windowMode === 'tile-vertical' ? 'maximized' : 'tile-vertical')
            }
            title={
              canTileSplit
                ? windowMode === 'tile-vertical'
                  ? 'Exit Side-by-Side Split'
                  : 'Split 2 Views Side-by-Side'
                : 'Open at least 2 views to split side-by-side'
            }
            aria-label="Split two views side-by-side"
            className={cn(
              'inline-flex h-6 w-6 items-center justify-center rounded transition-colors',
              !canTileSplit
                ? 'cursor-not-allowed text-[var(--color-chrome-muted)] opacity-40'
                : windowMode === 'tile-vertical'
                  ? 'bg-[var(--color-chrome-pill)] text-white'
                  : 'text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
            )}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenAiDrawer}
            title="Toggle elshad.ai Slide-Out Panel"
            aria-label="Toggle elshad.ai slide-out panel"
            aria-pressed={aiDrawerOpen}
            className={cn(
              'inline-flex h-6 w-6 items-center justify-center rounded transition-colors',
              aiDrawerOpen
                ? 'bg-[var(--color-chrome-elevated)] text-[var(--color-chrome-accent)]'
                : 'text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
            )}
          >
            <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onSetWindowMode(windowMode === 'maximized' ? 'restored' : 'maximized')}
            title={
              windowMode === 'maximized' ? 'Restore Framed MDI Window' : 'Maximize Active Workspace'
            }
            aria-label={
              windowMode === 'maximized' ? 'Restore framed MDI window' : 'Maximize active workspace'
            }
            className="hidden h-6 w-6 items-center justify-center rounded text-[var(--color-chrome-body)] transition-colors hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)] md:inline-flex"
          >
            {windowMode === 'maximized' ? (
              <Copy className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Square className="h-3 w-3" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Native-Style Window Actions */}
        {!isEmbedMode && (
          <div className="flex items-center gap-0.5 border-l border-[var(--color-chrome-border)] pl-1">
            <button
              type="button"
              disabled={!isTauriRuntime() && allMinimized}
              onClick={handleNativeMinimize}
              title={isTauriRuntime() ? 'Minimize Window' : 'Minimize Active View'}
              aria-label={isTauriRuntime() ? 'Minimize window' : 'Minimize active view'}
              className={cn(
                'inline-flex h-6 w-6 items-center justify-center rounded transition-colors',
                !isTauriRuntime() && allMinimized
                  ? 'cursor-not-allowed text-[var(--color-chrome-muted)] opacity-40'
                  : 'text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
              )}
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNativeMaximizeToggle}
              title={isTauriRuntime() ? 'Maximize / Restore Window' : 'Toggle Fullscreen'}
              aria-label={isTauriRuntime() ? 'Maximize or restore window' : 'Toggle fullscreen'}
              className="hidden h-6 w-6 items-center justify-center rounded text-[var(--color-chrome-body)] transition-colors hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)] sm:inline-flex"
            >
              <Maximize2 className="h-3 w-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNativeClose}
              title={isTauriRuntime() ? 'Close Application' : 'Sign Out / Lock Session'}
              aria-label={isTauriRuntime() ? 'Close application' : 'Sign out'}
              className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--color-chrome-body)] transition-colors hover:bg-[#DC2626] hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
