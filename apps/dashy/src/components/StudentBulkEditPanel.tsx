import { useEffect, useRef } from 'react'
import {
  AlertCircle,
  Check,
  LocateFixed,
  Pencil,
  Undo2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import {
  EDITABLE_STUDENT_FIELD_LABELS,
  getEffectiveFieldValue,
  getOriginalFieldValue,
  isFieldChanged,
  type BulkEditValidationError,
  type EditableStudentFieldKey,
  type StagedChangeSummary,
  type StagedStudentChangesMap,
} from '@/lib/bulkEditEngine'
import { cn } from '@/lib/utils'

interface StudentBulkEditPanelProps {
  mode: 'bulk' | 'single'
  scopedStudents: ManagedStudent[]
  allStudents: ManagedStudent[]
  stagedChanges: StagedStudentChangesMap
  summary: StagedChangeSummary
  errors: BulkEditValidationError[]
  focusedField?: EditableStudentFieldKey | null
  hasBulkSelection: boolean
  onStageField: (
    rowIds: string[],
    field: EditableStudentFieldKey,
    value: string
  ) => void
  onRevertField: (rowId: string, field: EditableStudentFieldKey) => void
  onRevertRow: (rowId: string) => void
  onDiscardAll: () => void
  onApplyAll: () => void
  onInspectSingleRow: (rowId: string, field?: EditableStudentFieldKey) => void
  onSwitchToBulkMode: () => void
  onClose: () => void
}

export function StudentBulkEditPanel({
  mode,
  scopedStudents,
  allStudents,
  stagedChanges,
  summary,
  errors,
  focusedField,
  hasBulkSelection,
  onStageField,
  onRevertField,
  onRevertRow,
  onDiscardAll,
  onApplyAll,
  onInspectSingleRow,
  onSwitchToBulkMode,
  onClose,
}: StudentBulkEditPanelProps) {
  const { school, terms } = useSchoolConfig()
  const taxonomy = school.erpTaxonomy
  const fieldRefs = useRef<
    Partial<Record<EditableStudentFieldKey, HTMLInputElement | HTMLSelectElement | null>>
  >({})

  useEffect(() => {
    if (mode === 'single' && focusedField) {
      const target = fieldRefs.current[focusedField]
      if (target) {
        target.focus()
        target.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }
  }, [mode, focusedField, scopedStudents])

  const singleStudent = mode === 'single' ? scopedStudents[0] ?? null : null
  const scopeIds = scopedStudents.map((s) => s.id)

  const getFieldError = (rowId: string, field: EditableStudentFieldKey) =>
    errors.find((e) => e.rowId === rowId && e.field === field)

  const bulkHasModifiedField = (field: EditableStudentFieldKey) =>
    scopedStudents.some((s) => isFieldChanged(s, stagedChanges, field))

  const getCommonValue = (field: EditableStudentFieldKey): string => {
    if (scopedStudents.length === 0) return ''
    const first = getEffectiveFieldValue(scopedStudents[0]!, stagedChanges, field)
    const allSame = scopedStudents.every(
      (s) => getEffectiveFieldValue(s, stagedChanges, field) === first
    )
    return allSame ? first : ''
  }

  const changedStudentsInStore = allStudents.filter(
    (s) => (summary.perRowChangeCount[s.id] ?? 0) > 0
  )

  return (
    <aside
      aria-label="Edit panel"
      className="flex flex-col rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm lg:sticky lg:top-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-[var(--color-border-subtle)] px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--color-ink)]">
              <Pencil className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              {mode === 'bulk'
                ? `Bulk Edit (${scopedStudents.length} selected)`
                : `Quick Edit · ${singleStudent?.name ?? terms.learnerSingular}`}
            </h2>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span
              className={cn(
                'rounded-full px-2 py-0.5 font-semibold',
                summary.totalFieldChanges > 0
                  ? 'bg-[#FEF3C7] text-[#B45309]'
                  : 'bg-[var(--color-surface-muted)] text-[var(--color-muted)]'
              )}
            >
              {summary.totalFieldChanges} change(s) · {summary.affectedRowCount} row(s)
            </span>
            {mode === 'single' && hasBulkSelection && (
              <button
                type="button"
                onClick={onSwitchToBulkMode}
                className="font-semibold text-[var(--color-accent)] hover:underline"
              >
                ← Back to Bulk Scope
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          aria-label="Close edit panel"
          onClick={onClose}
          className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="max-h-[70vh] space-y-4 overflow-y-auto p-4 text-xs">
        {/* Pinpointed Errors Banner */}
        {errors.length > 0 && (
          <div className="space-y-2 rounded-[var(--radius-md)] border border-red-300 bg-[var(--color-danger-soft)] p-3 text-xs">
            <p className="flex items-center gap-1.5 font-bold text-[var(--color-danger)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {errors.length} validation error(s) — fix before applying
            </p>
            <div className="space-y-2">
              {errors.map((err) => (
                <div
                  key={err.id}
                  className="rounded border border-red-200 bg-[var(--color-surface)] p-2.5 text-[11px]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-[var(--color-ink)]">
                      Where: {err.rowLabel} → {err.fieldLabel}
                    </p>
                    <button
                      type="button"
                      onClick={() => onInspectSingleRow(err.rowId, err.field)}
                      className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-accent)] hover:opacity-85"
                    >
                      <LocateFixed className="h-3 w-3" />
                      Jump &amp; Fix
                    </button>
                  </div>
                  <p className="mt-0.5 font-medium text-[var(--color-danger)]">{err.problem}</p>
                  <p className="mt-0.5 text-[var(--color-body)]">
                    <strong>How to fix:</strong> {err.howToFix}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* BULK MODE */}
        {mode === 'bulk' && (
          <>
            <div className="space-y-1.5 rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-muted)]">
                Checkbox Scope ({scopedStudents.length} rows)
              </p>
              <div className="flex flex-wrap gap-1">
                {scopedStudents.slice(0, 6).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    title="Click to inspect individual row fields"
                    onClick={() => onInspectSingleRow(s.id)}
                    className={cn(
                      'rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors',
                      (summary.perRowChangeCount[s.id] ?? 0) > 0
                        ? 'border-amber-300 bg-[#FEF3C7] text-[#92400E]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-accent-soft)]'
                    )}
                  >
                    {s.name}
                    {(summary.perRowChangeCount[s.id] ?? 0) > 0
                      ? ` (${summary.perRowChangeCount[s.id]})`
                      : ''}
                  </button>
                ))}
                {scopedStudents.length > 6 && (
                  <span className="px-1.5 py-0.5 text-[10px] text-[var(--color-muted)]">
                    +{scopedStudents.length - 6} more
                  </span>
                )}
              </div>
              <p className="text-[10px] text-[var(--color-muted)]">
                Edits below apply to all {scopedStudents.length} checked row(s). Click any chip to fine-tune one student.
              </p>
            </div>

            {scopedStudents.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--color-muted)]">
                Select row checkboxes in the table to define your bulk edit scope.
              </p>
            ) : (
              <div className="space-y-3">
                {(
                  [
                    ['classLevel', terms.cohortSingular, school.classLevels],
                    ['stream', 'Stream / Cohort', taxonomy.streams],
                    ['department', terms.departmentLabel, taxonomy.departments],
                    ['status', 'Registration Status', taxonomy.studentStatuses],
                  ] as const
                ).map(([field, label, options]) => {
                  const modified = bulkHasModifiedField(field)
                  const commonVal = getCommonValue(field)
                  return (
                    <div
                      key={field}
                      className={cn(
                        'rounded-[var(--radius-md)] border p-2.5',
                        modified
                          ? 'border-amber-300 bg-[#FFFBEB]'
                          : 'border-[var(--color-border-subtle)] bg-[var(--color-surface)]'
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-[var(--color-ink)]">
                          {label}
                        </label>
                        {modified && (
                          <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                            Modified
                          </span>
                        )}
                      </div>
                      <select
                        aria-label={`Bulk edit ${label}`}
                        value={commonVal}
                        onChange={(e) => {
                          if (!e.target.value) return
                          onStageField(scopeIds, field, e.target.value)
                        }}
                        className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                      >
                        <option value="">— Keep existing values ({scopedStudents.length}) —</option>
                        {options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  )
                })}

                {(
                  [
                    ['guardianRelation', 'Guardian Relation', 'e.g. Parent / Sponsor'],
                    ['address', 'Residential Address', 'Enter shared campus / area address'],
                  ] as const
                ).map(([field, label, placeholder]) => {
                  const modified = bulkHasModifiedField(field)
                  const commonVal = getCommonValue(field)
                  return (
                    <div
                      key={field}
                      className={cn(
                        'rounded-[var(--radius-md)] border p-2.5',
                        modified
                          ? 'border-amber-300 bg-[#FFFBEB]'
                          : 'border-[var(--color-border-subtle)] bg-[var(--color-surface)]'
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-[var(--color-ink)]">
                          {label}
                        </label>
                        {modified && (
                          <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                            Modified
                          </span>
                        )}
                      </div>
                      <input
                        aria-label={`Bulk edit ${label}`}
                        value={commonVal}
                        placeholder={placeholder}
                        onChange={(e) => onStageField(scopeIds, field, e.target.value)}
                        className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                      />
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {/* SINGLE-ROW QUICK EDIT MODE */}
        {mode === 'single' && singleStudent && (
          <div className="space-y-2.5">
            <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] px-3 py-2">
              <p className="font-mono text-[11px] font-semibold text-[var(--color-accent)]">
                {singleStudent.studentNumber}
              </p>
              <p className="text-xs font-bold text-[var(--color-ink)]">{singleStudent.name}</p>
            </div>

            {(
              [
                { key: 'name', kind: 'text', label: 'Full Name' },
                { key: 'email', kind: 'email', label: 'Email Address' },
                {
                  key: 'classLevel',
                  kind: 'select',
                  label: terms.cohortSingular,
                  options: school.classLevels,
                },
                {
                  key: 'stream',
                  kind: 'select',
                  label: 'Stream / Cohort',
                  options: taxonomy.streams,
                },
                {
                  key: 'department',
                  kind: 'select',
                  label: terms.departmentLabel,
                  options: taxonomy.departments,
                },
                {
                  key: 'status',
                  kind: 'select',
                  label: 'Registration Status',
                  options: taxonomy.studentStatuses,
                },
                { key: 'guardianName', kind: 'text', label: terms.guardianLabel },
                { key: 'guardianRelation', kind: 'text', label: 'Guardian Relation' },
                { key: 'guardianPhone', kind: 'text', label: 'Guardian Phone' },
                { key: 'address', kind: 'text', label: 'Residential Address' },
              ] as const
            ).map((cfg) => {
              const field = cfg.key as EditableStudentFieldKey
              const changed = isFieldChanged(singleStudent, stagedChanges, field)
              const val = getEffectiveFieldValue(singleStudent, stagedChanges, field)
              const orig = getOriginalFieldValue(singleStudent, field)
              const fieldErr = getFieldError(singleStudent.id, field)

              return (
                <div
                  key={field}
                  className={cn(
                    'rounded-[var(--radius-md)] border p-2.5 transition-colors',
                    fieldErr
                      ? 'border-red-400 bg-[var(--color-danger-soft)]/50'
                      : changed
                        ? 'border-amber-300 bg-[#FFFBEB]'
                        : 'border-[var(--color-border-subtle)] bg-[var(--color-surface)]'
                  )}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-[var(--color-ink)]">
                      {cfg.label}
                    </label>
                    <div className="flex items-center gap-1.5">
                      {changed && (
                        <>
                          <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-semibold text-[#B45309]">
                            Edited
                          </span>
                          <button
                            type="button"
                            title={`Revert ${cfg.label} back to "${orig}"`}
                            onClick={() => onRevertField(singleStudent.id, field)}
                            className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-medium text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
                          >
                            <Undo2 className="h-3 w-3" />
                            Revert
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {cfg.kind === 'select' ? (
                    <select
                      ref={(el) => {
                        fieldRefs.current[field] = el
                      }}
                      aria-label={cfg.label}
                      value={val}
                      onChange={(e) =>
                        onStageField([singleStudent.id], field, e.target.value)
                      }
                      className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                    >
                      {cfg.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                      {!cfg.options.includes(val) && val && (
                        <option value={val}>{val} (Invalid)</option>
                      )}
                    </select>
                  ) : (
                    <input
                      ref={(el) => {
                        fieldRefs.current[field] = el
                      }}
                      type={cfg.kind}
                      aria-label={cfg.label}
                      value={val}
                      onChange={(e) =>
                        onStageField([singleStudent.id], field, e.target.value)
                      }
                      className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                    />
                  )}

                  {changed && !fieldErr && (
                    <p className="mt-1 text-[10px] text-[var(--color-muted)]">
                      Was: <span className="line-through">{orig || 'empty'}</span> → Now:{' '}
                      <strong className="text-[#92400E]">{val || 'empty'}</strong>
                    </p>
                  )}

                  {fieldErr && (
                    <div className="mt-1.5 text-[11px] text-[var(--color-danger)]">
                      <p className="font-semibold">{fieldErr.problem}</p>
                      <p className="text-[var(--color-body)]">
                        <strong>Fix:</strong> {fieldErr.howToFix}
                      </p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Staged Row Diff Summary */}
        {changedStudentsInStore.length > 0 && (
          <div className="space-y-2 border-t border-[var(--color-border-subtle)] pt-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-muted)]">
              Pending Changes Summary ({summary.affectedRowCount} row(s))
            </p>
            <div className="space-y-1.5">
              {changedStudentsInStore.map((stu) => {
                const patch = stagedChanges[stu.id] ?? {}
                const keys = Object.keys(patch) as EditableStudentFieldKey[]
                return (
                  <div
                    key={stu.id}
                    className="flex items-start justify-between gap-2 rounded-[var(--radius-sm)] border border-amber-200 bg-[#FFFBEB] px-2.5 py-2 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectSingleRow(stu.id, keys[0])}
                      className="min-w-0 text-left hover:underline"
                    >
                      <p className="truncate font-semibold text-[var(--color-ink)]">
                        {stu.name} ({keys.length} edit{keys.length > 1 ? 's' : ''})
                      </p>
                      <p className="truncate text-[10px] text-[#92400E]">
                        {keys
                          .map(
                            (k) =>
                              `${EDITABLE_STUDENT_FIELD_LABELS[k]}: ${getOriginalFieldValue(stu, k)} → ${patch[k]}`
                          )
                          .join(' · ')}
                      </p>
                    </button>
                    <button
                      type="button"
                      title={`Revert all edits for ${stu.name}`}
                      onClick={() => onRevertRow(stu.id)}
                      className="shrink-0 rounded p-1 text-[var(--color-muted)] hover:bg-amber-100 hover:text-[var(--color-ink)]"
                    >
                      <Undo2 className="h-3 w-3" />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer Commit Bar */}
      <div className="flex items-center justify-between gap-2 border-t border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-4 py-3">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={summary.totalFieldChanges === 0}
          onClick={onDiscardAll}
        >
          Discard
        </Button>
        <Button
          type="button"
          size="sm"
          variant="primary"
          disabled={summary.totalFieldChanges === 0 || errors.length > 0}
          onClick={onApplyAll}
        >
          <Check className="h-3.5 w-3.5" />
          Apply {summary.totalFieldChanges} Change{summary.totalFieldChanges === 1 ? '' : 's'}
        </Button>
      </div>
    </aside>
  )
}
