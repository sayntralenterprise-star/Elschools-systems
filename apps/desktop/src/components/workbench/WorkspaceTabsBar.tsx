import { AppWindow, Columns2, ExternalLink, X } from 'lucide-react'
import type { MdiWindowMode } from '@/components/MdiWindowFrame'
import type { NavigationOptions } from '@/components/Topbar'
import {
  NAV_ICON_MAP,
  getDynamicNavLabel,
  type DesktopFloatingWindowSummary,
} from '@/components/workbench/workbenchConfig'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { SidebarItemId } from '@/data/mockAttendance'
import { isEarlyChildhoodMode } from '@/data/moduleRegistry'
import { cn } from '@/lib/utils'

interface WorkspaceTabsBarProps {
  activeNav: SidebarItemId
  openWindows: SidebarItemId[]
  floatingWindows: DesktopFloatingWindowSummary[]
  showOpenWindowsBar: boolean
  windowMode: MdiWindowMode
  canTileSplit: boolean
  onNavigate: (id: SidebarItemId, options?: NavigationOptions) => void
  onCloseWindow: (id: SidebarItemId) => void
  onFocusFloatingWindow?: (id: string) => void
  onCloseFloatingWindow?: (id: string) => void
  onOpenFloatingModuleWindow?: (id: SidebarItemId) => void
  onSetWindowMode: (mode: MdiWindowMode) => void
}

export function WorkspaceTabsBar({
  activeNav,
  openWindows,
  floatingWindows,
  showOpenWindowsBar,
  windowMode,
  canTileSplit,
  onNavigate,
  onCloseWindow,
  onFocusFloatingWindow,
  onCloseFloatingWindow,
  onOpenFloatingModuleWindow,
  onSetWindowMode,
}: WorkspaceTabsBarProps) {
  const { school, terms } = useSchoolConfig()
  const ecMode = isEarlyChildhoodMode(school.editionScope, school.activeLevelFilter)

  if (!showOpenWindowsBar || (openWindows.length <= 1 && floatingWindows.length === 0)) {
    return null
  }

  return (
    <div
      aria-label="Open workspace tabs"
      className="no-print flex h-9 shrink-0 items-stretch justify-between gap-2 border-b border-[var(--color-chrome-border)] bg-[var(--color-chrome-footer)] pr-2"
    >
      <div className="flex h-full min-w-0 flex-1 items-stretch overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {openWindows.map((winId) => {
          const Icon = NAV_ICON_MAP[winId]
          const isActive =
            winId === activeNav && !floatingWindows.some((fw) => fw.isActive && !fw.minimized)
          const label = getDynamicNavLabel(winId, terms, ecMode)

          return (
            <div
              key={winId}
              className={cn(
                'group inline-flex h-full max-w-[190px] shrink-0 items-center gap-1.5 border-r border-[var(--color-chrome-border)] border-t-2 px-3 text-[11px] transition-colors',
                isActive
                  ? 'border-t-[var(--color-accent)] bg-[var(--color-canvas)] font-semibold text-[var(--color-ink)]'
                  : 'border-t-transparent bg-transparent text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
              )}
            >
              <Icon
                className={cn(
                  'h-3.5 w-3.5 shrink-0',
                  isActive ? 'text-[var(--color-accent)]' : 'text-[var(--color-muted)]'
                )}
                aria-hidden="true"
              />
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
                  className="rounded p-0.5 text-[var(--color-muted)] opacity-70 transition-opacity hover:bg-black/10 hover:text-[var(--color-ink)] group-hover:opacity-100"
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
                'group inline-flex h-full max-w-[190px] shrink-0 items-center gap-1.5 border-r border-[var(--color-chrome-border)] border-t-2 px-3 text-[11px] transition-colors',
                fw.isActive && !fw.minimized
                  ? 'border-t-[var(--color-accent)] bg-[var(--color-canvas)] font-semibold text-[var(--color-ink)]'
                  : 'border-t-transparent bg-transparent text-[var(--color-chrome-body)] hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]'
            )}
          >
            <AppWindow className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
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

      {/* Right-aligned workspace tab actions */}
      <div className="flex shrink-0 items-center gap-0.5 self-center pl-1">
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
            'hidden h-6 w-6 items-center justify-center rounded transition-colors sm:inline-flex',
            !canTileSplit
              ? 'cursor-not-allowed text-[var(--color-muted)] opacity-60'
              : windowMode === 'tile-vertical'
                ? 'bg-[var(--color-accent)] text-white'
                : 'text-[var(--color-body)] hover:bg-[var(--color-surface)]/60'
          )}
        >
          <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        {activeNav !== 'dashboard' && onOpenFloatingModuleWindow && (
          <button
            type="button"
            onClick={() => onOpenFloatingModuleWindow(activeNav)}
            title="Pop Out Active View to Floating Window"
            aria-label="Pop out active view"
            className="hidden h-6 w-6 items-center justify-center rounded text-[var(--color-body)] transition-colors hover:bg-black/10 sm:inline-flex"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
