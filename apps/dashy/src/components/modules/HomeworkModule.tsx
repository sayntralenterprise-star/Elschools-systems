import { useMemo, useState, type FormEvent } from 'react'
import {
  Award,
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  ClipboardEdit,
  ClipboardList,
  FileSpreadsheet,
  Pencil,
  Plus,
  RefreshCw,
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
import { ConfirmDialog, useConfirmDialog } from '@/components/ui/confirm-dialog'
import { ExportFormatMenu } from '@/components/ui/export-menu'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import {
  IconActionTooltipButton,
  TableRowActions,
  type RowActionItem,
} from '@/components/ui/row-actions'
import { ModuleHeader, SurfaceCard } from '@/components/ui/surface-card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  INITIAL_EXAMS,
  INITIAL_HOMEWORK_ASSIGNMENTS,
  INITIAL_STUDENTS,
  type ExamScheduleItem,
  type HomeworkAssignment,
  type ManagedStudent,
  type SubjectCourse,
} from '@/data/mockSchoolCore'
import { exportDocument, type ExportFormat } from '@/lib/exportEngine'
import {
  resolveDefaultComponentId,
  scalePercentToComponent,
  type GradebookSyncPayload,
} from '@/lib/gradebookSync'
import { cn } from '@/lib/utils'

interface TeacherAssignmentSlot extends HomeworkAssignment {
  maxMarks: number
}

interface SlotMarkEntry {
  rawScore: string
  absent: boolean
  remark: string
  postedLabel?: string
}

type SlotMarksMap = Record<string, Record<string, SlotMarkEntry>>

interface HomeworkModuleProps {
  students?: ManagedStudent[]
  courses?: SubjectCourse[]
  onSyncScoreToGradebook?: (payload: GradebookSyncPayload) => {
    status: 'updated' | 'created' | 'locked'
    scaledScore: number
    componentLabel: string
    maxMarks: number
  }
  onOpenGrading?: (subject?: string) => void
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

const INITIAL_TEACHER_MARKS: SlotMarksMap = {
  'hw:HW-102': {
    '2150': { rawScore: '19', absent: false, remark: 'Accurate titration setup' },
    '2151': { rawScore: '16', absent: false, remark: 'Clean calculations' },
  },
}

export function HomeworkModule({
  students = INITIAL_STUDENTS,
  courses = [],
  onSyncScoreToGradebook,
  onOpenGrading,
  onNavigateHome,
  onNotice,
}: HomeworkModuleProps) {
  const { school, terms, gradingPlugin } = useSchoolConfig()
  const { confirm, confirmDialogProps } = useConfirmDialog()
  const schema = school.assessmentSchema
  const passMark = school.passMark

  const [assignments, setAssignments] = useState<TeacherAssignmentSlot[]>(() =>
    INITIAL_HOMEWORK_ASSIGNMENTS.map((hw) => ({ ...hw, maxMarks: 20 }))
  )
  const [exams, setExams] = useState<ExamScheduleItem[]>(INITIAL_EXAMS)
  const [activeTab, setActiveTab] = useState<'assignments' | 'exams' | 'marking'>('assignments')

  // Teacher manual mark ledger keyed by slotKey ("hw:<id>" or "ex:<id>") -> studentId
  const [slotMarks, setSlotMarks] = useState<SlotMarksMap>(INITIAL_TEACHER_MARKS)
  const [selectedSlotKey, setSelectedSlotKey] = useState<string>(() => {
    const firstHw = INITIAL_HOMEWORK_ASSIGNMENTS[1] ?? INITIAL_HOMEWORK_ASSIGNMENTS[0]
    return firstHw ? `hw:${firstHw.id}` : `ex:${INITIAL_EXAMS[0]?.id ?? 'EX-1'}`
  })
  const [showAllLearners, setShowAllLearners] = useState(false)

  // Mapping each homework or exam ID to an active assessment schema column
  const [gradingComponentMap, setGradingComponentMap] = useState<Record<string, string>>({})

  const defaultHwCompId = resolveDefaultComponentId(schema, 'homework')
  const defaultExamCompId = resolveDefaultComponentId(schema, 'exam')

  const getComponentForItem = (itemId: string, kind: 'homework' | 'exam') => {
    const mappedId =
      gradingComponentMap[itemId] ?? (kind === 'exam' ? defaultExamCompId : defaultHwCompId)
    return (
      schema.find((c) => c.id === mappedId) ??
      schema[0] ?? { id: mappedId, label: kind === 'exam' ? 'Exam' : 'Assignment', maxMarks: 15 }
    )
  }

  // Create / Edit Class Assignment Slot Dialog state
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState(courses[0]?.name ?? 'Physics')
  const [classLevel, setClassLevel] = useState(
    `${school.classLevels[0] ?? 'Grade 11'} - Science`
  )
  const [teacher, setTeacher] = useState(school.adminName)
  const [dueDate, setDueDate] = useState('2025-04-22')
  const [hwMaxMarks, setHwMaxMarks] = useState(20)
  const [status, setStatus] = useState<HomeworkAssignment['status']>('Open')
  const [hwComponentId, setHwComponentId] = useState(defaultHwCompId)

  // Create / Edit Exam Slot Dialog state
  const [examModalOpen, setExamModalOpen] = useState(false)
  const [editingExamId, setEditingExamId] = useState<string | null>(null)
  const [examTitle, setExamTitle] = useState('Term 2 Final')
  const [examClassLevel, setExamClassLevel] = useState(school.classLevels[0] ?? 'Grade 11')
  const [examSubject, setExamSubject] = useState(courses[0]?.name ?? 'Biology')
  const [examDate, setExamDate] = useState('2025-07-02')
  const [examMaxMarks, setExamMaxMarks] = useState(100)
  const [examStatus, setExamStatus] = useState<ExamScheduleItem['status']>('Scheduled')
  const [examComponentId, setExamComponentId] = useState(defaultExamCompId)

  const classOptions = Array.from(
    new Set([
      ...school.classLevels.map((lvl) => `${lvl} - Science`),
      ...school.classLevels,
      'Grade 11 - Commerce',
      classLevel,
    ])
  )

  const subjectSuggestions = Array.from(
    new Set([
      ...courses.map((c) => c.name),
      ...assignments.map((a) => a.subject),
      ...exams.map((e) => e.subject),
    ])
  )

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Active'),
    [students]
  )

