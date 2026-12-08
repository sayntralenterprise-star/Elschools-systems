import { useEffect, useState, type FormEvent } from 'react'
import { Award, BookOpen, CheckCircle2, Download, FileText, GraduationCap, Layers, Printer } from 'lucide-react'
import { SchoolBrandMark, StudentAvatar } from '@/components/Avatars'
import {
  VerificationQrSvg,
  computeVerificationHash,
  exportReportCardAsPng,
} from '@/components/modules/ReportCardDocument'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'
import { empBridge, type BrowserHigherEdState } from '@/services/empBridge'
import { formatFixedX100, type AcademicStandingView, type GraduationClearanceView, type TranscriptView } from '@/services/ipc'

interface HigherEdModuleProps {
  students: ManagedStudent[]
  onNotice: (message: string) => void
}

export function HigherEdModule({ students, onNotice }: HigherEdModuleProps) {
  const { school, terms, formatCurrency } = useSchoolConfig()
  const [heData, setHeData] = useState<BrowserHigherEdState | null>(null)
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id ?? '')
  const [selectedProgrammeId, setSelectedProgrammeId] = useState('')
  const [selectedCourseId, setSelectedCourseId] = useState('')
  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>({})

  const [facCode, setFacCode] = useState('')
  const [facName, setFacName] = useState('')
  const [deptCode, setDeptCode] = useState('')
  const [deptName, setDeptName] = useState('')
  const [courseCode, setCourseCode] = useState('')
  const [courseTitle, setCourseTitle] = useState('')
  const [courseUnits, setCourseUnits] = useState('3')

  const [standing, setStanding] = useState<AcademicStandingView | null>(null)
  const [clearance, setClearance] = useState<GraduationClearanceView | null>(null)
  const [transcript, setTranscript] = useState<TranscriptView | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const selectedStudent = students.find((s) => s.id === selectedStudentId) ?? students[0]

  const refresh = async () => {
    const state = await empBridge.getHigherEdState()
    setHeData(state)
    if (!selectedProgrammeId && state.catalogue.programmes[0]) {
      setSelectedProgrammeId(state.catalogue.programmes[0].id)
    }
    if (!selectedCourseId && state.catalogue.courses[0]) {
      setSelectedCourseId(state.catalogue.courses[0].id)
    }
    if (selectedStudentId) {
      const nextStanding = await empBridge.computeStanding(selectedStudentId)
      setStanding(nextStanding)
    }
  }

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStudentId])

  const handleCreateFaculty = async (e: FormEvent) => {
    e.preventDefault()
    if (!facCode.trim() || !facName.trim()) {
      onNotice('Cannot add faculty: both Faculty Code and Faculty Name are required.')
      return
    }
    await empBridge.createFaculty(facCode.trim(), facName.trim())
    setFacCode('')
    setFacName('')
    await refresh()
    onNotice(`Added faculty ${facName.trim()}.`)
  }

  const handleCreateDept = async (e: FormEvent) => {
    e.preventDefault()
    const firstFac = heData?.catalogue.faculties[0]
    if (!firstFac) {
      onNotice('Cannot add department: create a Faculty first.')
      return
    }
    if (!deptCode.trim() || !deptName.trim()) {
      onNotice('Cannot add department: both Department Code and Name are required.')
      return
    }
    await empBridge.createDepartment(firstFac.id, deptCode.trim(), deptName.trim())
    setDeptCode('')
    setDeptName('')
    await refresh()
    onNotice(`Added department ${deptName.trim()}.`)
  }

  const handleCreateCourse = async (e: FormEvent) => {
    e.preventDefault()
    const firstDept = heData?.catalogue.departments[0]
    if (!firstDept) {
      onNotice('Cannot add course unit: create a Department first.')
      return
    }
    if (!courseCode.trim() || !courseTitle.trim()) {
      onNotice('Cannot add course unit: both Course Code and Course Title are required.')
      return
    }
    await empBridge.createCourse({
      department_id: firstDept.id,
      code: courseCode.trim(),
      title: courseTitle.trim(),
      credit_units_x100: Math.round((Number(courseUnits) || 3) * 100),
      is_core: true,
    })
    setCourseCode('')
    setCourseTitle('')
    await refresh()
    onNotice(`Added course unit ${courseCode.trim().toUpperCase()}.`)
  }

  const handleRegisterCourse = async () => {
    if (!selectedStudent || !selectedCourseId) return
    setErrorMsg('')
    try {
      const reg = await empBridge.registerCourse(selectedStudent.id, selectedCourseId, selectedProgrammeId || null)
      await refresh()
      onNotice(`Registered ${selectedStudent.name} for ${reg.course_code} (${reg.course_title}).`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration rejected.')
    }
  }

  const handleSaveCourseGrade = async (regId: string) => {
    const raw = Number(scoreInputs[regId] ?? '78')
    const scoreX100 = Math.min(10000, Math.max(0, Math.round(raw * 100)))
    const res = await empBridge.recordCourseGrade(regId, scoreX100)
    await refresh()
    onNotice(`Recorded ${res.final_grade} (${formatFixedX100(res.grade_points_x100 ?? 0)} GPA pts) for ${res.course_code}.`)
  }

  const handleCheckClearance = async () => {
    if (!selectedStudent || !selectedProgrammeId) return
    const result = await empBridge.checkGraduationClearance(
      selectedStudent.id,
      selectedProgrammeId,
      selectedStudent.feeBalance
    )
    setClearance(result)
    onNotice(`Evaluated graduation clearance for ${selectedStudent.name}: ${result.overall_status}.`)
  }

  const handleIssueTranscript = async () => {
    if (!selectedStudent) return
    const t = await empBridge.issueTranscript(selectedStudent.id, selectedProgrammeId || null)
    setTranscript(t)
    onNotice(`Generated official Senate transcript ${t.id} for ${selectedStudent.name}.`)
  }

  const studentRegs = (heData?.registrations ?? []).filter((r) => r.student_id === selectedStudent?.id)

  const kpiCards = [
    {
      label: 'Faculties & Departments',
      value: `${heData?.catalogue.faculties.length ?? 0} / ${heData?.catalogue.departments.length ?? 0}`,
      icon: Layers,
      bg: 'bg-[#DBEAFE]',
      fg: 'text-[#2563EB]',
    },
    {
      label: 'Programmes',
      value: String(heData?.catalogue.programmes.length ?? 0),
      icon: GraduationCap,
      bg: 'bg-[#DCFCE7]',
      fg: 'text-[#16A34A]',
    },
    {
      label: `${terms.unitPlural}`,
      value: String(heData?.catalogue.courses.length ?? 0),
      icon: BookOpen,
      bg: 'bg-[#FEF3C7]',
      fg: 'text-[#D97706]',
    },
    {
      label: 'Active 5.0 CGPA',
      value: standing ? formatFixedX100(standing.cgpa_x100) : '0.00',
      icon: Award,
      bg: 'bg-[#EEEDFD]',
      fg: 'text-[#4C4AE6]',
    },
  ] as const

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            Higher Education &amp; Senate Registry
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Faculties, programmes, credit-load course registration (FR-071), 5.0 CGPA standing (FR-072), and graduation clearance (FR-073).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-[var(--color-muted)]">{terms.learnerSingular}:</label>
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-ink)]"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.studentNumber})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4"
            >
              <div className={cn('flex h-12 w-12 items-center justify-center rounded-full', card.bg, card.fg)}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="text-right">
                <p className="text-xs font-medium text-[var(--color-muted)]">{card.label}</p>
                <p className="mt-1 text-lg font-bold tracking-tight text-[var(--color-ink)]">{card.value}</p>
              </div>
            </div>
          )
        })}
      </section>

      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <Tabs defaultValue="registration">
          <TabsList>
            <TabsTrigger value="registration">Course Registration &amp; GPA</TabsTrigger>
            <TabsTrigger value="hierarchy">Faculties, Depts &amp; Courses</TabsTrigger>
            <TabsTrigger value="clearance">Graduation Clearance &amp; Transcripts</TabsTrigger>
          </TabsList>

          <TabsContent value="registration">
            <div className="space-y-4">
              {errorMsg && (
                <div className="rounded-[var(--radius-md)] border border-red-200 bg-[var(--color-danger-soft)] px-4 py-2 text-xs font-medium text-[var(--color-danger)]">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 md:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--color-muted)]">Programme</label>
                  <select
                    value={selectedProgrammeId}
                    onChange={(e) => setSelectedProgrammeId(e.target.value)}
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                  >
                    {(heData?.catalogue.programmes ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name} (Max {p.max_credits_per_semester} CU)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--color-muted)]">{terms.unitSingular} to Register</label>
                  <select
                    value={selectedCourseId}
                    onChange={(e) => setSelectedCourseId(e.target.value)}
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                  >
                    {(heData?.catalogue.courses ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.title} ({formatFixedX100(c.credit_units_x100)} CU)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <Button type="button" variant="primary" size="sm" className="w-full" onClick={() => void handleRegisterCourse()}>
                    Register Course Unit
                  </Button>
                </div>
              </div>

              <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                      <th className="px-4 py-3 font-semibold">Code</th>
                      <th className="px-4 py-3 font-semibold">Course Title</th>
                      <th className="px-4 py-3 font-semibold">CU</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Grade / GPA</th>
                      <th className="px-4 py-3 text-right font-semibold">Post Score (/100)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentRegs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-[var(--color-muted)]">
                          No registered course units yet for {selectedStudent?.name}.
                        </td>
                      </tr>
                    ) : (
                      studentRegs.map((reg) => (
                        <tr key={reg.id} className="border-b border-[var(--color-border-subtle)] last:border-b-0">
                          <td className="px-4 py-3 font-mono font-semibold text-[var(--color-accent)]">{reg.course_code}</td>
                          <td className="px-4 py-3 font-medium text-[var(--color-ink)]">{reg.course_title}</td>
                          <td className="px-4 py-3">{formatFixedX100(reg.credit_units_x100)}</td>
                          <td className="px-4 py-3 capitalize">{reg.registration_status}</td>
                          <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                            {reg.final_grade ? `${reg.final_grade} (${formatFixedX100(reg.grade_points_x100 ?? 0)})` : 'Pending'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                placeholder="82"
                                value={scoreInputs[reg.id] ?? ''}
                                onChange={(e) => setScoreInputs((prev) => ({ ...prev, [reg.id]: e.target.value }))}
                                className="h-8 w-20 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2 text-xs"
                              />
                              <Button type="button" size="sm" variant="outline" onClick={() => void handleSaveCourseGrade(reg.id)}>
                                Grade
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {standing && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-4 py-3 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <span>Semester GPA: <strong className="text-[var(--color-ink)]">{formatFixedX100(standing.semester_gpa_x100)}</strong></span>
                    <span>Cumulative CGPA: <strong className="text-[var(--color-accent)]">{formatFixedX100(standing.cgpa_x100)}</strong></span>
                    <span>Credits Earned: <strong>{formatFixedX100(standing.credits_earned_x100)} CU</strong></span>
                  </div>
                  <span className="rounded-full bg-[var(--color-accent-soft)] px-3 py-0.5 text-[11px] font-semibold uppercase text-[var(--color-accent)]">
                    {standing.standing.replace('_', ' ')}
                  </span>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="hierarchy">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <form onSubmit={handleCreateFaculty} className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">1. Faculties ({heData?.catalogue.faculties.length ?? 0})</h3>
                <input
                  type="text"
                  required
                  value={facCode}
                  onChange={(e) => setFacCode(e.target.value)}
                  placeholder="Code (e.g. FOE)"
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 text-xs"
                />
                <input
                  type="text"
                  required
                  value={facName}
                  onChange={(e) => setFacName(e.target.value)}
                  placeholder="Faculty Name"
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 text-xs"
                />
                <Button type="submit" variant="primary" size="sm" className="w-full">Add Faculty</Button>
                <ul className="space-y-1 pt-2 text-xs text-[var(--color-body)]">
                  {(heData?.catalogue.faculties ?? []).map((f) => (
                    <li key={f.id}><strong>{f.code}</strong> · {f.name}</li>
                  ))}
                </ul>
              </form>

              <form onSubmit={handleCreateDept} className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">2. Departments ({heData?.catalogue.departments.length ?? 0})</h3>
                <input
                  type="text"
                  required
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                  placeholder="Code (e.g. SWE)"
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 text-xs"
                />
                <input
                  type="text"
                  required
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="Department Name"
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 text-xs"
                />
                <Button type="submit" variant="outline" size="sm" className="w-full">Add Department</Button>
                <ul className="space-y-1 pt-2 text-xs text-[var(--color-body)]">
                  {(heData?.catalogue.departments ?? []).map((d) => (
                    <li key={d.id}><strong>{d.code}</strong> · {d.name}</li>
                  ))}
                </ul>
              </form>

              <form onSubmit={handleCreateCourse} className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">3. Course Units ({heData?.catalogue.courses.length ?? 0})</h3>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    placeholder="CSC 3102"
                    className="col-span-2 h-9 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={courseUnits}
                    onChange={(e) => setCourseUnits(e.target.value)}
                    placeholder="CU"
                    className="h-9 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 text-xs"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                  placeholder="Course Title"
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 text-xs"
                />
                <Button type="submit" variant="primary" size="sm" className="w-full">Add Course Unit</Button>
              </form>
            </div>
          </TabsContent>

          <TabsContent value="clearance">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4">
                <div className="text-xs">
                  <p className="font-semibold text-[var(--color-ink)]">
                    Multi-Department Senate Clearance · {selectedStudent?.name}
                  </p>
                  <p className="mt-0.5 text-[var(--color-muted)]">
                    Verifies programme credit threshold + zero bursar fee arrears ({formatCurrency(selectedStudent?.feeBalance ?? 0)} outstanding).
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="primary" size="sm" onClick={() => void handleCheckClearance()}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Run Clearance Check
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => void handleIssueTranscript()}>
                    <FileText className="h-3.5 w-3.5" /> Generate Transcript
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                    <Printer className="h-3.5 w-3.5" /> Print
                  </Button>
                </div>
              </div>

              {clearance && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4 text-xs">
                    <p className="text-[var(--color-muted)]">Academic Credits</p>
                    <p className="mt-1 text-sm font-bold text-[var(--color-ink)]">
                      {formatFixedX100(clearance.credits_completed_x100)} / {formatFixedX100(clearance.min_credits_required_x100)} CU
                    </p>
                    <p className={cn('mt-1 font-semibold', clearance.academic_cleared ? 'text-[#15803D]' : 'text-[var(--color-danger)]')}>
                      {clearance.academic_cleared ? 'Academic Cleared' : 'Credits Incomplete'}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4 text-xs">
                    <p className="text-[var(--color-muted)]">Bursar / Finance Gate</p>
                    <p className="mt-1 text-sm font-bold text-[var(--color-ink)]">
                      Balance: {formatCurrency(clearance.unpaid_balance_minor)}
                    </p>
                    <p className={cn('mt-1 font-semibold', clearance.finance_cleared ? 'text-[#15803D]' : 'text-[var(--color-danger)]')}>
                      {clearance.finance_cleared ? 'Finance Cleared' : 'Arrears Hold Active'}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4 text-xs">
                    <p className="text-[var(--color-muted)]">Overall Senate Status</p>
                    <p className="mt-1 text-sm font-bold uppercase text-[var(--color-accent)]">
                      {clearance.overall_status.replace('_', ' ')}
                    </p>
                    <p className="mt-1 text-[var(--color-muted)]">Audited locally</p>
                  </div>
                </div>
              )}

              {transcript && selectedStudent && (
                <div className="space-y-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-3">
                    <div className="flex items-center gap-3">
                      <SchoolBrandMark
                        shortCode={school.shortCode}
                        logoUrl={school.logoUrl}
                        schoolName={school.schoolName}
                        className="h-11 w-11"
                      />
                      <div>
                        <p className="text-sm font-bold text-[var(--color-ink)]">
                          {school.schoolName} — Official Senate Academic Transcript
                        </p>
                        <p className="text-[var(--color-muted)]">
                          Transcript ID: {transcript.id} · Issued {transcript.issued_at.slice(0, 10)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[var(--color-accent-soft)] px-3 py-1 font-bold text-[var(--color-accent)]">
                        CGPA {formatFixedX100(transcript.cgpa_x100)}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const verCode = `VER-${school.shortCode}-${computeVerificationHash(`HE:${transcript.id}:${selectedStudent.id}`)}`
                          exportReportCardAsPng({
                            schoolName: school.schoolName,
                            motto: school.motto,
                            session: school.currentSession,
                            learnerName: selectedStudent.name,
                            learnerId: selectedStudent.studentNumber,
                            classLevel: selectedStudent.classLevel,
                            averagePct: Number(formatFixedX100(transcript.cgpa_x100)),
                            grade: `CGPA ${formatFixedX100(transcript.cgpa_x100)}`,
                            verificationCode: verCode,
                            lines: (heData?.registrations ?? [])
                              .filter((r) => r.student_id === selectedStudent.id)
                              .map((r) => ({
                                subjectName: `${r.course_code} · ${r.course_title}`,
                                total: `${(r.credit_units_x100 / 100).toFixed(1)} CU`,
                                grade: r.final_grade ?? 'IP',
                                remark: r.registration_status,
                              })),
                          })
                          onNotice(`Exported verified Senate transcript PNG for ${selectedStudent.name}.`)
                        }}
                      >
                        <Download className="h-3.5 w-3.5" />
                        Export PNG
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() => window.print()}
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Export / Print PDF
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3">
                    <div className="flex items-center gap-3">
                      <StudentAvatar
                        className="h-12 w-12 shrink-0 border border-[var(--color-border)]"
                        photoUrl={selectedStudent.photoUrl}
                        name={selectedStudent.name}
                      />
                      <div>
                        <p className="font-bold text-[var(--color-ink)]">{selectedStudent.name}</p>
                        <p className="text-[11px] text-[var(--color-muted)]">
                          ID: {selectedStudent.studentNumber} · {selectedStudent.department}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-center">
                        {school.stampUrl ? (
                          <img
                            src={school.stampUrl}
                            alt={`${school.schoolName} official stamp`}
                            className="mx-auto h-11 w-11 rounded-full object-contain"
                          />
                        ) : (
                          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border-2 border-dashed border-[#1E3A8A]/45 text-[8px] font-bold uppercase text-[#1E3A8A]/70">
                            SEAL
                          </div>
                        )}
                        <p className="mt-1 text-[10px] text-[var(--color-muted)]">
                          Academic Registrar · {school.adminName}
                        </p>
                      </div>
                      <div className="flex flex-col items-center gap-0.5">
                        <VerificationQrSvg
                          value={`VER-${school.shortCode}-${computeVerificationHash(`HE:${transcript.id}:${selectedStudent.id}`)}`}
                          size={50}
                        />
                        <span className="font-mono text-[9px] font-semibold text-[var(--color-ink)]">
                          VER-{school.shortCode}-
                          {computeVerificationHash(`HE:${transcript.id}:${selectedStudent.id}`)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <pre className="whitespace-pre-wrap break-all rounded-[var(--radius-sm)] bg-[var(--color-surface-stripe)] p-3 font-mono text-[11px] text-[var(--color-body)]">
                    {transcript.snapshot_json}
                  </pre>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </section>
    </div>
  )
}
