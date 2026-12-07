import type { ManagedStudent } from '@/data/mockSchoolCore'

export type EditableStudentFieldKey =
  | 'name'
  | 'email'
  | 'classLevel'
  | 'stream'
  | 'department'
  | 'status'
  | 'guardianName'
  | 'guardianRelation'
  | 'guardianPhone'
  | 'address'

export type EditableStudentPatch = Partial<Record<EditableStudentFieldKey, string>>
export type StagedStudentChangesMap = Record<string, EditableStudentPatch>

export const EDITABLE_STUDENT_FIELD_LABELS: Record<EditableStudentFieldKey, string> = {
  name: 'Full Name',
  email: 'Email Address',
  classLevel: 'Class / Level',
  stream: 'Stream / Cohort',
  department: 'Department / Faculty',
  status: 'Registration Status',
  guardianName: 'Guardian / Sponsor',
  guardianRelation: 'Guardian Relation',
  guardianPhone: 'Guardian Phone',
  address: 'Residential Address',
}

export interface BulkEditValidationError {
  id: string
  rowId: string
  rowLabel: string
  field: EditableStudentFieldKey
  fieldLabel: string
  problem: string
  howToFix: string
}

export interface StagedChangeSummary {
  totalFieldChanges: number
  affectedRowCount: number
  perRowChangeCount: Record<string, number>
}

export function getOriginalFieldValue(
  student: ManagedStudent,
  field: EditableStudentFieldKey
): string {
  return String(student[field] ?? '')
}

export function getEffectiveFieldValue(
  student: ManagedStudent,
  staged: StagedStudentChangesMap,
  field: EditableStudentFieldKey
): string {
  const patch = staged[student.id]
  if (patch && patch[field] !== undefined) {
    return patch[field]!
  }
  return getOriginalFieldValue(student, field)
}

export function isFieldChanged(
  student: ManagedStudent,
  staged: StagedStudentChangesMap,
  field: EditableStudentFieldKey
): boolean {
  const patch = staged[student.id]
  if (!patch || patch[field] === undefined) return false
  return patch[field] !== getOriginalFieldValue(student, field)
}

export function stageFieldEditForRows(
  students: ManagedStudent[],
  current: StagedStudentChangesMap,
  targetRowIds: string[],
  field: EditableStudentFieldKey,
  nextValue: string
): StagedStudentChangesMap {
  if (targetRowIds.length === 0) return current
  const studentMap = new Map(students.map((s) => [s.id, s]))
  const next: StagedStudentChangesMap = { ...current }

  for (const rowId of targetRowIds) {
    const stu = studentMap.get(rowId)
    if (!stu) continue
    const originalVal = getOriginalFieldValue(stu, field)
    const existingPatch = { ...(next[rowId] ?? {}) }

    if (nextValue === originalVal) {
      delete existingPatch[field]
    } else {
      existingPatch[field] = nextValue
    }

    if (Object.keys(existingPatch).length === 0) {
      delete next[rowId]
    } else {
      next[rowId] = existingPatch
    }
  }

  return next
}

export function revertRowChanges(
  current: StagedStudentChangesMap,
  rowId: string
): StagedStudentChangesMap {
  if (!(rowId in current)) return current
  const next = { ...current }
  delete next[rowId]
  return next
}

export function revertFieldChange(
  current: StagedStudentChangesMap,
  rowId: string,
  field: EditableStudentFieldKey
): StagedStudentChangesMap {
  const existing = current[rowId]
  if (!existing || existing[field] === undefined) return current
  const next = { ...current }
  const updatedPatch = { ...existing }
  delete updatedPatch[field]
  if (Object.keys(updatedPatch).length === 0) {
    delete next[rowId]
  } else {
    next[rowId] = updatedPatch
  }
  return next
}

export function summarizeStagedChanges(
  students: ManagedStudent[],
  staged: StagedStudentChangesMap
): StagedChangeSummary {
  const perRowChangeCount: Record<string, number> = {}
  let totalFieldChanges = 0
  let affectedRowCount = 0

  for (const stu of students) {
    const patch = staged[stu.id]
    if (!patch) continue
    const count = (Object.keys(patch) as EditableStudentFieldKey[]).filter(
      (k) => patch[k] !== undefined && patch[k] !== getOriginalFieldValue(stu, k)
    ).length
    if (count > 0) {
      perRowChangeCount[stu.id] = count
      totalFieldChanges += count
      affectedRowCount += 1
    }
  }

  return {
    totalFieldChanges,
    affectedRowCount,
    perRowChangeCount,
  }
}