  // Unified slot list for Mark Recording Sheet
  const allSlots = useMemo(() => {
    const hwSlots = assignments.map((hw) => ({
      key: `hw:${hw.id}`,
      id: hw.id,
      kind: 'homework' as const,
      title: hw.title,
      subject: hw.subject,
      classLevel: hw.classLevel,
      maxMarks: hw.maxMarks,
      dateLabel: hw.dueDate,
    }))
    const exSlots = exams.map((ex) => ({
      key: `ex:${ex.id}`,
      id: ex.id,
      kind: 'exam' as const,
      title: ex.title,
      subject: ex.subject,
      classLevel: ex.classLevel,
      maxMarks: ex.maxMarks,
      dateLabel: ex.date,
    }))
    return { hwSlots, exSlots, combined: [...hwSlots, ...exSlots] }
  }, [assignments, exams])

  const activeSlot =
    allSlots.combined.find((s) => s.key === selectedSlotKey) ?? allSlots.combined[0]

  const slotRoster = useMemo(() => {
    if (!activeSlot || showAllLearners) return activeStudents
    const slotLvl = activeSlot.classLevel.toLowerCase()
    const matched = activeStudents.filter((s) => {
      const stuLvl = s.classLevel.toLowerCase()
      return slotLvl.startsWith(stuLvl) || stuLvl.startsWith(slotLvl) || slotLvl.includes(stuLvl)
    })
    return matched.length > 0 ? matched : activeStudents
  }, [activeSlot, activeStudents, showAllLearners])

  const getMarkedCountForSlot = (slotKey: string) => {
    const entries = slotMarks[slotKey]
    if (!entries) return 0
    return Object.values(entries).filter(
      (e) => e.absent || (e.rawScore.trim() !== '' && !Number.isNaN(Number(e.rawScore)))
    ).length
  }

  const totalMarksEntered = useMemo(
    () =>
      Object.values(slotMarks).reduce(
        (sum, entries) =>
          sum +
          Object.values(entries).filter(
            (e) => e.absent || (e.rawScore.trim() !== '' && !Number.isNaN(Number(e.rawScore)))
          ).length,
        0
      ),
    [slotMarks]
  )

  const totalPostedCount = useMemo(
    () =>
      Object.values(slotMarks).reduce(
        (sum, entries) => sum + Object.values(entries).filter((e) => Boolean(e.postedLabel)).length,
        0
      ),
    [slotMarks]
  )

  const openCreateModal = () => {
    setEditingId(null)
    setTitle('')
    setSubject(courses[0]?.name ?? 'Physics')
    setClassLevel(`${school.classLevels[0] ?? 'Grade 11'} - Science`)
    setTeacher(school.adminName)
    setDueDate(new Date().toISOString().slice(0, 10))
    setHwMaxMarks(20)
    setStatus('Open')
    setHwComponentId(defaultHwCompId)
    setModalOpen(true)
  }

