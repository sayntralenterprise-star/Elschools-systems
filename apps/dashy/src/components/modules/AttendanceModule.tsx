import { useMemo, useState } from 'react'
import { BarChart3, Download, Plus, Printer, Search, X } from 'lucide-react'
import { AttendanceKpiRow } from '@/components/AttendanceKpiRow'
import { AttendanceMatrix } from '@/components/AttendanceMatrix'
import { StudentAvatar } from '@/components/Avatars'
import { AttendanceSubViews } from '@/components/modules/AttendanceSubViews'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  PERIOD_OPTIONS,
  STUDENT_PROFILE,
  computeAttendanceSummary,
} from '@/data/mockAttendance'
import type { ManagedStudent, PermissionRequestItem, StaffMember } from '@/data/mockSchoolCore'
import {
  MONTHS,
  type AttendanceByYear,
  type AttendanceFilter,
} from '@/types/attendance'

interface AttendanceModuleProps {
  students: ManagedStudent[]
  staff: StaffMember[]
  permissions: PermissionRequestItem[]
  attendanceByYear: AttendanceByYear
  selectedPeriodLabel: string
  onPeriodChange: (label: string) => void
  onOpenCreateModal: () => void
  onUpdatePermission: (id: string, status: 'Approved' | 'Declined') => void
  onNotifyParent: (id: string, studentName: string) => void
  onNavigateHome: () => void
  onOpenReports: () => void
  onNotice: (message: string) => void
}

