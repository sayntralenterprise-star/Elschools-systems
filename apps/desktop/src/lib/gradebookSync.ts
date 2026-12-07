import type { StudentMarkRow } from '@/data/mockSchoolCore'
import {
  resolveComponentScore,
  type AssessmentComponentSchema,
} from '@/lib/gradingEngine'

export interface GradebookSyncPayload {
  studentId: string
  studentName: string
  classLevel: string
  subject: string
  componentId: string
  scorePercent: number
  remark?: string
}

export interface GradebookSyncResult {
  nextMarks: StudentMarkRow[]
  status: 'updated' | 'created' | 'locked'
  scaledScore: number
  componentLabel: string
  maxMarks: number
}

export function scalePercentToComponent(scorePercent: number, maxMarks: number): number {
  const clampedPct = Number.isFinite(scorePercent)
    ? Math.min(100, Math.max(0, scorePercent))
    : 0
  const safeMax = Math.max(1, Math.round(maxMarks))
  return Math.min(safeMax, Math.max(0, Math.round((clampedPct / 100) * safeMax)))
}

export function resolveDefaultComponentId(
  schema: AssessmentComponentSchema[],
  kind: 'homework' | 'exam'
): string {
  if (schema.length === 0) {
    return kind === 'exam' ? 'exam' : 'assignment'
  }
  if (kind === 'exam') {
    return (schema.find((c) => c.isExam) ?? schema[schema.length - 1])!.id
  }
  const hwMatch = schema.find(
    (c) => !c.isExam && /assign|homework|task|project|ca/i.test(c.label)
  )
  return (hwMatch ?? schema.find((c) => !c.isExam) ?? schema[0])!.id
}

export function applyAssignmentScoreToMarks(
  prevMarks: StudentMarkRow[],
  payload: GradebookSyncPayload,
  schema: AssessmentComponentSchema[]
): GradebookSyncResult {
  const targetCol =
    schema.find((c) => c.id === payload.componentId) ??
    schema.find((c) => !c.isExam) ??
    schema[0] ?? { id: payload.componentId || 'assignment', label: 'Assignment', maxMarks: 15 }

  const scaledScore = scalePercentToComponent(payload.scorePercent, targetCol.maxMarks)
  const normSubj = payload.subject.trim().toLowerCase()

  const matchIdx = prevMarks.findIndex(
    (r) =>
      r.studentId.toLowerCase() === payload.studentId.toLowerCase() &&
      (r.subject.trim().toLowerCase() === normSubj ||
        r.subject.trim().toLowerCase().includes(normSubj) ||
        normSubj.includes(r.subject.trim().toLowerCase()))
  )

  if (matchIdx >= 0) {
    const existing = prevMarks[matchIdx]!
    if (existing.lockStatus === 'locked') {
      return {
        nextMarks: prevMarks,
        status: 'locked',
        scaledScore,
        componentLabel: targetCol.label,
        maxMarks: targetCol.maxMarks,
      }
    }

    const nextScores: Record<string, number> = {}
    schema.forEach((col, cIdx) => {
      nextScores[col.id] =
        col.id === targetCol.id
          ? scaledScore
          : resolveComponentScore(existing.scores, existing, col, cIdx, schema.length)
    })

    const colValues = schema.map((c) => nextScores[c.id] ?? 0)
    const examCol = schema.find((c) => c.isExam) ?? schema[schema.length - 1]
    const examScore = examCol ? (nextScores[examCol.id] ?? existing.examScore) : existing.examScore
    const caScore = colValues.reduce((a, b) => a + b, 0) - examScore

    const updatedRow: StudentMarkRow = {
      ...existing,
      scores: nextScores,
      test1: colValues[0] ?? existing.test1,
      assignment: colValues[1] ?? existing.assignment,
      caScore,
      examScore,
      absent: false,
      remark: payload.remark?.trim() || existing.remark,
    }

    const nextMarks = prevMarks.map((r, i) => (i === matchIdx ? updatedRow : r))
    return {
      nextMarks,
      status: 'updated',
      scaledScore,
      componentLabel: targetCol.label,
      maxMarks: targetCol.maxMarks,
    }
  }

  const freshScores: Record<string, number> = {}
  schema.forEach((col) => {
    freshScores[col.id] = col.id === targetCol.id ? scaledScore : 0
  })
  const colValues = schema.map((c) => freshScores[c.id] ?? 0)
  const examCol = schema.find((c) => c.isExam) ?? schema[schema.length - 1]
  const examScore = examCol ? (freshScores[examCol.id] ?? 0) : 0
  const caScore = colValues.reduce((a, b) => a + b, 0) - examScore

  const createdRow: StudentMarkRow = {
    studentId: payload.studentId,
    studentName: payload.studentName,
    classLevel: payload.classLevel,
    subject: payload.subject,
    test1: colValues[0] ?? 0,
    assignment: colValues[1] ?? 0,
    caScore,
    examScore,
    scores: freshScores,
    absent: false,
    moderated: false,
    lockStatus: 'draft',
    remark: payload.remark?.trim() || `Synced from ${targetCol.label}`,
  }

  return {
    nextMarks: [createdRow, ...prevMarks],
    status: 'created',
    scaledScore,
    componentLabel: targetCol.label,
    maxMarks: targetCol.maxMarks,
  }
}
