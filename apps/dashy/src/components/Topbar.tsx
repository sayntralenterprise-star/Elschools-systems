import { useEffect, useRef, useState } from 'react'
import {
  Bell,
  Columns2,
  Compass,
  Copy,
  ExternalLink,
  Mail,
  Menu,
  Minus,
  Search,
  Square,
  User,
  X,
} from 'lucide-react'
import { AdminAvatar } from '@/components/Avatars'
import type { MdiWindowMode } from '@/components/MdiWindowFrame'
import type { PlatformTabId } from '@/components/modules/PlatformOpsModule'
import type { SettingsTabId } from '@/components/modules/SettingsModule'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import { SIDEBAR_ITEMS, type SidebarItemId } from '@/data/mockAttendance'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import { isEarlyChildhoodMode, isSidebarItemEnabled, type EnabledModulesMap } from '@/data/moduleRegistry'
import { cn } from '@/lib/utils'

export interface NavigationOptions {
  studentId?: string
  applicantId?: string
  commTab?: 'notices' | 'broadcast' | 'inquiries'
  settingsTab?: SettingsTabId
  platformTab?: PlatformTabId
  gradingSubject?: string
}

interface TopbarProps {
  activeNav: SidebarItemId
  enabledModules: EnabledModulesMap
  students: ManagedStudent[]
  windowMode: MdiWindowMode
  canTileSplit: boolean
  allMinimized: boolean
  onNavigate: (navId: SidebarItemId, options?: NavigationOptions) => void
  onSetWindowMode: (mode: MdiWindowMode) => void
  onMinimizeWindow: (id: SidebarItemId) => void
  onCloseWindow?: (id: SidebarItemId) => void
  onOpenMobileMenu: () => void
  onQuickActionNotice: (message: string) => void
}