export function AttendanceModule({
  students,
  staff,
  permissions,
  attendanceByYear,
  selectedPeriodLabel,
  onPeriodChange,
  onOpenCreateModal,
  onUpdatePermission,
  onNotifyParent,
  onNavigateHome,
  onOpenReports,
  onNotice,
}: AttendanceModuleProps) {
  const [sectionTab, setSectionTab] = useState<'student' | 'staff' | 'permissions'>('student')
  const [selectedStudentId, setSelectedStudentId] = useState<string>(STUDENT_PROFILE.id)
  const [filter, setFilter] = useState<AttendanceFilter>('ALL')
  const [matrixSearch, setMatrixSearch] = useState('')

  const activePeriod =
    PERIOD_OPTIONS.find((p) => p.label === selectedPeriodLabel) ?? PERIOD_OPTIONS[0]
  const activeMatrix = attendanceByYear[activePeriod.year] ?? attendanceByYear[2025]!

  const summary = useMemo(
    () => computeAttendanceSummary(activeMatrix, activePeriod.year),
    [activeMatrix, activePeriod.year]
  )

  const activeStudent = students.find((s) => s.id === selectedStudentId) ?? {
    id: STUDENT_PROFILE.id,
    name: STUDENT_PROFILE.name,
    department: STUDENT_PROFILE.department,
    classLevel: STUDENT_PROFILE.grade,
    stream: STUDENT_PROFILE.section,
  }

  const handleDownloadCsv = () => {
    const header = ['Date', ...MONTHS].join(',')
    const rows = Array.from({ length: 31 }, (_, idx) => {
      const day = idx + 1
      const cells = MONTHS.map((month) => activeMatrix[month]?.[day] ?? '')
      return [day, ...cells].join(',')
    })
    const csv = [header, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `attendance-${activeStudent.id}-${activePeriod.year}.csv`
    link.click()
    URL.revokeObjectURL(url)
    onNotice(`Downloaded attendance CSV for ${activeStudent.name} (${activePeriod.year}).`)
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            Attendance Management
          </h1>
          <nav aria-label="Breadcrumb" className="mt-1">
            <ol className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
              <li>
                <a
                  href="#home"
                  onClick={(e) => {
                    e.preventDefault()
                    onNavigateHome()
                  }}
                  className="hover:text-[var(--color-ink)]"
                >
                  Home
                </a>
              </li>
              <li aria-hidden="true">&raquo;</li>
              <li aria-current="page" className="font-medium text-[var(--color-accent)]">
                Attendance
              </li>
            </ol>
          </nav>
        </div>

        <div className="no-print flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={onOpenReports}>
            <BarChart3 className="h-3.5 w-3.5" />
            Attendance Reports
          </Button>
          {sectionTab === 'student' && (
            <Button type="button" variant="primary" onClick={onOpenCreateModal}>
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[var(--color-cta)]">
                <Plus className="h-3 w-3 stroke-[2.75]" aria-hidden="true" />
              </span>
              Record Attendance
            </Button>
          )}
        </div>
      </div>

      <Tabs
        value={sectionTab}
        onValueChange={(v) => setSectionTab(v as 'student' | 'staff' | 'permissions')}
      >
        <TabsList className="border-b-0 pb-0" aria-label="Attendance management sections">
          <TabsTrigger value="student">Student Matrix</TabsTrigger>
          <TabsTrigger value="staff">Staff Roll Call</TabsTrigger>
          <TabsTrigger value="permissions">Permissions & Late Passes</TabsTrigger>
        </TabsList>

        <TabsContent value="student" className="mt-4">
          <section className="space-y-5 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4 sm:p-6">
            {/* Student Context Header + Selector + Print/Export */}
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border-subtle)] pb-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <StudentAvatar className="h-16 w-16" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-[var(--color-ink)]">
                      {activeStudent.name}
                    </h2>
                    <select
                      aria-label="Select student for attendance matrix"
                      value={selectedStudentId}
                      onChange={(e) => setSelectedStudentId(e.target.value)}
                      className="h-7 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-stripe)] px-2 text-[11px] font-medium text-[var(--color-body)]"
                    >
                      {students.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name} (ID: {st.id})
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-xs text-[var(--color-body)]">
                    Department:{' '}
                    <span className="font-medium text-[var(--color-accent)]">
                      {activeStudent.department}
                    </span>{' '}
                    · {activeStudent.classLevel} {activeStudent.stream}
                  </p>
                  <p className="text-xs text-[var(--color-body)]">
                    ID:{' '}
                    <span className="font-medium text-[var(--color-accent)]">
                      {activeStudent.id}
                    </span>
                  </p>
                </div>
              </div>

              <div className="no-print flex flex-wrap items-center gap-2 self-end sm:self-center">
                <div className="relative w-56">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={matrixSearch}
                    onChange={(e) => setMatrixSearch(e.target.value)}
                    placeholder="Filter month, day, or code..."
                    aria-label="Filter attendance matrix"
                    className="h-8 w-full rounded-[var(--radius-sm)] bg-[var(--color-surface-muted)] pl-8 pr-7 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-muted)]"
                  />
                  {matrixSearch && (
                    <button
                      type="button"
                      onClick={() => setMatrixSearch('')}
                      aria-label="Clear matrix filter"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => window.print()}
                  aria-label="Print attendance report"
                  title="Print attendance report"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-muted)] text-[var(--color-body)] transition-colors hover:bg-[var(--color-border)] hover:text-[var(--color-ink)]"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  aria-label="Download attendance CSV"
                  title="Download attendance CSV"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-muted)] text-[var(--color-body)] transition-colors hover:bg-[var(--color-border)] hover:text-[var(--color-ink)]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <AttendanceKpiRow summary={summary} />

            <AttendanceMatrix
              matrix={activeMatrix}
              selectedYear={activePeriod.year}
              selectedMonth={activePeriod.month}
              selectedPeriodLabel={selectedPeriodLabel}
              onPeriodChange={onPeriodChange}
              filter={filter}
              onFilterChange={setFilter}
              searchQuery={matrixSearch}
            />
          </section>
        </TabsContent>

        <TabsContent value="staff" className="mt-4">
          <AttendanceSubViews
            mode="staff"
            staff={staff}
            permissions={permissions}
            onUpdatePermission={onUpdatePermission}
            onNotifyParent={onNotifyParent}
            onNotice={onNotice}
          />
        </TabsContent>

        <TabsContent value="permissions" className="mt-4">
          <AttendanceSubViews
            mode="permissions"
            staff={staff}
            permissions={permissions}
            onUpdatePermission={onUpdatePermission}
            onNotifyParent={onNotifyParent}
            onNotice={onNotice}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
