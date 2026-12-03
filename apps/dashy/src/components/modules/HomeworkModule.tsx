import { useState, type FormEvent } from 'react'
import { BookOpenCheck, CheckCircle2, ClipboardList, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  INITIAL_HOMEWORK_ASSIGNMENTS,
  INITIAL_HOMEWORK_SUBMISSIONS,
  type HomeworkAssignment,
  type HomeworkSubmission,
} from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'

export function HomeworkModule({ onNotice }: { onNotice: (message: string) => void }) {
  const { school } = useSchoolConfig()
  const [assignments, setAssignments] = useState<HomeworkAssignment[]>(INITIAL_HOMEWORK_ASSIGNMENTS)
  const [submissions, setSubmissions] = useState<HomeworkSubmission[]>(INITIAL_HOMEWORK_SUBMISSIONS)
  const [modalOpen, setModalOpen] = useState(false)

  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('Physics')
  const [classLevel, setClassLevel] = useState('Grade 11 - Science')
  const [dueDate, setDueDate] = useState('2025-04-22')

  const handleCreateAssignment = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const next: HomeworkAssignment = {
      id: `HW-${101 + assignments.length}`,
      title: title.trim(),
      subject,
      classLevel,
      teacher: 'Dr. Alan Grant',
      dueDate,
      submittedCount: 0,
      totalStudents: 41,
      status: 'Open',
    }
    setAssignments((prev) => [next, ...prev])
    setTitle('')
    setModalOpen(false)
    onNotice(`Assigned "${next.title}" to ${next.classLevel}.`)
  }

  const handleGradeSubmission = (subId: string, score: string) => {
    setSubmissions((prev) =>
      prev.map((s) =>
        s.id === subId
          ? {
              ...s,
              score,
              status: score.trim() ? 'Graded' : s.status,
            }
          : s
      )
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            Homework & Assignments
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Publish class homework, track submission rates, and grade student work.
          </p>
        </div>

        <Button type="button" variant="primary" onClick={() => setModalOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          New Homework
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <div>
            <p className="text-xs text-[var(--color-muted)]">Total Assignments</p>
            <p className="mt-1 text-xl font-bold text-[var(--color-ink)]">{assignments.length}</p>
          </div>
          <ClipboardList className="h-5 w-5 text-[var(--color-accent)]" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <div>
            <p className="text-xs text-[var(--color-muted)]">Open / Active</p>
            <p className="mt-1 text-xl font-bold text-[#15803D]">
              {assignments.filter((a) => a.status === 'Open').length}
            </p>
          </div>
          <BookOpenCheck className="h-5 w-5 text-[#16A34A]" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <div>
            <p className="text-xs text-[var(--color-muted)]">Submissions Graded</p>
            <p className="mt-1 text-xl font-bold text-[var(--color-ink)]">
              {submissions.filter((s) => s.status === 'Graded').length} / {submissions.length}
            </p>
          </div>
          <CheckCircle2 className="h-5 w-5 text-[var(--color-accent)]" aria-hidden="true" />
        </div>
      </div>

      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <Tabs defaultValue="assignments">
          <TabsList>
            <TabsTrigger value="assignments">Assignments</TabsTrigger>
            <TabsTrigger value="submissions">Student Submissions & Grading</TabsTrigger>
          </TabsList>

          <TabsContent value="assignments">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">ID</th>
                    <th className="px-4 py-3 font-semibold">Assignment</th>
                    <th className="px-4 py-3 font-semibold">Class & Subject</th>
                    <th className="px-4 py-3 font-semibold">Due Date</th>
                    <th className="px-4 py-3 font-semibold">Submissions</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {assignments.map((hw) => (
                    <tr
                      key={hw.id}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-medium text-[var(--color-accent)]">{hw.id}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[var(--color-ink)]">{hw.title}</p>
                        <p className="text-[10px] text-[var(--color-muted)]">{hw.teacher}</p>
                      </td>
                      <td className="px-4 py-3 text-[var(--color-body)]">
                        {hw.subject} · {hw.classLevel}
                      </td>
                      <td className="px-4 py-3 text-[var(--color-muted)]">{hw.dueDate}</td>
                      <td className="px-4 py-3 font-medium text-[var(--color-ink)]">
                        {hw.submittedCount} / {hw.totalStudents}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                            hw.status === 'Open' && 'bg-[#DCFCE7] text-[#15803D]',
                            hw.status === 'Grading' && 'bg-[#FEF3C7] text-[#B45309]',
                            hw.status === 'Closed' &&
                              'bg-[var(--color-surface-muted)] text-[var(--color-muted)]'
                          )}
                        >
                          {hw.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="submissions">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">Assignment</th>
                    <th className="px-4 py-3 font-semibold">Submitted At</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Score (%)</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((sub) => (
                    <tr
                      key={sub.id}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                        {sub.studentName}
                        <span className="ml-1.5 text-[10px] font-normal text-[var(--color-muted)]">
                          ({sub.studentId})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{sub.assignmentTitle}</td>
                      <td className="px-4 py-3 text-[var(--color-muted)]">{sub.submittedAt}</td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                            sub.status === 'Graded' && 'bg-[#DCFCE7] text-[#15803D]',
                            sub.status === 'Submitted' && 'bg-[#DBEAFE] text-[#1D4ED8]',
                            sub.status === 'Late' && 'bg-[#FEF3C7] text-[#B45309]',
                            sub.status === 'Missing' && 'bg-[#FEE2E2] text-[#B91C1C]'
                          )}
                        >
                          {sub.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          placeholder="—"
                          value={sub.score}
                          onChange={(e) => handleGradeSubmission(sub.id, e.target.value)}
                          className="h-7 w-16 rounded border border-[var(--color-border)] px-2 text-right text-xs"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>
        </Tabs>
      </section>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Homework Assignment</DialogTitle>
            <DialogDescription>Assign homework to a class and set a due date.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateAssignment} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Thermodynamics Chapter 4 Exercises"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Subject</label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Class</label>
                <select
                  value={classLevel}
                  onChange={(e) => setClassLevel(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {school.classLevels.map((lvl) => (
                    <option key={lvl} value={`${lvl} - Science`}>
                      {lvl} - Science
                    </option>
                  ))}
                  <option>Grade 11 - Commerce</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Publish Homework
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
