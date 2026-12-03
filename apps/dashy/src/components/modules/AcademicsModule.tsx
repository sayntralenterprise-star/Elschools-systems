import { useState } from 'react'
import { ArrowUpRight, BookOpen, Calendar, Layers, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  ACADEMIC_CALENDAR_EVENTS,
  INITIAL_CLASSES,
  INITIAL_SUBJECTS,
  type AcademicClass,
  type ManagedStudent,
  type SubjectCourse,
} from '@/data/mockSchoolCore'

interface AcademicsModuleProps {
  students: ManagedStudent[]
  onPromoteStudent: (id: string, nextClass: string) => void
  onNotice: (message: string) => void
}

export function AcademicsModule({
  students,
  onPromoteStudent,
  onNotice,
}: AcademicsModuleProps) {
  const { school, terms, sessionOptions, updateSchool } = useSchoolConfig()
  const [classes, setClasses] = useState<AcademicClass[]>(INITIAL_CLASSES)
  const [subjects] = useState<SubjectCourse[]>(INITIAL_SUBJECTS)

  const handleAddStream = () => {
    const idx = classes.length + 1
    setClasses((prev) => [
      ...prev,
      {
        id: `CLS-${idx}`,
        name: school.classLevels[0] ?? 'Grade 10',
        stream: `Section ${String.fromCharCode(64 + idx)}`,
        department: 'Science',
        classTeacher: 'Dr. Alan Grant',
        studentCount: 0,
        capacity: 40,
      },
    ])
    onNotice(`Added new class stream CLS-${idx}.`)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            {terms.cohortPlural} & {terms.unitPlural}
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Manage {school.sessionType.toLowerCase()}, {terms.cohortPlural.toLowerCase()}, {terms.unitPlural.toLowerCase()}, {terms.learnerSingular.toLowerCase()} promotions, and calendar.
          </p>
        </div>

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
          <Button type="button" variant="primary" size="sm" className="h-9" onClick={handleAddStream}>
            <Plus className="h-3.5 w-3.5" />
            Add Stream
          </Button>
        </div>
      </div>

      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <Tabs defaultValue="classes">
          <TabsList>
            <TabsTrigger value="classes">{terms.cohortPlural}</TabsTrigger>
            <TabsTrigger value="subjects">{terms.unitPlural} & Curriculum</TabsTrigger>
            <TabsTrigger value="promotion">{terms.learnerSingular} Promotion</TabsTrigger>
            <TabsTrigger value="calendar">Academic Calendar</TabsTrigger>
          </TabsList>

          <TabsContent value="classes">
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
          </TabsContent>

          <TabsContent value="subjects">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Code</th>
                    <th className="px-4 py-3 font-semibold">Subject / Course Unit</th>
                    <th className="px-4 py-3 font-semibold">Department</th>
                    <th className="px-4 py-3 font-semibold">Credits</th>
                    <th className="px-4 py-3 font-semibold">Allocated Teacher</th>
                    <th className="px-4 py-3 font-semibold">Classes</th>
                  </tr>
                </thead>
                <tbody>
                  {subjects.map((sub) => (
                    <tr
                      key={sub.code}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-medium text-[var(--color-accent)]">{sub.code}</td>
                      <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                        <span className="inline-flex items-center gap-1.5">
                          <BookOpen className="h-3.5 w-3.5 text-[var(--color-muted)]" />
                          {sub.name}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{sub.department}</td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{sub.credits}</td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{sub.assignedTeacher}</td>
                      <td className="px-4 py-3 text-[var(--color-muted)]">{sub.classes.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="promotion">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">Current Class</th>
                    <th className="px-4 py-3 font-semibold">GPA</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Progression</th>
                  </tr>
                </thead>
                <tbody>
                  {students
                    .filter((s) => s.status === 'Active')
                    .map((st) => {
                      const nextClass =
                        st.classLevel === 'Grade 10'
                          ? 'Grade 11'
                          : st.classLevel === 'Grade 11'
                            ? 'Grade 12'
                            : 'Graduated'
                      return (
                        <tr
                          key={st.id}
                          className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                        >
                          <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                            {st.name}
                            <span className="ml-2 text-[11px] font-normal text-[var(--color-muted)]">
                              ({st.studentNumber})
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[var(--color-body)]">
                            {st.classLevel} · {st.stream}
                          </td>
                          <td className="px-4 py-3 font-medium text-[var(--color-accent)]">{st.gpa}</td>
                          <td className="px-4 py-3 text-[var(--color-body)]">{st.status}</td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                onPromoteStudent(st.id, nextClass)
                                onNotice(`Promoted ${st.name} to ${nextClass}.`)
                              }}
                            >
                              Promote to {nextClass}
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="calendar">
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
          </TabsContent>
        </Tabs>
      </section>
    </div>
  )
}
