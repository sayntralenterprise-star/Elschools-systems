import { useState, type FormEvent } from 'react'
import { BookOpen, Calendar, Layers, Pencil, Plus, Trash2, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DataTable,
  DataTableEmpty,
  DataTableHead,
  DataTableRow,
  DataTableShell,
  DataTableTh,
} from '@/components/ui/data-table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ConfirmDialog, useConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { TableRowActions, type RowActionItem } from '@/components/ui/row-actions'
import { ModuleHeader, SurfaceCard } from '@/components/ui/surface-card'
import { TermControlCenter } from '@/components/modules/TermControlCenter'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { SidebarItemId } from '@/data/mockAttendance'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  ACADEMIC_CALENDAR_EVENTS,
  INITIAL_CLASSES,
  type AcademicCalendarEvent,
  type AcademicClass,
  type ManagedStudent,
  type SubjectCourse,
} from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'

interface AcademicsModuleProps {
  students: ManagedStudent[]
  courses: SubjectCourse[]
  onAddCourse: (course: SubjectCourse) => void
  onUpdateCourse?: (code: string, updater: (prev: SubjectCourse) => SubjectCourse) => void
  onDeleteCourse?: (code: string) => void
  onNavigate?: (navId: SidebarItemId) => void
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

export function AcademicsModule({
  students,
  courses,
  onAddCourse,
  onUpdateCourse,
  onDeleteCourse,
  onNavigate,
  onNavigateHome,
  onNotice,
}: AcademicsModuleProps) {
  const { school, terms, sessionOptions, updateSchool } = useSchoolConfig()
  const [classes, setClasses] = useState<AcademicClass[]>(INITIAL_CLASSES)
  const [calendarEvents, setCalendarEvents] = useState<AcademicCalendarEvent[]>(ACADEMIC_CALENDAR_EVENTS)
  const { confirm, confirmDialogProps } = useConfirmDialog()

  // Quick-add course form state
  const [newCode, setNewCode] = useState('')
  const [newCourseName, setNewCourseName] = useState('')
  const [newCourseDept, setNewCourseDept] = useState(
    school.erpTaxonomy.departments[0] ?? 'General'
  )
  const [newCourseCredits, setNewCourseCredits] = useState(3)
  const [newCourseTeacher, setNewCourseTeacher] = useState('')
  const [newCourseRequirement, setNewCourseRequirement] = useState<'Core' | 'Elective'>('Core')
  const [courseTypeFilter, setCourseTypeFilter] = useState<'ALL' | 'Core' | 'Elective'>('ALL')

  // Class / Stream Create & Edit Dialog
  const [classDialogOpen, setClassDialogOpen] = useState(false)
  const [editingClassId, setEditingClassId] = useState<string | null>(null)
  const [clsLevel, setClsLevel] = useState(school.classLevels[0] ?? 'Grade 10')
  const [clsStream, setClsStream] = useState(school.erpTaxonomy.streams[0] ?? 'Section A')
  const [clsDept, setClsDept] = useState(school.erpTaxonomy.departments[0] ?? 'General')
  const [clsTeacher, setClsTeacher] = useState(school.adminName)
  const [clsCount, setClsCount] = useState(0)
  const [clsCapacity, setClsCapacity] = useState(40)

  // Course Edit Dialog
  const [courseDialogOpen, setCourseDialogOpen] = useState(false)
  const [editingCourseCode, setEditingCourseCode] = useState<string | null>(null)
  const [editCourseCode, setEditCourseCode] = useState('')
  const [editCourseName, setEditCourseName] = useState('')
  const [editCourseDept, setEditCourseDept] = useState('General')
  const [editCourseCredits, setEditCourseCredits] = useState(3)
  const [editCourseTeacher, setEditCourseTeacher] = useState('')
  const [editCourseClasses, setEditCourseClasses] = useState('')
  const [editCourseRequirement, setEditCourseRequirement] = useState<'Core' | 'Elective'>('Core')

  // Calendar Event Create / Edit Dialog
  const [eventDialogOpen, setEventDialogOpen] = useState(false)
  const [editingEventId, setEditingEventId] = useState<string | null>(null)
  const [evTitle, setEvTitle] = useState('')
  const [evDate, setEvDate] = useState('2025-05-15')
  const [evTerm, setEvTerm] = useState(school.currentSession)
  const [evType, setEvType] = useState<AcademicCalendarEvent['type']>('Event')

  const handleAddCourseSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!newCode.trim() || !newCourseName.trim()) {
      onNotice('Cannot save course: enter both a Course Code and Course Name.')
      return
    }
    onAddCourse({
      code: newCode.trim().toUpperCase(),
      name: newCourseName.trim(),
      department: newCourseDept || (school.erpTaxonomy.departments[0] ?? 'General'),
      credits: Math.max(1, Number(newCourseCredits) || 3),
      assignedTeacher: newCourseTeacher.trim() || school.adminName,
      classes: school.classLevels.slice(0, 2),
      requirement: newCourseRequirement,
    })
    onNotice(`Added ${newCode.trim().toUpperCase()} · ${newCourseName.trim()} (${newCourseRequirement}) to course catalog.`)
    setNewCode('')
    setNewCourseName('')
    setNewCourseTeacher('')
  }

  const openCreateClass = () => {
    setEditingClassId(null)
    setClsLevel(school.classLevels[0] ?? 'Grade 10')
    setClsStream(school.erpTaxonomy.streams[0] ?? 'Section A')
    setClsDept(school.erpTaxonomy.departments[0] ?? 'General')
    setClsTeacher(school.adminName)
    setClsCount(0)
    setClsCapacity(40)
    setClassDialogOpen(true)
  }

  const openEditClass = (cls: AcademicClass) => {
    setEditingClassId(cls.id)
    setClsLevel(cls.name)
    setClsStream(cls.stream)
    setClsDept(cls.department)
    setClsTeacher(cls.classTeacher)
    setClsCount(cls.studentCount)
    setClsCapacity(cls.capacity)
    setClassDialogOpen(true)
  }

  const handleSaveClass = (e: FormEvent) => {
    e.preventDefault()
    if (!clsLevel.trim() || !clsStream.trim()) {
      onNotice('Cannot save class: enter both Class Level and Stream/Section.')
      return
    }
    const payload = {
      name: clsLevel.trim(),
      stream: clsStream.trim(),
      department: clsDept.trim() || 'General',
      classTeacher: clsTeacher.trim() || school.adminName,
      studentCount: Math.max(0, Number(clsCount) || 0),
      capacity: Math.max(1, Number(clsCapacity) || 40),
    }
    if (editingClassId) {
      setClasses((prev) => prev.map((c) => (c.id === editingClassId ? { ...c, ...payload } : c)))
      onNotice(`Updated ${payload.name} · ${payload.stream}.`)
    } else {
      const nextId = `CLS-${Date.now().toString().slice(-4)}-${classes.length + 1}`
      setClasses((prev) => [...prev, { id: nextId, ...payload }])
      onNotice(`Added new ${terms.cohortSingular.toLowerCase()} stream ${payload.name} · ${payload.stream}.`)
    }
    setClassDialogOpen(false)
  }

  const openEditCourse = (course: SubjectCourse) => {
    setEditingCourseCode(course.code)
    setEditCourseCode(course.code)
    setEditCourseName(course.name)
    setEditCourseDept(course.department)
    setEditCourseCredits(course.credits)
    setEditCourseTeacher(course.assignedTeacher)
    setEditCourseClasses(course.classes.join(', '))
    setEditCourseRequirement(course.requirement ?? 'Core')
    setCourseDialogOpen(true)
  }

  const handleSaveEditedCourse = (e: FormEvent) => {
    e.preventDefault()
    if (!editingCourseCode || !editCourseName.trim()) return
    const parsedClasses = editCourseClasses
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    onUpdateCourse?.(editingCourseCode, (prev) => ({
      ...prev,
      code: editCourseCode.trim().toUpperCase() || prev.code,
      name: editCourseName.trim(),
      department: editCourseDept.trim() || prev.department,
      credits: Math.max(1, Number(editCourseCredits) || prev.credits),
      assignedTeacher: editCourseTeacher.trim() || school.adminName,
      classes: parsedClasses.length > 0 ? parsedClasses : prev.classes,
      requirement: editCourseRequirement,
    }))
    onNotice(`Updated ${editCourseCode.trim().toUpperCase()} · ${editCourseName.trim()}.`)
    setCourseDialogOpen(false)
  }

  const openCreateEvent = () => {
    setEditingEventId(null)
    setEvTitle('')
    setEvDate('2025-05-15')
    setEvTerm(school.currentSession)
    setEvType('Event')
    setEventDialogOpen(true)
  }

  const openEditEvent = (ev: AcademicCalendarEvent) => {
    setEditingEventId(ev.id)
    setEvTitle(ev.title)
    setEvDate(ev.date)
    setEvTerm(ev.term)
    setEvType(ev.type)
    setEventDialogOpen(true)
  }

  const handleSaveEvent = (e: FormEvent) => {
    e.preventDefault()
    if (!evTitle.trim()) return
    const payload = {
      title: evTitle.trim(),
      date: evDate.trim() || '2025-05-15',
      term: evTerm.trim() || school.currentSession,
      type: evType,
    }
    if (editingEventId) {
      setCalendarEvents((prev) =>
        prev.map((ev) => (ev.id === editingEventId ? { ...ev, ...payload } : ev))
      )
      onNotice(`Updated calendar event "${payload.title}".`)
    } else {
      const nextId = `EV-${Date.now().toString().slice(-4)}-${calendarEvents.length + 1}`
      setCalendarEvents((prev) => [{ id: nextId, ...payload }, ...prev])
      onNotice(`Added calendar event "${payload.title}".`)
    }
    setEventDialogOpen(false)
  }

  const activeStudentsCount = students.filter((s) => s.status === 'Active').length

  return (
    <div className="space-y-4">
      <ModuleHeader
        title={`${terms.cohortPlural} & ${terms.unitPlural}`}
        count={classes.length}
        breadcrumb={{ current: 'Academics', onHome: onNavigateHome }}
        actions={
          <div className="flex items-center gap-2">
            <select
              aria-label="Academic Year and Term"
              value={school.currentSession}
              onChange={(e) => {
                updateSchool({ currentSession: e.target.value })
                onNotice(`Switched academic session to ${e.target.value}.`)
              }}
              className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-ink)]"
            >
              {sessionOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="h-9 rounded-[var(--radius-md)] px-4"
              onClick={openCreateClass}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Stream
            </Button>
          </div>
        }
      />

      <KpiCardGrid ariaLabel="Academic overview metrics">
        <KpiCard label={`Total ${terms.cohortPlural}`} value={classes.length} icon={Layers} tone="blue" />
        <KpiCard label={`${terms.unitPlural} Catalog`} value={courses.length} icon={BookOpen} tone="violet" />
        <KpiCard
          label={`Active ${terms.learnerPlural}`}
          value={activeStudentsCount}
          icon={Users}
          tone="emerald"
        />
        <KpiCard
          label="Calendar Events"
          value={calendarEvents.length}
          icon={Calendar}
          tone="amber"
        />
      </KpiCardGrid>

      <Tabs defaultValue="lifecycle">
        <TabsList className="border-b-0 pb-0" aria-label="Academics sections">
          <TabsTrigger value="lifecycle">Term Lifecycle (Begin / Mid / End)</TabsTrigger>
          <TabsTrigger value="classes">{terms.cohortPlural}</TabsTrigger>
          <TabsTrigger value="subjects">{terms.unitPlural} &amp; Curriculum</TabsTrigger>
          <TabsTrigger value="calendar">Academic Calendar</TabsTrigger>
        </TabsList>

        <TabsContent value="lifecycle" className="mt-4">
          <TermControlCenter
            students={students}
            courses={courses}
            onNavigate={onNavigate}
            onNotice={onNotice}
          />
        </TabsContent>

        <TabsContent value="classes" className="mt-4">
          <SurfaceCard as="section">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {classes.map((cls) => (
                <div
                  key={cls.id}
                  className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-ink)]">
                      <Layers className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" />
                      {cls.name} · {cls.stream}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Edit ${cls.name} ${cls.stream}`}
                        onClick={() => openEditClass(cls)}
                        className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-accent)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${cls.name} ${cls.stream}`}
                        onClick={() => {
                          confirm({
                            title: `Delete ${terms.cohortSingular}?`,
                            description: `Remove ${cls.name} · ${cls.stream} from active ${terms.cohortPlural.toLowerCase()}?`,
                            confirmLabel: 'Yes, Delete',
                            onConfirm: () => {
                              setClasses((prev) => prev.filter((c) => c.id !== cls.id))
                              onNotice(`Deleted ${cls.name} · ${cls.stream}.`)
                            },
                          })
                        }}
                        className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-1.5">
                    <span className="rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
                      {cls.department}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[var(--color-body)]">
                    Teacher: {cls.classTeacher}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--color-muted)]">
                    Enrollment: {cls.studentCount} / {cls.capacity}
                  </p>
                </div>
              ))}
              {classes.length === 0 && (
                <EmptyState
                  className="col-span-full"
                  bordered
                  icon={Layers}
                  title={`No ${terms.cohortPlural.toLowerCase()} created yet`}
                  description={`Create your first ${terms.cohortSingular.toLowerCase()} to assign teachers and enroll learners.`}
                  action={
                    <Button type="button" size="sm" variant="primary" onClick={openCreateClass}>
                      <Plus className="h-3.5 w-3.5" />
                      Add {terms.cohortSingular}
                    </Button>
                  }
                />
              )}
            </div>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="subjects" className="mt-4">
          <SurfaceCard as="section" className="space-y-4">
            <form
              onSubmit={handleAddCourseSubmit}
              className="grid grid-cols-1 gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3 sm:grid-cols-12"
            >
              <input
                required
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="Code (e.g. CSC-101)"
                className="h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 font-mono text-xs sm:col-span-2"
              />
              <input
                required
                value={newCourseName}
                onChange={(e) => setNewCourseName(e.target.value)}
                placeholder={`${terms.unitSingular} title`}
                className="h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs sm:col-span-3"
              />
              <select
                value={newCourseDept}
                onChange={(e) => setNewCourseDept(e.target.value)}
                className="h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs sm:col-span-2"
              >
                {school.erpTaxonomy.departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                aria-label="Subject type"
                value={newCourseRequirement}
                onChange={(e) => setNewCourseRequirement(e.target.value as 'Core' | 'Elective')}
                className="h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs sm:col-span-2"
              >
                <option value="Core">Core</option>
                <option value="Elective">Elective</option>
              </select>
              <input
                value={newCourseTeacher}
                onChange={(e) => setNewCourseTeacher(e.target.value)}
                placeholder={`${terms.instructorSingular} name`}
                className="h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs sm:col-span-1"
              />
              <input
                type="number"
                min={1}
                max={12}
                value={newCourseCredits}
                onChange={(e) => setNewCourseCredits(Number(e.target.value))}
                title="Credits"
                className="h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs sm:col-span-1"
              />
              <Button type="submit" size="sm" variant="primary" className="h-8 sm:col-span-1">
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-0.5">
                {(['ALL', 'Core', 'Elective'] as const).map((req) => (
                  <button
                    key={req}
                    type="button"
                    onClick={() => setCourseTypeFilter(req)}
                    className={cn(
                      'rounded-[var(--radius-sm)] px-2.5 py-1 text-[11px] font-medium transition-colors',
                      courseTypeFilter === req
                        ? 'bg-[var(--color-surface)] font-semibold text-[var(--color-accent)] shadow-2xs'
                        : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                    )}
                  >
                    {req === 'ALL'
                      ? `All (${courses.length})`
                      : `${req} (${courses.filter((c) => (c.requirement ?? 'Core') === req).length})`}
                  </button>
                ))}
              </div>
              {(school.editionScope === 'primary' ||
                school.editionScope === 'early_childhood' ||
                school.activeLevelFilter === 'primary' ||
                school.activeLevelFilter === 'early_childhood') && (
                <span className="text-[11px] text-[var(--color-muted)]">
                  Primary / Early Childhood classes share consistent Core {terms.unitPlural.toLowerCase()} across terms.
                </span>
              )}
            </div>

            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Code</DataTableTh>
                  <DataTableTh>{terms.unitSingular}</DataTableTh>
                  <DataTableTh>Type</DataTableTh>
                  <DataTableTh>{terms.departmentLabel}</DataTableTh>
                  <DataTableTh>Credits</DataTableTh>
                  <DataTableTh>Allocated {terms.instructorSingular}</DataTableTh>
                  <DataTableTh>{terms.cohortPlural}</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {courses
                    .filter(
                      (sub) =>
                        courseTypeFilter === 'ALL' || (sub.requirement ?? 'Core') === courseTypeFilter
                    )
                    .map((sub) => {
                    const req = sub.requirement ?? 'Core'
                    const rowActions: RowActionItem[] = [
                      ...(onUpdateCourse
                        ? [
                            {
                              id: 'edit-course',
                              label: `Edit ${terms.unitSingular}`,
                              icon: Pencil,
                              tone: 'primary' as const,
                              onClick: () => openEditCourse(sub),
                            },
                          ]
                        : []),
                      ...(onDeleteCourse
                        ? [
                            {
                              id: 'delete-course',
                              label: `Delete ${terms.unitSingular}`,
                              icon: Trash2,
                              tone: 'danger' as const,
                              inMenu: true,
                              onClick: () => {
                                confirm({
                                  title: `Delete ${terms.unitSingular}?`,
                                  description: `Remove ${sub.code} · ${sub.name} from the curriculum?`,
                                  confirmLabel: 'Yes, Delete',
                                  onConfirm: () => {
                                    onDeleteCourse(sub.code)
                                    onNotice(`Deleted ${sub.code} · ${sub.name}.`)
                                  },
                                })
                              },
                            },
                          ]
                        : []),
                    ]

                    return (
                      <DataTableRow key={sub.code}>
                        <td className="px-3 py-3 font-mono font-semibold text-[var(--color-accent)]">
                          {sub.code}
                        </td>
                        <td className="px-3 py-3 font-semibold text-[var(--color-ink)]">
                          <span className="inline-flex items-center gap-1.5">
                            <BookOpen className="h-3.5 w-3.5 text-[var(--color-muted)]" />
                            {sub.name}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                              req === 'Core'
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : 'bg-[#FEF3C7] text-[#B45309]'
                            )}
                          >
                            {req}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-[var(--color-body)]">{sub.department}</td>
                        <td className="px-3 py-3 text-[var(--color-body)]">{sub.credits}</td>
                        <td className="px-3 py-3 text-[var(--color-body)]">{sub.assignedTeacher}</td>
                        <td className="px-3 py-3 text-[var(--color-muted)]">{sub.classes.join(', ')}</td>
                        <td className="px-3 py-3 text-right">
                          <TableRowActions
                            menuLabel={`Actions for ${sub.code}`}
                            actions={rowActions}
                          />
                        </td>
                      </DataTableRow>
                    )
                  })}
                  {courses.filter(
                    (sub) =>
                      courseTypeFilter === 'ALL' || (sub.requirement ?? 'Core') === courseTypeFilter
                  ).length === 0 && (
                    <DataTableEmpty
                      colSpan={8}
                      message={`No ${terms.unitPlural.toLowerCase()} configured for this filter.`}
                    />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="calendar" className="mt-4">
          <SurfaceCard as="section" className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--color-muted)]">
                {calendarEvents.length} scheduled calendar event{calendarEvents.length === 1 ? '' : 's'}
              </p>
              <Button type="button" size="sm" variant="outline" onClick={openCreateEvent}>
                <Plus className="h-3.5 w-3.5" />
                Add Event
              </Button>
            </div>

            <div className="space-y-2.5">
              {calendarEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-4 py-3 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    <Calendar className="h-4 w-4 text-[var(--color-accent)]" />
                    <div>
                      <p className="text-xs font-semibold text-[var(--color-ink)]">{ev.title}</p>
                      <p className="text-[11px] text-[var(--color-muted)]">{ev.term}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
                      {ev.type}
                    </span>
                    <time className="text-xs font-medium text-[var(--color-body)]">{ev.date}</time>
                    <button
                      type="button"
                      aria-label={`Edit ${ev.title}`}
                      onClick={() => openEditEvent(ev)}
                      className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-accent)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${ev.title}`}
                      onClick={() => {
                        confirm({
                          title: 'Delete Calendar Event?',
                          description: `Remove "${ev.title}" (${ev.date}) from the academic calendar?`,
                          confirmLabel: 'Yes, Delete',
                          onConfirm: () => {
                            setCalendarEvents((prev) => prev.filter((item) => item.id !== ev.id))
                            onNotice(`Deleted calendar event "${ev.title}".`)
                          },
                        })
                      }}
                      className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {calendarEvents.length === 0 && (
                <EmptyState
                  compact
                  bordered
                  icon={Calendar}
                  title="No academic calendar events scheduled"
                  description="Add term dates, exams, or holidays to keep staff and parents aligned."
                  action={
                    <Button type="button" size="sm" variant="outline" onClick={openCreateEvent}>
                      <Plus className="h-3.5 w-3.5" />
                      Add Event
                    </Button>
                  }
                />
              )}
            </div>
          </SurfaceCard>
        </TabsContent>
      </Tabs>

      {/* Class / Stream Create & Edit Dialog */}
      <Dialog open={classDialogOpen} onOpenChange={setClassDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingClassId ? `Edit ${terms.cohortSingular}` : `Add ${terms.cohortSingular} Stream`}
            </DialogTitle>
            <DialogDescription>
              Configure {terms.cohortSingular.toLowerCase()} placement, teacher allocation, and capacity.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveClass} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">{terms.cohortSingular} Level *</label>
                <input
                  required
                  value={clsLevel}
                  onChange={(e) => setClsLevel(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Stream / Section *</label>
                <input
                  required
                  value={clsStream}
                  onChange={(e) => setClsStream(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">{terms.departmentLabel}</label>
                <select
                  value={clsDept}
                  onChange={(e) => setClsDept(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {Array.from(new Set([...school.erpTaxonomy.departments, clsDept])).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{terms.instructorSingular}</label>
                <input
                  value={clsTeacher}
                  onChange={(e) => setClsTeacher(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Current Enrollment</label>
                <input
                  type="number"
                  min={0}
                  value={clsCount}
                  onChange={(e) => setClsCount(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Max Capacity</label>
                <input
                  type="number"
                  min={1}
                  value={clsCapacity}
                  onChange={(e) => setClsCapacity(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setClassDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                {editingClassId ? 'Save Changes' : 'Create Stream'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Subject / Course Dialog */}
      <Dialog open={courseDialogOpen} onOpenChange={setCourseDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit {terms.unitSingular}</DialogTitle>
            <DialogDescription>Update syllabus metadata, credits, and assigned instructor.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEditedCourse} className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Code *</label>
                <input
                  required
                  value={editCourseCode}
                  onChange={(e) => setEditCourseCode(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 font-mono text-xs"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-medium">{terms.unitSingular} Title *</label>
                <input
                  required
                  value={editCourseName}
                  onChange={(e) => setEditCourseName(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">{terms.departmentLabel}</label>
                <select
                  value={editCourseDept}
                  onChange={(e) => setEditCourseDept(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {Array.from(new Set([...school.erpTaxonomy.departments, editCourseDept])).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Credits</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={editCourseCredits}
                  onChange={(e) => setEditCourseCredits(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Allocated {terms.instructorSingular}</label>
                <input
                  value={editCourseTeacher}
                  onChange={(e) => setEditCourseTeacher(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Requirement Type</label>
                <select
                  value={editCourseRequirement}
                  onChange={(e) => setEditCourseRequirement(e.target.value as 'Core' | 'Elective')}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option value="Core">Core (Compulsory)</option>
                  <option value="Elective">Elective (Optional)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">{terms.cohortPlural} (comma separated)</label>
              <input
                value={editCourseClasses}
                onChange={(e) => setEditCourseClasses(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setCourseDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Save Changes
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Academic Calendar Create / Edit Dialog */}
      <Dialog open={eventDialogOpen} onOpenChange={setEventDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingEventId ? 'Edit Calendar Event' : 'Add Calendar Event'}</DialogTitle>
            <DialogDescription>Schedule a term milestone, examination, or holiday.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEvent} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Event Title *</label>
              <input
                required
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="e.g. Mid-Term Examinations Begin"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Date *</label>
                <input
                  type="date"
                  required
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Type</label>
                <select
                  value={evType}
                  onChange={(e) => setEvType(e.target.value as AcademicCalendarEvent['type'])}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option value="Term">Term</option>
                  <option value="Exam">Exam</option>
                  <option value="Holiday">Holiday</option>
                  <option value="Event">Event</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Academic Session / Term</label>
              <input
                value={evTerm}
                onChange={(e) => setEvTerm(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setEventDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                {editingEventId ? 'Save Changes' : 'Add Event'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog {...confirmDialogProps} />
    </div>
  )
}
