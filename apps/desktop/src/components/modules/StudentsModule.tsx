import { useEffect, useState } from 'react'
import { CalendarCheck2, FileText, HeartPulse, Search, ShieldAlert, UserCheck } from 'lucide-react'
import { StudentAvatar } from '@/components/Avatars'
import { StudentBehaviourTabView } from '@/components/StudentTabViews'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import { ACADEMIC_SUBJECTS } from '@/data/mockAttendance'
import type { ManagedStudent, StudentStatus } from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'

interface StudentsModuleProps {
  students: ManagedStudent[]
  selectedStudentId?: string
  onSelectStudentId?: (id: string) => void
  onUpdateStatus: (id: string, status: StudentStatus) => void
  onUpdateStudentCustomField: (id: string, fieldId: string, value: string) => void
  onOpenAttendance: () => void
  onOpenFees: () => void
  onOpenHealth: () => void
  onNotice: (message: string) => void
}

const STATUS_STYLE: Record<StudentStatus, string> = {
  Active: 'bg-[#DCFCE7] text-[#15803D]',
  Graduated: 'bg-[#DBEAFE] text-[#1D4ED8]',
  Transferred: 'bg-[#FEF3C7] text-[#B45309]',
  Suspended: 'bg-[#FEE2E2] text-[#B91C1C]',
  Withdrawn: 'bg-[var(--color-surface-muted)] text-[var(--color-muted)]',
}

