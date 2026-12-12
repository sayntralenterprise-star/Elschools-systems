import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Bell,
  Clock,
  Database,
  GitBranch,
  Sparkles,
} from 'lucide-react'
import type { MdiWindowMode } from '@/components/MdiWindowFrame'
import type { NavigationOptions } from '@/components/Topbar'
import {
  REMINDER_DOT_CLASS,
  type DesktopCapacitySummary,
  type DesktopReminderItem,
} from '@/components/workbench/workbenchConfig'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { SidebarItemId } from '@/data/mockAttendance'
import {
  WORKSPACE_DISPLAY_NAMES,
  resolveActiveWorkspace,
  type EnabledModulesMap,
} from '@/data/moduleRegistry'
import { cn } from '@/lib/utils'

interface StatusBarProps {
  enabledModules: EnabledModulesMap
  reminders: DesktopReminderItem[]
  capacity: DesktopCapacitySummary
  windowMode: MdiWindowMode
  aiDrawerOpen: boolean
  onNavigate: (id: SidebarItemId, options?: NavigationOptions) => void
  onOpenAiDrawer: () => void
  onNotice: (message: string) => void
}

export function StatusBar({
  enabledModules,
  reminders,
  capacity,
  windowMode,
  aiDrawerOpen,
  onNavigate,
  onOpenAiDrawer,
  onNotice,
}: StatusBarProps) {
  const { school } = useSchoolConfig()
  const [remindersOpen, setRemindersOpen] = useState(false)
  const barRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setRemindersOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRemindersOpen(false)
    }
    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const activeWorkspace = resolveActiveWorkspace(school.editionScope, school.activeLevelFilter)
  const editionTitle = WORKSPACE_DISPLAY_NAMES[activeWorkspace]
  const activeRemindersCount = reminders.reduce((sum, r) => sum + r.count, 0)
  const isCapBlocked = capacity.capacityStatus === 'blocked_over_110'
  const isCapWarn = capacity.capacityStatus !== 'ok'

  const windowModeLabel =
    windowMode === 'tile-vertical'
      ? 'Split View'
      : windowMode === 'restored'
        ? 'Framed'
        : 'Maximized'

  const handleOpenNotices = () => {
    if (!enabledModules.communication) {
      onNotice('Communication module is disabled. Enable it in Settings to view notices.')
      return
    }
    onNavigate('messaging', { commTab: 'notices' })
  }

  return (
    <footer
      ref={barRef}
      aria-label="Workbench status bar"
      className="no-print relative z-40 flex h-6 shrink-0 select-none items-center justify-between gap-2 border-t border-[var(--color-chrome-border)] bg-[var(--color-chrome)] px-2.5 text-[11px] text-[var(--color-chrome-body)]"
    >
      {/* Left Cluster: School/Edition, Pending Action Reminders, SQLite & Licence */}
      <div className="flex min-w-0 items-center gap-1">
        <button
          type="button"
          onClick={() => onNavigate('my-institution')}
          title={`${school.schoolName} · ${editionTitle} Edition`}
          className="inline-flex h-5 max-w-[190px] items-center gap-1 rounded px-1.5 font-medium text-[var(--color-chrome-ink)] transition-colors hover:bg-[var(--color-chrome-hover)]"
        >
          <GitBranch className="h-3 w-3 shrink-0 text-[var(--color-chrome-accent)]" aria-hidden="true" />
          <span className="truncate">
            {school.shortCode} · {editionTitle}
          </span>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setRemindersOpen((prev) => !prev)}
            aria-expanded={remindersOpen}
            aria-label={`Action reminders (${activeRemindersCount})`}
            title="School Action Reminders"
            className={cn(
              'inline-flex h-5 items-center gap-1 rounded px-1.5 transition-colors hover:bg-[var(--color-chrome-hover)]',
              remindersOpen && 'bg-[var(--color-chrome-elevated)] text-[var(--color-chrome-ink)]'
            )}
          >
            {activeRemindersCount > 0 ? (
              <AlertTriangle className="h-3 w-3 text-[#FBBF24]" aria-hidden="true" />
            ) : (
              <Clock className="h-3 w-3 text-[#4ADE80]" aria-hidden="true" />
            )}
            <span className="tabular-nums font-medium">{activeRemindersCount}</span>
            <span className="hidden md:inline">Reminders</span>
          </button>

          {remindersOpen && (
            <div className="absolute bottom-full left-0 z-50 mb-1.5 w-72 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-[var(--color-ink)] shadow-2xl">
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

        <button
          type="button"
          onClick={() => onNavigate('platform-ops', { platformTab: 'licensing' })}
          title="Offline-First SQLite Engine & Capacity Licence"
          className="hidden h-5 items-center gap-1.5 rounded px-1.5 transition-colors hover:bg-[var(--color-chrome-hover)] sm:inline-flex"
        >
          <span
            className={cn(
              'h-1.5 w-1.5 shrink-0 rounded-full',
              isCapBlocked ? 'bg-[#EF4444]' : isCapWarn ? 'bg-[#F59E0B]' : 'bg-[#10B981]'
            )}
            aria-hidden="true"
          />
          <Database className="h-3 w-3 text-[var(--color-chrome-muted)]" aria-hidden="true" />
          <span className="hidden lg:inline">{isCapWarn ? 'Cap Alert' : 'SQLite Ready'}</span>
          <span className="tabular-nums text-[var(--color-chrome-muted)]">
            {capacity.activeStudents}/{capacity.capacityLimit}
          </span>
        </button>
      </div>

      {/* Right Cluster: Session/Currency, Layout Mode, elshad.ai, Notices */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => onNavigate('website-setting', { settingsTab: 'academic' })}
          title="Active Session & Currency"
          className="hidden h-5 items-center rounded px-1.5 text-[var(--color-chrome-body)] transition-colors hover:bg-[var(--color-chrome-hover)] sm:inline-flex"
        >
          {school.currentSession} · {school.currencyCode}
        </button>

        <span className="hidden h-5 items-center rounded px-1.5 text-[var(--color-chrome-muted)] md:inline-flex">
          {windowModeLabel}
        </span>

        <button
          type="button"
          onClick={onOpenAiDrawer}
          title="Open elshad.ai Assistant"
          className={cn(
            'inline-flex h-5 items-center gap-1 rounded px-1.5 transition-colors hover:bg-[var(--color-chrome-hover)]',
            aiDrawerOpen ? 'text-[var(--color-chrome-accent)]' : 'text-[var(--color-chrome-body)]'
          )}
        >
          <Sparkles className="h-3 w-3 text-[var(--color-chrome-accent)]" aria-hidden="true" />
          <span className="hidden sm:inline">elshad.ai</span>
        </button>

        <button
          type="button"
          onClick={handleOpenNotices}
          title="School Notices & Circulars"
          aria-label="Open school notices"
          className="inline-flex h-5 items-center gap-1 rounded px-1.5 transition-colors hover:bg-[var(--color-chrome-hover)] hover:text-[var(--color-chrome-ink)]"
        >
          <Bell className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    </footer>
  )
}
