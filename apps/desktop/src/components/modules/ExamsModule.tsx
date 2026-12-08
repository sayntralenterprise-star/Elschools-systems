import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Ban,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, useConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  ReportCardDocument,
  exportReportCardAsPng,
  resolveLearnerReportLines,
  type ReportCardTemplate,
} from '@/components/modules/ReportCardDocument'
import { SubjectEnrollmentPanel } from '@/components/modules/SubjectEnrollmentPanel'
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
import { SegmentedBreakdownCard } from '@/components/ui/overview-charts'
import { ExportFormatMenu } from '@/components/ui/export-menu'
import { IconActionTooltipButton, TableRowActions } from '@/components/ui/row-actions'
import { ModuleHeader, SurfaceCard, SurfaceCardHeader } from '@/components/ui/surface-card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  INITIAL_MARKS,
  type AcademicTermRecord,
  type ManagedStudent,
  type StudentMarkRow,
  type SubjectCourse,
} from '@/data/mockSchoolCore'
import type { EnrollmentRecord } from '@/lib/studentLifecycle'
import {
  UGANDA_DRAFT_RULE_PACKS,
  computeRowTotal,
  resolveComponentScore,
} from '@/lib/gradingEngine'
import {
  exportDocument,
  type ExportFormat,
  type ExportSection,
} from '@/lib/exportEngine'
import {
  computePromotionAnalytics,
  evaluateLearnerPromotions,
  normalizePromotionPolicy,
  type LearnerPromotionEvaluation,
  type PromotionStanding,
} from '@/lib/promotionEngine'
import { cn } from '@/lib/utils'
import { empBridge } from '@/services/empBridge'

interface ExamsModuleProps {
  students?: ManagedStudent[]
  courses?: SubjectCourse[]
  enrollments?: EnrollmentRecord[]
  academicRecords?: AcademicTermRecord[]
  marks?: StudentMarkRow[]
  onChangeMarks?: Dispatch<SetStateAction<StudentMarkRow[]>>
  initialSubject?: string
  onSaveStudentCourseEnrollment?: (
    studentId: string,
    courseCodes: string[],
    enrollmentType: string,
    overrideReason?: string
  ) => void
  onRolloverTerm?: (targetPeriod: string) => void
  onPromoteStudent?: (id: string, nextClass: string) => void
  onOpenGradeSettings?: () => void
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function buildCsvRowValues(line: string): string[] {
  const values: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      values.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  values.push(current.trim())
  return values
}

export function ExamsModule({
  students = [],
  courses = [],
  enrollments = [],
  academicRecords = [],
  marks: controlledMarks,
  onChangeMarks,
  initialSubject,
  onSaveStudentCourseEnrollment,
  onRolloverTerm,
  onPromoteStudent,
  onOpenGradeSettings,
  onNavigateHome,
  onNotice,
}: ExamsModuleProps) {
  const { school, terms, gradingPlugin, updateSchool } = useSchoolConfig()
  const { confirm, confirmDialogProps } = useConfirmDialog()
  const schema = school.assessmentSchema
  const passMark = school.passMark

  const [internalMarks, setInternalMarks] = useState<StudentMarkRow[]>(INITIAL_MARKS)
  const marks = controlledMarks ?? internalMarks
  const setMarks: Dispatch<SetStateAction<StudentMarkRow[]>> = onChangeMarks ?? setInternalMarks

  const [selectedSubject, setSelectedSubject] = useState<string>(initialSubject || 'ALL')
  useEffect(() => {
    if (initialSubject) {
      setSelectedSubject(initialSubject)
    }
  }, [initialSubject])
  const [markSearch, setMarkSearch] = useState('')
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

  // Report Cards state & editable per-learner remarks
  const [selectedStudentId, setSelectedStudentId] = useState(() => students[0]?.id ?? '2150')
  const [reportTemplate, setReportTemplate] = useState<ReportCardTemplate>('classic')
  const [reportClassFilter, setReportClassFilter] = useState<string>('ALL')
  const [teacherRemarks, setTeacherRemarks] = useState<Record<string, string>>({})
  const [headRemarks, setHeadRemarks] = useState<Record<string, string>>({})

  // Promotion tab state
  const [promoClassFilter, setPromoClassFilter] = useState<string>('ALL')
  const [promoStandingFilter, setPromoStandingFilter] = useState<'ALL' | PromotionStanding>('ALL')
  const [promoSearch, setPromoSearch] = useState('')
  const [selectedPromoIds, setSelectedPromoIds] = useState<string[]>([])
  const [promotedIds, setPromotedIds] = useState<string[]>([])
  const [probationIds, setProbationIds] = useState<string[]>([])

  // Promotion Rules Modal state
  const effectivePolicy = useMemo(
    () => normalizePromotionPolicy(school.promotionPolicy, passMark),
    [school.promotionPolicy, passMark]
  )
  const [rulesModalOpen, setRulesModalOpen] = useState(false)
  const [draftPassMark, setDraftPassMark] = useState(effectivePolicy.minAverageScore)
  const [draftProbationMin, setDraftProbationMin] = useState(effectivePolicy.probationMinScore)
  const [draftMinAttendance, setDraftMinAttendance] = useState(effectivePolicy.minAttendanceRate)
  const [draftMaxFails, setDraftMaxFails] = useState(effectivePolicy.maxFailedSubjects)
  const [draftRequireFees, setDraftRequireFees] = useState(effectivePolicy.requireFeesCleared)

  // Upload Marks CSV Modal
  const [uploadOpen, setUploadOpen] = useState(false)
  const defaultCsvTemplate = useMemo(() => {
    const header = [
      'studentId',
      'studentName',
      'subject',
      'classLevel',
      ...schema.map((c) => c.label),
      'remark',
    ].join(',')
    const sampleScores = schema.map((c) => Math.round(c.maxMarks * 0.8))
    const sampleLine = ['2150', 'Mitchell C. Shay', 'Biology', school.classLevels[0] ?? 'Grade 11', ...sampleScores, 'Good progress'].join(',')
    return `${header}\n${sampleLine}`
  }, [schema, school.classLevels])
  const [csvInput, setCsvInput] = useState(defaultCsvTemplate)

  // Manual Add Entry Modal
  const [addEntryOpen, setAddEntryOpen] = useState(false)
  const [entryStudentId, setEntryStudentId] = useState(students[0]?.id ?? '2150')
  const [entrySubject, setEntrySubject] = useState('Mathematics')
  const [entryScores, setEntryScores] = useState<Record<string, number>>({})
  const [entryRemark, setEntryRemark] = useState('')

  // 4-Stage Moderation Amendment Dialog (FR-032)
  const [amendIndex, setAmendIndex] = useState<number | null>(null)
  const [amendTotalScore, setAmendTotalScore] = useState('75')
  const [amendReason, setAmendReason] = useState('')

  const subjects = useMemo(() => Array.from(new Set(marks.map((m) => m.subject))), [marks])

  // Report student options: combine school roster + any student ids in marks
  const reportLearnerOptions = useMemo(() => {
    const seen = new Map<string, { id: string; name: string; classLevel: string }>()
    for (const s of students) {
      seen.set(s.id, { id: s.id, name: s.name, classLevel: s.classLevel })
    }
    for (const m of marks) {
      if (!seen.has(m.studentId)) {
        seen.set(m.studentId, { id: m.studentId, name: m.studentName, classLevel: m.classLevel })
      }
    }
    return Array.from(seen.values())
  }, [students, marks])

  const filteredMarks = useMemo(() => {
    const q = markSearch.trim().toLowerCase()
    return marks
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => {
        const matchSubject = selectedSubject === 'ALL' || row.subject === selectedSubject
        const matchQuery =
          !q ||
          row.studentName.toLowerCase().includes(q) ||
          row.studentId.toLowerCase().includes(q) ||
          row.subject.toLowerCase().includes(q)
        return matchSubject && matchQuery
      })
  }, [marks, selectedSubject, markSearch])

  const rankByIndex = useMemo(() => {
    const scored = filteredMarks
      .filter(({ row }) => !row.absent)
      .map(({ row, index }) => ({
        index,
        total: computeRowTotal(row.scores, row, schema, row.absent).total,
      }))
      .sort((a, b) => b.total - a.total)

    const map = new Map<number, number>()
    let currentRank = 0
    let prevScore: number | null = null
    scored.forEach((item, pos) => {
      if (prevScore === null || item.total < prevScore) {
        currentRank = pos + 1
        prevScore = item.total
      }
      map.set(item.index, currentRank)
    })
    return map
  }, [filteredMarks, schema])

