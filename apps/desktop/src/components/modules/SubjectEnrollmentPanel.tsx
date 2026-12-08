import { useMemo, useState, type FormEvent } from 'react'
import { BookOpen, CheckCircle2, Pencil, RefreshCw, Search, Settings2, ShieldAlert } from 'lucide-react'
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
import { ExportFormatMenu } from '@/components/ui/export-menu'
import { IconActionTooltipButton } from '@/components/ui/row-actions'
import { SurfaceCard } from '@/components/ui/surface-card'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { ManagedStudent, SubjectCourse } from '@/data/mockSchoolCore'
import { exportDocument, type ExportFormat } from '@/lib/exportEngine'
import {
  evaluateEnrollmentEligibility,
  getEnrollmentPeriods,
  type EnrollmentRecord,
} from '@/lib/studentLifecycle'
import { cn } from '@/lib/utils'

interface SubjectEnrollmentPanelProps {
  students: ManagedStudent[]
  courses: SubjectCourse[]
  enrollments: EnrollmentRecord[]
  onSaveStudentCourseEnrollment?: (
    studentId: string,
    courseCodes: string[],
    enrollmentType: string,
    overrideReason?: string
  ) => void
  onRolloverTerm?: (targetPeriod: string) => void
  onOpenPolicySettings?: () => void
  onNotice: (message: string) => void
}

type PolicyFilter = 'ALL' | 'Enrolled' | 'Eligible' | 'Blocked'

