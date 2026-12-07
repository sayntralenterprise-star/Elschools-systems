import { useState, type FormEvent } from 'react'
import {
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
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
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { TableRowActions, type RowActionItem } from '@/components/ui/row-actions'
import { ModuleHeader, SurfaceCard } from '@/components/ui/surface-card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  INITIAL_HOMEWORK_ASSIGNMENTS,
  INITIAL_HOMEWORK_SUBMISSIONS,
  type HomeworkAssignment,
  type HomeworkSubmission,
} from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'

interface HomeworkModuleProps {
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

export function HomeworkModule({ onNavigateHome, onNotice }: HomeworkModuleProps) {
  const { school } = useSchoolConfig()
  const [assignments, setAssignments] = useState<HomeworkAssignment[]>(INITIAL_HOMEWORK_ASSIGNMENTS)
  const [submissions, setSubmissions] = useState<HomeworkSubmission[]>(INITIAL_HOMEWORK_SUBMISSIONS)
  const [activeTab, setActiveTab] = useState<'assignments' | 'submissions'>('assignments')

  // Create / Edit Assignment Dialog state
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('Physics')
  const [classLevel, setClassLevel] = useState(
    `${school.classLevels[0] ?? 'Grade 11'} - Science`
  )
  const [teacher, setTeacher] = useState('Dr. Alan Grant')
  const [dueDate, setDueDate] = useState('2025-04-22')
  const [totalStudents, setTotalStudents] = useState(41)
  const [status, setStatus] = useState<HomeworkAssignment['status']>('Open')

  const classOptions = Array.from(
    new Set([
      ...school.classLevels.map((lvl) => `${lvl} - Science`),
      'Grade 11 - Commerce',
      classLevel,
    ])
  )

  const openCreateModal = () => {
    setEditingId(null)
    setTitle('')
    setSubject('Physics')
    setClassLevel(`${school.classLevels[0] ?? 'Grade 11'} - Science`)
    setTeacher('Dr. Alan Grant')
    setDueDate('2025-04-22')
    setTotalStudents(41)
    setStatus('Open')
    setModalOpen(true)
  }

  const openEditModal = (hw: HomeworkAssignment) => {
    setEditingId(hw.id)
    setTitle(hw.title)
    setSubject(hw.subject)
    setClassLevel(hw.classLevel)
    setTeacher(hw.teacher)
    setDueDate(hw.dueDate)
    setTotalStudents(hw.totalStudents)
    setStatus(hw.status)
    setModalOpen(true)
  }

  const handleSaveAssignment = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return

    if (editingId) {
      setAssignments((prev) =>
        prev.map((hw) =>
          hw.id === editingId
            ? {
                ...hw,
                title: title.trim(),
                subject: subject.trim() || hw.subject,
                classLevel,
                teacher: teacher.trim() || hw.teacher,
                dueDate,
                totalStudents: Math.max(1, Number(totalStudents) || hw.totalStudents),
                status,
              }
            : hw
        )
      )
      onNotice(`Updated assignment "${title.trim()}".`)
    } else {
      const next: HomeworkAssignment = {
        id: `HW-${101 + assignments.length}`,
        title: title.trim(),
        subject: subject.trim() || 'General',
        classLevel,
        teacher: teacher.trim() || school.adminName,
        dueDate,
        submittedCount: 0,
        totalStudents: Math.max(1, Number(totalStudents) || 40),
        status,
      }
      setAssignments((prev) => [next, ...prev])
      onNotice(`Assigned "${next.title}" to ${next.classLevel}.`)
    }

    setTitle('')
    setEditingId(null)
    setModalOpen(false)
  }

