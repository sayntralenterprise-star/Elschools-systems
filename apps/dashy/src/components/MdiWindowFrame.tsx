import type { ReactNode } from 'react'
import { AppWindow, Copy, Minus, Square, X } from 'lucide-react'
import type { SidebarItemId } from '@/data/mockAttendance'
import { cn } from '@/lib/utils'

export type MdiWindowMode = 'maximized' | 'restored' | 'tile-vertical'

interface MdiWindowFrameProps {
  title: string
  isActive: boolean
  canClose: boolean
  isMaximized: boolean
  onFocus: () => void
  onMinimize: () => void
  onToggleMaximize: () => void
  onClose: () => void
  children: ReactNode
}

/** QuickBooks Desktop–style MDI child window container with title bar controls and independent scroll. */
export function MdiWindowFrame({
  title,
  isActive,
  canClose,
  isMaximized,
  onFocus,
  onMinimize,
  onToggleMaximize,
  onClose,
  children,
}: MdiWindowFrameProps) {
  return (
    <section
      aria-label={`${title} window`}
      onMouseDown={onFocus}
      className={cn(
        'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[8px] border bg-[var(--color-canvas)] shadow-lg transition-shadow',
        isActive
          ? 'border-[#1B365D]/45 ring-1 ring-[#1B365D]/20'
          : 'border-slate-300 opacity-95'
      )}
    >
      {/* Window Caption Bar */}
      <div
        onDoubleClick={onToggleMaximize}
        className={cn(
          'flex h-9 shrink-0 select-none items-center justify-between gap-2 px-3 text-white transition-colors',
          isActive ? 'bg-[#1B365D]' : 'bg-[#4A6280] text-slate-100'
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <AppWindow className="h-3.5 w-3.5 shrink-0 text-[#7DD3FC]" aria-hidden="true" />
          <span className="truncate text-xs font-semibold tracking-tight">{title}</span>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onMinimize()
            }}
            title={`Minimize ${title}`}
            aria-label={`Minimize ${title}`}
            className="inline-flex h-6 w-6 items-center justify-center rounded text-white/80 transition-colors hover:bg-white/15 hover:text-white"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleMaximize()
            }}
            title={isMaximized ? `Restore ${title}` : `Maximize ${title}`}
            aria-label={isMaximized ? `Restore ${title}` : `Maximize ${title}`}
            className="inline-flex h-6 w-6 items-center justify-center rounded text-white/80 transition-colors hover:bg-white/15 hover:text-white"
          >
            {isMaximized ? (
              <Copy className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Square className="h-3 w-3" aria-hidden="true" />
            )}
          </button>

          {canClose && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onClose()
              }}
              title={`Close ${title}`}
              aria-label={`Close ${title}`}
              className="inline-flex h-6 w-6 items-center justify-center rounded text-white/80 transition-colors hover:bg-[#DC2626] hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Window Workspace Body */}
      <div className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="mx-auto w-full min-w-0 max-w-[1440px] p-4 sm:p-5">{children}</div>
      </div>
    </section>
  )
}

interface MinimizedWindowsDockProps {
  windows: Array<{ id: SidebarItemId; label: string }>
  onRestore: (id: SidebarItemId) => void
  onClose: (id: SidebarItemId) => void
}

/** Bottom dock tray holding minimized MDI child windows for 1-click restore. */
export function MinimizedWindowsDock({
  windows,
  onRestore,
  onClose,
}: MinimizedWindowsDockProps) {
  if (windows.length === 0) return null

  return (
    <div
      aria-label="Minimized windows dock"
      className="no-print flex shrink-0 flex-wrap items-center gap-2 border-t border-[#CBD5E1] bg-[#E2E8F0] px-3 py-1.5"
    >
      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
        Minimized:
      </span>

      {windows.map((win) => (
        <div
          key={win.id}
          className="inline-flex h-7 items-center gap-1 rounded-[4px] bg-[#1B365D] px-2 text-[11px] font-medium text-white shadow-xs"
        >
          <button
            type="button"
            onClick={() => onRestore(win.id)}
            title={`Restore ${win.label}`}
            className="inline-flex items-center gap-1.5 truncate hover:text-[#7DD3FC]"
          >
            <Square className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
            <span className="max-w-[140px] truncate">{win.label}</span>
          </button>
          {win.id !== 'dashboard' && (
            <button
              type="button"
              onClick={() => onClose(win.id)}
              title={`Close ${win.label}`}
              aria-label={`Close ${win.label}`}
              className="rounded p-0.5 text-slate-300 transition-colors hover:bg-[#DC2626] hover:text-white"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
