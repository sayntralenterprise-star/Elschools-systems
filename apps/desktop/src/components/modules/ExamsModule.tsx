import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  ArrowUpRight,
  Award,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  Pencil,
  Plus,
  Printer,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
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
  INITIAL_MARKS,
  type ExamScheduleItem,
  type ManagedStudent,
  type StudentMarkRow,
} from '@/data/mockSchoolCore'
import { getNextProgressionLevel } from '@/lib/erpTaxonomy'
import {
  UGANDA_DRAFT_RULE_PACKS,
  computeRowTotal,
  resolveComponentScore,
} from '@/lib/gradingEngine'
import { cn } from '@/lib/utils'
import { empBridge } from '@/services/empBridge'

interface ExamsModuleProps {
  students?: ManagedStudent[]
  onPromoteStudent?: (id: string, nextClass: string) => void
  onOpenGradeSettings?: () => void
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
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
  onPromoteStudent,
  onOpenGradeSettings,
  onNavigateHome,
  onNotice,
}: ExamsModuleProps) {
  const { school, terms, gradingPlugin, updateSchool } = useSchoolConfig()
  const schema = school.assessmentSchema
  const passMark = school.passMark

  const [exams, setExams] = useState<ExamScheduleItem[]>(INITIAL_EXAMS)
  const [marks, setMarks] = useState<StudentMarkRow[]>(INITIAL_MARKS)
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL')
  const [markSearch, setMarkSearch] = useState('')
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

  // Report Cards state
  const [selectedStudentId, setSelectedStudentId] = useState(() => students[0]?.id ?? '2150')
  const [reportClassFilter, setReportClassFilter] = useState<string>('ALL')

  // Promotion tab state
  const [promoClassFilter, setPromoClassFilter] = useState<string>('ALL')
  const [promoSearch, setPromoSearch] = useState('')
  const [selectedPromoIds, setSelectedPromoIds] = useState<string[]>([])

  // Schedule Exam Create / Edit Modal
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false)
  const [editingExamId, setEditingExamId] = useState<string | null>(null)
  const [newTitle, setNewTitle] = useState('Term 2 Final')
  const [newClassLevel, setNewClassLevel] = useState(school.classLevels[0] ?? 'Grade 11')
  const [newSubject, setNewSubject] = useState('Biology')
  const [newDate, setNewDate] = useState('2025-07-02')
  const [newStatus, setNewStatus] = useState<ExamScheduleItem['status']>('Scheduled')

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

  const openCreateExamModal = () => {
    setEditingExamId(null)
    setNewTitle('Term 2 Final')
    setNewClassLevel(school.classLevels[0] ?? 'Grade 11')
    setNewSubject('Biology')
    setNewDate('2025-07-02')
    setNewStatus('Scheduled')
    setScheduleModalOpen(true)
  }

  const openEditExamModal = (ex: ExamScheduleItem) => {
    setEditingExamId(ex.id)
    setNewTitle(ex.title)
    setNewClassLevel(ex.classLevel)
    setNewSubject(ex.subject)
    setNewDate(ex.date)
    setNewStatus(ex.status)
    setScheduleModalOpen(true)
  }

  const handleSaveExam = (e: FormEvent) => {
    e.preventDefault()
    if (editingExamId) {
      setExams((prev) =>
        prev.map((ex) =>
          ex.id === editingExamId
            ? {
                ...ex,
                title: newTitle.trim() || ex.title,
                classLevel: newClassLevel.trim() || ex.classLevel,
                subject: newSubject.trim() || ex.subject,
                date: newDate,
                status: newStatus,
              }
            : ex
        )
      )
      onNotice(`Updated exam schedule ${editingExamId}.`)
    } else {
      const id = `EX-${exams.length + 1}`
      setExams((prev) => [
        ...prev,
        {
          id,
          title: newTitle.trim() || 'Term Exam',
          term: school.currentSession,
          classLevel: newClassLevel.trim() || (school.classLevels[0] ?? 'Grade 11'),
          subject: newSubject.trim() || 'Biology',
          date: newDate,
          maxMarks: 100,
          status: newStatus,
        },
      ])
      onNotice(`Scheduled ${newSubject} exam (${id}).`)
    }
    setEditingExamId(null)
    setScheduleModalOpen(false)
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

  const handleModerateAllVisible = () => {
    const visibleSet = new Set(filteredMarks.map((m) => m.index))
    setMarks((prev) =>
      prev.map((row, i) =>
        visibleSet.has(i) ? { ...row, moderated: true, lockStatus: 'moderated' } : row
      )
    )
    setHasUnsavedChanges(false)
    onNotice(`Moderated and approved ${visibleSet.size} marksheet entries.`)
  }

  const handleLockAllModerated = () => {
    const visibleSet = new Set(filteredMarks.map((m) => m.index))
    setMarks((prev) =>
      prev.map((row, i) =>
        visibleSet.has(i) ? { ...row, moderated: true, lockStatus: 'locked' } : row
      )
    )
    void empBridge.logAuditEvent('marks_lock', 'marksheet', selectedSubject, {
      count: visibleSet.size,
      stage: 'locked',
    })
    setHasUnsavedChanges(false)
    onNotice(`Locked ${visibleSet.size} marksheet entries (FR-032 audited).`)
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
    setAmendIndex(null)
    setAmendReason('')
    onNotice(`Amended locked mark with audit reason (FR-032).`)
  }

  const handleSaveSheet = () => {
    setHasUnsavedChanges(false)
    onNotice(`Saved ${filteredMarks.length} marksheet entries.`)
  }

  const handleExportMarksheetCsv = () => {
    const header = [
      `${terms.learnerSingular} ID`,
      `${terms.learnerSingular} Name`,
      terms.unitSingular,
      ...schema.map((c) => `${c.label} (${c.maxMarks})`),
      'Total (100)',
      'Grade',
      gradingPlugin.pointsLabel,
      'Moderated',
      'Remark',
    ].join(',')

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
        `"${row.studentName}"`,
        `"${row.subject}"`,
        ...colVals,
        row.absent ? 'ABS' : total,
        evalRes.grade,
        evalRes.points,
        row.moderated ? 'Yes' : 'No',
        `"${row.remark}"`,
      ].join(',')
    })
    const csv = [header, ...rows].join('\n')
    triggerDownload(
      csv,
      `${school.id}-marksheet-${selectedSubject.toLowerCase().replace(/\s+/g, '-')}.csv`,
      'text/csv;charset=utf-8;'
    )
    onNotice('Exported marksheet CSV.')
  }

  // Helpers for per-learner average computation
  const getLearnerMarkSummary = (learnerId: string) => {
    const rows = marks.filter((m) => m.studentId === learnerId)
    const present = rows.filter((m) => !m.absent)
    const avg =
      present.length > 0
        ? Math.round(
            present.reduce(
              (acc, m) => acc + computeRowTotal(m.scores, m, schema, m.absent).total,
              0
            ) / present.length
          )
        : null
    return { rows, avg }
  }

  const selectedReportLearner = reportLearnerOptions.find((l) => l.id === selectedStudentId)
  const reportMarks = marks.filter((m) => m.studentId === selectedStudentId)
  const presentReportMarks = reportMarks.filter((m) => !m.absent)
  const avgTotal =
    presentReportMarks.length > 0
      ? Math.round(
          presentReportMarks.reduce(
            (acc, m) => acc + computeRowTotal(m.scores, m, schema, m.absent).total,
            0
          ) / presentReportMarks.length
        )
      : 0

  const renderHtmlCardBlock = (learner: { id: string; name: string; classLevel: string }) => {
    const learnerRows = marks.filter((m) => m.studentId === learner.id)
    const present = learnerRows.filter((m) => !m.absent)
    const avg =
      present.length > 0
        ? Math.round(
            present.reduce(
              (acc, m) => acc + computeRowTotal(m.scores, m, schema, m.absent).total,
              0
            ) / present.length
          )
        : 0
    const decision = avg >= passMark ? 'Promoted' : 'Academic Review'
    const rowsHtml = learnerRows
      .map((m) => {
        const { total } = computeRowTotal(m.scores, m, schema, m.absent)
        const evalRes = gradingPlugin.evaluate(total, m.absent, passMark)
        const breakdown = schema
          .map((col, cIdx) =>
            m.absent && col.isExam
              ? `${col.label}: ABS`
              : `${col.label}: ${resolveComponentScore(m.scores, m, col, cIdx, schema.length)}`
          )
          .join(' · ')
        return `<tr>
          <td><strong>${escapeHtml(m.subject)}</strong></td>
          <td>${escapeHtml(breakdown)}</td>
          <td><strong>${m.absent ? 'ABS' : `${total}%`}</strong></td>
          <td>${escapeHtml(evalRes.grade)} (${escapeHtml(String(evalRes.points))})</td>
          <td>${escapeHtml(m.remark || evalRes.remark)}</td>
        </tr>`
      })
      .join('')

    return `<section class="card">
      <header>
        <div>
          <h1>${escapeHtml(school.schoolName)}</h1>
          <p class="sub">Official Academic Report Card · ${escapeHtml(school.currentSession)}</p>
        </div>
        <span class="badge">${escapeHtml(decision)}</span>
      </header>
      <div class="meta">
        <span><strong>${escapeHtml(terms.learnerSingular)}:</strong> ${escapeHtml(learner.name)} (ID: ${escapeHtml(learner.id)})</span>
        <span><strong>${escapeHtml(terms.cohortSingular)}:</strong> ${escapeHtml(learner.classLevel)}</span>
        <span><strong>Average:</strong> ${avg}%</span>
      </div>
      <table>
        <thead>
          <tr><th>${escapeHtml(terms.unitSingular)}</th><th>Components</th><th>Total</th><th>Grade</th><th>Remark</th></tr>
        </thead>
        <tbody>${rowsHtml || '<tr><td colspan="5">No assessment marks recorded for this term.</td></tr>'}</tbody>
      </table>
    </section>`
  }

  const wrapHtmlDocument = (bodyHtml: string, docTitle: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><title>${escapeHtml(docTitle)}</title>
<style>
  body { font-family: Arial, sans-serif; color: #0f172a; margin: 24px; }
  .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 20px; margin-bottom: 24px; page-break-after: always; }
  .card:last-child { page-break-after: auto; }
  header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 12px; }
  h1 { margin: 0; font-size: 18px; }
  .sub { margin: 2px 0 0; font-size: 12px; color: #64748b; }
  .badge { background: #dcfce7; color: #15803d; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
  .meta { display: flex; gap: 20px; flex-wrap: wrap; font-size: 12px; margin-bottom: 14px; color: #334155; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; }
  th { background: #f8fafc; font-weight: 600; }
</style></head><body>${bodyHtml}</body></html>`

  const handleDownloadSingleReport = () => {
    if (!selectedReportLearner) return
    const html = wrapHtmlDocument(
      renderHtmlCardBlock(selectedReportLearner),
      `${selectedReportLearner.name} Report Card`
    )
    triggerDownload(
      html,
      `report-card-${selectedReportLearner.id.toLowerCase()}.html`,
      'text/html;charset=utf-8;'
    )
    onNotice(`Generated report card for ${selectedReportLearner.name}.`)
  }

  const handleDownloadBatchReports = () => {
    const targets = reportLearnerOptions.filter(
      (l) => reportClassFilter === 'ALL' || l.classLevel === reportClassFilter
    )
    if (targets.length === 0) {
      onNotice('No learners match the selected class filter.')
      return
    }
    const html = wrapHtmlDocument(
      targets.map((l) => renderHtmlCardBlock(l)).join('\n'),
      `${school.schoolName} Batch Report Cards`
    )
    triggerDownload(
      html,
      `batch-report-cards-${reportClassFilter.toLowerCase().replace(/\s+/g, '-')}.html`,
      'text/html;charset=utf-8;'
    )
    onNotice(`Generated ${targets.length} printable report card(s).`)
  }

  // Promotion tab filtering & batch actions
  const activeStudents = useMemo(() => {
    const q = promoSearch.trim().toLowerCase()
    return students
      .filter((s) => s.status === 'Active')
      .filter((s) => promoClassFilter === 'ALL' || s.classLevel === promoClassFilter)
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.studentNumber.toLowerCase().includes(q) ||
          s.classLevel.toLowerCase().includes(q)
      )
  }, [students, promoClassFilter, promoSearch])

  const eligibleStudents = useMemo(
    () =>
      activeStudents.filter((st) => {
        const { avg } = getLearnerMarkSummary(st.id)
        return avg === null || avg >= passMark
      }),
    [activeStudents, marks, passMark]
  )

  const handleBatchPromoteSelected = () => {
    if (!onPromoteStudent || selectedPromoIds.length === 0) return
    let count = 0
    for (const st of activeStudents) {
      if (!selectedPromoIds.includes(st.id)) continue
      const nextClass = getNextProgressionLevel(st.classLevel, school.classLevels)
      onPromoteStudent(st.id, nextClass)
      count++
    }
    setSelectedPromoIds([])
    onNotice(`Promoted ${count} selected ${terms.learnerPlural.toLowerCase()}.`)
  }

  const handlePromoteAllEligible = () => {
    if (!onPromoteStudent || eligibleStudents.length === 0) return
    for (const st of eligibleStudents) {
      const nextClass = getNextProgressionLevel(st.classLevel, school.classLevels)
      onPromoteStudent(st.id, nextClass)
    }
    setSelectedPromoIds([])
    onNotice(
      `Promoted ${eligibleStudents.length} eligible ${terms.learnerPlural.toLowerCase()} (≥${passMark}% pass mark).`
    )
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
              variant="outline"
              className="h-9"
              onClick={() => setUploadOpen(true)}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Marks
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              className="h-9 rounded-[var(--radius-md)] px-4"
              onClick={openCreateExamModal}
            >
              <Plus className="h-3.5 w-3.5" />
              Schedule Exam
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
          <TabsTrigger value="report-cards">Report Generation</TabsTrigger>
          <TabsTrigger value="promotion">{terms.learnerSingular} Promotion</TabsTrigger>
          <TabsTrigger value="schedule">Exam Schedule</TabsTrigger>
          <TabsTrigger value="grading">Grading Scale ({gradingPlugin.name})</TabsTrigger>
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

              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={openAddEntryModal}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Entry
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setUploadOpen(true)}>
                  <Upload className="h-3.5 w-3.5" />
                  Upload CSV
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={handleExportMarksheetCsv}>
                  <Download className="h-3.5 w-3.5" />
                  Export Sheet
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={handleModerateAllVisible}>
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-success)]" />
                  Moderate All
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={handleLockAllModerated}>
                  <Lock className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                  Lock Marks
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  className="h-8 px-3 text-xs"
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
                    return (
                      <tr
                        key={`${row.studentId}-${row.subject}-${index}`}
                        className="border-b border-[var(--color-border-subtle)] last:border-b-0"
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
                                  setMarks((prev) => prev.filter((_, i) => i !== index))
                                  setHasUnsavedChanges(true)
                                  onNotice(`Removed ${row.subject} mark for ${row.studentName}.`)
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

        <TabsContent value="report-cards" className="mt-4">
          <SurfaceCard as="section">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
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

                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={handleDownloadSingleReport}>
                    <Download className="h-3.5 w-3.5" />
                    Download Report Card (.html)
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={handleDownloadBatchReports}>
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Generate Batch Reports (.html)
                  </Button>
                  <Button type="button" size="sm" variant="primary" onClick={() => window.print()}>
                    <Printer className="h-3.5 w-3.5" />
                    Print Report Card
                  </Button>
                </div>
              </div>

              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-stripe)] p-5">
                <div className="mb-4 flex items-center justify-between border-b border-[var(--color-border-subtle)] pb-3">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                      <FileSpreadsheet className="h-4 w-4 text-[var(--color-accent)]" />
                      {school.schoolName} · Official Academic Transcript
                    </h3>
                    <p className="text-xs text-[var(--color-muted)]">
                      {school.currentSession} · {terms.learnerSingular}:{' '}
                      {selectedReportLearner?.name ?? terms.learnerSingular} · Average: {avgTotal}%
                    </p>
                  </div>
                  <span
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-semibold',
                      avgTotal >= passMark
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#FEF3C7] text-[#B45309]'
                    )}
                  >
                    Decision: {avgTotal >= passMark ? 'Promoted' : 'Academic Review'}
                  </span>
                </div>

                <div className="space-y-2">
                  {reportMarks.map((m) => {
                    const { total } = computeRowTotal(m.scores, m, schema, m.absent)
                    const evalRes = gradingPlugin.evaluate(total, m.absent, passMark)
                    return (
                      <div
                        key={m.subject}
                        className="flex flex-wrap items-center justify-between gap-2 rounded bg-[var(--color-surface)] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-[var(--color-ink)]">{m.subject}</span>
                          {m.remark && (
                            <span className="ml-2 text-[11px] text-[var(--color-muted)]">
                              ({m.remark})
                            </span>
                          )}
                        </div>
                        <span className="text-[var(--color-muted)]">
                          {schema
                            .map((col, cIdx) => {
                              const v =
                                m.absent && col.isExam
                                  ? 'ABS'
                                  : resolveComponentScore(m.scores, m, col, cIdx, schema.length)
                              return `${col.label} ${v}`
                            })
                            .join(' + ')}
                        </span>
                        <span className="font-bold text-[var(--color-accent)]">
                          {m.absent ? 'ABS' : `${total}%`} ({evalRes.grade} · {gradingPlugin.pointsLabel}{' '}
                          {evalRes.points} · {evalRes.remark})
                        </span>
                      </div>
                    )
                  })}
                  {reportMarks.length === 0 && (
                    <p className="py-6 text-center text-xs text-[var(--color-muted)]">
                      No graded marks recorded yet for {selectedReportLearner?.name ?? 'this learner'}.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="promotion" className="mt-4">
          <SurfaceCard as="section" className="space-y-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-56">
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
              </div>

              {onPromoteStudent && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={selectedPromoIds.length === 0}
                    onClick={handleBatchPromoteSelected}
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    Promote Selected ({selectedPromoIds.length})
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={eligibleStudents.length === 0}
                    onClick={handlePromoteAllEligible}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Promote All Eligible ({eligibleStudents.length})
                  </Button>
                </div>
              )}
            </div>

            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh className="w-10">
                    <input
                      type="checkbox"
                      aria-label={`Select all visible ${terms.learnerPlural.toLowerCase()}`}
                      checked={
                        activeStudents.length > 0 &&
                        activeStudents.every((s) => selectedPromoIds.includes(s.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedPromoIds(activeStudents.map((s) => s.id))
                        } else {
                          setSelectedPromoIds([])
                        }
                      }}
                    />
                  </DataTableTh>
                  <DataTableTh>{terms.learnerSingular}</DataTableTh>
                  <DataTableTh>Current {terms.cohortSingular}</DataTableTh>
                  <DataTableTh>Performance / Eligibility</DataTableTh>
                  <DataTableTh>Next {terms.cohortSingular}</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {activeStudents.map((st) => {
                    const nextClass = getNextProgressionLevel(st.classLevel, school.classLevels)
                    const { avg } = getLearnerMarkSummary(st.id)
                    const isEligible = avg === null || avg >= passMark
                    const checked = selectedPromoIds.includes(st.id)

                    return (
                      <DataTableRow key={st.id}>
                        <td className="px-3 py-3">
                          <input
                            type="checkbox"
                            aria-label={`Select ${st.name}`}
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedPromoIds((prev) => [...prev, st.id])
                              } else {
                                setSelectedPromoIds((prev) => prev.filter((id) => id !== st.id))
                              }
                            }}
                          />
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-[var(--color-ink)]">{st.name}</p>
                          <p className="font-mono text-[11px] text-[var(--color-muted)]">
                            {st.studentNumber}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-[var(--color-body)]">
                          {st.classLevel} · {st.stream}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold tabular-nums text-[var(--color-ink)]">
                              {avg !== null ? `${avg}%` : `GPA ${st.gpa}`}
                            </span>
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                isEligible
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : 'bg-[#FEF3C7] text-[#B45309]'
                              )}
                            >
                              {isEligible ? 'Eligible' : 'Academic Review'}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 font-medium text-[var(--color-accent)]">
                          {nextClass}
                        </td>
                        <td className="px-3 py-3 text-right">
                          {onPromoteStudent ? (
                            <TableRowActions
                              menuLabel={`Promotion actions for ${st.name}`}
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
                          ) : (
                            <span className="text-[11px] text-[var(--color-muted)]">—</span>
                          )}
                        </td>
                      </DataTableRow>
                    )
                  })}
                  {activeStudents.length === 0 && (
                    <DataTableEmpty
                      colSpan={6}
                      message={`No active ${terms.learnerPlural.toLowerCase()} match this filter.`}
                    />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="schedule" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Exam</DataTableTh>
                  <DataTableTh>{terms.cohortSingular}</DataTableTh>
                  <DataTableTh>{terms.unitSingular}</DataTableTh>
                  <DataTableTh>Date</DataTableTh>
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
                        <td className="px-3 py-3 font-semibold text-[var(--color-ink)]">{ex.title}</td>
                        <td className="px-3 py-3 text-[var(--color-body)]">{ex.classLevel}</td>
                        <td className="px-3 py-3 text-[var(--color-body)]">{ex.subject}</td>
                        <td className="px-3 py-3 text-[var(--color-muted)]">{ex.date}</td>
                        <td className="px-3 py-3">
                          <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-accent)]">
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
                    <DataTableEmpty colSpan={6} message="No examinations scheduled yet." />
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

      {/* Create / Edit Exam Schedule Dialog */}
      <Dialog open={scheduleModalOpen} onOpenChange={setScheduleModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingExamId ? 'Edit Scheduled Exam' : 'Schedule Examination'}</DialogTitle>
            <DialogDescription>Add or update an examination paper in {school.currentSession}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveExam} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Exam Title *</label>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">{terms.cohortSingular}</label>
                <input
                  value={newClassLevel}
                  onChange={(e) => setNewClassLevel(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{terms.unitSingular}</label>
                <input
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Date</label>
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as ExamScheduleItem['status'])}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option value="Scheduled">Scheduled</option>
                  <option value="Grading">Grading</option>
                  <option value="Published">Published</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setScheduleModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                {editingExamId ? 'Save Changes' : 'Save Schedule'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