export function StudentsModule({
  students,
  selectedStudentId,
  onSelectStudentId,
  onUpdateStatus,
  onUpdateStudentCustomField,
  onOpenAttendance,
  onOpenFees,
  onOpenHealth,
  onNotice,
}: StudentsModuleProps) {
  const { school, terms, formatCurrency } = useSchoolConfig()
  const studentCustomFields = school.customFields.filter((f) => f.entity === 'student')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | StudentStatus>('ALL')
  const [internalId, setInternalId] = useState<string>(selectedStudentId ?? students[0]?.id ?? '')

  useEffect(() => {
    if (selectedStudentId) {
      setInternalId(selectedStudentId)
    }
  }, [selectedStudentId])

  const activeId = selectedStudentId ?? internalId
  const handleSelect = (id: string) => {
    setInternalId(id)
    onSelectStudentId?.(id)
  }

  const filtered = students.filter((s) => {
    const matchesStatus = statusFilter === 'ALL' || s.status === statusFilter
    const q = query.trim().toLowerCase()
    const matchesQuery =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.studentNumber.toLowerCase().includes(q) ||
      s.department.toLowerCase().includes(q)
    return matchesStatus && matchesQuery
  })

  const selected = students.find((s) => s.id === activeId) ?? filtered[0] ?? null

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
          {terms.learnerSingular} Information Management
        </h1>
        <p className="mt-1 text-xs text-[var(--color-muted)]">
          Manage {terms.learnerSingular.toLowerCase()} biodata, {terms.guardianLabel.toLowerCase()} info, academic history, custom institution fields, and status.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4 sm:flex-row sm:items-center">
        <div className="relative w-full max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, ID, or department..."
            className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] pl-9 pr-3 text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'Active', 'Graduated', 'Transferred', 'Suspended', 'Withdrawn'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  'rounded-full px-3 py-1 text-[11px] font-medium transition-colors',
                  statusFilter === st
                    ? 'bg-[var(--color-accent)] text-white'
                    : 'bg-[var(--color-surface-muted)] text-[var(--color-body)] hover:bg-[var(--color-border)]'
                )}
              >
                {st === 'ALL' ? 'All' : st}
              </button>
            )
          )}
        </div>
      </div>

      {/* Directory + Profile Split */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Student List */}
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3 lg:col-span-4">
          <ul className="divide-y divide-[var(--color-border-subtle)]">
            {filtered.map((student) => {
              const isSelected = selected?.id === student.id
              return (
                <li key={student.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(student.id)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-[var(--radius-md)] px-3 py-3 text-left transition-colors',
                      isSelected
                        ? 'bg-[var(--color-accent-soft)]'
                        : 'hover:bg-[var(--color-surface-muted)]'
                    )}
                  >
                    <div>
                      <p className="text-xs font-semibold text-[var(--color-ink)]">
                        {student.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
                        {student.studentNumber} · {student.classLevel}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                        STATUS_STYLE[student.status]
                      )}
                    >
                      {student.status}
                    </span>
                  </button>
                </li>
              )
            })}
            {filtered.length === 0 && (
              <li className="py-8 text-center text-xs text-[var(--color-muted)]">
                No students match your filter.
              </li>
            )}
          </ul>
        </div>

        {/* Selected Student Detail */}
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 lg:col-span-8">
          {selected ? (
            <div className="space-y-5">
              <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border-subtle)] pb-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3.5">
                  <StudentAvatar className="h-16 w-16" />
                  <div>
                    <h2 className="text-base font-bold text-[var(--color-ink)]">{selected.name}</h2>
                    <p className="text-xs text-[var(--color-muted)]">
                      {selected.studentNumber} · {selected.classLevel} {selected.stream}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--color-accent)]">
                      {terms.departmentLabel}: {selected.department} · GPA: {selected.gpa}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-start gap-1.5 sm:items-end">
                  <label className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                    {terms.learnerSingular} Status
                  </label>
                  <select
                    value={selected.status}
                    onChange={(e) => {
                      const next = e.target.value as StudentStatus
                      onUpdateStatus(selected.id, next)
                      onNotice(`${selected.name} status updated to ${next}.`)
                    }}
                    className="h-8 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-medium"
                  >
                    <option value="Active">Active</option>
                    <option value="Graduated">Graduated</option>
                    <option value="Transferred">Transferred</option>
                    <option value="Suspended">Suspended</option>
                    <option value="Withdrawn">Withdrawn</option>
                  </select>
                </div>
              </div>

              <Tabs defaultValue="profile">
                <TabsList aria-label="Student detail sections">
                  <TabsTrigger value="profile">Profile & Biodata</TabsTrigger>
                  <TabsTrigger value="academic">Academic Info</TabsTrigger>
                  <TabsTrigger value="medical">Medical & Emergency</TabsTrigger>
                  <TabsTrigger value="behaviour">Behaviour</TabsTrigger>
                </TabsList>

                <TabsContent value="profile" className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-3.5 text-xs">
                      <p className="mb-2 flex items-center gap-1.5 font-semibold text-[var(--color-ink)]">
                        <UserCheck className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                        Biodata & Contact
                      </p>
                      <p className="text-[var(--color-body)]">Gender: {selected.gender}</p>
                      <p className="text-[var(--color-body)]">DOB: {selected.dateOfBirth}</p>
                      <p className="text-[var(--color-body)]">Email: {selected.email}</p>
                      <p className="text-[var(--color-body)]">Admission: {selected.admissionDate}</p>
                    </div>

                    <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-3.5 text-xs">
                      <p className="mb-2 font-semibold text-[var(--color-ink)]">
                        {terms.guardianLabel}
                      </p>
                      <p className="text-[var(--color-body)]">
                        Name: {selected.guardianName} ({selected.guardianRelation})
                      </p>
                      <p className="text-[var(--color-body)]">Phone: {selected.guardianPhone}</p>
                      <p className="text-[var(--color-body)]">Address: {selected.address}</p>
                    </div>
                  </div>

                  {/* Metadata-Driven Custom Institution Fields */}
                  {studentCustomFields.length > 0 && (
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5 text-xs">
                      <p className="mb-2 font-semibold text-[var(--color-ink)]">
                        {school.schoolName} Custom Records
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {studentCustomFields.map((field) => {
                          const val = selected.customFields?.[field.id] ?? ''
                          return (
                            <div key={field.id}>
                              <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                                {field.label}
                              </label>
                              {field.fieldType === 'select' ? (
                                <select
                                  value={val}
                                  onChange={(e) =>
                                    onUpdateStudentCustomField(selected.id, field.id, e.target.value)
                                  }
                                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                                >
                                  <option value="">Not set</option>
                                  {(field.options ?? []).map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type={field.fieldType}
                                  value={val}
                                  placeholder={`Enter ${field.label.toLowerCase()}...`}
                                  onChange={(e) =>
                                    onUpdateStudentCustomField(selected.id, field.id, e.target.value)
                                  }
                                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                                />
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-3.5 text-xs">
                    <div className="flex items-center gap-2 text-[var(--color-body)]">
                      <FileText className="h-4 w-4 text-[var(--color-accent)]" />
                      <span>Documents: Birth Certificate, Previous Transcript, Photo</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={onOpenAttendance}>
                        <CalendarCheck2 className="h-3.5 w-3.5" />
                        Attendance
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={onOpenFees}>
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Balance: {formatCurrency(selected.feeBalance)}
                      </Button>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="academic">
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] px-4 py-3">
                        <p className="text-xs text-[var(--color-muted)]">Current GPA</p>
                        <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">
                          {selected.gpa}
                        </p>
                      </div>
                      <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] px-4 py-3">
                        <p className="text-xs text-[var(--color-muted)]">Class & Stream</p>
                        <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">
                          {selected.classLevel} · {selected.stream}
                        </p>
                      </div>
                      <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] px-4 py-3">
                        <p className="text-xs text-[var(--color-muted)]">Department</p>
                        <p className="mt-1 text-lg font-bold text-[var(--color-accent)]">
                          {selected.department}
                        </p>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                            <th className="px-4 py-2.5 font-semibold">Code</th>
                            <th className="px-4 py-2.5 font-semibold">Subject</th>
                            <th className="px-4 py-2.5 font-semibold">Instructor</th>
                            <th className="px-4 py-2.5 font-semibold">Score</th>
                            <th className="px-4 py-2.5 font-semibold">Grade</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ACADEMIC_SUBJECTS.map((subject) => (
                            <tr
                              key={subject.code}
                              className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                            >
                              <td className="px-4 py-2.5 font-medium text-[var(--color-muted)]">
                                {subject.code}
                              </td>
                              <td className="px-4 py-2.5 font-medium text-[var(--color-ink)]">
                                {subject.name}
                              </td>
                              <td className="px-4 py-2.5 text-[var(--color-body)]">
                                {subject.teacher}
                              </td>
                              <td className="px-4 py-2.5 text-[var(--color-body)]">
                                {subject.score}%
                              </td>
                              <td className="px-4 py-2.5 font-semibold text-[var(--color-accent)]">
                                {subject.grade}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="medical" className="space-y-4">
                  <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                    <p className="mb-2 flex items-center gap-1.5 font-semibold text-[var(--color-ink)]">
                      <HeartPulse className="h-4 w-4 text-[var(--color-danger)]" />
                      Medical Profile & Emergency Contacts
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <p className="text-[var(--color-body)]">Blood Group: {selected.bloodGroup}</p>
                      <p className="text-[var(--color-body)]">Allergies: {selected.allergies}</p>
                      <p className="text-[var(--color-body)]">
                        Emergency Contact: {selected.emergencyContactName}
                      </p>
                      <p className="text-[var(--color-body)]">
                        Emergency Phone: {selected.emergencyContactPhone}
                      </p>
                    </div>
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={onOpenHealth}>
                    <HeartPulse className="h-3.5 w-3.5 text-[var(--color-danger)]" />
                    Open Health & Sickbay Records
                  </Button>
                </TabsContent>

                <TabsContent value="behaviour">
                  <StudentBehaviourTabView />
                </TabsContent>
              </Tabs>
            </div>
          ) : (
            <p className="py-12 text-center text-xs text-[var(--color-muted)]">
              Select a student to view profile details.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
