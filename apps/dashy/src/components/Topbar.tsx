import { useState } from 'react'
import { Bell, Compass, ExternalLink, Mail, Menu, Search, User, X } from 'lucide-react'
import { AdminAvatar } from '@/components/Avatars'
import type { PlatformTabId } from '@/components/modules/PlatformOpsModule'
import type { SettingsTabId } from '@/components/modules/SettingsModule'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import { SIDEBAR_ITEMS, type SidebarItemId } from '@/data/mockAttendance'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import { isSidebarItemEnabled, type EnabledModulesMap } from '@/data/moduleRegistry'

export interface NavigationOptions {
  studentId?: string
  commTab?: 'notices' | 'broadcast' | 'inquiries'
  settingsTab?: SettingsTabId
  platformTab?: PlatformTabId
}

interface TopbarProps {
  enabledModules: EnabledModulesMap
  students: ManagedStudent[]
  onNavigate: (navId: SidebarItemId, options?: NavigationOptions) => void
  onOpenMobileMenu: () => void
  onQuickActionNotice: (message: string) => void
}

export function Topbar({
  enabledModules,
  students,
  onNavigate,
  onOpenMobileMenu,
  onQuickActionNotice,
}: TopbarProps) {
  const { school, isEmbedMode, isEmbedLockedByUrl, setEmbedMode } = useSchoolConfig()
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)

  const q = query.trim().toLowerCase()
  const matchingModules = q
    ? SIDEBAR_ITEMS.filter(
        (item) =>
          isSidebarItemEnabled(item.id, enabledModules, school.editionScope, school.activeLevelFilter) &&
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
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 sm:px-6">
      {/* Left: Mobile drawer trigger + Global Quick Search */}
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-body)] hover:bg-[var(--color-surface-muted)] lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="relative w-full max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 150)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search modules or students..."
            aria-label="Global search"
            className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] pl-9 pr-8 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:bg-[var(--color-surface)] focus:ring-2 focus:ring-[var(--color-accent)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          {showPopover && (
            <div className="absolute left-0 right-0 top-11 z-50 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-xl">
              {matchingModules.length === 0 && matchingStudents.length === 0 ? (
                <p className="px-2 py-3 text-center text-xs text-[var(--color-muted)]">
                  No matching modules or students.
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
                        Students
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
      </div>

      {/* Right: Session Pill + [Messages] [Notifications] | [User Profile] */}
      <div className="flex items-center gap-2 sm:gap-3">
        {isEmbedMode && !isEmbedLockedByUrl && (
          <button
            type="button"
            onClick={() => setEmbedMode(false)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-accent)] bg-[var(--color-accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--color-accent)] hover:opacity-90"
          >
            <ExternalLink className="h-3 w-3" />
            Exit Embed Preview
          </button>
        )}

        <span className="hidden rounded-full bg-[var(--color-surface-muted)] px-3 py-1 text-[11px] font-medium text-[var(--color-body)] md:inline-flex">
          {school.currentSession} · {school.currencyCode}
        </span>

        <button
          type="button"
          onClick={handleOpenMail}
          aria-label="Open parent inquiries (4 unread)"
          title="Parent Inquiries"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
        >
          <Mail className="h-4.5 w-4.5" aria-hidden="true" />
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-success)] px-1 text-[10px] font-semibold text-white">
            4
          </span>
        </button>

        <button
          type="button"
          onClick={handleOpenNotices}
          aria-label="Open school notices (8 unread)"
          title="School Notices"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
        >
          <Bell className="h-4.5 w-4.5" aria-hidden="true" />
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-danger)] px-1 text-[10px] font-semibold text-white">
            8
          </span>
        </button>

        <div className="hidden h-6 w-px bg-[var(--color-border-subtle)] sm:block" aria-hidden="true" />

        <button
          type="button"
          onClick={() => onNavigate('website-setting', { settingsTab: 'security' })}
          title="Account & Security Settings"
          className="flex items-center gap-2.5 rounded-[var(--radius-md)] px-2 py-1 text-right transition-colors hover:bg-[var(--color-surface-muted)]"
        >
          <div className="hidden sm:block">
            <p className="text-xs font-semibold leading-tight text-[var(--color-ink)]">
              {school.adminName}
            </p>
            <p className="text-[11px] leading-tight text-[var(--color-muted)]">
              {school.adminRole}
            </p>
          </div>
          <AdminAvatar className="h-9 w-9" />
        </button>
      </div>
    </header>
  )
}