export function SubjectEnrollmentPanel({
  students,
  courses,
  enrollments,
  onSaveStudentCourseEnrollment,
  onRolloverTerm,
  onOpenPolicySettings,
  onNotice,
}: SubjectEnrollmentPanelProps) {
  const { school, terms, formatCurrency } = useSchoolConfig()
  const policy = school.enrollmentPolicy

  const [searchQuery, setSearchQuery] = useState('')
  const [classFilter, setClassFilter] = useState('ALL')
  const [policyFilter, setPolicyFilter] = useState<PolicyFilter>('ALL')

  // Assign Subjects Dialog state
  const [editingStudent, setEditingStudent] = useState<ManagedStudent | null>(null)
  const [selectedCodes, setSelectedCodes] = useState<string[]>([])
  const [selectedEnrollType, setSelectedEnrollType] = useState(
    policy.enrollmentTypes[0] ?? 'Day'
  )
  const [overrideReason, setOverrideReason] = useState('')

  const periodOptions = useMemo(
    () =>
      getEnrollmentPeriods(
        policy,
        school.sessionType,
        school.currentSession,
        school.erpTaxonomy
      ),
    [policy, school.sessionType, school.currentSession, school.erpTaxonomy]
  )
  const suggestedNextPeriod =
    periodOptions.find((p) => p !== school.currentSession) ?? periodOptions[0] ?? school.currentSession
  const [rolloverOpen, setRolloverOpen] = useState(false)
  const [rolloverTargetPeriod, setRolloverTargetPeriod] = useState(suggestedNextPeriod)

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Active'),
    [students]
  )

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return activeStudents
      .map((student) => {
        const studentEnrollments = enrollments.filter((e) => e.studentId === student.id)
        const currentEnrollment =
          studentEnrollments.find(
            (e) =>
              e.period === school.currentSession &&
              (e.status === 'Enrolled' || e.status === 'Pending Approval')
          ) ??
          studentEnrollments.find((e) => e.status === 'Enrolled')

        const eligibility = evaluateEnrollmentEligibility(
          student,
          school.currentSession,
          enrollments,
          policy
        )
        const courseCodes = currentEnrollment?.enrolledCourses ?? []
        const enrolledCourseObjs = courseCodes.map(
          (code) =>
            courses.find((c) => c.code.toLowerCase() === code.toLowerCase()) ?? {
              code,
              name: code,
              department: student.department,
              credits: 0,
              assignedTeacher: '',
              classes: [],
            }
        )
        const totalCredits = enrolledCourseObjs.reduce((s, c) => s + (c.credits || 0), 0)

        const policyState: Exclude<PolicyFilter, 'ALL'> = currentEnrollment
          ? 'Enrolled'
          : eligibility.eligible
            ? 'Eligible'
            : 'Blocked'

        return {
          student,
          currentEnrollment,
          eligibility,
          courseCodes,
          enrolledCourseObjs,
          totalCredits,
          policyState,
        }
      })
      .filter((row) => {
        if (classFilter !== 'ALL' && row.student.classLevel !== classFilter) return false
        if (policyFilter !== 'ALL' && row.policyState !== policyFilter) return false
        if (!q) return true
        return (
          row.student.name.toLowerCase().includes(q) ||
          row.student.studentNumber.toLowerCase().includes(q) ||
          row.enrolledCourseObjs.some(
            (c) =>
              c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
          )
        )
      })
  }, [activeStudents, enrollments, school.currentSession, policy, courses, classFilter, policyFilter, searchQuery])

  const openAssignModal = (student: ManagedStudent, existingCodes: string[], currentType?: string) => {
    setEditingStudent(student)
    setSelectedCodes(existingCodes)
    setSelectedEnrollType(currentType || policy.enrollmentTypes[0] || 'Day')
    setOverrideReason('')
  }

  const getRecommendedCourseCodes = (student: ManagedStudent) =>
    courses
      .filter(
        (c) =>
          c.classes.includes(student.classLevel) ||
          c.department.toLowerCase() === student.department.toLowerCase()
      )
      .map((c) => c.code)

  const handleSaveAssignment = (e: FormEvent) => {
    e.preventDefault()
    if (!editingStudent || !onSaveStudentCourseEnrollment) return
    onSaveStudentCourseEnrollment(
      editingStudent.id,
      selectedCodes,
      selectedEnrollType,
      overrideReason.trim() || undefined
    )
    onNotice(
      `Saved ${selectedCodes.length} ${terms.unitPlural.toLowerCase()} for ${editingStudent.name} (${school.currentSession}).`
    )
    setEditingStudent(null)
  }

  const handleExportEnrollments = (format: ExportFormat) => {
    const res = exportDocument(
      {
        filenameBase: `${school.id}-subject-enrollments`,
        title: `${school.schoolName} — ${terms.unitSingular} Enrollment Roster`,
        subtitle: `${school.currentSession} · Cadence: ${policy.cadence} · Fee Rule: ${policy.feeClearanceRule}`,
        sheetName: 'Subject Enrollments',
        orientation: 'landscape',
        sections: [
          {
            heading: `${terms.learnerSingular} ${terms.unitSingular} Allocations`,
            meta: [
              { label: 'Policy Mode', value: policy.mode },
              { label: 'Fee Clearance', value: policy.feeClearanceRule },
              { label: 'Max Balance', value: formatCurrency(policy.maxFeeBalanceAllowed) },
            ],
            headers: [
              'ID',
              terms.learnerSingular,
              terms.cohortSingular,
              'Policy Status',
              'Type',
              `${terms.unitPlural} Taken`,
              'Credits',
            ],
            rows: rows.map((r) => [
              r.student.studentNumber,
              r.student.name,
              `${r.student.classLevel} · ${r.student.stream}`,
              r.policyState,
              r.currentEnrollment?.enrollmentType ?? '—',
              r.enrolledCourseObjs.map((c) => `${c.code} (${c.name})`).join(', ') || 'None assigned',
              r.totalCredits,
            ]),
          },
        ],
      },
      format
    )
    onNotice(`Exported subject enrollments (${res.formatLabel}).`)
  }

  const editingEligibility = editingStudent
    ? evaluateEnrollmentEligibility(editingStudent, school.currentSession, enrollments, policy)
    : null

  return (
    <SurfaceCard as="section" className="space-y-4">
      {/* Active School Enrollment Policy Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-4 py-3 text-xs sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-[var(--color-ink)]">School Enrollment Policy:</span>
          <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-accent)]">
            Cadence: {policy.cadence}
          </span>
          <span className="rounded-full bg-[var(--color-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-body)]">
            Mode: {policy.mode.replace(/_/g, ' ')}
          </span>
          <span className="rounded-full bg-[var(--color-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-body)]">
            Fee Rule: {policy.feeClearanceRule.replace(/_/g, ' ')}
            {policy.feeClearanceRule === 'partial_or_cleared'
              ? ` (≤ ${formatCurrency(policy.maxFeeBalanceAllowed)})`
              : ''}
          </span>
          {policy.requireActiveStatus && (
            <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
              Active Status Required
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onRolloverTerm && (
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => {
                setRolloverTargetPeriod(suggestedNextPeriod)
                setRolloverOpen(true)
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Auto-Enroll Next Term
            </Button>
          )}
          {onOpenPolicySettings && (
            <Button type="button" size="sm" variant="outline" onClick={onOpenPolicySettings}>
              <Settings2 className="h-3.5 w-3.5" />
              Policy Settings
            </Button>
          )}
        </div>
      </div>

      {/* Filter & Export Toolbar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${terms.learnerSingular.toLowerCase()} or ${terms.unitSingular.toLowerCase()}...`}
              className="h-8 w-full rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] pl-8 pr-3 text-xs"
            />
          </div>

          <select
            aria-label={`Filter by ${terms.cohortSingular}`}
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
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
            aria-label="Filter by enrollment policy status"
            value={policyFilter}
            onChange={(e) => setPolicyFilter(e.target.value as PolicyFilter)}
            className="h-8 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-medium"
          >
            <option value="ALL">All Policy States</option>
            <option value="Enrolled">Enrolled</option>
            <option value="Eligible">Eligible</option>
            <option value="Blocked">Policy Blocked</option>
          </select>
        </div>

        <ExportFormatMenu
          variant="icon"
          tooltip={`Export ${terms.unitSingular} Enrollments (PDF, Word, Excel, CSV)`}
          onExport={handleExportEnrollments}
        />
      </div>

      {/* Subject Enrollment Table */}
      <DataTableShell>
        <DataTable>
          <DataTableHead>
            <DataTableTh>{terms.learnerSingular}</DataTableTh>
            <DataTableTh>Policy &amp; Session Status</DataTableTh>
            <DataTableTh>{terms.unitPlural} / Course Units Taken</DataTableTh>
            <DataTableTh align="right">Actions</DataTableTh>
          </DataTableHead>
          <tbody>
            {rows.map((r) => (
              <DataTableRow key={r.student.id}>
                <td className="px-3 py-3">
                  <p className="font-semibold text-[var(--color-ink)]">{r.student.name}</p>
                  <p className="text-[11px] text-[var(--color-muted)]">
                    <span className="font-mono text-[var(--color-accent)]">
                      {r.student.studentNumber}
                    </span>{' '}
                    · {r.student.classLevel} · {r.student.stream}
                  </p>
                </td>
                <td className="px-3 py-3">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                      r.policyState === 'Enrolled' && 'bg-[#DCFCE7] text-[#15803D]',
                      r.policyState === 'Eligible' && 'bg-[#DBEAFE] text-[#1D4ED8]',
                      r.policyState === 'Blocked' && 'bg-[#FEE2E2] text-[#B91C1C]'
                    )}
                  >
                    {r.policyState === 'Blocked' ? (
                      <ShieldAlert className="h-3 w-3" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3" />
                    )}
                    {r.policyState === 'Enrolled'
                      ? `Enrolled · ${r.currentEnrollment?.enrollmentType ?? 'Day'}`
                      : r.policyState === 'Eligible'
                        ? 'Eligible for Enrollment'
                        : 'Policy Hold'}
                  </span>
                  {r.eligibility.blockers.length > 0 && !r.currentEnrollment && (
                    <p className="mt-1 max-w-[230px] text-[10px] text-[var(--color-danger)]">
                      {r.eligibility.blockers[0]}
                    </p>
                  )}
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {r.enrolledCourseObjs.map((c) => (
                      <span
                        key={c.code}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-ink)]"
                      >
                        <span className="font-mono text-[var(--color-accent)]">{c.code}</span>
                        <span>{c.name}</span>
                      </span>
                    ))}
                    {r.enrolledCourseObjs.length === 0 && (
                      <span className="text-[11px] text-[var(--color-muted)]">
                        No {terms.unitPlural.toLowerCase()} assigned yet
                      </span>
                    )}
                  </div>
                  {r.enrolledCourseObjs.length > 0 && (
                    <p className="mt-1 text-[10px] text-[var(--color-muted)]">
                      {r.enrolledCourseObjs.length} {terms.unitPlural.toLowerCase()} · {r.totalCredits} credits
                    </p>
                  )}
                </td>
                <td className="px-3 py-3 text-right">
                  {onSaveStudentCourseEnrollment && (
                    <IconActionTooltipButton
                      label={`Manage ${terms.unitPlural} for ${r.student.name}`}
                      icon={Pencil}
                      tone="secondary"
                      onClick={() =>
                        openAssignModal(
                          r.student,
                          r.courseCodes,
                          r.currentEnrollment?.enrollmentType
                        )
                      }
                    />
                  )}
                </td>
              </DataTableRow>
            ))}
            {rows.length === 0 && (
              <DataTableEmpty
                colSpan={4}
                message={`No active ${terms.learnerPlural.toLowerCase()} match this filter.`}
              />
            )}
          </tbody>
        </DataTable>
      </DataTableShell>

      {/* Assign Subjects / Course Units Dialog */}
      <Dialog open={Boolean(editingStudent)} onOpenChange={(o) => !o && setEditingStudent(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Assign {terms.unitPlural} — {editingStudent?.name}
            </DialogTitle>
            <DialogDescription>
              {editingStudent?.classLevel} ({editingStudent?.department}) · {school.currentSession}
            </DialogDescription>
          </DialogHeader>

          {editingStudent && (
            <form onSubmit={handleSaveAssignment} className="space-y-3">
              {editingEligibility && !editingEligibility.eligible && (
                <div className="rounded-[var(--radius-md)] border border-amber-200 bg-[#FEF3C7]/60 px-3 py-2 text-xs text-[#92400E]">
                  <p className="font-semibold">Enrollment Policy Check:</p>
                  <ul className="mt-0.5 list-disc pl-4 text-[11px]">
                    {editingEligibility.blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--color-muted)]">
                  Selected: {selectedCodes.length} {terms.unitPlural.toLowerCase()}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const coreCodes = courses
                        .filter(
                          (c) =>
                            (c.requirement ?? 'Core') === 'Core' &&
                            (c.classes.length === 0 ||
                              c.classes.includes(editingStudent.classLevel) ||
                              c.department.toLowerCase() === editingStudent.department.toLowerCase())
                        )
                        .map((c) => c.code)
                      setSelectedCodes((prev) => Array.from(new Set([...prev, ...coreCodes])))
                    }}
                  >
                    Select All Core
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedCodes(getRecommendedCourseCodes(editingStudent))}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Auto-Assign Class Policy Units
                  </Button>
                </div>
              </div>

              <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-2.5">
                {courses.map((course) => {
                  const checked = selectedCodes.includes(course.code)
                  const recommended =
                    course.classes.includes(editingStudent.classLevel) ||
                    course.department.toLowerCase() === editingStudent.department.toLowerCase()
                  return (
                    <label
                      key={course.code}
                      className={cn(
                        'flex cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-sm)] border px-3 py-2 text-xs transition-colors',
                        checked
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/50'
                          : 'border-[var(--color-border-subtle)] hover:bg-[var(--color-surface-stripe)]'
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCodes((prev) => Array.from(new Set([...prev, course.code])))
                            } else {
                              setSelectedCodes((prev) => prev.filter((c) => c !== course.code))
                            }
                          }}
                        />
                        <span>
                          <span className="font-mono font-semibold text-[var(--color-accent)]">
                            {course.code}
                          </span>{' '}
                          <strong className="text-[var(--color-ink)]">{course.name}</strong>
                          <span className="block text-[10px] text-[var(--color-muted)]">
                            {course.department} · {course.credits} credits · {course.assignedTeacher}
                          </span>
                        </span>
                      </span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                            (course.requirement ?? 'Core') === 'Core'
                              ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                              : 'bg-[#FEF3C7] text-[#B45309]'
                          )}
                        >
                          {course.requirement ?? 'Core'}
                        </span>
                        {recommended && (
                          <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold text-[#15803D]">
                            Recommended
                          </span>
                        )}
                      </div>
                    </label>
                  )
                })}
                {courses.length === 0 && (
                  <p className="py-4 text-center text-xs text-[var(--color-muted)]">
                    No {terms.unitPlural.toLowerCase()} configured in Academics catalog.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Enrollment Type</label>
                  <select
                    value={selectedEnrollType}
                    onChange={(e) => setSelectedEnrollType(e.target.value)}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  >
                    {policy.enrollmentTypes.map((et) => (
                      <option key={et} value={et}>
                        {et}
                      </option>
                    ))}
                  </select>
                </div>
                {policy.allowManualOverride && (
                  <div>
                    <label className="mb-1 block text-xs font-medium">
                      Policy Override Note (Optional)
                    </label>
                    <input
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      placeholder="e.g. Approved by Dean / DOS"
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setEditingStudent(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" variant="primary">
                  Save Enrollment ({selectedCodes.length})
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Auto-Enroll Next Term / Rollover Dialog */}
      <Dialog open={rolloverOpen} onOpenChange={setRolloverOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Auto-Enroll Active {terms.learnerPlural}</DialogTitle>
            <DialogDescription>
              Automatically carry forward active/available {terms.learnerPlural.toLowerCase()} into the next study period. Unavailable or inactive records are skipped automatically.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!rolloverTargetPeriod || !onRolloverTerm) return
              onRolloverTerm(rolloverTargetPeriod)
              setRolloverOpen(false)
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="mb-1 block font-semibold">Target Period of Study</label>
              <select
                value={rolloverTargetPeriod}
                onChange={(e) => setRolloverTargetPeriod(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3"
              >
                {periodOptions.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3 text-[11px] text-[var(--color-muted)]">
              Ready to enroll <strong>{activeStudents.length}</strong> active{' '}
              {terms.learnerPlural.toLowerCase()} (carries forward Core &amp; consistent{' '}
              {terms.unitPlural.toLowerCase()}).
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setRolloverOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                <RefreshCw className="h-3.5 w-3.5" />
                Run Auto-Enrollment
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </SurfaceCard>
  )
}
