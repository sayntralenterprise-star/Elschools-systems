import { useState, type FormEvent } from 'react'
import {
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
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
  INITIAL_EXAMS,
  INITIAL_HOMEWORK_ASSIGNMENTS,
  INITIAL_HOMEWORK_SUBMISSIONS,
  type ExamScheduleItem,
  type HomeworkAssignment,
  type HomeworkSubmission,
} from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'

interface HomeworkModuleProps {
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

export function HomeworkModule({ onNavigateHome, onNotice }: HomeworkModuleProps) {
  const { school, terms } = useSchoolConfig()
  const [assignments, setAssignments] = useState<HomeworkAssignment[]>(INITIAL_HOMEWORK_ASSIGNMENTS)
  const [exams, setExams] = useState<ExamScheduleItem[]>(INITIAL_EXAMS)
  const [submissions, setSubmissions] = useState<HomeworkSubmission[]>(INITIAL_HOMEWORK_SUBMISSIONS)
  const [activeTab, setActiveTab] = useState<'assignments' | 'exams' | 'submissions'>('assignments')

  // Create / Edit Homework Dialog state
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

  // Create / Edit Exam Dialog state
  const [examModalOpen, setExamModalOpen] = useState(false)
  const [editingExamId, setEditingExamId] = useState<string | null>(null)
  const [examTitle, setExamTitle] = useState('Term 2 Final')
  const [examClassLevel, setExamClassLevel] = useState(school.classLevels[0] ?? 'Grade 11')
  const [examSubject, setExamSubject] = useState('Biology')
  const [examDate, setExamDate] = useState('2025-07-02')
  const [examMaxMarks, setExamMaxMarks] = useState(100)
  const [examStatus, setExamStatus] = useState<ExamScheduleItem['status']>('Scheduled')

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
      onNotice(`Updated homework "${title.trim()}".`)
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

  const openCreateExamModal = () => {
    setEditingExamId(null)
    setExamTitle('Term 2 Final')
    setExamClassLevel(school.classLevels[0] ?? 'Grade 11')
    setExamSubject('Biology')
    setExamDate('2025-07-02')
    setExamMaxMarks(100)
    setExamStatus('Scheduled')
    setExamModalOpen(true)
  }

  const openEditExamModal = (ex: ExamScheduleItem) => {
    setEditingExamId(ex.id)
    setExamTitle(ex.title)
    setExamClassLevel(ex.classLevel)
    setExamSubject(ex.subject)
    setExamDate(ex.date)
    setExamMaxMarks(ex.maxMarks)
    setExamStatus(ex.status)
    setExamModalOpen(true)
  }

  const handleSaveExam = (e: FormEvent) => {
    e.preventDefault()
    if (!examTitle.trim()) return

    if (editingExamId) {
      setExams((prev) =>
        prev.map((ex) =>
          ex.id === editingExamId
            ? {
                ...ex,
                title: examTitle.trim(),
                classLevel: examClassLevel.trim() || ex.classLevel,
                subject: examSubject.trim() || ex.subject,
                date: examDate,
                maxMarks: Math.max(10, Number(examMaxMarks) || 100),
                status: examStatus,
              }
            : ex
        )
      )
      onNotice(`Updated exam "${examTitle.trim()}".`)
    } else {
      const id = `EX-${exams.length + 1}`
      setExams((prev) => [
        {
          id,
          title: examTitle.trim(),
          term: school.currentSession,
          classLevel: examClassLevel.trim() || (school.classLevels[0] ?? 'Grade 11'),
          subject: examSubject.trim() || 'Biology',
          date: examDate,
          maxMarks: Math.max(10, Number(examMaxMarks) || 100),
          status: examStatus,
        },
        ...prev,
      ])
      onNotice(`Scheduled ${examSubject.trim() || 'Exam'} (${id}).`)
    }

    setEditingExamId(null)
    setExamModalOpen(false)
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

  const activeCount =
    assignments.filter((a) => a.status === 'Open').length +
    exams.filter((e) => e.status === 'Scheduled').length

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Assignments"
        count={assignments.length + exams.length}
        breadcrumb={{ current: 'Assignments', onHome: onNavigateHome }}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9"
              onClick={openCreateExamModal}
            >
              <Calendar className="h-3.5 w-3.5" />
              Schedule Exam
            </Button>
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
          </div>
        }
      />

      <KpiCardGrid ariaLabel="Assignments summary metrics">
        <KpiCard label="Homework" value={assignments.length} icon={ClipboardList} tone="blue" />
        <KpiCard label="Exams" value={exams.length} icon={FileSpreadsheet} tone="violet" />
        <KpiCard label="Active / Scheduled" value={activeCount} icon={BookOpenCheck} tone="emerald" />
        <KpiCard
          label="Submissions Graded"
          value={`${submissions.filter((s) => s.status === 'Graded').length} / ${submissions.length}`}
          icon={CheckCircle2}
          tone="amber"
        />
      </KpiCardGrid>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'assignments' | 'exams' | 'submissions')}
      >
        <TabsList className="border-b-0 pb-0" aria-label="Assignments sections">
          <TabsTrigger value="assignments">Homework</TabsTrigger>
          <TabsTrigger value="exams">Exams</TabsTrigger>
          <TabsTrigger value="submissions">Student Submissions</TabsTrigger>
        </TabsList>

        <TabsContent value="assignments" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Homework</DataTableTh>
                  <DataTableTh>{terms.cohortSingular} &amp; {terms.unitSingular}</DataTableTh>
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
                        label: 'Edit Homework',
                        icon: Pencil,
                        tone: 'secondary',
                        inMenu: true,
                        onClick: () => openEditModal(hw),
                      },
                      {
                        id: 'toggle',
                        label: hw.status === 'Closed' ? 'Reopen Homework' : 'Close Homework',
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
                        label: 'Delete Homework',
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

        <TabsContent value="exams" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Exam</DataTableTh>
                  <DataTableTh>{terms.cohortSingular}</DataTableTh>
                  <DataTableTh>{terms.unitSingular}</DataTableTh>
                  <DataTableTh>Date</DataTableTh>
                  <DataTableTh>Max Marks</DataTableTh>
                  <DataTableTh>Status</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {exams.map((ex) => {
                    const rowActions: RowActionItem[] = [
                      {
                        id: 'edit-exam',
                        label: 'Edit Exam',
                        icon: Pencil,
                        tone: 'primary',
                        onClick: () => openEditExamModal(ex),
                      },
                      {
                        id: 'delete-exam',
                        label: 'Delete Exam',
                        icon: Trash2,
                        tone: 'danger',
                        inMenu: true,
                        onClick: () => {
                          setExams((prev) => prev.filter((item) => item.id !== ex.id))
                          onNotice(`Removed scheduled exam "${ex.title}".`)
                        },
                      },
                    ]

                    return (
                      <DataTableRow key={ex.id}>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-[var(--color-ink)]">{ex.title}</p>
                          <p className="font-mono text-[11px] text-[var(--color-accent)]">
                            {ex.id} · {ex.term}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-[var(--color-body)]">{ex.classLevel}</td>
                        <td className="px-3 py-3 text-[var(--color-body)]">{ex.subject}</td>
                        <td className="px-3 py-3 text-[var(--color-muted)]">{ex.date}</td>
                        <td className="px-3 py-3 tabular-nums text-[var(--color-body)]">
                          {ex.maxMarks}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                              ex.status === 'Published' && 'bg-[#DCFCE7] text-[#15803D]',
                              ex.status === 'Grading' && 'bg-[#FEF3C7] text-[#B45309]',
                              ex.status === 'Scheduled' &&
                                'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                            )}
                          >
                            {ex.status}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <TableRowActions menuLabel={`Actions for ${ex.title}`} actions={rowActions} />
                        </td>
                      </DataTableRow>
                    )
                  })}
                  {exams.length === 0 && (
                    <DataTableEmpty colSpan={7} message="No examinations scheduled yet." />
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
                  <DataTableTh>{terms.learnerSingular}</DataTableTh>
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

      {/* Create / Edit Homework Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingId ? 'Edit Homework' : 'Create Homework'}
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
                <label className="mb-1 block text-xs font-medium">{terms.unitSingular}</label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{terms.cohortSingular}</label>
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
                <label className="mb-1 block text-xs font-medium">Assigned {terms.instructorSingular}</label>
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

      {/* Create / Edit Exam Dialog */}
      <Dialog open={examModalOpen} onOpenChange={setExamModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingExamId ? 'Edit Exam' : 'Schedule Exam'}</DialogTitle>
            <DialogDescription>
              Manage examination papers and dates for {school.currentSession}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveExam} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Exam Title *</label>
              <input
                required
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">{terms.cohortSingular}</label>
                <input
                  value={examClassLevel}
                  onChange={(e) => setExamClassLevel(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{terms.unitSingular}</label>
                <input
                  value={examSubject}
                  onChange={(e) => setExamSubject(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Date</label>
                <input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Max Marks</label>
                <input
                  type="number"
                  min={10}
                  value={examMaxMarks}
                  onChange={(e) => setExamMaxMarks(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select
                  value={examStatus}
                  onChange={(e) => setExamStatus(e.target.value as ExamScheduleItem['status'])}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option value="Scheduled">Scheduled</option>
                  <option value="Grading">Grading</option>
                  <option value="Published">Published</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setExamModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                {editingExamId ? 'Save Changes' : 'Save Exam'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