  const sheetStats = useMemo(() => {
    const presentRows = filteredMarks.filter(({ row }) => !row.absent)
    if (presentRows.length === 0) {
      return { avg: 0, highest: 0, passRate: 0, moderatedCount: 0 }
    }
    const totals = presentRows.map(
      ({ row }) => computeRowTotal(row.scores, row, schema, row.absent).total
    )
    const avg = Math.round(totals.reduce((a, b) => a + b, 0) / totals.length)
    const highest = Math.max(...totals)
    const passed = totals.filter((t) => t >= passMark).length
    const passRate = Math.round((passed / totals.length) * 100)
    const moderatedCount = filteredMarks.filter(({ row }) => row.moderated).length
    return { avg, highest, passRate, moderatedCount }
  }, [filteredMarks, schema, passMark])

  const parsedCsvRows = useMemo(() => {
    const lines = csvInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines.length === 0) return []
    const firstCols = buildCsvRowValues(lines[0]!).map((c) => c.toLowerCase())
    const hasHeader =
      firstCols[0] === 'studentid' ||
      firstCols[0] === 'student_id' ||
      firstCols[1] === 'studentname' ||
      firstCols.includes('subject')
    const dataLines = hasHeader ? lines.slice(1) : lines

    return dataLines
      .map((line) => {
        const cols = buildCsvRowValues(line)
        if (cols.length < 4) return null
        const studentId = cols[0] ?? ''
        const studentName = cols[1] || students.find((s) => s.id === studentId)?.name || 'Learner'
        const subject = cols[2] ?? ''
        const classLevel =
          cols[3] ||
          students.find((s) => s.id === studentId)?.classLevel ||
          school.classLevels[0] ||
          'Grade 11'
        if (!studentId || !subject) return null

        const scoresMap: Record<string, number> = {}
        schema.forEach((col, idx) => {
          const raw = Number(cols[4 + idx] ?? 0)
          scoresMap[col.id] = Number.isNaN(raw)
            ? 0
            : Math.min(col.maxMarks, Math.max(0, raw))
        })
        const remark = cols[4 + schema.length] ?? ''

        const colValues = schema.map((c) => scoresMap[c.id] ?? 0)
        const test1 = colValues[0] ?? 0
        const assignment = colValues[1] ?? 0
        const examScore = schema.some((c) => c.isExam)
          ? (scoresMap[schema.find((c) => c.isExam)!.id] ?? 0)
          : (colValues[colValues.length - 1] ?? 0)
        const caScore = colValues.reduce((a, b) => a + b, 0) - examScore

        const row: StudentMarkRow = {
          studentId,
          studentName,
          classLevel,
          subject,
          test1,
          assignment,
          caScore,
          examScore,
          scores: scoresMap,
          absent: false,
          moderated: false,
          lockStatus: 'draft',
          remark,
        }
        return row
      })
      .filter((r): r is StudentMarkRow => r !== null)
  }, [csvInput, schema, students, school.classLevels])

  const handleCsvFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvInput(reader.result)
      }
    }
    reader.readAsText(file)
  }

  const handleImportCsvMarks = (e: FormEvent) => {
    e.preventDefault()
    if (parsedCsvRows.length === 0) return

    let added = 0
    let updated = 0
    let skippedLocked = 0

    setMarks((prev) => {
      const next = [...prev]
      for (const incoming of parsedCsvRows) {
        const existingIdx = next.findIndex(
          (r) =>
            r.studentId.toLowerCase() === incoming.studentId.toLowerCase() &&
            r.subject.toLowerCase() === incoming.subject.toLowerCase()
        )
        if (existingIdx >= 0) {
          const existing = next[existingIdx]!
          if (existing.lockStatus === 'locked') {
            skippedLocked++
            continue
          }
          next[existingIdx] = {
            ...existing,
            studentName: incoming.studentName,
            classLevel: incoming.classLevel,
            scores: incoming.scores,
            test1: incoming.test1,
            assignment: incoming.assignment,
            caScore: incoming.caScore,
            examScore: incoming.examScore,
            remark: incoming.remark || existing.remark,
            absent: false,
          }
          updated++
        } else {
          next.unshift(incoming)
          added++
        }
      }
      return next
    })

    setUploadOpen(false)
    setHasUnsavedChanges(true)
    onNotice(
      `Imported marks CSV: ${added} added, ${updated} updated${skippedLocked > 0 ? `, ${skippedLocked} locked skipped` : ''}.`
    )
  }

  const openAddEntryModal = () => {
    const firstStu = reportLearnerOptions[0]
    setEntryStudentId(firstStu?.id ?? '2150')
    setEntrySubject('Mathematics')
    const init: Record<string, number> = {}
    schema.forEach((c) => {
      init[c.id] = Math.round(c.maxMarks * 0.75)
    })
    setEntryScores(init)
    setEntryRemark('')
    setAddEntryOpen(true)
  }

  const handleSaveNewEntry = (e: FormEvent) => {
    e.preventDefault()
    if (!entrySubject.trim()) return
    const target = reportLearnerOptions.find((s) => s.id === entryStudentId)
    const scoresMap: Record<string, number> = {}
    schema.forEach((col) => {
      const raw = Number(entryScores[col.id] ?? 0)
      scoresMap[col.id] = Number.isNaN(raw) ? 0 : Math.min(col.maxMarks, Math.max(0, raw))
    })
    const vals = schema.map((c) => scoresMap[c.id] ?? 0)
    const examScore = schema.some((c) => c.isExam)
      ? (scoresMap[schema.find((c) => c.isExam)!.id] ?? 0)
      : (vals[vals.length - 1] ?? 0)
    const caScore = vals.reduce((a, b) => a + b, 0) - examScore

    const newRow: StudentMarkRow = {
      studentId: entryStudentId,
      studentName: target?.name ?? `Learner ${entryStudentId}`,
      classLevel: target?.classLevel ?? (school.classLevels[0] ?? 'Grade 11'),
      subject: entrySubject.trim(),
      test1: vals[0] ?? 0,
      assignment: vals[1] ?? 0,
      caScore,
      examScore,
      scores: scoresMap,
      absent: false,
      moderated: false,
      lockStatus: 'draft',
      remark: entryRemark.trim(),
    }

    setMarks((prev) => [newRow, ...prev])
    setAddEntryOpen(false)
    setHasUnsavedChanges(true)
    onNotice(`Added ${newRow.subject} mark entry for ${newRow.studentName}.`)
  }

  const updateComponentScore = (
    rowIndex: number,
    colId: string,
    maxMarks: number,
    isExam: boolean | undefined,
    rawValue: number
  ) => {
    const clamped = Number.isNaN(rawValue) ? 0 : Math.min(maxMarks, Math.max(0, rawValue))
    setMarks((prev) =>
      prev.map((row, i) => {
        if (i !== rowIndex) return row
        const nextScores: Record<string, number> = {}
        schema.forEach((col, cIdx) => {
          nextScores[col.id] =
            col.id === colId
              ? clamped
              : resolveComponentScore(row.scores, row, col, cIdx, schema.length)
        })
        return {
          ...row,
          scores: nextScores,
          absent: isExam && clamped > 0 ? false : row.absent,
        }
      })
    )
    setHasUnsavedChanges(true)
  }

  const toggleAbsent = (index: number) => {
    setMarks((prev) =>
      prev.map((row, i) => (i === index ? { ...row, absent: !row.absent } : row))
    )
    setHasUnsavedChanges(true)
  }

  const updateRemark = (index: number, remark: string) => {
    setMarks((prev) => prev.map((row, i) => (i === index ? { ...row, remark } : row)))
    setHasUnsavedChanges(true)
  }

  const toggleModeration = (index: number) => {
    setMarks((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row
        const cur = row.lockStatus ?? (row.moderated ? 'moderated' : 'draft')
        if (cur === 'locked') {
          setAmendIndex(index)
          const { total } = computeRowTotal(row.scores, row, schema, row.absent)
          setAmendTotalScore(String(total))
          setAmendReason('')
          return row
        }
        const nextStage: StudentMarkRow['lockStatus'] =
          cur === 'draft'
            ? 'submitted'
            : cur === 'submitted'
              ? 'moderated'
              : 'locked'
        return {
          ...row,
          moderated: nextStage === 'moderated' || nextStage === 'locked',
          lockStatus: nextStage,
        }
      })
    )
    setHasUnsavedChanges(true)
  }

  const assessmentIdCacheRef = useRef<Record<string, string>>({})

  const ensureAssessmentId = async (subjectLabel: string): Promise<string> => {
    const key = `${school.editionScope}:${subjectLabel}`
    const cached = assessmentIdCacheRef.current[key]
    if (cached) return cached
    const existing = await empBridge.listAssessments().catch(() => [])
    const match = existing.find((a) => a.name === `${subjectLabel} Term Assessment`)
    if (match) {
      assessmentIdCacheRef.current[key] = match.id
      return match.id
    }
    const created = await empBridge.createAssessment({
      edition: school.editionScope,
      class_id: null,
      subject_id: null,
      name: `${subjectLabel} Term Assessment`,
      assessment_type: 'summative',
      max_score_x100: 10000,
      weight_percent_x100: 10000,
    })
    assessmentIdCacheRef.current[key] = created.id
    return created.id
  }

  const persistMarksheetRows = async (
    rowsToSave: Array<{ row: StudentMarkRow }>,
    targetLockStatus?: 'moderated' | 'locked'
  ) => {
    if (rowsToSave.length === 0) return
    const assessmentId = await ensureAssessmentId(selectedSubject)
    const saved = await empBridge.saveAssessmentResults(
      assessmentId,
      rowsToSave.map(({ row }) => ({
        student_id: row.studentId,
        raw_score_x100: row.absent
          ? null
          : Math.round(computeRowTotal(row.scores, row, schema, row.absent).total * 100),
        is_absent: row.absent,
        teacher_remark: row.remark || null,
      }))
    )
    if (targetLockStatus) {
      await empBridge.lockAssessment(assessmentId, targetLockStatus)
    }
    return saved
  }

  const handleModerateAllVisible = () => {
    const visibleSet = new Set(filteredMarks.map((m) => m.index))
    setMarks((prev) =>
      prev.map((row, i) =>
        visibleSet.has(i) ? { ...row, moderated: true, lockStatus: 'moderated' } : row
      )
    )
    setHasUnsavedChanges(false)
    void persistMarksheetRows(filteredMarks, 'moderated').catch((err) =>
      onNotice(err instanceof Error ? err.message : String(err))
    )
    onNotice(`Moderated and approved ${visibleSet.size} marksheet entries.`)
  }

  const handleLockAllModerated = () => {
    const visibleSet = new Set(filteredMarks.map((m) => m.index))
    confirm({
      title: 'Lock Marksheet Entries?',
      description: `Lock ${visibleSet.size} visible marksheet entries for ${selectedSubject}? Locked marks require an audited amendment to change later.`,
      confirmLabel: 'Yes, Lock Marks',
      tone: 'primary',
      onConfirm: () => {
        setMarks((prev) =>
          prev.map((row, i) =>
            visibleSet.has(i) ? { ...row, moderated: true, lockStatus: 'locked' } : row
          )
        )
        void persistMarksheetRows(filteredMarks, 'locked').catch((err) =>
          onNotice(err instanceof Error ? err.message : String(err))
        )
        void empBridge.logAuditEvent('marks_lock', 'marksheet', selectedSubject, {
          count: visibleSet.size,
          stage: 'locked',
        })
        setHasUnsavedChanges(false)
        onNotice(`Locked ${visibleSet.size} marksheet entries (FR-032 audited).`)
      },
    })
  }

  const handleCommitAmendment = (e: FormEvent) => {
    e.preventDefault()
    if (amendIndex === null || !amendReason.trim()) return
    const targetPct = Math.min(100, Math.max(0, Number(amendTotalScore) || 0))
    const targetRow = marks[amendIndex]
    setMarks((prev) =>
      prev.map((row, i) => {
        if (i !== amendIndex) return row
        const nextScores: Record<string, number> = {}
        const lastCol = schema[schema.length - 1]
        schema.forEach((col, cIdx) => {
          if (cIdx === schema.length - 1 || col.isExam) {
            const othersSum = Object.values(nextScores).reduce((a, b) => a + b, 0)
            nextScores[col.id] = Math.min(col.maxMarks, Math.max(0, targetPct - othersSum))
          } else {
            const share = Math.round((col.maxMarks / 100) * targetPct)
            nextScores[col.id] = Math.min(col.maxMarks, share)
          }
        })
        if (lastCol && Object.keys(nextScores).length === 0) {
          nextScores[lastCol.id] = Math.min(lastCol.maxMarks, targetPct)
        }
        return {
          ...row,
          scores: nextScores,
          absent: false,
          lockStatus: 'locked',
          amendmentReason: amendReason.trim(),
        }
      })
    )
    void empBridge.logAuditEvent('marks_lock', 'assessment_result', targetRow?.studentId ?? null, {
      amendment_reason: amendReason.trim(),
      new_score: targetPct,
    })
    if (targetRow) {
      void ensureAssessmentId(targetRow.subject)
        .then((assessmentId) => empBridge.listAssessmentResults(assessmentId))
        .then((results) => {
          const match = results.find((r) => r.student_id === targetRow.studentId)
          if (match) {
            return empBridge.amendLockedResult(
              match.id,
              Math.round(targetPct * 100),
              amendReason.trim()
            )
          }
          return undefined
        })
        .catch((err) => onNotice(err instanceof Error ? err.message : String(err)))
    }
    setAmendIndex(null)
    setAmendReason('')
    onNotice(`Amended locked mark with audit reason (FR-032).`)
  }

  const handleSaveSheet = () => {
    setHasUnsavedChanges(false)
    void persistMarksheetRows(filteredMarks).catch((err) =>
      onNotice(err instanceof Error ? err.message : String(err))
    )
    onNotice(`Saved ${filteredMarks.length} marksheet entries.`)
  }

  const handleExportMarksheet = (format: ExportFormat) => {
    const headers = [
      `${terms.learnerSingular} ID`,
      `${terms.learnerSingular} Name`,
      terms.unitSingular,
      ...schema.map((c) => `${c.label} (${c.maxMarks})`),
      'Total (100)',
      'Grade',
      gradingPlugin.pointsLabel,
      'Moderated',
      'Remark',
    ]

    const rows = filteredMarks.map(({ row }) => {
      const { total } = computeRowTotal(row.scores, row, schema, row.absent)
      const evalRes = gradingPlugin.evaluate(total, row.absent, passMark)
      const colVals = schema.map((col, cIdx) =>
        row.absent && col.isExam
          ? 'ABS'
          : resolveComponentScore(row.scores, row, col, cIdx, schema.length)
      )
      return [
        row.studentId,
        row.studentName,
        row.subject,
        ...colVals,
        row.absent ? 'ABS' : total,
        evalRes.grade,
        evalRes.points,
        row.moderated ? 'Yes' : 'No',
        row.remark,
      ]
    })

    const res = exportDocument(
      {
        filenameBase: `${school.id}-marksheet-${selectedSubject.toLowerCase().replace(/\s+/g, '-')}`,
        title: `${school.schoolName} — Marks Sheet`,
        subtitle: `${school.currentSession} · ${
          selectedSubject === 'ALL' ? `All ${terms.unitPlural}` : selectedSubject
        } · Pass Mark: ${passMark}%`,
        sheetName: 'Marks Sheet',
        orientation: 'landscape',
        sections: [
          {
            heading: selectedSubject === 'ALL' ? `All ${terms.unitPlural}` : selectedSubject,
            headers,
            rows,
            footerNote: `Average: ${sheetStats.avg}% | Highest: ${sheetStats.highest}% | Pass Rate: ${sheetStats.passRate}%`,
          },
        ],
      },
      format
    )
    onNotice(`Exported marksheet (${res.formatLabel}).`)
  }

  const selectedReportLearner = reportLearnerOptions.find((l) => l.id === selectedStudentId)
  const selectedStudentRecord = students.find((s) => s.id === selectedStudentId)

  const getDefaultTeacherRemark = (avg: number, standing: PromotionStanding): string => {
    if (standing === 'Not Eligible' || avg < effectivePolicy.probationMinScore) {
      return 'Needs focused remedial support across core subjects next session.'
    }
    if (standing === 'Probation' || avg < passMark) {
      return 'Satisfactory effort; must strengthen continuous assessment and attendance.'
    }
    if (avg >= 85) {
      return 'Outstanding academic performance and exemplary classroom engagement.'
    }
    return 'Steady academic progress; encouraged to maintain focus.'
  }

  const getDefaultHeadRemark = (standing: PromotionStanding): string => {
    if (standing === 'Promoted' || standing === 'Eligible') {
      return `Approved for progression. Keep upholding ${school.schoolName} standards.`
    }
    if (standing === 'Probation') {
      return 'Conditional review — placed on academic probation monitoring.'
    }
    return 'Recommended to repeat current level with guardian academic conference.'
  }

  const buildReportSectionForLearner = (learner: {
    id: string
    name: string
    classLevel: string
  }): ExportSection => {
    const stu = students.find((s) => s.id === learner.id)
    const { activeEnrollment, lines } = resolveLearnerReportLines(
      learner.id,
      marks,
      courses,
      enrollments,
      school.currentSession
    )
    const graded = lines.filter((l) => l.markRow && !l.markRow.absent)
    const avg =
      graded.length > 0
        ? Math.round(
            graded.reduce(
              (acc, l) => acc + computeRowTotal(l.markRow!.scores, l.markRow!, schema, false).total,
              0
            ) / graded.length
          )
        : 0
    const evalStanding =
      allEvaluations.find((ev) => ev.student.id === learner.id)?.standing ??
      (avg >= passMark ? 'Eligible' : 'Probation')
    const tRemark = teacherRemarks[learner.id] ?? getDefaultTeacherRemark(avg, evalStanding)
    const hRemark = headRemarks[learner.id] ?? getDefaultHeadRemark(evalStanding)

    return {
      heading: `${learner.name} (${stu?.studentNumber ?? `ID: ${learner.id}`})`,
      meta: [
        { label: terms.cohortSingular, value: stu ? `${stu.classLevel} · ${stu.stream}` : learner.classLevel },
        {
          label: 'Enrollment',
          value: activeEnrollment
            ? `${activeEnrollment.status} (${activeEnrollment.enrollmentType})`
            : 'Not Enrolled',
        },
        { label: 'Subjects Taken', value: lines.map((l) => l.code).join(', ') || 'None' },
        { label: 'Average', value: `${avg}%` },
        { label: 'Standing', value: evalStanding },
      ],
      headers: [
        'Code',
        terms.unitSingular,
        ...schema.map((c) => `${c.label} (${c.maxMarks})`),
        'Total',
        'Grade',
        gradingPlugin.pointsLabel,
        'Remark',
      ],
      rows:
        lines.length > 0
          ? lines.map((l) => {
              const m = l.markRow
              if (!m) {
                return [
                  l.code,
                  l.subjectName,
                  ...schema.map(() => '-'),
                  '-',
                  '-',
                  '-',
                  'Enrolled (Pending marks)',
                ]
              }
              const { total } = computeRowTotal(m.scores, m, schema, m.absent)
              const evalRes = gradingPlugin.evaluate(total, m.absent, passMark)
              const cols = schema.map((col, cIdx) =>
                m.absent && col.isExam
                  ? 'ABS'
                  : resolveComponentScore(m.scores, m, col, cIdx, schema.length)
              )
              return [
                l.code,
                l.subjectName,
                ...cols,
                m.absent ? 'ABS' : `${total}%`,
                evalRes.grade,
                evalRes.points,
                m.remark || evalRes.remark,
              ]
            })
          : [
              [
                '-',
                'No enrolled subjects or marks recorded for this session',
                ...schema.map(() => '-'),
                '-',
                '-',
                '-',
                '-',
              ],
            ],
      footerNote: `Class ${terms.instructorSingular}: ${tRemark} | Head / Principal: ${hRemark}`,
    }
  }

  const handleExportSingleReport = (format: ExportFormat) => {
    if (!selectedReportLearner) return
    const res = exportDocument(
      {
        filenameBase: `report-card-${selectedReportLearner.id.toLowerCase()}`,
        title: `${school.schoolName} — Official Academic Report Card`,
        subtitle: `${school.currentSession} · ${school.motto || gradingPlugin.name}`,
        sheetName: selectedReportLearner.name,
        sections: [buildReportSectionForLearner(selectedReportLearner)],
      },
      format
    )
    onNotice(`Exported report card for ${selectedReportLearner.name} (${res.formatLabel}).`)
  }

  const handleExportBatchReports = (format: ExportFormat) => {
    const targets = reportLearnerOptions.filter(
      (l) => reportClassFilter === 'ALL' || l.classLevel === reportClassFilter
    )
    if (targets.length === 0) {
      onNotice('No learners match the selected class filter.')
      return
    }
    const res = exportDocument(
      {
        filenameBase: `batch-report-cards-${reportClassFilter.toLowerCase().replace(/\s+/g, '-')}`,
        title: `${school.schoolName} — Academic Report Cards`,
        subtitle: `${school.currentSession} · ${
          reportClassFilter === 'ALL' ? `All ${terms.cohortPlural}` : reportClassFilter
        }`,
        sheetName: 'Batch Reports',
        pageBreakBetweenSections: true,
        sections: targets.map((l) => buildReportSectionForLearner(l)),
      },
      format
    )
    onNotice(`Exported ${targets.length} report card(s) (${res.formatLabel}).`)
  }

  // Promotion eligibility, analytics & rule-driven actions
  const allEvaluations = useMemo(
    () =>
      evaluateLearnerPromotions({
        students,
        marks,
        academicRecords,
        schema,
        classLevels: school.classLevels,
        policy: effectivePolicy,
        promotedIds: new Set(promotedIds),
        probationIds: new Set(probationIds),
      }),
    [students, marks, academicRecords, schema, school.classLevels, effectivePolicy, promotedIds, probationIds]
  )

  const promotionAnalytics = useMemo(
    () => computePromotionAnalytics(allEvaluations),
    [allEvaluations]
  )

  const filteredEvaluations = useMemo(() => {
    const q = promoSearch.trim().toLowerCase()
    return allEvaluations.filter((ev) => {
      if (promoClassFilter !== 'ALL' && ev.student.classLevel !== promoClassFilter) return false
      if (promoStandingFilter !== 'ALL' && ev.standing !== promoStandingFilter) return false
      if (!q) return true
      return (
        ev.student.name.toLowerCase().includes(q) ||
        ev.student.studentNumber.toLowerCase().includes(q) ||
        ev.student.classLevel.toLowerCase().includes(q)
      )
    })
  }, [allEvaluations, promoClassFilter, promoStandingFilter, promoSearch])

  const worthyEvaluations = useMemo(
    () => filteredEvaluations.filter((ev) => ev.standing === 'Eligible'),
    [filteredEvaluations]
  )

  const promoteSingleEvaluation = (ev: LearnerPromotionEvaluation) => {
    if (!onPromoteStudent) return
    onPromoteStudent(ev.student.id, ev.nextClass)
    setPromotedIds((prev) => Array.from(new Set([...prev, ev.student.id])))
    setProbationIds((prev) => prev.filter((id) => id !== ev.student.id))
  }

  const handleBatchPromoteSelected = () => {
    if (!onPromoteStudent || selectedPromoIds.length === 0) return
    const targets = filteredEvaluations.filter((ev) => selectedPromoIds.includes(ev.student.id))
    targets.forEach((ev) => onPromoteStudent(ev.student.id, ev.nextClass))
    const ids = targets.map((t) => t.student.id)
    setPromotedIds((prev) => Array.from(new Set([...prev, ...ids])))
    setProbationIds((prev) => prev.filter((id) => !ids.includes(id)))
    setSelectedPromoIds([])
    onNotice(`Promoted ${targets.length} selected ${terms.learnerPlural.toLowerCase()}.`)
  }

  const handleBatchProbationSelected = () => {
    if (selectedPromoIds.length === 0) return
    const ids = [...selectedPromoIds]
    setProbationIds((prev) => Array.from(new Set([...prev, ...ids])))
    setPromotedIds((prev) => prev.filter((id) => !ids.includes(id)))
    setSelectedPromoIds([])
    onNotice(`Placed ${ids.length} selected ${terms.learnerPlural.toLowerCase()} on Probation.`)
  }

  const handlePromoteAllWorthy = () => {
    if (!onPromoteStudent || worthyEvaluations.length === 0) return
    worthyEvaluations.forEach((ev) => onPromoteStudent(ev.student.id, ev.nextClass))
    const ids = worthyEvaluations.map((w) => w.student.id)
    setPromotedIds((prev) => Array.from(new Set([...prev, ...ids])))
    setProbationIds((prev) => prev.filter((id) => !ids.includes(id)))
    setSelectedPromoIds([])
    onNotice(
      `Promoted ${worthyEvaluations.length} worthy ${terms.learnerPlural.toLowerCase()} meeting configured rules.`
    )
  }

  const openRulesModal = () => {
    setDraftPassMark(effectivePolicy.minAverageScore)
    setDraftProbationMin(effectivePolicy.probationMinScore)
    setDraftMinAttendance(effectivePolicy.minAttendanceRate)
    setDraftMaxFails(effectivePolicy.maxFailedSubjects)
    setDraftRequireFees(effectivePolicy.requireFeesCleared)
    setRulesModalOpen(true)
  }

  const handleSavePromotionRules = (e: FormEvent) => {
    e.preventDefault()
    const normalized = normalizePromotionPolicy(
      {
        minAverageScore: draftPassMark,
        probationMinScore: Math.min(draftPassMark, draftProbationMin),
        minAttendanceRate: draftMinAttendance,
        maxFailedSubjects: draftMaxFails,
        requireFeesCleared: draftRequireFees,
      },
      draftPassMark
    )
    updateSchool({
      passMark: normalized.minAverageScore,
      promotionPolicy: normalized,
    })
    setRulesModalOpen(false)
    onNotice(
      `Updated promotion rules: Pass ≥ ${normalized.minAverageScore}%, Probation ≥ ${normalized.probationMinScore}%, Attendance ≥ ${normalized.minAttendanceRate}%.`
    )
  }

  const handleExportPromotionAnalytics = (format: ExportFormat) => {
    const res = exportDocument(
      {
        filenameBase: `${school.id}-promotion-analytics`,
        title: `${school.schoolName} — ${terms.learnerSingular} Promotion & Eligibility Report`,
        subtitle: `${school.currentSession} · Pass ≥ ${effectivePolicy.minAverageScore}% · Probation ≥ ${effectivePolicy.probationMinScore}% · Attendance ≥ ${effectivePolicy.minAttendanceRate}%`,
        sheetName: 'Promotion Analytics',
        orientation: 'landscape',
        sections: [
          {
            heading: 'Promotion Analytics Summary',
            meta: [
              { label: 'Total Evaluated', value: String(promotionAnalytics.totalEvaluated) },
              { label: 'Max Failed Subjects', value: String(effectivePolicy.maxFailedSubjects) },
              { label: 'Fee Hold Check', value: effectivePolicy.requireFeesCleared ? 'Enabled' : 'Disabled' },
            ],
            headers: ['Standing', 'Count', 'Share (%)'],
            rows: [
              ['Worthy / Eligible', promotionAnalytics.eligibleCount, `${promotionAnalytics.eligibleRate}%`],
              ['Promoted', promotionAnalytics.promotedCount, `${promotionAnalytics.promotedRate}%`],
              ['Probation', promotionAnalytics.probationCount, `${promotionAnalytics.probationRate}%`],
              ['Not Eligible', promotionAnalytics.notEligibleCount, `${promotionAnalytics.notEligibleRate}%`],
            ],
          },
          {
            heading: `${terms.learnerSingular} Eligibility & Standings`,
            headers: [
              'ID',
              terms.learnerSingular,
              `Current ${terms.cohortSingular}`,
              `Next ${terms.cohortSingular}`,
              'Avg %',
              'Attendance %',
              'Failed Units',
              'Standing',
              'Evaluation Notes',
            ],
            rows: filteredEvaluations.map((ev) => [
              ev.student.studentNumber,
              ev.student.name,
              ev.student.classLevel,
              ev.nextClass,
              `${ev.averageScore}%`,
              `${ev.attendanceRate}%`,
              ev.failedSubjectsCount,
              ev.standing,
              ev.reasons.join('; '),
            ]),
          },
        ],
      },
      format
    )
    onNotice(`Exported promotion analytics (${res.formatLabel}).`)
  }

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Grading"
        breadcrumb={{ current: 'Grading', onHome: onNavigateHome }}
        actions={
          <>
            {onOpenGradeSettings && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-9"
                onClick={onOpenGradeSettings}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Customize Schema
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="primary"
              className="h-9 rounded-[var(--radius-md)] px-4"
              onClick={() => setUploadOpen(true)}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Marks
            </Button>
          </>
        }
      />

      <KpiCardGrid ariaLabel="Grading summary metrics">
        <KpiCard label="Sheet Average" value={`${sheetStats.avg}%`} icon={Award} tone="blue" />
        <KpiCard
          label="Highest Score"
          value={`${sheetStats.highest}%`}
          icon={FileSpreadsheet}
          tone="violet"
        />
        <KpiCard
          label={`Pass Rate (≥${passMark}%)`}
          value={`${sheetStats.passRate}%`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <KpiCard
          label="Moderated"
          value={`${sheetStats.moderatedCount} / ${filteredMarks.length}`}
          icon={Lock}
          tone="amber"
        />
      </KpiCardGrid>

      <Tabs defaultValue="marks">
        <TabsList className="border-b-0 pb-0" aria-label="Grading sections">
          <TabsTrigger value="marks">Marks Upload &amp; Entry</TabsTrigger>
          <TabsTrigger value="enrollment">{terms.unitSingular} Enrollment</TabsTrigger>
          <TabsTrigger value="report-cards">Report Generation</TabsTrigger>
          <TabsTrigger value="promotion">{terms.learnerSingular} Promotion</TabsTrigger>
          <TabsTrigger value="grading">Grading Scale</TabsTrigger>
        </TabsList>

        <TabsContent value="marks" className="mt-4">
          <SurfaceCard as="section" className="space-y-4">
            {/* Filter & Action Toolbar */}
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-56">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={markSearch}
                    onChange={(e) => setMarkSearch(e.target.value)}
                    placeholder={`Search ${terms.learnerSingular.toLowerCase()} or ${terms.unitSingular.toLowerCase()}...`}
                    className="h-8 w-full rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] pl-8 pr-3 text-xs"
                  />
                </div>

                <select
                  aria-label={`Filter by ${terms.unitSingular}`}
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="h-8 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-medium"
                >
                  <option value="ALL">All {terms.unitPlural}</option>
                  {subjects.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <IconActionTooltipButton
                  label="Add Mark Entry"
                  icon={Plus}
                  tone="secondary"
                  onClick={openAddEntryModal}
                />
                <IconActionTooltipButton
                  label="Upload Marks (CSV)"
                  icon={Upload}
                  tone="secondary"
                  onClick={() => setUploadOpen(true)}
                />
                <ExportFormatMenu
                  variant="icon"
                  tooltip="Export Sheet (PDF, Word, Excel, CSV)"
                  onExport={handleExportMarksheet}
                />
                <TableRowActions
                  menuLabel="Moderation & Lock Actions"
                  actions={[
                    {
                      id: 'moderate-all',
                      label: 'Moderate All Visible',
                      icon: ShieldCheck,
                      tone: 'success',
                      inMenu: true,
                      onClick: handleModerateAllVisible,
                    },
                    {
                      id: 'lock-all',
                      label: 'Lock Visible Marks',
                      icon: Lock,
                      tone: 'primary',
                      inMenu: true,
                      dividerBefore: true,
                      onClick: handleLockAllModerated,
                    },
                  ]}
                />

                <span
                  className="mx-1 h-5 w-px bg-[var(--color-border-subtle)]"
                  aria-hidden="true"
                />

                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  className="h-8 px-3.5 text-xs"
                  onClick={handleSaveSheet}
                >
                  <Save className="h-3.5 w-3.5" />
                  {hasUnsavedChanges ? 'Save Changes*' : 'Save Marks'}
                </Button>
              </div>
            </div>

            {/* Dynamic Composable Marks Entry Table */}
            <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-2.5 py-3 font-semibold">
                      {terms.learnerSingular} &amp; {terms.unitSingular}
                    </th>
                    {schema.map((col) => (
                      <th key={col.id} className="px-2 py-3 font-semibold">
                        {col.label} ({col.maxMarks})
                      </th>
                    ))}
                    <th className="px-2 py-3 font-semibold">ABS</th>
                    <th className="px-2 py-3 font-semibold">Rank</th>
                    <th className="px-2 py-3 font-semibold">Result</th>
                    <th className="hidden px-2 py-3 font-semibold xl:table-cell">Remark</th>
                    <th className="px-2.5 py-3 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMarks.map(({ row, index }) => {
                    const { total } = computeRowTotal(row.scores, row, schema, row.absent)
                    const evalRes = gradingPlugin.evaluate(total, row.absent, passMark)
                    const stage = row.lockStatus ?? (row.moderated ? 'moderated' : 'draft')
                    const isLocked = stage === 'locked'
                    const rank = rankByIndex.get(index)
                    return (
                      <tr
                        key={`${row.studentId}-${row.subject}-${index}`}
                        className={cn(
                          'border-b border-[var(--color-border-subtle)] last:border-b-0',
                          rank === 1 && 'bg-[#FFFBEB]/65',
                          rank === 2 && 'bg-[#F8FAFC]',
                          rank === 3 && 'bg-[#FFF7ED]/55'
                        )}
                      >
                        <td className="px-2.5 py-2.5">
                          <p className="font-semibold text-[var(--color-ink)]">{row.studentName}</p>
                          <p className="text-[10px] text-[var(--color-muted)]">
                            {row.subject} · ID {row.studentId}
                          </p>
                        </td>
                        {schema.map((col, cIdx) => {
                          const val = resolveComponentScore(row.scores, row, col, cIdx, schema.length)
                          return (
                            <td key={col.id} className="px-2 py-2.5">
                              <input
                                type="number"
                                min={0}
                                max={col.maxMarks}
                                disabled={isLocked || Boolean(col.isExam && row.absent)}
                                aria-label={`${row.studentName} ${row.subject} ${col.label}`}
                                value={col.isExam && row.absent ? 0 : val}
                                onChange={(e) =>
                                  updateComponentScore(
                                    index,
                                    col.id,
                                    col.maxMarks,
                                    col.isExam,
                                    Number(e.target.value)
                                  )
                                }
                                className="h-7 w-12 rounded border border-[var(--color-border)] px-1.5 text-xs disabled:bg-[var(--color-surface-muted)] disabled:text-[var(--color-muted)]"
                              />
                            </td>
                          )
                        })}
                        <td className="px-2 py-2.5">
                          <input
                            type="checkbox"
                            checked={row.absent}
                            disabled={isLocked}
                            aria-label={`Mark ${row.studentName} absent for ${row.subject}`}
                            onChange={() => toggleAbsent(index)}
                            className="h-4 w-4 accent-[var(--color-danger)]"
                          />
                        </td>
                        <td className="px-2 py-2.5 tabular-nums">
                          {row.absent || rank === undefined ? (
                            <span className="text-[var(--color-muted)]">—</span>
                          ) : rank === 1 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold text-[#B45309] ring-1 ring-[#F59E0B]/40">
                              #1 Top
                            </span>
                          ) : rank === 2 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#334155] ring-1 ring-[#94A3B8]/40">
                              #2
                            </span>
                          ) : rank === 3 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFEDD5] px-2 py-0.5 text-[11px] font-bold text-[#9A3412] ring-1 ring-[#FB923C]/40">
                              #3
                            </span>
                          ) : (
                            <span className="font-semibold text-[var(--color-body)]">#{rank}</span>
                          )}
                        </td>
                        <td className="px-2 py-2.5 tabular-nums">
                          <span className="font-bold text-[var(--color-ink)]">
                            {row.absent ? 'ABS' : `${total}%`}
                          </span>{' '}
                          <span
                            className={cn(
                              'font-bold',
                              !evalRes.passed
                                ? 'text-[var(--color-danger)]'
                                : 'text-[var(--color-accent)]'
                            )}
                          >
                            {evalRes.grade}
                          </span>
                          <p className="text-[10px] text-[var(--color-muted)]">
                            {gradingPlugin.pointsLabel} {evalRes.points}
                          </p>
                        </td>
                        <td className="hidden px-2 py-2.5 xl:table-cell">
                          <input
                            type="text"
                            disabled={isLocked}
                            value={row.remark}
                            onChange={(e) => updateRemark(index, e.target.value)}
                            placeholder="Add remark..."
                            className="h-7 w-24 rounded border border-[var(--color-border)] px-2 text-[11px] disabled:bg-[var(--color-surface-muted)]"
                          />
                        </td>
                        <td className="px-2.5 py-2.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <div className="inline-flex flex-col items-end gap-0.5">
                              <button
                                type="button"
                                onClick={() => toggleModeration(index)}
                                title={
                                  stage === 'locked'
                                    ? 'Locked — click to submit an audited amendment'
                                    : 'Click to advance stage (Draft → Submitted → Moderated → Locked)'
                                }
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize',
                                  stage === 'locked' && 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]',
                                  stage === 'moderated' && 'bg-[#DCFCE7] text-[#15803D]',
                                  stage === 'submitted' && 'bg-[#DBEAFE] text-[#1D4ED8]',
                                  stage === 'draft' && 'bg-[#FEF3C7] text-[#B45309]'
                                )}
                              >
                                {stage === 'locked' ? (
                                  <Lock className="h-3 w-3" />
                                ) : (
                                  <CheckCircle2 className="h-3 w-3" />
                                )}
                                {stage === 'locked' ? 'Locked · Amend' : stage}
                              </button>
                              {row.amendmentReason && (
                                <span
                                  className="max-w-[140px] truncate text-[10px] text-[var(--color-muted)]"
                                  title={row.amendmentReason}
                                >
                                  Amended: {row.amendmentReason}
                                </span>
                              )}
                            </div>
                            {!isLocked && (
                              <button
                                type="button"
                                aria-label={`Delete mark entry for ${row.studentName} ${row.subject}`}
                                onClick={() => {
                                  confirm({
                                    title: 'Delete Mark Entry?',
                                    description: `Remove ${row.subject} mark entry for ${row.studentName}?`,
                                    confirmLabel: 'Yes, Delete',
                                    onConfirm: () => {
                                      setMarks((prev) => prev.filter((_, i) => i !== index))
                                      setHasUnsavedChanges(true)
                                      onNotice(`Removed ${row.subject} mark for ${row.studentName}.`)
                                    },
                                  })
                                }}
                                className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-danger)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="enrollment" className="mt-4">
          <SubjectEnrollmentPanel
            students={students}
            courses={courses}
            enrollments={enrollments}
            onSaveStudentCourseEnrollment={onSaveStudentCourseEnrollment}
            onRolloverTerm={onRolloverTerm}
            onOpenPolicySettings={onOpenGradeSettings}
            onNotice={onNotice}
          />
        </TabsContent>

        <TabsContent value="report-cards" className="mt-4">
          <SurfaceCard as="section">
            <div className="space-y-4">
              <div className="no-print flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Select ${terms.learnerSingular} for report card`}
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium"
                  >
                    {reportLearnerOptions.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} (ID: {l.id})
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter batch report cards by class"
                    value={reportClassFilter}
                    onChange={(e) => setReportClassFilter(e.target.value)}
                    className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium"
                  >
                    <option value="ALL">All {terms.cohortPlural}</option>
                    {school.classLevels.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5 text-[11px]">
                    {(['classic', 'modern', 'crest'] as const).map((tpl) => (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => setReportTemplate(tpl)}
                        className={cn(
                          'rounded-[var(--radius-sm)] px-2 py-1 font-medium capitalize transition-colors',
                          reportTemplate === tpl
                            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                            : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                        )}
                      >
                        {tpl}
                      </button>
                    ))}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 px-3 text-xs"
                    onClick={() => handleExportSingleReport('pdf')}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export PDF
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 px-3 text-xs"
                    onClick={() => handleExportBatchReports('pdf')}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Batch PDF
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 px-3 text-xs"
                    onClick={() => {
                      if (!selectedReportLearner) return
                      const { lines } = resolveLearnerReportLines(
                        selectedReportLearner.id,
                        marks,
                        courses,
                        enrollments,
                        school.currentSession
                      )
                      const ev = allEvaluations.find(
                        (item) => item.student.id === selectedReportLearner.id
                      )
                      const avg = ev?.averageScore ?? 0
                      const evalRes = gradingPlugin.evaluate(avg, lines.length === 0, passMark)
                      exportReportCardAsPng({
                        schoolName: school.schoolName,
                        motto: school.motto,
                        session: school.currentSession,
                        learnerName: selectedReportLearner.name,
                        learnerId: selectedReportLearner.id,
                        classLevel: selectedReportLearner.classLevel,
                        averagePct: avg,
                        grade: evalRes.grade,
                        verificationCode: `VER-${school.shortCode}-${selectedReportLearner.id}`,
                        lines: lines.map((l) => {
                          const t = l.markRow
                            ? computeRowTotal(l.markRow.scores, l.markRow, schema, l.markRow.absent).total
                            : '—'
                          const evItem = l.markRow
                            ? gradingPlugin.evaluate(Number(t) || 0, l.markRow.absent, passMark)
                            : { grade: '—', remark: 'Pending' }
                          return {
                            subjectName: l.subjectName,
                            total: t === '—' ? '—' : `${t}%`,
                            grade: evItem.grade,
                            remark: evItem.remark,
                          }
                        }),
                      })
                      onNotice(`Exported report card PNG image for ${selectedReportLearner.name}.`)
                    }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export PNG
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    className="h-8 px-3.5 text-xs"
                    onClick={() => window.print()}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print Report Card
                  </Button>
                </div>
              </div>

              {selectedReportLearner &&
                (() => {
                  const ev = allEvaluations.find(
                    (item) => item.student.id === selectedReportLearner.id
                  )
                  const standing = ev?.standing ?? 'Eligible'
                  const avg = ev?.averageScore ?? 0
                  const teacherRemarkVal =
                    teacherRemarks[selectedReportLearner.id] ??
                    getDefaultTeacherRemark(avg, standing)
                  const headRemarkVal =
                    headRemarks[selectedReportLearner.id] ?? getDefaultHeadRemark(standing)

                  return (
                    <ReportCardDocument
                      template={reportTemplate}
                      learner={selectedReportLearner}
                      studentRecord={selectedStudentRecord}
                      marks={marks}
                      courses={courses}
                      enrollments={enrollments}
                      attendanceRate={ev?.attendanceRate ?? 92}
                      promotionStanding={standing}
                      teacherRemark={teacherRemarkVal}
                      headRemark={headRemarkVal}
                      onChangeTeacherRemark={(val) =>
                        setTeacherRemarks((prev) => ({
                          ...prev,
                          [selectedReportLearner.id]: val,
                        }))
                      }
                      onChangeHeadRemark={(val) =>
                        setHeadRemarks((prev) => ({
                          ...prev,
                          [selectedReportLearner.id]: val,
                        }))
                      }
                    />
                  )
                })()}
            </div>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="promotion" className="mt-4 space-y-4">
          {/* Promotion Analytics KPIs */}
          <KpiCardGrid ariaLabel="Promotion eligibility analytics">
            <KpiCard
              label="Worthy / Eligible"
              value={promotionAnalytics.eligibleCount}
              icon={CheckCircle2}
              tone="emerald"
              onClick={() =>
                setPromoStandingFilter((prev) => (prev === 'Eligible' ? 'ALL' : 'Eligible'))
              }
            />
            <KpiCard
              label="Promoted"
              value={promotionAnalytics.promotedCount}
              icon={ArrowUpRight}
              tone="blue"
              onClick={() =>
                setPromoStandingFilter((prev) => (prev === 'Promoted' ? 'ALL' : 'Promoted'))
              }
            />
            <KpiCard
              label="Probation"
              value={promotionAnalytics.probationCount}
              icon={AlertTriangle}
              tone="amber"
              onClick={() =>
                setPromoStandingFilter((prev) => (prev === 'Probation' ? 'ALL' : 'Probation'))
              }
            />
            <KpiCard
              label="Not Eligible"
              value={promotionAnalytics.notEligibleCount}
              icon={Ban}
              tone="rose"
              onClick={() =>
                setPromoStandingFilter((prev) => (prev === 'Not Eligible' ? 'ALL' : 'Not Eligible'))
              }
            />
          </KpiCardGrid>

          {/* Analytics Breakdown + Configured Rules */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <SegmentedBreakdownCard
              className="lg:col-span-5"
              title="Promotion Standing Mix"
              items={[
                {
                  name: `Worthy / Eligible (${promotionAnalytics.eligibleCount})`,
                  percent: promotionAnalytics.eligibleRate,
                  color: '#16A34A',
                },
                {
                  name: `Promoted (${promotionAnalytics.promotedCount})`,
                  percent: promotionAnalytics.promotedRate,
                  color: '#2563EB',
                },
                {
                  name: `Probation (${promotionAnalytics.probationCount})`,
                  percent: promotionAnalytics.probationRate,
                  color: '#F59E0B',
                },
                {
                  name: `Not Eligible (${promotionAnalytics.notEligibleCount})`,
                  percent: promotionAnalytics.notEligibleRate,
                  color: '#EF4444',
                },
              ]}
            />

            <SurfaceCard as="section" className="space-y-3 lg:col-span-7">
              <SurfaceCardHeader
                title="Configured Rules & Class Readiness"
                action={
                  <Button type="button" size="sm" variant="outline" onClick={openRulesModal}>
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Configure Rules
                  </Button>
                }
              />

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 font-semibold text-[#15803D]">
                  Pass ≥ {effectivePolicy.minAverageScore}%
                </span>
                <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 font-semibold text-[#B45309]">
                  Probation ≥ {effectivePolicy.probationMinScore}%
                </span>
                <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--color-accent)]">
                  Attendance ≥ {effectivePolicy.minAttendanceRate}%
                </span>
                <span className="rounded-full bg-[var(--color-surface-muted)] px-2.5 py-0.5 font-medium text-[var(--color-body)]">
                  Max Fails ≤ {effectivePolicy.maxFailedSubjects}
                </span>
                {effectivePolicy.requireFeesCleared && (
                  <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 font-semibold text-[#B91C1C]">
                    Fees Cleared Required
                  </span>
                )}
              </div>

              <div className="space-y-2 pt-1">
                {promotionAnalytics.byClass.map((cls) => {
                  const readyPct =
                    cls.total > 0
                      ? Math.round(((cls.eligible + cls.promoted) / cls.total) * 100)
                      : 0
                  return (
                    <div key={cls.classLevel} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--color-ink)]">
                          {cls.classLevel} · Avg {cls.averageScore}%
                        </span>
                        <span className="text-[11px] text-[var(--color-muted)]">
                          {cls.eligible} worthy · {cls.promoted} promoted · {cls.probation} probation
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
                        <div
                          className="h-full rounded-full bg-[var(--color-accent)]"
                          style={{ width: `${readyPct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
                {promotionAnalytics.byClass.length === 0 && (
                  <p className="py-4 text-center text-xs text-[var(--color-muted)]">
                    No active {terms.learnerPlural.toLowerCase()} to analyze.
                  </p>
                )}
              </div>
            </SurfaceCard>
          </div>

          <SurfaceCard as="section" className="space-y-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-52">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={promoSearch}
                    onChange={(e) => setPromoSearch(e.target.value)}
                    placeholder={`Search ${terms.learnerPlural.toLowerCase()}...`}
                    className="h-8 w-full rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] pl-8 pr-3 text-xs"
                  />
                </div>
                <select
                  aria-label={`Filter promotion list by ${terms.cohortSingular}`}
                  value={promoClassFilter}
                  onChange={(e) => setPromoClassFilter(e.target.value)}
                  className="h-8 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-medium"
                >
                  <option value="ALL">All {terms.cohortPlural}</option>
                  {school.classLevels.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter promotion list by standing"
                  value={promoStandingFilter}
                  onChange={(e) => setPromoStandingFilter(e.target.value as 'ALL' | PromotionStanding)}
                  className="h-8 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-medium"
                >
                  <option value="ALL">All Standings</option>
                  <option value="Eligible">Worthy / Eligible</option>
                  <option value="Promoted">Promoted</option>
                  <option value="Probation">Probation</option>
                  <option value="Not Eligible">Not Eligible</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <IconActionTooltipButton
                  label="Configure Promotion Rules"
                  icon={SlidersHorizontal}
                  tone="secondary"
                  onClick={openRulesModal}
                />
                <ExportFormatMenu
                  variant="icon"
                  tooltip="Export Promotion Analytics (PDF, Word, Excel, CSV)"
                  onExport={handleExportPromotionAnalytics}
                />
                <TableRowActions
                  menuLabel="Batch Promotion Actions"
                  actions={[
                    ...(onPromoteStudent
                      ? [
                          {
                            id: 'batch-promote',
                            label: `Promote Selected (${selectedPromoIds.length})`,
                            icon: ArrowUpRight,
                            tone: 'primary' as const,
                            disabled: selectedPromoIds.length === 0,
                            inMenu: true,
                            onClick: handleBatchPromoteSelected,
                          },
                        ]
                      : []),
                    {
                      id: 'batch-probation',
                      label: `Place Selected on Probation (${selectedPromoIds.length})`,
                      icon: ShieldAlert,
                      tone: 'secondary',
                      disabled: selectedPromoIds.length === 0,
                      inMenu: true,
                      onClick: handleBatchProbationSelected,
                    },
                  ]}
                />

                {onPromoteStudent && (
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
                      disabled={worthyEvaluations.length === 0}
                      onClick={handlePromoteAllWorthy}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Promote All Worthy ({worthyEvaluations.length})
                    </Button>
                  </>
                )}
              </div>
            </div>

            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh className="w-10">
                    <input
                      type="checkbox"
                      aria-label={`Select all visible ${terms.learnerPlural.toLowerCase()}`}
                      checked={
                        filteredEvaluations.length > 0 &&
                        filteredEvaluations.every((ev) => selectedPromoIds.includes(ev.student.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedPromoIds(filteredEvaluations.map((ev) => ev.student.id))
                        } else {
                          setSelectedPromoIds([])
                        }
                      }}
                    />
                  </DataTableTh>
                  <DataTableTh>{terms.learnerSingular}</DataTableTh>
                  <DataTableTh>Progression Path</DataTableTh>
                  <DataTableTh>Metrics</DataTableTh>
                  <DataTableTh>Standing &amp; Rule Evaluation</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {filteredEvaluations.map((ev) => {
                    const checked = selectedPromoIds.includes(ev.student.id)
                    const isProbationOverride = probationIds.includes(ev.student.id)

                    return (
                      <DataTableRow key={ev.student.id}>
                        <td className="px-3 py-3">
                          <input
                            type="checkbox"
                            aria-label={`Select ${ev.student.name}`}
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedPromoIds((prev) => [...prev, ev.student.id])
                              } else {
                                setSelectedPromoIds((prev) =>
                                  prev.filter((id) => id !== ev.student.id)
                                )
                              }
                            }}
                          />
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-[var(--color-ink)]">{ev.student.name}</p>
                          <p className="font-mono text-[11px] text-[var(--color-muted)]">
                            {ev.student.studentNumber}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <p className="text-[var(--color-body)]">
                            {ev.student.classLevel} · {ev.student.stream}
                          </p>
                          <p className="text-[11px] font-medium text-[var(--color-accent)]">
                            → {ev.nextClass}
                          </p>
                        </td>
                        <td className="px-3 py-3 tabular-nums">
                          <p className="font-semibold text-[var(--color-ink)]">
                            Avg {ev.averageScore}% · Att {ev.attendanceRate}%
                          </p>
                          <p className="text-[11px] text-[var(--color-muted)]">
                            {ev.failedSubjectsCount} fail{ev.failedSubjectsCount === 1 ? '' : 's'}
                            {ev.hasFeeHold ? ' · Fee hold' : ''}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={cn(
                              'inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                              ev.standing === 'Eligible' && 'bg-[#DCFCE7] text-[#15803D]',
                              ev.standing === 'Promoted' && 'bg-[#DBEAFE] text-[#1D4ED8]',
                              ev.standing === 'Probation' && 'bg-[#FEF3C7] text-[#B45309]',
                              ev.standing === 'Not Eligible' && 'bg-[#FEE2E2] text-[#B91C1C]'
                            )}
                          >
                            {ev.standing === 'Eligible' ? 'Worthy / Eligible' : ev.standing}
                          </span>
                          <p className="mt-1 max-w-[240px] text-[11px] text-[var(--color-muted)]">
                            {ev.reasons.join(' · ')}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <TableRowActions
                            menuLabel={`Promotion actions for ${ev.student.name}`}
                            actions={[
                              ...(onPromoteStudent && ev.standing !== 'Promoted'
                                ? [
                                    {
                                      id: 'promote',
                                      label: `Promote to ${ev.nextClass}`,
                                      icon: ArrowUpRight,
                                      tone: 'primary' as const,
                                      onClick: () => {
                                        promoteSingleEvaluation(ev)
                                        onNotice(`Promoted ${ev.student.name} to ${ev.nextClass}.`)
                                      },
                                    },
                                  ]
                                : []),
                              isProbationOverride
                                ? {
                                    id: 'clear-probation',
                                    label: 'Clear Manual Probation',
                                    icon: RotateCcw,
                                    tone: 'secondary',
                                    inMenu: true,
                                    onClick: () => {
                                      setProbationIds((prev) =>
                                        prev.filter((id) => id !== ev.student.id)
                                      )
                                      onNotice(`Cleared manual probation for ${ev.student.name}.`)
                                    },
                                  }
                                : {
                                    id: 'set-probation',
                                    label: 'Place on Probation',
                                    icon: ShieldAlert,
                                    tone: 'secondary',
                                    inMenu: true,
                                    onClick: () => {
                                      setProbationIds((prev) =>
                                        Array.from(new Set([...prev, ev.student.id]))
                                      )
                                      setPromotedIds((prev) =>
                                        prev.filter((id) => id !== ev.student.id)
                                      )
                                      onNotice(`Placed ${ev.student.name} on academic probation.`)
                                    },
                                  },
                            ]}
                          />
                        </td>
                      </DataTableRow>
                    )
                  })}
                  {filteredEvaluations.length === 0 && (
                    <DataTableEmpty
                      colSpan={6}
                      message={`No active ${terms.learnerPlural.toLowerCase()} match this promotion filter.`}
                    />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="grading" className="mt-4">
          <SurfaceCard as="section">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <p className="text-[var(--color-muted)]">{gradingPlugin.description}</p>
              {onOpenGradeSettings && (
                <Button type="button" size="sm" variant="outline" onClick={onOpenGradeSettings}>
                  Change Grading Plugin
                </Button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {gradingPlugin.bands.map((g) => (
                <div
                  key={g.grade}
                  className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[var(--color-ink)]">Grade {g.grade}</p>
                    <p className="text-[var(--color-muted)]">
                      {g.min}–{g.max}% · {g.remark}
                    </p>
                  </div>
                  <span className="font-semibold text-[var(--color-accent)]">
                    {gradingPlugin.pointsLabel} {g.points}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-6 space-y-3 border-t border-[var(--color-border-subtle)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                    Uganda Configurable Rule Packs (School-Editable JSON)
                  </h3>
                  <p className="text-xs text-[var(--color-muted)]">
                    Marked <code className="font-mono">draft_unverified</code> until verified locally by your school academic board.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {UGANDA_DRAFT_RULE_PACKS.map((pack) => (
                  <div
                    key={pack.code}
                    className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[var(--color-ink)]">{pack.name}</p>
                        <p className="font-mono text-[10px] text-[var(--color-muted)]">
                          {pack.code} · {pack.edition}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                        {pack.ruleStatus}
                      </span>
                    </div>
                    <pre className="max-h-28 overflow-auto rounded border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-2 font-mono text-[10px] text-[var(--color-body)]">
                      {pack.rulesJson}
                    </pre>
                    <Button
                      type="button"
                      size="sm"
                      variant={school.gradingPluginId === pack.pluginId ? 'primary' : 'outline'}
                      onClick={() => {
                        const caWeight = pack.assessmentSchema
                          .filter((c) => !c.isExam)
                          .reduce((s, c) => s + c.maxMarks, 0)
                        updateSchool({
                          gradingPluginId: pack.pluginId,
                          assessmentSchema: pack.assessmentSchema.map((c) => ({ ...c })),
                          caWeight,
                          passMark: pack.passMark,
                        })
                        onNotice(`Applied ${pack.code} rule pack to ${school.schoolName}.`)
                      }}
                    >
                      {school.gradingPluginId === pack.pluginId ? 'Active Rule Pack' : 'Apply Rule Pack'}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </SurfaceCard>
        </TabsContent>
      </Tabs>

      {/* Upload Marks CSV Dialog */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Upload Marks (CSV)</DialogTitle>
            <DialogDescription>
              Upload a CSV marksheet or paste rows matching your active assessment schema.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleImportCsvMarks} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-surface-muted)]">
                <Upload className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                Choose CSV File
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  className="hidden"
                />
              </label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  triggerDownload(
                    defaultCsvTemplate,
                    'marks-upload-template.csv',
                    'text/csv;charset=utf-8;'
                  )
                  onNotice('Downloaded CSV marks upload template.')
                }}
              >
                <Download className="h-3.5 w-3.5" />
                Download CSV Template
              </Button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">
                CSV Data ({parsedCsvRows.length} row{parsedCsvRows.length === 1 ? '' : 's'} ready)
              </label>
              <textarea
                rows={7}
                value={csvInput}
                onChange={(e) => setCsvInput(e.target.value)}
                className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 font-mono text-[11px]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setUploadOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary" disabled={parsedCsvRows.length === 0}>
                Import {parsedCsvRows.length} Row(s)
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manual Add Mark Entry Dialog */}
      <Dialog open={addEntryOpen} onOpenChange={setAddEntryOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Mark Entry</DialogTitle>
            <DialogDescription>
              Add a new assessment record to the active marksheet.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveNewEntry} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">{terms.learnerSingular}</label>
              <select
                value={entryStudentId}
                onChange={(e) => setEntryStudentId(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              >
                {reportLearnerOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (ID: {s.id})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">{terms.unitSingular} *</label>
              <input
                required
                value={entrySubject}
                onChange={(e) => setEntrySubject(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {schema.map((col) => (
                <div key={col.id}>
                  <label className="mb-1 block text-xs font-medium">
                    {col.label} ({col.maxMarks})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={col.maxMarks}
                    value={entryScores[col.id] ?? 0}
                    onChange={(e) =>
                      setEntryScores((prev) => ({
                        ...prev,
                        [col.id]: Number(e.target.value),
                      }))
                    }
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  />
                </div>
              ))}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Teacher Remark</label>
              <input
                value={entryRemark}
                onChange={(e) => setEntryRemark(e.target.value)}
                placeholder="Optional comment"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setAddEntryOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Save Mark Entry
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={amendIndex !== null} onOpenChange={(o) => !o && setAmendIndex(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Amend Locked Mark (Audited FR-032)</DialogTitle>
            <DialogDescription>
              {amendIndex !== null && marks[amendIndex]
                ? `${marks[amendIndex]!.studentName} · ${marks[amendIndex]!.subject}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCommitAmendment} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Amended Total Score (0–100)</label>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={amendTotalScore}
                onChange={(e) => setAmendTotalScore(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Mandatory Amendment Audit Reason *</label>
              <input
                type="text"
                required
                value={amendReason}
                onChange={(e) => setAmendReason(e.target.value)}
                placeholder="e.g. Remarking approved by DOS (Script re-totalled)"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setAmendIndex(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Commit Audited Amendment
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Configure Promotion & Probation Rules Modal */}
      <Dialog open={rulesModalOpen} onOpenChange={setRulesModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Configure Promotion &amp; Probation Rules</DialogTitle>
            <DialogDescription>
              Define the thresholds used to classify learners into Worthy, Probation, or Not Eligible.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSavePromotionRules} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Minimum Pass Average (%)</label>
                <input
                  type="number"
                  min={20}
                  max={95}
                  value={draftPassMark}
                  onChange={(e) => setDraftPassMark(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Probation Minimum (%)</label>
                <input
                  type="number"
                  min={0}
                  max={draftPassMark}
                  value={draftProbationMin}
                  onChange={(e) => setDraftProbationMin(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Min Attendance Rate (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={draftMinAttendance}
                  onChange={(e) => setDraftMinAttendance(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Max Failed {terms.unitPlural}</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={draftMaxFails}
                  onChange={(e) => setDraftMaxFails(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 pt-1 text-xs text-[var(--color-body)]">
              <input
                type="checkbox"
                checked={draftRequireFees}
                onChange={(e) => setDraftRequireFees(e.target.checked)}
              />
              Require cleared fee balance for direct promotion
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setRulesModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Apply Promotion Rules
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog {...confirmDialogProps} />
    </div>
  )
}