  const handleGradeSubmission = (subId: string, score: string) => {
    setSubmissions((prev) =>
      prev.map((s) =>
        s.id === subId
          ? {
              ...s,
              score,
              status: score.trim() ? 'Graded' : 'Submitted',
            }
          : s
      )
    )
  }

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Homework &amp; Assignments"
        count={assignments.length}
        breadcrumb={{ current: 'Homework', onHome: onNavigateHome }}
        actions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="h-9 rounded-[var(--radius-md)] px-4"
            onClick={openCreateModal}
          >
            <Plus className="h-3.5 w-3.5" />
            New Homework
          </Button>
        }
      />

      <KpiCardGrid ariaLabel="Homework metrics">
        <KpiCard
          label="Total Assignments"
          value={assignments.length}
          icon={ClipboardList}
          tone="blue"
        />
        <KpiCard
          label="Open / Active"
          value={assignments.filter((a) => a.status === 'Open').length}
          icon={BookOpenCheck}
          tone="emerald"
        />
        <KpiCard
          label="Submissions Graded"
          value={`${submissions.filter((s) => s.status === 'Graded').length} / ${submissions.length}`}
          icon={CheckCircle2}
          tone="violet"
        />
      </KpiCardGrid>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'assignments' | 'submissions')}
      >
        <TabsList className="border-b-0 pb-0" aria-label="Homework sections">
          <TabsTrigger value="assignments">Assignments</TabsTrigger>
          <TabsTrigger value="submissions">Student Submissions &amp; Grading</TabsTrigger>
        </TabsList>

        <TabsContent value="assignments" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Assignment</DataTableTh>
                  <DataTableTh>Class &amp; Subject</DataTableTh>
                  <DataTableTh>Due Date</DataTableTh>
                  <DataTableTh>Submissions</DataTableTh>
                  <DataTableTh>Status</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {assignments.map((hw) => {
                    const nextStatus: HomeworkAssignment['status'] =
                      hw.status === 'Closed' ? 'Open' : 'Closed'
                    const rowActions: RowActionItem[] = [
                      {
                        id: 'grade',
                        label: 'Grade Submissions',
                        icon: ClipboardList,
                        tone: 'primary',
                        onClick: () => setActiveTab('submissions'),
                      },
                      {
                        id: 'edit',
                        label: 'Edit Assignment',
                        icon: Pencil,
                        tone: 'secondary',
                        inMenu: true,
                        onClick: () => openEditModal(hw),
                      },
                      {
                        id: 'toggle',
                        label: hw.status === 'Closed' ? 'Reopen Assignment' : 'Close Assignment',
                        icon: CheckCircle2,
                        inMenu: true,
                        onClick: () => {
                          setAssignments((prev) =>
                            prev.map((x) => (x.id === hw.id ? { ...x, status: nextStatus } : x))
                          )
                          onNotice(`Marked "${hw.title}" as ${nextStatus}.`)
                        },
                      },
                      {
                        id: 'delete',
                        label: 'Delete Assignment',
                        icon: Trash2,
                        tone: 'danger',
                        inMenu: true,
                        dividerBefore: true,
                        onClick: () => {
                          setAssignments((prev) => prev.filter((x) => x.id !== hw.id))
                          onNotice(`Deleted homework "${hw.title}".`)
                        },
                      },
                    ]

                    return (
                      <DataTableRow key={hw.id}>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-[var(--color-ink)]">{hw.title}</p>
                          <p className="text-[11px] text-[var(--color-muted)]">
                            <span className="font-mono font-medium text-[var(--color-accent)]">
                              {hw.id}
                            </span>{' '}
                            · {hw.teacher}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-[var(--color-body)]">
                          {hw.subject} · {hw.classLevel}
                        </td>
                        <td className="px-3 py-3 text-[var(--color-muted)]">{hw.dueDate}</td>
                        <td className="px-3 py-3 font-medium tabular-nums text-[var(--color-ink)]">
                          {hw.submittedCount} / {hw.totalStudents}
                        </td>
                        <td className="px-3 py-3">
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
                        <td className="px-3 py-3 text-right">
                          <TableRowActions
                            menuLabel={`Actions for ${hw.title}`}
                            actions={rowActions}
                          />
                        </td>
                      </DataTableRow>
                    )
                  })}
                  {assignments.length === 0 && (
                    <DataTableEmpty colSpan={6} message="No homework assignments published yet." />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="submissions" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Student</DataTableTh>
                  <DataTableTh>Assignment</DataTableTh>
                  <DataTableTh>Submitted At</DataTableTh>
                  <DataTableTh>Status</DataTableTh>
                  <DataTableTh align="right">Score (%)</DataTableTh>
                </DataTableHead>
                <tbody>
                  {submissions.map((sub) => (
                    <DataTableRow key={sub.id}>
                      <td className="px-3 py-3 font-semibold text-[var(--color-ink)]">
                        {sub.studentName}
                        <span className="ml-1.5 font-mono text-[10px] font-normal text-[var(--color-muted)]">
                          ({sub.studentId})
                        </span>
                      </td>
                      <td className="px-3 py-3 text-[var(--color-body)]">{sub.assignmentTitle}</td>
                      <td className="px-3 py-3 text-[var(--color-muted)]">{sub.submittedAt}</td>
                      <td className="px-3 py-3">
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
                      <td className="px-3 py-3 text-right">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          placeholder="—"
                          value={sub.score}
                          onChange={(e) => handleGradeSubmission(sub.id, e.target.value)}
                          className="h-7 w-16 rounded border border-[var(--color-border)] px-2 text-right text-xs tabular-nums"
                        />
                      </td>
                    </DataTableRow>
                  ))}
                  {submissions.length === 0 && (
                    <DataTableEmpty colSpan={5} message="No student submissions recorded." />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>
      </Tabs>

      {/* Create / Edit Homework Assignment Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingId ? 'Edit Homework Assignment' : 'Create Homework Assignment'}
            </DialogTitle>
            <DialogDescription>
              Assign homework to a class, set a due date, and manage submission status.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveAssignment} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Title *</label>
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
                  {classOptions.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Assigned Teacher</label>
                <input
                  value={teacher}
                  onChange={(e) => setTeacher(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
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
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Class Size</label>
                <input
                  type="number"
                  min={1}
                  value={totalStudents}
                  onChange={(e) => setTotalStudents(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as HomeworkAssignment['status'])}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option value="Open">Open</option>
                  <option value="Grading">Grading</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                {editingId ? 'Save Changes' : 'Publish Homework'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
