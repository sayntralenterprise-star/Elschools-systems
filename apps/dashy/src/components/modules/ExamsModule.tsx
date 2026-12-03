import { useMemo, useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  Plus,
  Printer,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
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
  INITIAL_EXAMS,
  INITIAL_MARKS,
  type ExamScheduleItem,
  type StudentMarkRow,
} from '@/data/mockSchoolCore'
import {
  UGANDA_DRAFT_RULE_PACKS,
  computeRowTotal,
  resolveComponentScore,
} from '@/lib/gradingEngine'
import { empBridge } from '@/services/empBridge'
import { cn } from '@/lib/utils'

interface ExamsModuleProps {
  onOpenGradeSettings?: () => void
  onNotice: (message: string) => void
}

export function ExamsModule({ onOpenGradeSettings, onNotice }: ExamsModuleProps) {
  const { school, terms, gradingPlugin, updateSchool } = useSchoolConfig()
  const schema = school.assessmentSchema
  const passMark = school.passMark

  const [exams, setExams] = useState<ExamScheduleItem[]>(INITIAL_EXAMS)
  const [marks, setMarks] = useState<StudentMarkRow[]>(INITIAL_MARKS)
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL')
  const [markSearch, setMarkSearch] = useState('')
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

  const [selectedStudentId, setSelectedStudentId] = useState('2150')
  const [createOpen, setCreateOpen] = useState(false)
  const [newTitle, setNewTitle] = useState('Term 2 Final')
  const [newSubject, setNewSubject] = useState('Biology')
  const [newDate, setNewDate] = useState('2025-07-02')

  // 4-Stage Moderation Amendment Dialog (FR-032)
  const [amendIndex, setAmendIndex] = useState<number | null>(null)
  const [amendTotalScore, setAmendTotalScore] = useState('75')
  const [amendReason, setAmendReason] = useState('')

  const subjects = useMemo(() => Array.from(new Set(marks.map((m) => m.subject))), [marks])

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

  const handleCreateExam = (e: FormEvent) => {
    e.preventDefault()
    const id = `EX-${exams.length + 1}`
    setExams((prev) => [
      ...prev,
      {
        id,
        title: newTitle.trim() || 'Term Exam',
        term: school.currentSession,
        classLevel: school.classLevels[0] ?? 'Grade 11',
        subject: newSubject,
        date: newDate,
        maxMarks: 100,
        status: 'Scheduled',
      },
    ])
    setCreateOpen(false)
    onNotice(`Scheduled ${newSubject} exam (${id}).`)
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
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${school.id}-marksheet-${selectedSubject.toLowerCase().replace(/\s+/g, '-')}.csv`
    link.click()
    URL.revokeObjectURL(url)
    onNotice('Exported marksheet CSV.')
  }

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

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
              Examinations & Assessment
            </h1>
            <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
              {gradingPlugin.name}
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Composable gradebook ({schema.map((c) => `${c.label} ${c.maxMarks}`).join(' + ')}) · Pass mark {passMark}%.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenGradeSettings && (
            <Button type="button" size="sm" variant="outline" onClick={onOpenGradeSettings}>
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Customize Schema
            </Button>
          )}
          <Button type="button" variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Schedule Exam
          </Button>
        </div>
      </div>

      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <Tabs defaultValue="marks">
          <TabsList>
            <TabsTrigger value="marks">Marks Entry & Moderation</TabsTrigger>
            <TabsTrigger value="schedule">Exam Schedule</TabsTrigger>
            <TabsTrigger value="report-cards">Report Cards & Transcripts</TabsTrigger>
            <TabsTrigger value="grading">Grading System ({gradingPlugin.name})</TabsTrigger>
          </TabsList>

          <TabsContent value="marks" className="space-y-4">
            {/* Marksheet Summary Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] px-4 py-3">
                <p className="text-[11px] text-[var(--color-muted)]">Sheet Average</p>
                <p className="mt-0.5 text-lg font-bold text-[var(--color-ink)]">{sheetStats.avg}%</p>
              </div>
              <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] px-4 py-3">
                <p className="text-[11px] text-[var(--color-muted)]">Highest Score</p>
                <p className="mt-0.5 text-lg font-bold text-[var(--color-accent)]">
                  {sheetStats.highest}%
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] px-4 py-3">
                <p className="text-[11px] text-[var(--color-muted)]">Pass Rate (&ge;{passMark}%)</p>
                <p className="mt-0.5 text-lg font-bold text-[#15803D]">{sheetStats.passRate}%</p>
              </div>
              <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] px-4 py-3">
                <p className="text-[11px] text-[var(--color-muted)]">Moderated</p>
                <p className="mt-0.5 text-lg font-bold text-[var(--color-ink)]">
                  {sheetStats.moderatedCount} / {filteredMarks.length}
                </p>
              </div>
            </div>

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
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-3 py-3 font-semibold">{terms.learnerSingular}</th>
                    <th className="px-3 py-3 font-semibold">{terms.unitSingular}</th>
                    {schema.map((col) => (
                      <th key={col.id} className="px-3 py-3 font-semibold">
                        {col.label} ({col.maxMarks})
                      </th>
                    ))}
                    <th className="px-3 py-3 font-semibold">ABS</th>
                    <th className="px-3 py-3 font-semibold">Total</th>
                    <th className="px-3 py-3 font-semibold">Grade</th>
                    <th className="px-3 py-3 font-semibold">{gradingPlugin.pointsLabel}</th>
                    <th className="px-3 py-3 font-semibold">Remark</th>
                    <th className="px-3 py-3 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMarks.map(({ row, index }) => {
                    const { total } = computeRowTotal(row.scores, row, schema, row.absent)
                    const evalRes = gradingPlugin.evaluate(total, row.absent, passMark)
                    return (
                      <tr
                        key={`${row.studentId}-${row.subject}`}
                        className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                      >
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-[var(--color-ink)]">{row.studentName}</p>
                          <p className="text-[10px] text-[var(--color-muted)]">ID: {row.studentId}</p>
                        </td>
                        <td className="px-3 py-2.5 text-[var(--color-body)]">{row.subject}</td>
                        {schema.map((col, cIdx) => {
                          const val = resolveComponentScore(row.scores, row, col, cIdx, schema.length)
                          const isLocked = row.lockStatus === 'locked'
                          return (
                            <td key={col.id} className="px-3 py-2.5">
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
                                className="h-7 w-14 rounded border border-[var(--color-border)] px-2 text-xs disabled:bg-[var(--color-surface-muted)] disabled:text-[var(--color-muted)]"
                              />
                            </td>
                          )
                        })}
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={row.absent}
                            aria-label={`Mark ${row.studentName} absent for ${row.subject}`}
                            onChange={() => toggleAbsent(index)}
                            className="h-4 w-4 accent-[var(--color-danger)]"
                          />
                        </td>
                        <td className="px-3 py-2.5 font-bold text-[var(--color-ink)]">
                          {row.absent ? 'ABS' : total}
                        </td>
                        <td
                          className={cn(
                            'px-3 py-2.5 font-bold',
                            !evalRes.passed
                              ? 'text-[var(--color-danger)]'
                              : 'text-[var(--color-accent)]'
                          )}
                        >
                          {evalRes.grade}
                        </td>
                        <td className="px-3 py-2.5 text-[var(--color-body)]">{evalRes.points}</td>
                        <td className="px-3 py-2.5">
                          <input
                            type="text"
                            value={row.remark}
                            onChange={(e) => updateRemark(index, e.target.value)}
                            placeholder="Add remark..."
                            className="h-7 w-32 rounded border border-[var(--color-border)] px-2 text-[11px]"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {(() => {
                            const stage = row.lockStatus ?? (row.moderated ? 'moderated' : 'draft')
                            return (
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
                                  <span className="max-w-[140px] truncate text-[10px] text-[var(--color-muted)]" title={row.amendmentReason}>
                                    Amended: {row.amendmentReason}
                                  </span>
                                )}
                              </div>
                            )
                          })()}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="schedule">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Exam</th>
                    <th className="px-4 py-3 font-semibold">{terms.cohortSingular}</th>
                    <th className="px-4 py-3 font-semibold">{terms.unitSingular}</th>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {exams.map((ex) => (
                    <tr
                      key={ex.id}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">{ex.title}</td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{ex.classLevel}</td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{ex.subject}</td>
                      <td className="px-4 py-3 text-[var(--color-muted)]">{ex.date}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-accent)]">
                          {ex.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="report-cards">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <select
                  aria-label={`Select ${terms.learnerSingular} for transcript`}
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs font-medium"
                >
                  <option value="2150">Mitchell C. Shay (ID: 2150)</option>
                  <option value="2151">Daniel T. Brooks (ID: 2151)</option>
                </select>

                <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" />
                  Print Report Card
                </Button>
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
                      {reportMarks[0]?.studentName ?? terms.learnerSingular} · Average: {avgTotal}%
                    </p>
                  </div>
                  <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#15803D]">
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
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="grading">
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
          </TabsContent>
        </Tabs>
      </section>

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

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule Examination</DialogTitle>
            <DialogDescription>Add an examination paper to {school.currentSession}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateExam} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Exam Title</label>
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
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
            <div>
              <label className="mb-1 block text-xs font-medium">Date</label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Save Schedule
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
