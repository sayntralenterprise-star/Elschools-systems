import { useEffect, useRef, useState } from 'react'
import { Compass, Search, User } from 'lucide-react'
import type { NavigationOptions } from '@/components/Topbar'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { getDynamicNavLabel } from '@/components/workbench/workbenchConfig'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import { SIDEBAR_ITEMS, type SidebarItemId } from '@/data/mockAttendance'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import {
  WORKSPACE_DISPLAY_NAMES,
  isEarlyChildhoodMode,
  isSidebarItemEnabled,
  resolveActiveWorkspace,
  type EnabledModulesMap,
} from '@/data/moduleRegistry'
import { canAccessNav } from '@/lib/rbac'
import type { AuthSession } from '@/services/ipc'

interface QuickFindDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  enabledModules: EnabledModulesMap
  students: ManagedStudent[]
  session?: AuthSession | null
  onNavigate: (id: SidebarItemId, options?: NavigationOptions) => void
}

export function QuickFindDialog({
  open,
  onOpenChange,
  enabledModules,
  students,
  session = null,
  onNavigate,
}: QuickFindDialogProps) {
  const { school, terms } = useSchoolConfig()
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const ecMode = isEarlyChildhoodMode(school.editionScope, school.activeLevelFilter)

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    }, 30)
    return () => window.clearTimeout(timer)
  }, [open])

  const qfNorm = query.trim().toLowerCase()
  const isNavEnabled = (id: SidebarItemId) =>
    isSidebarItemEnabled(id, enabledModules, school.editionScope, school.activeLevelFilter) &&
    canAccessNav(id, session)

  const matchingModules = SIDEBAR_ITEMS.filter((item) => {
    if (!isNavEnabled(item.id)) return false
    if (!qfNorm) return true
    const label = getDynamicNavLabel(item.id, terms, ecMode).toLowerCase()
    return label.includes(qfNorm) || item.group.toLowerCase().includes(qfNorm)
  }).slice(0, 8)

  const matchingStudents =
    qfNorm && (enabledModules.students ?? true)
      ? students
          .filter(
            (st) =>
              st.name.toLowerCase().includes(qfNorm) ||
              st.studentNumber.toLowerCase().includes(qfNorm) ||
              st.classLevel.toLowerCase().includes(qfNorm)
          )
          .slice(0, 5)
      : []

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen)
        if (!nextOpen) setQuery('')
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Quick Find</DialogTitle>
          <DialogDescription>
            Jump directly to any module page or {terms.learnerSingular.toLowerCase()} record.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search pages or ${terms.learnerPlural.toLowerCase()}...`}
              className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] pl-9 pr-3 text-xs outline-none focus:border-[var(--color-accent)]"
            />
          </div>

          <div className="max-h-64 space-y-2 overflow-y-auto">
            {matchingModules.length === 0 && matchingStudents.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--color-muted)]">
                No matching pages or {terms.learnerPlural.toLowerCase()}.
              </p>
            ) : (
              <>
                {matchingModules.length > 0 && (
                  <div className="space-y-0.5">
                    <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                      Pages
                    </p>
                    {matchingModules.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onNavigate(item.id)
                          onOpenChange(false)
                          setQuery('')
                        }}
                        className="flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
                      >
                        <span className="flex items-center gap-2 font-medium text-[var(--color-ink)]">
                          <Compass className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                          {getDynamicNavLabel(item.id, terms, ecMode)}
                        </span>
                        <span className="text-[10px] text-[var(--color-muted)]">{item.group}</span>
                      </button>
                    ))}
                  </div>
                )}

                {matchingStudents.length > 0 && (
                  <div className="space-y-0.5 border-t border-[var(--color-border-subtle)] pt-2">
                    <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                      {terms.learnerPlural}
                    </p>
                    {matchingStudents.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          onNavigate('students', { studentId: st.id })
                          onOpenChange(false)
                          setQuery('')
                        }}
                        className="flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
                      >
                        <span className="flex items-center gap-2 font-medium text-[var(--color-ink)]">
                          <User className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                          {st.name}
                        </span>
                        <span className="font-mono text-[10px] text-[var(--color-muted)]">
                          {st.studentNumber}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

interface ShortcutsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ShortcutsDialog({ open, onOpenChange }: ShortcutsDialogProps) {
  const { school } = useSchoolConfig()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
          <DialogDescription>
            Desktop navigation shortcuts across {school.schoolName}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-xs">
          {[
            ['Ctrl + K', 'Open Quick Find command palette'],
            ['Ctrl + B', 'Toggle primary sidebar panel'],
            ['Ctrl + P', 'Print active report or register'],
            ['Esc', 'Close open menus, popovers, or drawers'],
          ].map(([keys, desc]) => (
            <div
              key={keys}
              className="flex items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-3 py-2"
            >
              <span className="text-[var(--color-body)]">{desc}</span>
              <kbd className="shrink-0 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--color-ink)]">
                {keys}
              </kbd>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

interface AboutDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AboutDialog({ open, onOpenChange }: AboutDialogProps) {
  const { school } = useSchoolConfig()
  const activeWorkspace = resolveActiveWorkspace(school.editionScope, school.activeLevelFilter)
  const editionTitle = `${WORKSPACE_DISPLAY_NAMES[activeWorkspace]} Edition`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>EduManage Pro · Desktop Edition</DialogTitle>
          <DialogDescription>
            Offline-first multi-edition school management suite.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-xs text-[var(--color-body)]">
          <div className="flex justify-between border-b border-[var(--color-border-subtle)] pb-1.5">
            <span className="text-[var(--color-muted)]">Active Institution</span>
            <span className="font-semibold text-[var(--color-ink)]">{school.schoolName}</span>
          </div>
          <div className="flex justify-between border-b border-[var(--color-border-subtle)] pb-1.5">
            <span className="text-[var(--color-muted)]">Active Edition</span>
            <span className="font-semibold text-[var(--color-ink)]">{editionTitle}</span>
          </div>
          <div className="flex justify-between border-b border-[var(--color-border-subtle)] pb-1.5">
            <span className="text-[var(--color-muted)]">Session &amp; Currency</span>
            <span className="font-semibold text-[var(--color-ink)]">
              {school.currentSession} · {school.currencyCode}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--color-muted)]">Engine Mode</span>
            <span className="font-semibold text-[#15803D]">Offline-First SQLite Ready</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
