import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Compass,
  Search,
  Settings,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react'
import type { NavigationOptions } from '@/components/Topbar'
import {
  SETTINGS_SECTION_TITLES,
  type SettingsTabId,
} from '@/components/modules/SettingsModule'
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
import type {
  Applicant,
  ManagedStudent,
  StaffMember,
  SubjectCourse,
} from '@/data/mockSchoolCore'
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

interface QuickFindDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  enabledModules: EnabledModulesMap
  students: ManagedStudent[]
  staff?: StaffMember[]
  applicants?: Applicant[]
  courses?: SubjectCourse[]
  session?: AuthSession | null
  onNavigate: (id: SidebarItemId, options?: NavigationOptions) => void
}

interface SearchResultItem {
  key: string
  category: string
  title: string
  subtitle: string
  icon: 'page' | 'student' | 'staff' | 'applicant' | 'course' | 'settings'
  onSelect: () => void
}

export function QuickFindDialog({
  open,
  onOpenChange,
  enabledModules,
  students,
  staff = [],
  applicants = [],
  courses = [],
  session = null,
  onNavigate,
}: QuickFindDialogProps) {
  const { school, terms } = useSchoolConfig()
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const ecMode = isEarlyChildhoodMode(school.editionScope, school.activeLevelFilter)

  useEffect(() => {
    if (!open) return
    setSelectedIndex(0)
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

  const closeAndReset = () => {
    onOpenChange(false)
    setQuery('')
    setSelectedIndex(0)
  }

  const results = useMemo<SearchResultItem[]>(() => {
    const items: SearchResultItem[] = []

    // 1. Modules / Pages
    const matchingModules = SIDEBAR_ITEMS.filter((item) => {
      if (!isNavEnabled(item.id)) return false
      if (!qfNorm) return true
      const label = getDynamicNavLabel(item.id, terms, ecMode).toLowerCase()
      return label.includes(qfNorm) || item.group.toLowerCase().includes(qfNorm)
    }).slice(0, qfNorm ? 6 : 8)

    for (const item of matchingModules) {
      items.push({
        key: `page-${item.id}`,
        category: 'Pages & Modules',
        title: getDynamicNavLabel(item.id, terms, ecMode),
        subtitle: item.group,
        icon: 'page',
        onSelect: () => {
          onNavigate(item.id)
          closeAndReset()
        },
      })
    }

    if (!qfNorm) return items

    // 2. Students / Learners
    if (isNavEnabled('students')) {
      const matchingStudents = students
        .filter((st) => {
          const hay = [
            st.name,
            st.studentNumber,
            st.classLevel,
            st.stream,
            st.department,
            st.guardianName,
            st.guardianPhone,
            st.email ?? '',
          ]
            .join(' ')
            .toLowerCase()
          return hay.includes(qfNorm)
        })
        .slice(0, 6)

      for (const st of matchingStudents) {
        items.push({
          key: `student-${st.id}`,
          category: terms.learnerPlural,
          title: st.name,
          subtitle: `${st.studentNumber} · ${st.classLevel} ${st.stream}`,
          icon: 'student',
          onSelect: () => {
            onNavigate('students', { studentId: st.id })
            closeAndReset()
          },
        })
      }
    }

    // 3. Teachers & Staff
    if (isNavEnabled('staff-hr')) {
      const matchingStaff = staff
        .filter((member) => {
          const hay = [
            member.name,
            member.employeeNo,
            member.role,
            member.department,
            member.email,
            member.phone,
          ]
            .join(' ')
            .toLowerCase()
          return hay.includes(qfNorm)
        })
        .slice(0, 6)

      for (const member of matchingStaff) {
        items.push({
          key: `staff-${member.id}`,
          category: `${terms.instructorPlural} & Staff`,
          title: member.name,
          subtitle: `${member.employeeNo} · ${member.role} (${member.department})`,
          icon: 'staff',
          onSelect: () => {
            onNavigate('staff-hr')
            closeAndReset()
          },
        })
      }
    }

    // 4. Admissions & Applicants
    if (isNavEnabled('admission')) {
      const matchingApplicants = applicants
        .filter((app) => {
          const hay = [
            app.name,
            app.applyingFor,
            app.guardianName,
            app.guardianPhone,
            app.email,
            app.status,
          ]
            .join(' ')
            .toLowerCase()
          return hay.includes(qfNorm)
        })
        .slice(0, 5)

      for (const app of matchingApplicants) {
        items.push({
          key: `applicant-${app.id}`,
          category: 'Admissions & Applicants',
          title: app.name,
          subtitle: `${app.applyingFor} · ${app.status}`,
          icon: 'applicant',
          onSelect: () => {
            onNavigate('admission', { applicantId: app.id })
            closeAndReset()
          },
        })
      }
    }

    // 5. Subjects & Courses
    if (isNavEnabled('academics')) {
      const matchingCourses = courses
        .filter((course) => {
          const hay = [
            course.name,
            course.code,
            course.department,
            course.assignedTeacher,
            course.classes.join(' '),
          ]
            .join(' ')
            .toLowerCase()
          return hay.includes(qfNorm)
        })
        .slice(0, 5)

      for (const course of matchingCourses) {
        items.push({
          key: `course-${course.code}`,
          category: `${terms.unitPlural} & Curriculum`,
          title: `${course.name} (${course.code})`,
          subtitle: `${course.department} · ${course.assignedTeacher}`,
          icon: 'course',
          onSelect: () => {
            onNavigate('academics')
            closeAndReset()
          },
        })
      }
    }

    // 6. Settings Sections
    if (isNavEnabled('website-setting')) {
      const settingsEntries = Object.entries(SETTINGS_SECTION_TITLES) as [
        SettingsTabId,
        string,
      ][]
      const matchingSettings = settingsEntries
        .filter(([, label]) => label.toLowerCase().includes(qfNorm))
        .slice(0, 4)

      for (const [tabId, label] of matchingSettings) {
        items.push({
          key: `setting-${tabId}`,
          category: 'Settings',
          title: label,
          subtitle: 'Institution Settings',
          icon: 'settings',
          onSelect: () => {
            onNavigate('website-setting', { settingsTab: tabId })
            closeAndReset()
          },
        })
      }
    }

    return items
  }, [qfNorm, students, staff, applicants, courses, terms, ecMode, enabledModules, school.editionScope, school.activeLevelFilter, session])

  useEffect(() => {
    setSelectedIndex(0)
  }, [qfNorm])

  const renderIcon = (kind: SearchResultItem['icon']) => {
    switch (kind) {
      case 'student':
        return <User className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
      case 'staff':
        return <UserCheck className="h-3.5 w-3.5 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
      case 'applicant':
        return <UserPlus className="h-3.5 w-3.5 shrink-0 text-[var(--color-warning)]" aria-hidden="true" />
      case 'course':
        return <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
      case 'settings':
        return <Settings className="h-3.5 w-3.5 shrink-0 text-[var(--color-muted)]" aria-hidden="true" />
      default:
        return <Compass className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
    }
  }

  // Group results while preserving flat index for keyboard navigation
  const grouped = useMemo(() => {
    const map = new Map<string, { item: SearchResultItem; flatIdx: number }[]>()
    results.forEach((item, flatIdx) => {
      const list = map.get(item.category) ?? []
      list.push({ item, flatIdx })
      map.set(item.category, list)
    })
    return Array.from(map.entries())
  }, [results])

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen)
        if (!nextOpen) {
          setQuery('')
          setSelectedIndex(0)
        }
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Quick Find</DialogTitle>
          <DialogDescription>
            Search {terms.learnerPlural.toLowerCase()}, {terms.instructorPlural.toLowerCase()}, applicants, {terms.unitPlural.toLowerCase()}, pages, and settings.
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
              onKeyDown={(e) => {
                if (results.length === 0) return
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setSelectedIndex((prev) => (prev + 1) % results.length)
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setSelectedIndex((prev) => (prev - 1 + results.length) % results.length)
                } else if (e.key === 'Enter') {
                  e.preventDefault()
                  results[selectedIndex]?.onSelect()
                }
              }}
              placeholder={`Search ${terms.learnerPlural.toLowerCase()}, ${terms.instructorPlural.toLowerCase()}, subjects, pages...`}
              className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] pl-9 pr-3 text-xs text-[var(--color-ink)] outline-none focus:border-[var(--color-accent)]"
            />
          </div>

          <div className="max-h-80 space-y-2.5 overflow-y-auto">
            {results.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--color-muted)]">
                No matching records found in the database.
              </p>
            ) : (
              grouped.map(([category, entries]) => (
                <div
                  key={category}
                  className="space-y-0.5 border-t border-[var(--color-border-subtle)] pt-2 first:border-t-0 first:pt-0"
                >
                  <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                    {category}
                  </p>
                  {entries.map(({ item, flatIdx }) => {
                    const active = flatIdx === selectedIndex
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onMouseEnter={() => setSelectedIndex(flatIdx)}
                        onClick={item.onSelect}
                        className={cn(
                          'flex w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs transition-colors',
                          active
                            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                            : 'hover:bg-[var(--color-surface-muted)]'
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2 font-medium text-[var(--color-ink)]">
                          {renderIcon(item.icon)}
                          <span className="truncate">{item.title}</span>
                        </span>
                        <span className="shrink-0 truncate font-mono text-[10px] text-[var(--color-muted)]">
                          {item.subtitle}
                        </span>
                      </button>
                    )
                  })}
                </div>
              ))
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
