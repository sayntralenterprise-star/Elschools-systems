import { useState, type FormEvent } from 'react'
import { ArrowUpRight, BookOpen, Calendar, Layers, Plus, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DataTable,
  DataTableEmpty,
  DataTableHead,
  DataTableRow,
  DataTableShell,
  DataTableTh,
} from '@/components/ui/data-table'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { TableRowActions } from '@/components/ui/row-actions'
import { ModuleHeader, SurfaceCard } from '@/components/ui/surface-card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  ACADEMIC_CALENDAR_EVENTS,
  INITIAL_CLASSES,
  type AcademicClass,
  type ManagedStudent,
  type SubjectCourse,
} from '@/data/mockSchoolCore'
import { getNextProgressionLevel } from '@/lib/erpTaxonomy'

interface AcademicsModuleProps {
  students: ManagedStudent[]
  courses: SubjectCourse[]
  onAddCourse: (course: SubjectCourse) => void
  onPromoteStudent: (id: string, nextClass: string) => void
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

export function AcademicsModule({
  students,
  courses,
  onAddCourse,
  onPromoteStudent,
  onNavigateHome,
  onNotice,
}: AcademicsModuleProps) {
  const { school, terms, sessionOptions, updateSchool } = useSchoolConfig()
  const [classes, setClasses] = useState<AcademicClass[]>(INITIAL_CLASSES)
  const [newCode, setNewCode] = useState('')
  const [newCourseName, setNewCourseName] = useState('')
  const [newCourseDept, setNewCourseDept] = useState(
    school.erpTaxonomy.departments[0] ?? 'General'
  )
  const [newCourseCredits, setNewCourseCredits] = useState(3)
  const [newCourseTeacher, setNewCourseTeacher] = useState('')

  const handleAddCourseSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!newCode.trim() || !newCourseName.trim()) return
    onAddCourse({
      code: newCode.trim().toUpperCase(),
      name: newCourseName.trim(),
      department: newCourseDept || (school.erpTaxonomy.departments[0] ?? 'General'),
      credits: Math.max(1, Number(newCourseCredits) || 3),
      assignedTeacher: newCourseTeacher.trim() || school.adminName,
      classes: school.classLevels.slice(0, 2),
    })
    onNotice(`Added ${newCode.trim().toUpperCase()} · ${newCourseName.trim()} to course catalog.`)
    setNewCode('')
    setNewCourseName('')
    setNewCourseTeacher('')
  }

  const handleAddStream = () => {
    const idx = classes.length + 1
    const fallbackStream =
      school.erpTaxonomy.streams[(idx - 1) % Math.max(1, school.erpTaxonomy.streams.length)] ??
      `Cohort ${idx}`
    const fallbackDept = school.erpTaxonomy.departments[0] ?? 'General'
    setClasses((prev) => [
      ...prev,
      {
        id: `CLS-${idx}`,
        name: school.classLevels[0] ?? 'Grade 10',
        stream: fallbackStream,
        department: fallbackDept,
        classTeacher: school.adminName,
        studentCount: 0,
        capacity: 40,
      },
    ])
    onNotice(`Added new ${terms.cohortSingular.toLowerCase()} stream ${fallbackStream}.`)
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
              onClick={handleAddStream}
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
          value={ACADEMIC_CALENDAR_EVENTS.length}
          icon={Calendar}
          tone="amber"
        />
      </KpiCardGrid>

      <Tabs defaultValue="classes">
        <TabsList className="border-b-0 pb-0" aria-label="Academics sections">
          <TabsTrigger value="classes">{terms.cohortPlural}</TabsTrigger>
          <TabsTrigger value="subjects">{terms.unitPlural} &amp; Curriculum</TabsTrigger>
          <TabsTrigger value="promotion">{terms.learnerSingular} Promotion</TabsTrigger>
          <TabsTrigger value="calendar">Academic Calendar</TabsTrigger>
        </TabsList>

        <TabsContent value="classes" className="mt-4">
          <SurfaceCard as="section">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {classes.map((cls) => (
                <div
                  key={cls.id}
                  className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-ink)]">
                      <Layers className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                      {cls.name} · {cls.stream}
                    </span>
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
                className="h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs sm:col-span-4"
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
              <input
                value={newCourseTeacher}
                onChange={(e) => setNewCourseTeacher(e.target.value)}
                placeholder={`${terms.instructorSingular} name`}
                className="h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs sm:col-span-2"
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

            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Code</DataTableTh>
                  <DataTableTh>{terms.unitSingular}</DataTableTh>
                  <DataTableTh>{terms.departmentLabel}</DataTableTh>
                  <DataTableTh>Credits</DataTableTh>
                  <DataTableTh>Allocated {terms.instructorSingular}</DataTableTh>
                  <DataTableTh>{terms.cohortPlural}</DataTableTh>
                </DataTableHead>
                <tbody>
                  {courses.map((sub) => (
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
                      <td className="px-3 py-3 text-[var(--color-body)]">{sub.department}</td>
                      <td className="px-3 py-3 text-[var(--color-body)]">{sub.credits}</td>
                      <td className="px-3 py-3 text-[var(--color-body)]">{sub.assignedTeacher}</td>
                      <td className="px-3 py-3 text-[var(--color-muted)]">{sub.classes.join(', ')}</td>
                    </DataTableRow>
                  ))}
                  {courses.length === 0 && (
                    <DataTableEmpty
                      colSpan={6}
                      message={`No ${terms.unitPlural.toLowerCase()} configured yet.`}
                    />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="promotion" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>{terms.learnerSingular}</DataTableTh>
                  <DataTableTh>Current {terms.cohortSingular}</DataTableTh>
                  <DataTableTh>Score / Index</DataTableTh>
                  <DataTableTh>Status</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {students
                    .filter((s) => s.status === 'Active')
                    .map((st) => {
                      const nextClass = getNextProgressionLevel(
                        st.classLevel,
                        school.classLevels
                      )
                      return (
                        <DataTableRow key={st.id}>
                          <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                            {st.name}
                            <span className="ml-2 font-mono text-[11px] font-normal text-[var(--color-muted)]">
                              ({st.studentNumber})
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[var(--color-body)]">
                            {st.classLevel} · {st.stream}
                          </td>
                          <td className="px-4 py-3 font-medium text-[var(--color-accent)]">{st.gpa}</td>
                          <td className="px-4 py-3 text-[var(--color-body)]">{st.status}</td>
                          <td className="px-4 py-3 text-right">
                            <TableRowActions
                              menuLabel={`Progression for ${st.name}`}
                              actions={[
                                {
                                  id: 'promote',
                                  label: `Promote to ${nextClass}`,
                                  icon: ArrowUpRight,
                                  tone: 'primary',
                                  onClick: () => {
                                    onPromoteStudent(st.id, nextClass)
                                    onNotice(`Promoted ${st.name} to ${nextClass}.`)
                                  },
                                },
                              ]}
                            />
                          </td>
                        </DataTableRow>
                      )
                    })}
                  {students.filter((s) => s.status === 'Active').length === 0 && (
                    <DataTableEmpty
                      colSpan={5}
                      message={`No active ${terms.learnerPlural.toLowerCase()} eligible for progression.`}
                    />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="calendar" className="mt-4">
          <SurfaceCard as="section">
            <div className="space-y-2.5">
              {ACADEMIC_CALENDAR_EVENTS.map((ev) => (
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
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>
        </TabsContent>
      </Tabs>
    </div>
  )
}