export interface BulkEditAllowedTaxonomies {
  classLevels: string[]
  streams: string[]
  departments: string[]
  statuses: string[]
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateStagedStudentEdits(
  students: ManagedStudent[],
  staged: StagedStudentChangesMap,
  allowed: BulkEditAllowedTaxonomies
): BulkEditValidationError[] {
  const errors: BulkEditValidationError[] = []

  // Precompute effective normalized emails across all rows for uniqueness check
  const emailOwners = new Map<string, string[]>()
  for (const stu of students) {
    const effEmail = getEffectiveFieldValue(stu, staged, 'email').trim().toLowerCase()
    if (!effEmail) continue
    const list = emailOwners.get(effEmail) ?? []
    list.push(stu.id)
    emailOwners.set(effEmail, list)
  }

  for (const stu of students) {
    const patch = staged[stu.id]
    if (!patch) continue
    const rowLabel = `${stu.name} (${stu.studentNumber})`

    const addErr = (
      field: EditableStudentFieldKey,
      problem: string,
      howToFix: string
    ) => {
      errors.push({
        id: `${stu.id}:${field}:${errors.length}`,
        rowId: stu.id,
        rowLabel,
        field,
        fieldLabel: EDITABLE_STUDENT_FIELD_LABELS[field],
        problem,
        howToFix,
      })
    }

    if (patch.name !== undefined && patch.name.trim().length < 2) {
      addErr(
        'name',
        'Full Name is too short or empty.',
        'Enter at least 2 characters for the full name.'
      )
    }

    if (patch.email !== undefined) {
      const cleanEmail = patch.email.trim()
      if (!EMAIL_RE.test(cleanEmail)) {
        addErr(
          'email',
          `Invalid email format ("${patch.email || 'blank'}").`,
          'Enter a valid email address such as student@school.edu.'
        )
      } else {
        const owners = emailOwners.get(cleanEmail.toLowerCase()) ?? []
        if (owners.length > 1) {
          addErr(
            'email',
            `Email "${cleanEmail}" is already assigned to another student.`,
            'Choose a unique email address for each student record.'
          )
        }
      }
    }

    if (patch.guardianName !== undefined && patch.guardianName.trim().length < 2) {
      addErr(
        'guardianName',
        'Guardian / Sponsor name cannot be blank.',
        'Enter the parent, guardian, or sponsor full name.'
      )
    }

    if (patch.guardianPhone !== undefined) {
      const digits = patch.guardianPhone.replace(/\D/g, '')
      if (digits.length < 7) {
        addErr(
          'guardianPhone',
          `Phone number "${patch.guardianPhone || 'blank'}" has fewer than 7 digits.`,
          'Enter at least 7 digits (e.g. +256 700 123456).'
        )
      }
    }

    if (
      patch.classLevel !== undefined &&
      allowed.classLevels.length > 0 &&
      !allowed.classLevels.includes(patch.classLevel)
    ) {
      addErr(
        'classLevel',
        `"${patch.classLevel}" is not in configured class levels.`,
        'Pick one of the institution class levels or add it under Settings → Academic.'
      )
    }

    if (
      patch.stream !== undefined &&
      allowed.streams.length > 0 &&
      !allowed.streams.includes(patch.stream)
    ) {
      addErr(
        'stream',
        `"${patch.stream}" is not in configured streams/cohorts.`,
        'Pick an existing stream or add it under Settings → Academic Master Data.'
      )
    }

    if (
      patch.department !== undefined &&
      allowed.departments.length > 0 &&
      !allowed.departments.includes(patch.department)
    ) {
      addErr(
        'department',
        `"${patch.department}" is not in configured departments/faculties.`,
        'Select a valid department or configure it in Settings → Academic Master Data.'
      )
    }

    if (
      patch.status !== undefined &&
      allowed.statuses.length > 0 &&
      !allowed.statuses.includes(patch.status)
    ) {
      addErr(
        'status',
        `"${patch.status}" is not a recognized registration status.`,
        'Select an allowed registration status or add it under Settings → Academic Master Data.'
      )
    }
  }

  return errors
}

export interface AppliedStudentDiff {
  studentId: string
  changes: Array<{
    field: EditableStudentFieldKey
    label: string
    from: string
    to: string
  }>
}

export function applyStagedStudentChanges(
  students: ManagedStudent[],
  staged: StagedStudentChangesMap
): { updated: ManagedStudent[]; diffs: AppliedStudentDiff[] } {
  const diffs: AppliedStudentDiff[] = []

  const updated = students.map((stu) => {
    const patch = staged[stu.id]
    if (!patch) return stu

    const rowDiffs: AppliedStudentDiff['changes'] = []
    const nextStudent: ManagedStudent = { ...stu }

    for (const key of Object.keys(patch) as EditableStudentFieldKey[]) {
      const nextVal = patch[key]
      const prevVal = getOriginalFieldValue(stu, key)
      if (nextVal !== undefined && nextVal !== prevVal) {
        rowDiffs.push({
          field: key,
          label: EDITABLE_STUDENT_FIELD_LABELS[key],
          from: prevVal,
          to: nextVal,
        })
        nextStudent[key] = nextVal
      }
    }

    if (rowDiffs.length > 0) {
      diffs.push({ studentId: stu.id, changes: rowDiffs })
      return nextStudent
    }
    return stu
  })

  return { updated, diffs }
}