  const openEditModal = (hw: TeacherAssignmentSlot) => {
    setEditingId(hw.id)
    setTitle(hw.title)
    setSubject(hw.subject)
    setClassLevel(hw.classLevel)
    setTeacher(hw.teacher)
    setDueDate(hw.dueDate)
    setHwMaxMarks(hw.maxMarks)
    setStatus(hw.status)
    setHwComponentId(getComponentForItem(hw.id, 'homework').id)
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
                maxMarks: Math.max(1, Number(hwMaxMarks) || hw.maxMarks),
                status,
              }
            : hw
        )
      )
      setGradingComponentMap((prev) => ({ ...prev, [editingId]: hwComponentId }))
      onNotice(`Updated assignment slot "${title.trim()}".`)
    } else {
      const nextId = `HW-${101 + assignments.length}`
      const next: TeacherAssignmentSlot = {
        id: nextId,
        title: title.trim(),
        subject: subject.trim() || 'General',
        classLevel,
        teacher: teacher.trim() || school.adminName,
        dueDate,
        submittedCount: 0,
        totalStudents: Math.max(1, activeStudents.length || 40),
        status,
        maxMarks: Math.max(1, Number(hwMaxMarks) || 20),
      }
      setAssignments((prev) => [next, ...prev])
      setGradingComponentMap((prev) => ({ ...prev, [nextId]: hwComponentId }))
      setSelectedSlotKey(`hw:${nextId}`)
      onNotice(`Created assignment slot "${next.title}" (out of ${next.maxMarks}).`)
    }

    setTitle('')
    setEditingId(null)
    setModalOpen(false)
  }

  const openCreateExamModal = () => {
    setEditingExamId(null)
    setExamTitle('Term 2 Final')
    setExamClassLevel(school.classLevels[0] ?? 'Grade 11')
    setExamSubject(courses[0]?.name ?? 'Biology')
    setExamDate(new Date().toISOString().slice(0, 10))
    setExamMaxMarks(100)
    setExamStatus('Scheduled')
    setExamComponentId(defaultExamCompId)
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
    setExamComponentId(getComponentForItem(ex.id, 'exam').id)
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
                maxMarks: Math.max(1, Number(examMaxMarks) || 100),
                status: examStatus,
              }
            : ex
        )
      )
      setGradingComponentMap((prev) => ({ ...prev, [editingExamId]: examComponentId }))
      onNotice(`Updated exam slot "${examTitle.trim()}".`)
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
          maxMarks: Math.max(1, Number(examMaxMarks) || 100),
          status: examStatus,
        },
        ...prev,
      ])
      setGradingComponentMap((prev) => ({ ...prev, [id]: examComponentId }))
      setSelectedSlotKey(`ex:${id}`)
      onNotice(`Created exam slot "${examTitle.trim()}" (${id}).`)
    }

    setEditingExamId(null)
    setExamModalOpen(false)
  }

  const updateStudentMarkEntry = (
    slotKey: string,
    studentId: string,
    patch: Partial<SlotMarkEntry>
  ) => {
    setSlotMarks((prev) => {
      const slotMap = prev[slotKey] ?? {}
      const current = slotMap[studentId] ?? { rawScore: '', absent: false, remark: '' }
      return {
        ...prev,
        [slotKey]: {
          ...slotMap,
          [studentId]: {
            ...current,
            ...patch,
            postedLabel: undefined,
          },
        },
      }
    })
  }

  const openMarkingForSlot = (slotKey: string) => {
    setSelectedSlotKey(slotKey)
    setActiveTab('marking')
  }

  const postSingleStudentMark = (student: ManagedStudent) => {
    if (!activeSlot || !onSyncScoreToGradebook) return
    const entry = slotMarks[activeSlot.key]?.[student.id]
    if (!entry || entry.rawScore.trim() === '' || Number.isNaN(Number(entry.rawScore))) {
      onNotice(`Enter a mark for ${student.name} before posting to Grading.`)
      return
    }
    const rawNum = Math.min(activeSlot.maxMarks, Math.max(0, Number(entry.rawScore)))
    const scorePercent = Math.round((rawNum / Math.max(1, activeSlot.maxMarks)) * 100)
    const comp = getComponentForItem(activeSlot.id, activeSlot.kind)
    const evalRes = gradingPlugin.evaluate(scorePercent, entry.absent, passMark)

    const result = onSyncScoreToGradebook({
      studentId: student.id,
      studentName: student.name,
      classLevel: student.classLevel,
      subject: activeSlot.subject,
      componentId: comp.id,
      scorePercent: entry.absent ? 0 : scorePercent,
      remark: entry.remark.trim() || `${activeSlot.title}: ${evalRes.grade} (${rawNum}/${activeSlot.maxMarks})`,
    })

    if (result.status === 'locked') {
      onNotice(`Gradebook row for ${student.name} (${activeSlot.subject}) is locked in Grading.`)
      return
    }

    setSlotMarks((prev) => ({
      ...prev,
      [activeSlot.key]: {
        ...(prev[activeSlot.key] ?? {}),
        [student.id]: {
          ...entry,
          postedLabel: `${result.scaledScore}/${result.maxMarks} ${result.componentLabel}`,
        },
      },
    }))
    onNotice(
      `Posted ${student.name}'s mark (${rawNum}/${activeSlot.maxMarks} -> ${result.scaledScore}/${result.maxMarks} ${result.componentLabel}) to Grading.`
    )
  }

  const postAllMarksForSlot = () => {
    if (!activeSlot || !onSyncScoreToGradebook) return
    const comp = getComponentForItem(activeSlot.id, activeSlot.kind)
    const currentSlotMap = { ...(slotMarks[activeSlot.key] ?? {}) }
    let postedCount = 0
    let lockedCount = 0

    for (const stu of slotRoster) {
      const entry = currentSlotMap[stu.id]
      if (!entry || entry.rawScore.trim() === '' || Number.isNaN(Number(entry.rawScore))) {
        continue
      }
      const rawNum = Math.min(activeSlot.maxMarks, Math.max(0, Number(entry.rawScore)))
      const scorePercent = entry.absent
        ? 0
        : Math.round((rawNum / Math.max(1, activeSlot.maxMarks)) * 100)
      const evalRes = gradingPlugin.evaluate(scorePercent, entry.absent, passMark)

      const result = onSyncScoreToGradebook({
        studentId: stu.id,
        studentName: stu.name,
        classLevel: stu.classLevel,
        subject: activeSlot.subject,
        componentId: comp.id,
        scorePercent,
        remark: entry.remark.trim() || `${activeSlot.title}: ${evalRes.grade} (${rawNum}/${activeSlot.maxMarks})`,
      })

      if (result.status === 'locked') {
        lockedCount++
      } else {
        postedCount++
        currentSlotMap[stu.id] = {
          ...entry,
          postedLabel: `${result.scaledScore}/${result.maxMarks} ${result.componentLabel}`,
        }
      }
    }

    if (postedCount === 0 && lockedCount === 0) {
      onNotice('Enter at least one student mark in this slot before posting to Grading.')
      return
    }

    setSlotMarks((prev) => ({
      ...prev,
      [activeSlot.key]: currentSlotMap,
    }))
    onNotice(
      `Posted ${postedCount} mark(s) from "${activeSlot.title}" to Grading${
        lockedCount > 0 ? ` (${lockedCount} locked skipped)` : ''
      }.`
    )
  }

  const handleExportMarkingSheet = (format: ExportFormat) => {
    if (!activeSlot) return
    const comp = getComponentForItem(activeSlot.id, activeSlot.kind)
    const res = exportDocument(
      {
        filenameBase: `${school.id}-marking-sheet-${activeSlot.id.toLowerCase()}`,
        title: `${school.schoolName} — Teacher Marking Sheet`,
        subtitle: `${activeSlot.title} · ${activeSlot.subject} (${activeSlot.classLevel}) · Out of ${activeSlot.maxMarks}`,
        sheetName: activeSlot.id,
        orientation: 'landscape',
        sections: [
          {
            heading: `${activeSlot.title} (${comp.label} / ${comp.maxMarks})`,
            meta: [
              { label: terms.unitSingular, value: activeSlot.subject },
              { label: terms.cohortSingular, value: activeSlot.classLevel },
              { label: 'Max Mark', value: String(activeSlot.maxMarks) },
              { label: 'Grading Plugin', value: gradingPlugin.name },
            ],
            headers: [
              'ID',
              terms.learnerSingular,
              terms.cohortSingular,
              `Raw Mark (/${activeSlot.maxMarks})`,
              'Percent (%)',
              'Grade',
              'Remark',
            ],
            rows: slotRoster.map((stu) => {
              const entry = slotMarks[activeSlot.key]?.[stu.id]
              const hasScore =
                entry && entry.rawScore.trim() !== '' && !Number.isNaN(Number(entry.rawScore))
              if (entry?.absent) {
                return [
                  stu.studentNumber,
                  stu.name,
                  `${stu.classLevel} · ${stu.stream}`,
                  'ABS',
                  'ABS',
                  'ABS',
                  entry.remark || 'Absent',
                ]
              }
              if (!hasScore) {
                return [
                  stu.studentNumber,
                  stu.name,
                  `${stu.classLevel} · ${stu.stream}`,
                  '',
                  '',
                  '',
                  '',
                ]
              }
              const rawNum = Math.min(activeSlot.maxMarks, Math.max(0, Number(entry.rawScore)))
              const pct = Math.round((rawNum / Math.max(1, activeSlot.maxMarks)) * 100)
              const evalRes = gradingPlugin.evaluate(pct, false, passMark)
              return [
                stu.studentNumber,
                stu.name,
                `${stu.classLevel} · ${stu.stream}`,
                rawNum,
                `${pct}%`,
                evalRes.grade,
                entry.remark || evalRes.remark,
              ]
            }),
          },
        ],
      },
      format
    )
    onNotice(`Exported marking sheet for "${activeSlot.title}" (${res.formatLabel}).`)
  }

  const activeSlotComp = activeSlot
    ? getComponentForItem(activeSlot.id, activeSlot.kind)
    : undefined
  const activeSlotEnteredCount = activeSlot ? getMarkedCountForSlot(activeSlot.key) : 0

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Assignments"
        count={assignments.length + exams.length}
        breadcrumb={{ current: 'Assignments', onHome: onNavigateHome }}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {onOpenGrading && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9"
                onClick={() => onOpenGrading('ALL')}
              >
                <Award className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                Open Grading
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9"
              onClick={openCreateExamModal}
            >
              <Calendar className="h-3.5 w-3.5" />
              New Exam Slot
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="h-9 rounded-[var(--radius-md)] px-4"
              onClick={openCreateModal}
            >
              <Plus className="h-3.5 w-3.5" />
              New Assignment Slot
            </Button>
          </div>
        }
      />

      <KpiCardGrid ariaLabel="Assignments summary metrics">
        <KpiCard
          label="Assignment Slots"
          value={assignments.length}
          icon={ClipboardList}
          tone="blue"
        />
        <KpiCard label="Exam Slots" value={exams.length} icon={FileSpreadsheet} tone="violet" />
        <KpiCard label="Marks Entered" value={totalMarksEntered} icon={BookOpenCheck} tone="amber" />
        <KpiCard
          label="Posted to Grading"
          value={totalPostedCount}
          icon={CheckCircle2}
          tone="emerald"
        />
      </KpiCardGrid>

      {/* Active Grading Schema Connection Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-ink)]">
            <Award className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            Teacher Marking Slots → Grading:
          </span>
          <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-accent)]">
            {gradingPlugin.name}
          </span>
          <span className="text-[11px] text-[var(--color-muted)]">
            {schema.map((c) => `${c.label} (${c.maxMarks})`).join(' + ')} · Manual marking (Pre-LMS)
          </span>
        </div>
        {onOpenGrading && (
          <button
            type="button"
            onClick={() => onOpenGrading('ALL')}
            className="text-[11px] font-semibold text-[var(--color-accent)] hover:underline"
          >
            View Marksheet &amp; Report Cards →
          </button>
        )}
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'assignments' | 'exams' | 'marking')}
      >
        <TabsList className="border-b-0 pb-0" aria-label="Assignments sections">
          <TabsTrigger value="assignments">Class Assignments</TabsTrigger>
          <TabsTrigger value="exams">Exams &amp; Tests</TabsTrigger>
          <TabsTrigger value="marking">Mark Recording Sheet</TabsTrigger>
        </TabsList>

        <TabsContent value="assignments" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Assignment Slot</DataTableTh>
                  <DataTableTh>{terms.cohortSingular} &amp; {terms.unitSingular}</DataTableTh>
                  <DataTableTh>Out Of / Grading Column</DataTableTh>
                  <DataTableTh>Marked</DataTableTh>
                  <DataTableTh>Status</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {assignments.map((hw) => {
                    const comp = getComponentForItem(hw.id, 'homework')
                    const markedCount = getMarkedCountForSlot(`hw:${hw.id}`)
                    const nextStatus: HomeworkAssignment['status'] =
                      hw.status === 'Closed' ? 'Open' : 'Closed'
                    const rowActions: RowActionItem[] = [
                      {
                        id: 'enter-marks',
                        label: 'Enter Marks for Class',
                        icon: ClipboardEdit,
                        tone: 'primary',
                        onClick: () => openMarkingForSlot(`hw:${hw.id}`),
                      },
                      ...(onOpenGrading
                        ? [
                            {
                              id: 'open-grading',
                              label: `Open ${hw.subject} in Grading`,
                              icon: Award,
                              tone: 'secondary' as const,
                              inMenu: true,
                              onClick: () => onOpenGrading(hw.subject),
                            },
                          ]
                        : []),
                      {
                        id: 'edit',
                        label: 'Edit Slot',
                        icon: Pencil,
                        tone: 'secondary',
                        inMenu: true,
                        onClick: () => openEditModal(hw),
                      },
                      {
                        id: 'toggle',
                        label: hw.status === 'Closed' ? 'Reopen Slot' : 'Close Slot',
                        icon: CheckCircle2,
                        inMenu: true,
                        onClick: () => {
                          setAssignments((prev) =>
                            prev.map((x) => (x.id === hw.id ? { ...x, status: nextStatus } : x))
                          )
                          onNotice(`Marked slot "${hw.title}" as ${nextStatus}.`)
                        },
                      },
                      {
                        id: 'delete',
                        label: 'Delete Slot',
                        icon: Trash2,
                        tone: 'danger',
                        inMenu: true,
                        dividerBefore: true,
                        onClick: () => {
                          confirm({
                            title: 'Delete Assignment Slot?',
                            description: `Remove "${hw.title}" (${hw.subject}) from teacher assignment slots?`,
                            confirmLabel: 'Yes, Delete',
                            onConfirm: () => {
                              setAssignments((prev) => prev.filter((x) => x.id !== hw.id))
                              onNotice(`Deleted assignment slot "${hw.title}".`)
                            },
                          })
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
                            · {hw.teacher} · Given {hw.dueDate}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-[var(--color-body)]">
                          {hw.subject} · {hw.classLevel}
                        </td>
                        <td className="px-3 py-3">
                          <span className="font-semibold tabular-nums text-[var(--color-ink)]">
                            /{hw.maxMarks}
                          </span>{' '}
                          <span className="rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
                            → {comp.label} ({comp.maxMarks})
                          </span>
                        </td>
                        <td className="px-3 py-3 tabular-nums text-[var(--color-body)]">
                          {markedCount} / {activeStudents.length || hw.totalStudents}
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
                            {hw.status === 'Grading' ? 'Marking' : hw.status}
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
                    <DataTableEmpty colSpan={6} message="No assignment slots created yet." />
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
                  <DataTableTh>Exam / Test Slot</DataTableTh>
                  <DataTableTh>{terms.cohortSingular} &amp; {terms.unitSingular}</DataTableTh>
                  <DataTableTh>Out Of / Grading Column</DataTableTh>
                  <DataTableTh>Marked</DataTableTh>
                  <DataTableTh>Status</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {exams.map((ex) => {
                    const comp = getComponentForItem(ex.id, 'exam')
                    const markedCount = getMarkedCountForSlot(`ex:${ex.id}`)
                    const rowActions: RowActionItem[] = [
                      {
                        id: 'enter-marks',
                        label: 'Enter Exam Marks',
                        icon: ClipboardEdit,
                        tone: 'primary',
                        onClick: () => openMarkingForSlot(`ex:${ex.id}`),
                      },
                      ...(onOpenGrading
                        ? [
                            {
                              id: 'open-grading',
                              label: `Open ${ex.subject} in Grading`,
                              icon: Award,
                              tone: 'secondary' as const,
                              inMenu: true,
                              onClick: () => onOpenGrading(ex.subject),
                            },
                          ]
                        : []),
                      {
                        id: 'edit-exam',
                        label: 'Edit Exam Slot',
                        icon: Pencil,
                        tone: 'secondary',
                        inMenu: true,
                        onClick: () => openEditExamModal(ex),
                      },
                      {
                        id: 'delete-exam',
                        label: 'Delete Exam Slot',
                        icon: Trash2,
                        tone: 'danger',
                        inMenu: true,
                        onClick: () => {
                          confirm({
                            title: 'Delete Exam Slot?',
                            description: `Remove "${ex.title}" (${ex.subject}) from exam slots?`,
                            confirmLabel: 'Yes, Delete',
                            onConfirm: () => {
                              setExams((prev) => prev.filter((item) => item.id !== ex.id))
                              onNotice(`Removed exam slot "${ex.title}".`)
                            },
                          })
                        },
                      },
                    ]

                    return (
                      <DataTableRow key={ex.id}>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-[var(--color-ink)]">{ex.title}</p>
                          <p className="font-mono text-[11px] text-[var(--color-muted)]">
                            <span className="text-[var(--color-accent)]">{ex.id}</span> · {ex.date}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-[var(--color-body)]">
                          {ex.subject} · {ex.classLevel}
                        </td>
                        <td className="px-3 py-3">
                          <span className="font-semibold tabular-nums text-[var(--color-ink)]">
                            /{ex.maxMarks}
                          </span>{' '}
                          <span className="rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
                            → {comp.label} ({comp.maxMarks})
                          </span>
                        </td>
                        <td className="px-3 py-3 tabular-nums text-[var(--color-body)]">
                          {markedCount} / {activeStudents.length}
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
                    <DataTableEmpty colSpan={6} message="No exam slots created yet." />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="marking" className="mt-4">
          <SurfaceCard as="section" className="space-y-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Select assignment or exam slot to mark"
                  value={activeSlot?.key ?? ''}
                  onChange={(e) => setSelectedSlotKey(e.target.value)}
                  className="h-9 max-w-xs rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium"
                >
                  <optgroup label="Class Assignments">
                    {allSlots.hwSlots.map((slot) => (
                      <option key={slot.key} value={slot.key}>
                        {slot.title} ({slot.subject} · /{slot.maxMarks})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Exams & Tests">
                    {allSlots.exSlots.map((slot) => (
                      <option key={slot.key} value={slot.key}>
                        {slot.title} ({slot.subject} · /{slot.maxMarks})
                      </option>
                    ))}
                  </optgroup>
                </select>

                <label className="inline-flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
                  <input
                    type="checkbox"
                    checked={showAllLearners}
                    onChange={(e) => setShowAllLearners(e.target.checked)}
                  />
                  Show all active {terms.learnerPlural.toLowerCase()}
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <ExportFormatMenu
                  variant="icon"
                  tooltip="Export Marking Sheet (PDF, Word, Excel, CSV)"
                  onExport={handleExportMarkingSheet}
                />
                {onOpenGrading && activeSlot && (
                  <IconActionTooltipButton
                    label={`Open ${activeSlot.subject} in Grading`}
                    icon={Award}
                    tone="secondary"
                    onClick={() => onOpenGrading(activeSlot.subject)}
                  />
                )}
                {onSyncScoreToGradebook && (
                  <>
                    <span
                      className="mx-1 h-5 w-px bg-[var(--color-border-subtle)]"
                      aria-hidden="true"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      className="h-8 px-3.5 text-xs"
                      disabled={activeSlotEnteredCount === 0}
                      onClick={postAllMarksForSlot}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Post Marks to Grading ({activeSlotEnteredCount})
                    </Button>
                  </>
                )}
              </div>
            </div>

            {activeSlot && activeSlotComp && (
              <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--color-surface-stripe)] px-3 py-2 text-[11px] text-[var(--color-muted)]">
                <span>
                  Marking <strong className="text-[var(--color-ink)]">{activeSlot.title}</strong> ({activeSlot.subject} · {activeSlot.classLevel})
                </span>
                <span>·</span>
                <span>
                  Marked out of <strong className="text-[var(--color-ink)]">{activeSlot.maxMarks}</strong>
                </span>
                <span>·</span>
                <span>
                  Posts scaled score to{' '}
                  <strong className="text-[var(--color-accent)]">
                    {activeSlotComp.label} ({activeSlotComp.maxMarks})
                  </strong>
                </span>
              </div>
            )}

            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>{terms.learnerSingular}</DataTableTh>
                  <DataTableTh>Raw Mark (/{activeSlot?.maxMarks ?? 20})</DataTableTh>
                  <DataTableTh>ABS</DataTableTh>
                  <DataTableTh>Plugin Grade &amp; Scaled Score</DataTableTh>
                  <DataTableTh>Teacher Remark</DataTableTh>
                  <DataTableTh align="right">Post</DataTableTh>
                </DataTableHead>
                <tbody>
                  {activeSlot &&
                    slotRoster.map((stu) => {
                      const entry = slotMarks[activeSlot.key]?.[stu.id] ?? {
                        rawScore: '',
                        absent: false,
                        remark: '',
                      }
                      const hasScore =
                        entry.rawScore.trim() !== '' && !Number.isNaN(Number(entry.rawScore))
                      const rawNum = hasScore
                        ? Math.min(activeSlot.maxMarks, Math.max(0, Number(entry.rawScore)))
                        : 0
                      const pct = hasScore
                        ? Math.round((rawNum / Math.max(1, activeSlot.maxMarks)) * 100)
                        : 0
                      const evalRes =
                        entry.absent || hasScore
                          ? gradingPlugin.evaluate(pct, entry.absent, passMark)
                          : null
                      const scaledPreview =
                        hasScore && activeSlotComp
                          ? scalePercentToComponent(pct, activeSlotComp.maxMarks)
                          : null

                      return (
                        <DataTableRow key={stu.id}>
                          <td className="px-3 py-3">
                            <p className="font-semibold text-[var(--color-ink)]">{stu.name}</p>
                            <p className="text-[10px] text-[var(--color-muted)]">
                              <span className="font-mono text-[var(--color-accent)]">
                                {stu.studentNumber}
                              </span>{' '}
                              · {stu.classLevel} · {stu.stream}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={activeSlot.maxMarks}
                                disabled={entry.absent}
                                placeholder="—"
                                aria-label={`Raw mark for ${stu.name}`}
                                value={entry.absent ? '' : entry.rawScore}
                                onChange={(e) =>
                                  updateStudentMarkEntry(activeSlot.key, stu.id, {
                                    rawScore: e.target.value,
                                  })
                                }
                                className="h-8 w-20 rounded border border-[var(--color-border)] px-2 text-right text-xs tabular-nums disabled:bg-[var(--color-surface-muted)]"
                              />
                              <span className="text-[11px] text-[var(--color-muted)]">
                                / {activeSlot.maxMarks}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="checkbox"
                              checked={entry.absent}
                              aria-label={`Mark ${stu.name} absent`}
                              onChange={(e) =>
                                updateStudentMarkEntry(activeSlot.key, stu.id, {
                                  absent: e.target.checked,
                                })
                              }
                              className="h-4 w-4 accent-[var(--color-danger)]"
                            />
                          </td>
                          <td className="px-3 py-3">
                            {evalRes ? (
                              <div className="space-y-0.5">
                                <span
                                  className={cn(
                                    'inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                    entry.absent
                                      ? 'bg-[#FEE2E2] text-[#B91C1C]'
                                      : evalRes.passed
                                        ? 'bg-[#DCFCE7] text-[#15803D]'
                                        : 'bg-[#FEF3C7] text-[#B45309]'
                                  )}
                                >
                                  {entry.absent
                                    ? 'ABS'
                                    : `${pct}% · ${evalRes.grade} · ${scaledPreview}/${activeSlotComp?.maxMarks ?? 15} ${activeSlotComp?.label ?? ''}`}
                                </span>
                                {entry.postedLabel && (
                                  <p className="text-[10px] font-medium text-[#15803D]">
                                    Posted ({entry.postedLabel})
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] text-[var(--color-muted)]">Not marked</span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="text"
                              value={entry.remark}
                              onChange={(e) =>
                                updateStudentMarkEntry(activeSlot.key, stu.id, {
                                  remark: e.target.value,
                                })
                              }
                              placeholder="Optional teacher remark..."
                              className="h-8 w-full min-w-[140px] rounded border border-[var(--color-border)] px-2 text-xs"
                            />
                          </td>
                          <td className="px-3 py-3 text-right">
                            {onSyncScoreToGradebook && (
                              <IconActionTooltipButton
                                label={`Post mark to ${activeSlotComp?.label ?? 'Grading'}`}
                                icon={RefreshCw}
                                tone={entry.postedLabel ? 'secondary' : 'primary'}
                                disabled={!hasScore && !entry.absent}
                                onClick={() => postSingleStudentMark(stu)}
                              />
                            )}
                          </td>
                        </DataTableRow>
                      )
                    })}
                  {(!activeSlot || slotRoster.length === 0) && (
                    <DataTableEmpty
                      colSpan={6}
                      message="Create an assignment/exam slot and enroll active learners to enter marks."
                    />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>
      </Tabs>

      {/* Shared datalist for subjects */}
      <datalist id="assignment-subject-suggestions">
        {subjectSuggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      {/* Create / Edit Class Assignment Slot Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Assignment Slot' : 'Create Assignment Slot'}</DialogTitle>
            <DialogDescription>
              Set up a manual marking slot for physical classwork or homework and link it to Grading.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveAssignment} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Slot Title *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Week 4 Exercise Book Marking"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">{terms.unitSingular}</label>
                <input
                  list="assignment-subject-suggestions"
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
                <label className="mb-1 block text-xs font-medium">Marked Out Of (Max Marks)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={hwMaxMarks}
                  onChange={(e) => setHwMaxMarks(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Gradebook Component</label>
                <select
                  value={hwComponentId}
                  onChange={(e) => setHwComponentId(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {schema.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.label} ({col.maxMarks} marks)
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">{terms.instructorSingular}</label>
                <input
                  value={teacher}
                  onChange={(e) => setTeacher(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Date Given</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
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
                  <option value="Grading">Marking</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                {editingId ? 'Save Slot' : 'Create Slot'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create / Edit Exam Slot Dialog */}
      <Dialog open={examModalOpen} onOpenChange={setExamModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingExamId ? 'Edit Exam Slot' : 'Create Exam Slot'}</DialogTitle>
            <DialogDescription>
              Create a test or exam paper marking slot and link it to Grading.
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
                  list="assignment-subject-suggestions"
                  value={examSubject}
                  onChange={(e) => setExamSubject(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Marked Out Of (Max Marks)</label>
                <input
                  type="number"
                  min={1}
                  value={examMaxMarks}
                  onChange={(e) => setExamMaxMarks(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Gradebook Component</label>
                <select
                  value={examComponentId}
                  onChange={(e) => setExamComponentId(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {schema.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.label} ({col.maxMarks} marks)
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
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
                {editingExamId ? 'Save Exam Slot' : 'Create Exam Slot'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog {...confirmDialogProps} />
    </div>
  )
}