export function Topbar({
  activeNav,
  enabledModules,
  students,
  windowMode,
  canTileSplit,
  allMinimized,
  onNavigate,
  onSetWindowMode,
  onMinimizeWindow,
  onCloseWindow,
  onOpenMobileMenu,
  onQuickActionNotice,
}: TopbarProps) {
  const { school, terms, isEmbedMode, isEmbedLockedByUrl, setEmbedMode } = useSchoolConfig()
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const ecMode = isEarlyChildhoodMode(school.editionScope, school.activeLevelFilter)

  useEffect(() => {
    const handleFocusSearch = () => {
      searchInputRef.current?.focus()
      searchInputRef.current?.select()
    }
    window.addEventListener('emp:focus-search', handleFocusSearch)
    return () => window.removeEventListener('emp:focus-search', handleFocusSearch)
  }, [])

  const getActiveWindowLabel = (id: SidebarItemId): string => {
    if (id === 'dashboard') return ecMode ? 'Early Childhood Home' : 'Home Dashboard'
    if (id === 'registration') return `${terms.learnerSingular} Registration`
    if (id === 'students') return terms.learnerPlural
    if (id === 'academics') return terms.cohortPlural
    if (id === 'staff-hr') return `${terms.instructorPlural} & HR`
    return SIDEBAR_ITEMS.find((item) => item.id === id)?.label ?? id
  }

  const q = query.trim().toLowerCase()
  const matchingModules = q
    ? SIDEBAR_ITEMS.filter(
        (item) =>
          isSidebarItemEnabled(
            item.id,
            enabledModules,
            school.editionScope,
            school.activeLevelFilter
          ) &&
          (item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q))
      ).slice(0, 5)
    : []

  const studentsModuleEnabled = enabledModules.students ?? true
  const matchingStudents =
    q && studentsModuleEnabled
      ? students
          .filter(
            (s) =>
              s.name.toLowerCase().includes(q) ||
              s.studentNumber.toLowerCase().includes(q) ||
              s.department.toLowerCase().includes(q)
          )
          .slice(0, 4)
      : []

  const showPopover = focused && q.length > 0

  const handleOpenMail = () => {
    if (!enabledModules.communication) {
      onQuickActionNotice('Communication module is disabled. Enable it in Settings to view inquiries.')
      return
    }
    onNavigate('messaging', { commTab: 'inquiries' })
  }

  const handleOpenNotices = () => {
    if (!enabledModules.communication) {
      onQuickActionNotice('Communication module is disabled. Enable it in Settings to view notices.')
      return
    }
    onNavigate('messaging', { commTab: 'notices' })
  }

  return (
    <header className="no-print relative z-30 flex h-10 shrink-0 items-center justify-between gap-3 border-b border-[#102542] bg-[#1B365D] px-3 text-white sm:px-4">
      {/* Left: Mobile Drawer Trigger + QuickBooks Active Window Title */}
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-slate-200 hover:bg-white/15 lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <h2 className="truncate text-[13px] font-semibold tracking-tight text-white">
          {getActiveWindowLabel(activeNav)}
        </h2>

        <span className="hidden rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-medium text-slate-200 md:inline-flex">
          {school.currentSession} · {school.currencyCode}
        </span>
      </div>

      {/* Right: Compact Search + Inquiries + Notices + Profile + Window Close */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        {isEmbedMode && !isEmbedLockedByUrl && (
          <button
            type="button"
            onClick={() => setEmbedMode(false)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-white/25"
          >
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
            Exit Embed Preview
          </button>
        )}

        <div className="relative hidden w-48 sm:block lg:w-60">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-300"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 150)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Quick find..."
            aria-label="Global quick search"
            className="h-7 w-full rounded-[4px] bg-white/12 pl-7 pr-6 text-xs text-white placeholder:text-slate-300 focus:bg-white focus:text-[var(--color-ink)] focus:placeholder:text-slate-400 focus:ring-1 focus:ring-[#38BDF8] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-300 hover:text-white"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}

          {showPopover && (
            <div className="absolute right-0 top-8 z-50 w-72 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-[var(--color-ink)] shadow-xl">
              {matchingModules.length === 0 && matchingStudents.length === 0 ? (
                <p className="px-2 py-3 text-center text-xs text-[var(--color-muted)]">
                  No matching pages or {terms.learnerPlural.toLowerCase()}.
                </p>
              ) : (
                <div className="space-y-2">
                  {matchingModules.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                        Modules
                      </p>
                      {matchingModules.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault()
                            onNavigate(item.id)
                            setQuery('')
                            setFocused(false)
                          }}
                          className="flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)]"
                        >
                          <span className="flex items-center gap-2 font-medium text-[var(--color-ink)]">
                            <Compass className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                            {item.label}
                          </span>
                          <span className="text-[10px] text-[var(--color-muted)]">{item.group}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {matchingStudents.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                        {terms.learnerPlural}
                      </p>
                      {matchingStudents.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault()
                            onNavigate('students', { studentId: st.id })
                            setQuery('')
                            setFocused(false)
                          }}
                          className="flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)]"
                        >
                          <span className="flex items-center gap-2 font-medium text-[var(--color-ink)]">
                            <User className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                            {st.name}
                          </span>
                          <span className="text-[10px] text-[var(--color-muted)]">
                            {st.studentNumber}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleOpenMail}
          aria-label="Open parent inquiries (4 unread)"
          title="Parent Inquiries"
          className="relative inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
        >
          <Mail className="h-4 w-4" aria-hidden="true" />
          <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--color-success)] px-1 text-[9px] font-semibold text-white">
            4
          </span>
        </button>

        <button
          type="button"
          onClick={handleOpenNotices}
          aria-label="Open school notices (8 unread)"
          title="School Notices"
          className="relative inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--color-danger)] px-1 text-[9px] font-semibold text-white">
            8
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('my-institution')}
          title="My Institution & Account"
          className="flex items-center gap-2 rounded-[4px] px-1.5 py-0.5 text-right transition-colors hover:bg-white/12"
        >
          <div className="hidden md:block">
            <p className="text-[11px] font-semibold leading-tight text-white">
              {school.adminName}
            </p>
            <p className="text-[10px] leading-tight text-slate-300">{school.adminRole}</p>
          </div>
          <AdminAvatar className="h-7 w-7" />
        </button>

        <div className="hidden h-5 w-px bg-white/15 sm:block" aria-hidden="true" />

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
              'hidden h-7 w-7 items-center justify-center rounded transition-colors sm:inline-flex',
              !canTileSplit
                ? 'cursor-not-allowed text-slate-400/50'
                : windowMode === 'tile-vertical'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-200 hover:bg-white/15 hover:text-white'
            )}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={allMinimized}
            onClick={() => onMinimizeWindow(activeNav)}
            title={`Minimize ${getActiveWindowLabel(activeNav)}`}
            aria-label={`Minimize ${getActiveWindowLabel(activeNav)}`}
            className={cn(
              'inline-flex h-7 w-7 items-center justify-center rounded transition-colors',
              allMinimized
                ? 'cursor-not-allowed text-slate-400/50'
                : 'text-slate-200 hover:bg-white/15 hover:text-white'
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
            className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
          >
            {windowMode === 'maximized' ? (
              <Copy className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Square className="h-3 w-3" aria-hidden="true" />
            )}
          </button>

          {activeNav !== 'dashboard' && !allMinimized && onCloseWindow && (
            <button
              type="button"
              onClick={() => onCloseWindow(activeNav)}
              title={`Close ${getActiveWindowLabel(activeNav)}`}
              aria-label={`Close ${getActiveWindowLabel(activeNav)} window`}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-200 transition-colors hover:bg-[#DC2626] hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
